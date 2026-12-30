import { along, angleDiff, bearing, clamp, distance, mix, type Vec } from '../math.ts'
import { drivable, localAccess, laneCount, LINK, ONE, roadClass, Roads, type RoadPoint } from './roads.ts'

export interface PathPoint extends Vec { edge: number; left: number; y:number; court?:boolean; turnaround?:number }
export interface Guidance {
  points: PathPoint[]
  to: Vec
  index: number
  nearest: Vec
  left: number
  nextTurn: number
  direction: number
  turnaround?: boolean
  street: string
}

const weight = [1,1.08,1.19,1.24,1.37,1.53,1.55,2.1,2.4,1.8,4,10]

/** A* с очередью на двоичной куче. Граф строится один раз и переживает смену районов. */
export class Router {
  private costs: Float64Array
  private arrival: Int32Array
  private seen: Uint32Array
  private final: Uint32Array
  private run = 0
  private heap: number[] = []
  private priorities: number[] = []
  private size = 0
  readonly roads: Roads
  constructor(roads: Roads) {
    this.roads = roads
    const n = roads.x.length
    this.costs = new Float64Array(n)
    this.arrival = new Int32Array(n)
    this.seen = new Uint32Array(n)
    this.final = new Uint32Array(n)
  }
  private offer(n: number, cost: number, goal: Vec, edge: number) {
    if (this.final[n] === this.run || (this.seen[n] === this.run && this.costs[n] <= cost)) return
    this.seen[n] = this.run
    this.costs[n] = cost
    this.arrival[n] = edge
    const dx = this.roads.x[n]-goal.x, dz = this.roads.z[n]-goal.z
    const score = cost + Math.sqrt(dx*dx+dz*dz)
    let i = this.size++
    while (i) {
      const parent = (i-1) >> 1
      if (this.priorities[parent] <= score) break
      this.heap[i] = this.heap[parent]
      this.priorities[i] = this.priorities[parent]
      i = parent
    }
    this.priorities[i] = score
    this.heap[i] = n
  }
  private pop() {
    const n = this.heap[0]
    const end = --this.size
    const last = this.heap[end], rank = this.priorities[end]
    let i = 0
    while (2*i+1 < end) {
      let child = i*2+1
      if (child+1 < end && this.priorities[child+1] < this.priorities[child]) child++
      if (this.priorities[child] >= rank) break
      this.heap[i] = this.heap[child]
      this.priorities[i] = this.priorities[child]
      i = child
    }
    this.heap[i] = last
    this.priorities[i] = rank
    return n
  }

  private path(start: RoadPoint, end: RoadPoint, strict: boolean): PathPoint[] | null {
    const g = this.roads
    const startId = start.id, endId = end.id
    const twoWay = (i: number) => !strict || !(g.attr[i] & ONE)
    const result = [{x:end.x,z:end.z,y:end.y,edge:endId,left:0}]
    if (startId !== endId || (!twoWay(startId) && start.t > end.t)) {
      this.run++
      this.size = 0
      // Обязательная пара считается одним шагом. Так раннее прибытие
      // с одного направления не закрывает доступ с поперечной улицы.
      // В arrival оставляем −1 для старта, −2−i для пары с первым ребром i.
      const offer=(node:number,cost:number,edge:number)=>{
        const from=edge<0?startId:edge,to=g.continuation(from,node)
        if(to===undefined||endId===to||end.t===0&&node===g.a[endId]||end.t===1&&node===g.b[endId]){
          this.offer(node,cost,end,edge)
        }else{
          this.offer(g.b[to],cost+g.len[to]*weight[roadClass(g.attr[to])],end,-2-from)
        }
      }
      offer(g.b[startId],g.len[startId]*(1-start.t),-1)
      if (twoWay(startId) || start.t < .02) offer(g.a[startId],g.len[startId]*start.t,-1)
      let goal = -1
      while (this.size) {
        const node = this.pop()
        if (this.final[node] === this.run) continue
        this.final[node] = this.run
        if (node === g.a[endId] || (twoWay(endId) || end.t > .98) && node === g.b[endId]) {
          goal = node
          break
        }
        const arrived=this.arrival[node]
        const previous=arrived < -1 ? g.continuation(-2-arrived)! : arrived
        for (let k=g.offsets[node];k<g.offsets[node+1];k++) {
          const id = g.edges[k]
          const attr = g.attr[id], cat = roadClass(attr)
          if (cat >= 11 || id === previous) continue
          const next = g.other(id,node)
          const wrongWay = !g.canGo(id,node)
          if (strict && wrongWay) continue
          const penalty = previous >= 0 && g.title[previous] !== g.title[id] ? 13 : 0
          offer(next,this.costs[node] + g.len[id] * (weight[cat] + (wrongWay ? 6 : 0)) + penalty,id)
        }
      }
      if (goal < 0) return null
      for (let id = goal;;) {
        if(this.arrival[id] < -1){
          const from=-2-this.arrival[id],via=g.b[from],to=g.continuation(from)!
          result.push({x:g.x[id],z:g.z[id],y:g.levelAt(to,g.x[id],g.z[id]),edge:to,left:0})
          result.push({x:g.x[via],z:g.z[via],y:g.levelAt(from,g.x[via],g.z[via]),edge:from,left:0})
          if(startId===from)break
          id=g.a[from]
          continue
        }
        const edge = this.arrival[id]<0?startId:this.arrival[id]
        const x=g.x[id],z=g.z[id]
        result.push({x,z,y:g.levelAt(edge,x,z),edge,left:0})
        if (this.arrival[id] < 0) break
        id = g.other(edge,id)
      }
    }
    result.push({x:start.x,z:start.z,y:start.y,edge:startId,left:0})
    for (let i=1;i<result.length;i++) result[i].left = result[i-1].left + distance(result[i-1],result[i])
    return result.reverse()
  }

