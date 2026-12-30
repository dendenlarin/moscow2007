import {along,distance,gridKey,mix,type Vec} from '../math.ts'
import type {RoadPoint,Roads} from './roads.ts'

// Метры × 10 и номер ближайшего достижимого выезда. Выезд привязан к
// доле вдоль исходной улицы, включая односторонние улицы и длинные звенья.
export type AccessData={
  nodes:[number,number,number][]
  edges:[number,number][]
  gates:[number,number,number][]
  // Пятый элемент записи отмечает остановку у прохода к крыльцу.
  houses:[number,number,number,number,number?][]
  entries?:[number,number,number,number,number,number,number?][]
  curbs?:[number,number,number,number][]
  // В конце могут быть один или два перехода внутри звена, в сантиметрах.
  paint?:[number,number,number,number,number,number?,number?,number?,number?][]
  fills?:[number,number,number,number][]
  ramps?:[number,number,number,number,number,number,number,number][]
}
// Зебра в начале/конце — биты 1/2, стоп-линия на подъезде к ним — 4/8.
type Signal={line:number;heading:number}
export type RoadPaint={start:number;finish:number;marks:number;phase:number;inset:number;taper:number;crossing?:{at:number;next?:number;parkFrom:number;parkTo:number};forward?:Signal;backward?:Signal;fills?:{x:number;z:number;r:number}[]}
export type Driveway={side:number;at:number;slope:number;half:number;gap:number;depth:number;paired:boolean}
type Node=Vec & {links:number[];exit:number;gate?:RoadPoint}
export type Approach={gate:RoadPoint;via:Vec[];length:number}
export const driveway='Дворовый проезд'
export const yardAsphalt=.006
export const tramSlab=.076
export const rampLength=3.25
type Ramp=Vec & {ux:number;uz:number;endX:number;endZ:number;width:number;length:number}
const step=64

/** Локальная сеть не участвует в выборе полосы, трафике и сквозных
 * маршрутах. Обход затрагивает только связный двор у начала или цели. */
