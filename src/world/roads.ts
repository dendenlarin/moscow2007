import {Courtyards,type AccessData} from './access.ts'
import {academicCuts} from './academic.ts'
import {garageMouth} from './rio.ts'
import {dubrovkaAxes} from './dubrovka-streets.ts'
import type {Relief} from './relief.ts'
import { along, gridKey, mix, type Vec } from '../math.ts'

export const CELL = 128
export const ONE = 256, BRIDGE = 512, TUNNEL = 1024, LINK = 2048, ROUND = 4096,
  QUIET = 8192, TRAM = 16384, PAVED = 32768
export const TECHNICAL = 12
export const roadClass = (attr: number) => attr & 15
export const laneCount = (attr: number) => ((attr >>> 4) & 15)||1
export function roadWidth(attr: number) {
  const lanes = laneCount(attr), kind = roadClass(attr)
  if (kind === 8) return !(attr&240) ? 3.6 : lanes === 1 ? 4.5 : 6.5
  if (kind >= 10) return kind === 10 ? 3.8 : 6.5
  const w = kind < 2 ? 3.75 : kind < 4 ? 3.5 : 3.17
  return lanes === 1 ? (attr & LINK ? 5.2 : 4.8) : lanes * w + .7
}

// 1-я Дубровская и площадь Крестьянская Застава, узел OSM 252848021 v9
// от 07.08.2009. При угле около 61° кромки сходятся в 12,5 м от узла.
// Игровой отступ стоп-линии оставляет 15,5 м до центра каждой зебры.
export function dubrovskayaStop(g:Roads,id:number){
  if(id!==184228&&id!==192824)return 0
  const n=g.b[id]
  return n===178875&&g.a[id]===(id===184228?178874:186854)&&g.pointFlags[n]===1&&
    g.attr[id]===67&&Math.hypot(g.x[n]-3095.8,g.z[n]-2018.3)<.03?18.1:0
}

export type RoadPoint = Vec & { id: number; t: number; distance: number; y: number; heading: number; court?:number }
export interface RoadMeta {
  version: number
  nodes: number
  edges: number
  ways: number
  names: string[]
  bounds: number[]
  km: Record<string,number>
}

export type Filter = (segment: number, attr: number) => boolean
export const drivable: Filter = (_, f) => roadClass(f) <= 9 && !(f & QUIET)
export const localAccess: Filter = (_, f) => roadClass(f)===7||roadClass(f)===8
export const avenue: Filter = (_, f) => roadClass(f) <= 4 && !(f & (QUIET | LINK | TUNNEL))

/** Массивы вместо сотен тысяч отдельных объектов на каждой платформе. */
export class Roads {
  meta: RoadMeta
  x: Float32Array
  z: Float32Array
  y: Float32Array
  private deck?:Float32Array
  private model?:Relief
  private approaches=new Set<number>()
  pointFlags: Uint8Array
  a: Uint32Array
  b: Uint32Array
  attr: Uint16Array
  title: Uint16Array
  len: Float32Array
  width: Float32Array
  // Смежность включает входящие рёбра. Направление движения проверяется в canGo.
  offsets: Uint32Array
  edges: Uint32Array
  grid = new Map<number, number[]>()