  private viaCourts(start:RoadPoint,end:RoadPoint,heading?:number):PathPoint[]|null {
    const local=this.roads.courts!
    const a=local.routes(start,end)
    const b=local.routes(end,start)
    const path=(p:Vec,edge:number)=>({x:p.x,z:p.z,y:0,left:0,edge,court:true})
    let best:PathPoint[]|undefined=a.direct?.map(p=>path(p,start.id))
    const measure=(line:PathPoint[])=>{
      for(let i=line.length-2;i>=0;i--)line[i].left=line[i+1].left+distance(line[i],line[i+1])
      return line[0].left
    }
    // Между рядами машин разворот занимает несколько манёвров. Хороший
    // сквозной выезд предпочтительнее. В тупике путь назад всё равно доступен.
    const turn=(line:Vec[])=>{
      if(heading===undefined||start.court===undefined||distance(start,end)<35)return 0
      const next=line.find(q=>distance(start,q)>1)
      return next&&Math.abs(angleDiff(heading,bearing(start,next)))>2.54?160:0
    }
    let score=best?measure(best)*1.6+turn(best):Infinity
    for(const strict of [true,false]){
      for(const src of a.exits)for(const dst of b.exits){
        const access=src.length+dst.length,penalty=turn(src.via)
        if(1.6*access+penalty+distance(src.gate,dst.gate)>=score)continue
        const road=this.path(src.gate,dst.gate,strict)
        if(!road||road[0].left+1.6*access+penalty>=score)continue
        const joined=[...src.via.map(p=>path(p,src.gate.id)),...road,
          ...dst.via.map(p=>path(p,dst.gate.id)).reverse()]
        best=joined.filter((p,i)=>!i||i===joined.length-1||distance(p,joined[i-1])>.05)
        score=measure(best)+.6*access+penalty
      }
      if(best)break
    }
    return best??null
  }

  navigate(from: Vec, to: Vec, heading?:number): Guidance | null {
    const g = this.roads
    const level=(p:Vec)=>'y' in p&&typeof p.y==='number'?p.y:undefined
    let start = g.stop(from,90,level(from)) ?? g.nearest(from,900,drivable)
    const end = g.stop(to,130,level(to)) ?? g.nearest(to,900,drivable)
    if (!start || !end) return null
    // У некоторых тупиков в старом срезе нет разрешённого выезда. Сначала
    // ищем по направлениям, затем допускаем только вынужденные отступления.
    const local=start.court!==undefined||end.court!==undefined
    let points=local?this.viaCourts(start,end,heading):this.path(start,end,true)??this.path(start,end,false)
    // У некоторых дворов в срезе нет связи с уличным графом.
    if(!points&&!local&&localAccess(start.id,g.attr[start.id])){
      start=g.nearest(from,900,drivable,level(from))
      if(start)points=this.path(start,end,true)??this.path(start,end,false)
    }
    if (!points||!start) return null
    markTurnarounds(points,g)
    return { points,to,index:0,nearest:start,left:points[0].left,nextTurn:Infinity,direction:0,street:'' }
  }
}