export class Courtyards {
  private nodes:Node[]
  private edges:[number,number][]
  private grid=new Map<number,number[]>()
  private gates:RoadPoint[]
  readonly paint=new Map<number,RoadPaint>()
  readonly ramps=new Map<number,Ramp>()
  readonly entries=new Map<number,Driveway[]>()
  readonly curbs=new Map<number,{side:number;lo:number;hi:number}[]>()
  private houses=new Map<string,Vec & {byGate:boolean}>()
  constructor(roads:Roads,data:AccessData){
    // Сантиметры. Между торцом плиты и началом спуска ещё могут идти рельсы.
    for(const [id,a,b,u,v,x,z,w] of data.ramps??[]){
      const length=Math.hypot(x-a,z-b)
      this.ramps.set(id,{x:x*.01,z:z*.01,ux:(x-a)/length,uz:(z-b)/length,
        length:length*.01,endX:u*.01,endZ:v*.01,width:w*.01})
    }
    this.nodes=data.nodes.map(([x,z,exit])=>({x:x*.1,z:z*.1,exit,links:[]}))
    this.gates=data.gates.map(([node,id,t])=>this.nodes[node].gate=roads.point(id,t))
    for(const [x,z,u,v,gate] of data.houses)this.houses.set(x+','+z,{x:u*.1,z:v*.1,byGate:!!gate})
    for(const [id,side,t,r,w,depth,paired] of data.entries??[]){
      const list=this.entries.get(id)??[],at=t*.1,slope=r*.01
      const half=w*.1*Math.hypot(1,slope)
      list.push({side,at,slope,half,gap:half+1.62,depth:depth*.1,paired:!!paired})
      this.entries.set(id,list)
    }
    // Один въезд может разрывать бордюр на двух смежных звеньях.
    for(const [id,side,lo,hi] of data.curbs??[]){
      const list=this.curbs.get(id)??[]
      list.push({side,lo:lo*.1,hi:hi*.1})
      this.curbs.set(id,list)
    }
    for(const [id,l,r,marks,phase,left=0,right=0,at,next] of data.paint??[]){
      const p:RoadPaint={start:l*.01,finish:r*.01,marks,phase:phase*.01,inset:left*.01,taper:(right-left)*.01}
      if(at){
        const len=roads.len[id],t=at*.01
        p.crossing={at:t,parkFrom:p.start,parkTo:len-p.finish}
        // Между двумя переходами на бульваре остаётся обычная разметка.
        if(next)p.crossing.next=next*.01
        // На подходе к узлу сдвигаем разметку и точку торможения вместе.
        // Отступы в метрах соответствуют scripts/markings.py.
        else if(marks&8)p.finish=Math.max(p.finish,len-t+3.04)
        else if(marks&4||t<len/2)p.start=Math.max(p.start,t+(marks&4?3.04:1.96))
      }
      this.paint.set(id,p)
    }
    for(const [id,x,z,r] of data.fills??[]){
      const p=this.paint.get(id)!
      p.fills??=[]
      p.fills.push({x:x*.1,z:z*.1,r:r*.01})
    }
    // До стоп-линии иногда несколько коротких звеньев. Водители видят
    // сигнал за 45 метров и тормозят до перехода, в том числе в сети.
    const approach=(id:number,reverse:boolean,margin:number)=>{
      let line=roads.len[id]-margin+.17
      const heading=roads.heading(id,reverse)
      for(;;){
        const p=this.paint.get(id),key=reverse?'backward':'forward'
        if(!p||p[key]&&p[key].line<=line)break
        p[key]={line,heading}
        const n=reverse?roads.b[id]:roads.a[id]
        if(line>=45||roads.degree(n)!==2)break
        const first=roads.offsets[n]
        id=roads.edges[first]===id?roads.edges[first+1]:roads.edges[first]
        reverse=roads.a[id]===n
        if(!roads.canGo(id,roads.other(id,n)))break
        line+=roads.len[id]
      }
    }
    for(const [id,p] of this.paint){
      if(p.marks&4)approach(id,true,p.start)
      if(p.marks&8)approach(id,false,p.finish)
    }
    this.edges=data.edges
    this.edges.forEach(([u,v],i)=>{
      const a=this.nodes[u],b=this.nodes[v]
      a.links.push(v)
      b.links.push(u)
      for(let x=Math.floor(Math.min(a.x,b.x)/step);x<=Math.max(a.x,b.x)/step;x++){
        for(let z=Math.floor(Math.min(a.z,b.z)/step);z<=Math.max(a.z,b.z)/step;z++){
          const key=gridKey(x,z)
          const ids=this.grid.get(key)
          if(ids)ids.push(i)
          else this.grid.set(key,[i])
        }
      }
    })
  }
  address(p:Vec){
    const stop=this.houses.get(p.x+','+p.z)
    if(!stop)return null
    const point=this.nearest(stop,.2)
    return point&&{...point,byGate:stop.byGate}
  }
  rampAt(x:number,z:number){
    for(const r of this.ramps.values()){
      const a=x-r.x,b=z-r.z
      if(Math.abs(a)>r.length+8||Math.abs(b)>r.length+8)continue
      const t=a*r.ux+b*r.uz
      if(t>=-r.length-.4&&t<=rampLength+4&&Math.abs(a*r.uz-b*r.ux)<r.width*.5+.42)return r
    }
  }
  nearest(p:Vec,radius:number):RoadPoint|null{
    let best=radius*radius,court=-1,t=0
    for(let i=Math.floor((p.x-radius)/step);i<=(p.x+radius)/step;i++){
      for(let j=Math.floor((p.z-radius)/step);j<=(p.z+radius)/step;j++){
        const list=this.grid.get(gridKey(i,j))
        if(!list)continue
        for(const k of list){
          const [u,v]=this.edges[k],a=this.nodes[u],b=this.nodes[v]
          const s=along(p.x,p.z,a.x,a.z,b.x-a.x,b.z-a.z)
          const d=(p.x-mix(a.x,b.x,s))**2+(p.z-mix(a.z,b.z,s))**2
          if(d<best){best=d;court=k;t=s}
        }
      }
    }
    if(court<0)return null
    const [u,v]=this.edges[court],a=this.nodes[u],b=this.nodes[v]
    // id и t указывают на выезд для совместимости со старой записью позиции.
    const {id,t:fraction}=this.gates[t<.5?a.exit:b.exit]
    return {id,t:fraction,court,x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),heading:Math.atan2(b.x-a.x,a.z-b.z),y:0,distance:Math.sqrt(best)}
  }

  routes(p:RoadPoint,goal:RoadPoint){
    const exits:Approach[]=[]
    let direct:Vec[]|undefined
    if(p.court===undefined)return {direct,exits:[{gate:p,via:[],length:0}]}
    const start=this.edges[p.court],end=goal.court===undefined?null:this.edges[goal.court]
    if(p.court===goal.court)direct=[p,goal]
    // Проезды двусторонние. Длина учитывается даже у коротких ответвлений.
    const known=new Map<number,{cost:number;prev:number}>()
    const queue:number[]=[]
    const relax=(id:number,cost:number,prev:number)=>{
      if((known.get(id)?.cost??Infinity)<=cost)return
      known.set(id,{cost,prev})
      queue.push(id)
    }
    for(const i of start)relax(i,distance(p,this.nodes[i]),-1)
    for(let n=0;n<queue.length;n++){
      const i=queue[n],a=this.nodes[i],cost=known.get(i)!.cost
      for(const j of a.links)relax(j,cost+distance(a,this.nodes[j]),i)
    }
    const via=(i:number):Vec[]=>{
      const points:Vec[]=[]
      for(;i>=0;i=known.get(i)!.prev)points.push(this.nodes[i])
      points.push(p)
      return points.reverse()
    }
    let inside=direct?distance(p,goal):Infinity
    for(const [i,{cost}] of known){
      const a=this.nodes[i],gate=a.gate
      if(gate)exits.push({gate,via:via(i),length:cost+distance(a,gate)})
      if(end?.includes(i)&&cost+distance(a,goal)<inside){
        inside=cost+distance(a,goal)
        direct=[...via(i),goal]
      }
    }
    // Не запускаем поиск по всей Москве для каждого примыкания вдоль улицы.
    const rank=(e:Approach)=>e.length*1.6+distance(e.gate,goal)
    exits.sort((a,b)=>rank(a)-rank(b))
    return {direct,exits:exits.slice(0,3)}
  }
}