  private readonly straightOnly=new Map<number,number>()
  readonly courts?:Courtyards
  constructor(bytes: Uint8Array,access?:AccessData) {
    const raw = bytes.buffer
    const off = bytes.byteOffset
    const header = new DataView(raw,off).getUint32(0,true)
    this.meta = JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+header)))
    const { nodes: n, edges: m, version } = this.meta
    const start = off + 4 + header
    const linksAt = start + n*10 + (n%2)*2
    if (version !== 1 || linksAt - off + m*12 !== bytes.length) throw Error('Несовместимая версия карты')
    const ll = new Int32Array(raw,start,2*n)
    const flags = new Uint8Array(raw,start+8*n,2*n)
    const links = new Uint32Array(raw,linksAt,3*m)
    const x = this.x = new Float32Array(n), z = this.z = new Float32Array(n)
    this.y = new Float32Array(n)
    this.pointFlags = new Uint8Array(n)
    for (let i=0; i<n; i++) {
      x[i] = ll[2*i] * .1
      z[i] = ll[2*i+1] * .1
      this.pointFlags[i] = flags[2*i]
      this.y[i] = flags[2*i+1] * .1
    }
    const a = this.a = new Uint32Array(m), b = this.b = new Uint32Array(m)
    const attr = this.attr = new Uint16Array(m)
    const title = this.title = new Uint16Array(m)
    const len = this.len = new Float32Array(m)
    const width = this.width = new Float32Array(m)
    const krutitsky=dubrovkaAxes(x,z,links)
    const offsets = this.offsets = new Uint32Array(n+1)
    for (let i=0; i<m; i++) {
      const u = a[i] = links[3*i], v = b[i] = links[3*i+1]
      attr[i] = links[3*i+2] >>> 16
      title[i] = links[3*i+2] & 65535
      width[i] = roadWidth(attr[i])
      const dx = x[u]-x[v], dz = z[u]-z[v]
      len[i] = Math.sqrt(dx*dx+dz*dz)
      if(roadClass(attr[i])===TECHNICAL)continue
      offsets[u+1]++
      offsets[v+1]++
      const k = gridKey(Math.floor((x[u]+x[v])/(CELL*2)),Math.floor((z[u]+z[v])/(CELL*2)))
      const list = this.grid.get(k)
      if (list) list.push(i)
      else this.grid.set(k,[i])
    }
    // У угла 2А от оси остаётся 3,08 м. Две полосы по 2,4 м и 0,68 м
    // до стены. Это игровой габарит, ширина на плане не указана.
    if(krutitsky)width.fill(4.8,146847,146851)
    for (let i=0; i<n; i++) offsets[i+1] += offsets[i]
    const positions = offsets.slice()
    this.edges = new Uint32Array(offsets[n])
    for (let i=0; i<m; i++) {
      if(roadClass(attr[i])===TECHNICAL)continue
      this.edges[positions[a[i]]++] = i
      this.edges[positions[b[i]]++] = i
    }
    // Только конкретный односторонний подход. Другие въезды в этот узел
    // сохраняют свои повороты. На конце строки указан номер отношения OSM.
    const straight=(from:number,to:number,across:number,left:number,cx:number,cz:number)=>{
      const via=b[from]
      if(via===a[to]&&via===b[across]&&via===a[left]&&attr[from]&ONE&&attr[to]&ONE&&
        title[from]===title[to]&&Math.hypot(x[via]-cx,z[via]-cz)<.1)this.straightOnly.set(from,to)
    }
    straight(279158,279159,279269,278838,-3570.6,8007.6) // 349434, площадь Иосипа Броз Тито
    straight(279419,279406,280901,278917,-3054.2,8343.8) // 368271, Нахимовский проспект
    straight(44008,195431,255917,255918,2744.8,3605.8) // 194646, Велозаводская
    straight(255917,255918,44008,195431,2744.8,3605.8) // 350239, Восточная
    if(access)this.courts=new Courtyards(this,access)
  }

  /** Профиль моста задаётся отметками на обоих концах каждого
   * звена. Поверхность под ним сохраняет непрерывный рельеф. */
  applyRelief(model:Relief){
    const deck=this.deck=new Float32Array(this.x.length)
    this.model=model
    this.approaches.clear()
    this.y.fill(0)
    for(const [id,cm] of model.meta.levels){
      if(id<0||id>=this.y.length||Math.abs(cm)>8000)throw Error('Несовместимые уровни дорог')
      this.y[id]=cm*.01
    }
    for(const node of model.meta.abutments??[])this.y[node]=.01
    model.cuts.byCell.clear()
    model.cuts.add(garageMouth())
    for(const ring of academicCuts)model.cuts.add(ring,true)
    for(let i=0;i<this.a.length;i++){
      const a=this.a[i],b=this.b[i]
      if(!this.raised(i))continue
      // Только здесь передняя и задняя оси могут оказаться по разные
      // стороны стыка с грунтом. Остальной город обходится без поиска.
      for(const n of [a,b])if(Math.abs(this.y[n])<.035){
        const r=9+this.width[i]/2
        for(let x=Math.floor((this.x[n]-r)/32);x<=(this.x[n]+r)/32;x++)
          for(let z=Math.floor((this.z[n]-r)/32);z<=(this.z[n]+r)/32;z++)this.approaches.add(gridKey(x,z))
      }
      deck[a]=model.surface(this.x[a],this.z[a])+this.y[a]
      deck[b]=model.surface(this.x[b],this.z[b])+this.y[b]
      model.cuts.register(this,i)
    }
  }
  atApproach(x:number,z:number){return this.approaches.has(gridKey(Math.floor(x/32),Math.floor(z/32)))}
  raised(id:number){return roadClass(this.attr[id])!==TECHNICAL&&!!(this.y[this.a[id]]||this.y[this.b[id]])}
  below(id:number){return this.y[this.a[id]]<0||this.y[this.b[id]]<0}
  private transition(a:number,b:number,t:number){
    return mix(Math.min(1,Math.abs(this.y[a])),Math.min(1,Math.abs(this.y[b])),t)
  }
  level(id:number,t:number,x:number,z:number){
    const a=this.a[id],b=this.b[id],rise=mix(this.y[a],this.y[b],t)
    if(!this.deck||!this.model||!rise&&!this.raised(id))return rise
    const absolute=mix(this.deck[a],this.deck[b],t)
    const surface=this.model.surface(x,z)
    // Вдоль оси идём строго по рассчитанному профилю. На въезде
    // постепенно убираем только поперечный уклон прилегающей земли.
    const blend=this.transition(a,b,t)
    const cross=blend<1?surface-this.model.surface(mix(this.x[a],this.x[b],t),mix(this.z[a],this.z[b],t)):0
    const result=absolute-surface+cross*(1-blend)
    // На подходе верхняя дорога не проваливается в край выемки.
    const bed=this.model.bed(x,z)
    return rise>=0?Math.max(0,result)+bed:Math.min(0,result+bed)
  }
  /** Превышение известного звена маршрута в точке полосы.
   * У путепровода меняется и земля под пролётом, и само полотно. */
  levelAt(id:number,x:number,z:number){
    if(!this.raised(id))return 0
    const a=this.a[id],b=this.b[id]
    const t=along(x,z,this.x[a],this.z[a],this.x[b]-this.x[a],this.z[b]-this.z[a])
    return this.level(id,t,x,z)
  }
  /** На коротких подъездах колёса могут пересекать край настила у
   * любого конца звена. Поперёк боковой улицы сводим край к земле. */
  junctionHeight(p:RoadPoint,x:number,z:number){
    if(this.raised(p.id)||!this.atApproach(x,z))return 0
    let height=0
    for(let end=0;end<2;end++){
      const node=end?this.b[p.id]:this.a[p.id]
      if(this.y[node]||this.degree(node)<3||(this.x[node]-x)**2+(this.z[node]-z)**2>13**2)continue
      for(let k=this.offsets[node];k<this.offsets[node+1];k++){
        const i=this.edges[k]
        if(this.y[this.other(i,node)]<=0||!this.raised(i))continue
        const a=this.a[i],b=this.b[i],dx=this.x[b]-this.x[a],dz=this.z[b]-this.z[a]
        const t=along(x,z,this.x[a],this.z[a],dx,dz)
        const d=Math.hypot(x-this.x[a]-t*dx,z-this.z[a]-t*dz)
        const blend=Math.min(1,.5+(this.width[i]*.5-d)/2.8)
        if(blend>0)height=Math.max(height,this.level(i,t,x,z)*blend)
      }
    }
    return height
  }
  deckGrade(p:RoadPoint,ux:number,uz:number,incline:number){
    if(!this.raised(p.id))return incline
    const a=this.a[p.id],b=this.b[p.id]
    const len=this.len[p.id],u=(this.x[b]-this.x[a])/len,v=(this.z[b]-this.z[a])/len
    const projection=(u*ux+v*uz)/len
    if(!this.deck||!this.model)return incline+projection*(this.y[b]-this.y[a])
    const slope=projection*(this.deck[b]-this.deck[a])
    const side=(u*uz-v*ux)*(1-this.transition(a,b,p.t))
    if(Math.abs(side)<.001)return slope
    const cross=this.model.surface(p.x-v*1.5,p.z+u*1.5)-this.model.surface(p.x+v*1.5,p.z-u*1.5)
    return slope+side*cross/3
  }
  name(id: number) { return this.meta.names[this.title[id]] ?? '' }
  degree(n: number) { return this.offsets[n+1] - this.offsets[n] }
  other(i: number, n: number) { return this.a[i] === n ? this.b[i] : this.a[i] }
  continuation(previous:number,node=this.b[previous]){
    if(node===this.b[previous])return this.straightOnly.get(previous)
  }
  canGo(i:number,from:number,previous?:number){
    if(this.a[i]!==from&&(this.attr[i]&ONE))return false
    const to=previous===undefined?undefined:this.continuation(previous,from)
    return to===undefined||to===i
  }
  heading(i: number, reverse = false) {
    const a = this.a[i], b = this.b[i]
    return Math.atan2(this.x[b]-this.x[a],this.z[a]-this.z[b]) + (reverse ? Math.PI : 0)
  }

  point(id: number, t: number, offset = 0): RoadPoint {
    const a = this.a[id], b = this.b[id], heading = this.heading(id)
    const x=mix(this.x[a],this.x[b],t)+offset*Math.cos(heading)
    const z=mix(this.z[a],this.z[b],t)+offset*Math.sin(heading)
    return {id,t,distance:0,heading,x,z,y:this.level(id,t,x,z)}
  }

  /** Длина ребра до 54 м. В сетке один индекс на середине, без дублей. */
  nearby(x: number,z: number,r: number, visit: (id: number) => void) {
    const minX = Math.floor((x-r-28)/CELL), maxX = Math.floor((x+r+28)/CELL)
    const minZ = Math.floor((z-r-28)/CELL), maxZ = Math.floor((z+r+28)/CELL)
    for (let i=minX;i<=maxX;i++) for (let j=minZ;j<=maxZ;j++) {
      const list = this.grid.get(gridKey(i,j))
      if (list) for (let k=0;k<list.length;k++) visit(list[k])
    }
  }

  nearest(p: Vec, radius=65, filter?: Filter, level?: number): RoadPoint | null {
    const {x,z} = p
    let best = radius*radius, id = -1, t = 0, realD = 0, height=0
    this.nearby(x,z,radius, i => {
      if (filter && !filter(i,this.attr[i])) return
      const a = this.a[i], b = this.b[i]
      const dx = this.x[b]-this.x[a], dz = this.z[b]-this.z[a]
      const u = along(x,z,this.x[a],this.z[a],dx,dz)
      const d = (x-this.x[a]-u*dx)**2 + (z-this.z[a]-u*dz)**2
      if(d>=best)return
      const y=level===undefined?0:this.level(i,u,x,z)
      const penalty = level === undefined ? 0 : (y-level)**2 * 3
      if (d+penalty < best) {
        best = d + penalty
        id = i
        t = u
        realD = d
        height=y
      }
    })
    if (id < 0) return null
    const a=this.a[id],b=this.b[id],px=mix(this.x[a],this.x[b],t),pz=mix(this.z[a],this.z[b],t)
    return {id,t,distance:Math.sqrt(realD),heading:this.heading(id),x:px,z:pz,
      y:level===undefined?this.level(id,t,px,pz):height}
  }

  /** К входу в метро ведут и тихие проезды. Например, на Ленинском
   * ближайшая магистраль проходит на восемь метров ниже в тоннеле. */
  byStop(p:Vec,metro=false){
    return this.nearest(p,170,(i,f)=>(drivable(i,f)||metro&&localAccess(i,f))&&!(f&TUNNEL)&&!this.raised(i),0)
  }

  /** На дворовой дороге можно припарковаться и назначить встречу.
   * Учитываем её только при точном попадании, сохраняя выбор соседних улиц. */
  stop(p:Vec,radius:number,level?:number) {
    const near=this.nearest(p,Math.min(radius,3.3),(i,f)=>drivable(i,f)||localAccess(i,f),level)
    if(near&&near.distance<=this.width[near.id]*.5)return near
    if(level===undefined||Math.abs(level)<1.1){
      const lane=this.courts?.nearest(p,Math.min(radius,2.4))
      if(lane)return lane
    }
    return this.nearest(p,radius,drivable,level)
  }

  place(near: Vec, street = '', radius=1000): RoadPoint {
    const pt = (street && this.nearest(near,radius, i => this.name(i) === street)) ||
      this.nearest(near,Math.min(200,radius),avenue) || this.nearest(near,radius,drivable)
    if (!pt) throw Error('Для точки не нашлось проезжей улицы')
    const id = pt.id
    return this.point(id,pt.t, this.attr[id]&ONE ? 0 : this.width[id]*.24)
  }
}