// Стрелка относится ко всей перемычке между проезжими частями улицы.
// По отдельности изгибы дуги могут быть положе порога обычного поворота.
function markTurnarounds(points:PathPoint[],roads:Roads) {
  const link=(p:PathPoint)=>!p.court && (roads.attr[p.edge]&LINK)
  for(let i=1;i<points.length-1;i++){
    if(!link(points[i]))continue
    const start=i-1
    while(i+1<points.length&&link(points[i+1]))i++
    if(!start||i+1>=points.length)continue
    const a=points[start],b=points[i],next=points[i+1]
    if(a.court||next.court||a.left-b.left>85)continue
    if(roads.title[a.edge]!==roads.title[next.edge]||!roads.name(a.edge))continue
    const approaching=bearing(points[start-1],a)
    if(Math.abs(angleDiff(approaching,bearing(b,next)))<2.43)continue
    const side=Math.sign(angleDiff(approaching,bearing(a,b)))
    for(let k=start;k<i;k++)points[k].turnaround=side
  }
}

export function followRoute(p: Vec, route: Guidance, roads: Roads) {
  const { points } = route
  let best = Infinity, idx = route.index, amount = 0
  const stop = Math.min(points.length-1,route.index+20)
  const height="y" in p&&typeof p.y==="number"?p.y:undefined
  for (let i=Math.max(0,route.index-3);i<stop;i++) {
    const a=points[i], b=points[i+1]
    const t=along(p.x,p.z,a.x,a.z,b.x-a.x,b.z-a.z)
    const d=(p.x-mix(a.x,b.x,t))**2+(p.z-mix(a.z,b.z,t))**2
    if(d>=best)continue
    const delta=height===undefined?0:height-roads.levelAt(b.edge,p.x,p.z)
    const score=d+delta*delta*3
    if (score<best) { best=score; idx=i; amount=t }
  }
  const a=points[idx],b=points[idx+1]
  route.index=idx
  route.nearest.x=mix(a.x,b.x,amount)
  route.nearest.z=mix(a.z,b.z,amount)
  route.left=mix(a.left,b.left,amount)
  route.nextTurn=route.left
  route.direction=0
  route.turnaround=false
  route.street=''
  for (let i=idx; i<points.length-1 && i<idx+45;i++) {
    const corner=points[i]
    if(corner.turnaround){
      route.turnaround=true
      route.nextTurn=Math.max(0,route.left-corner.left)
      route.direction=corner.turnaround
      route.street='Разворот'
      break
    }
    if(i===idx)continue
    // Два соседних плана дают на стыке короткий отрезок. Измеряем
    // направление по обе стороны стыка, сохраняя все точки самой линии.
    let before=i-1,after=i+1
    while(before>0&&points[before].left-corner.left<1.15)before--
    while(after<points.length-1&&corner.left-points[after].left<1.15)after++
    const prev=points[before],next=points[after]
    if(distance(prev,corner)<.35||distance(corner,next)<.35)continue
    const angle=angleDiff(bearing(prev,corner),bearing(corner,next))
    if (Math.abs(angle)>.56 && route.left-corner.left > 1) {
      route.nextTurn=route.left-corner.left
      route.direction=Math.sign(angle)
      route.street=next.court?'Дворовый проезд':roads.name(next.edge)
      break
    }
  }
  return Math.sqrt(best)
}

/** Для правостороннего движения знак сдвига задаётся порядком узлов. */
export function drivingOffset(roads: Roads, i: number, lane = 0, t = .5) {
  const one = roads.attr[i]&ONE
  const lanes = laneCount(roads.attr[i])
  const width = roads.width[i]
  if (lanes <= 1) return 0
  const count = one ? lanes : Math.floor(lanes/2)
  const p=one?roads.courts?.paint.get(i):undefined
  const span=p?width-p.inset-p.taper*t:width
  return width*.5-span*(clamp(lane,0,count-1)+.5)/lanes
}
