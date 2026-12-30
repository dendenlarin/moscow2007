import {gridKey,segmentDistance2,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import {PARK,type CityData} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import type {Batch} from './batch.ts'
import {clearOfRoads,type Decor} from './streets.ts'

// Артём Светлов, 13.06.2009, западный торец бульвара на Серпуховском Валу.
// https://commons.wikimedia.org/wiki/File:Moscow_tram_KM_2170_20090613_516_(4460790344).jpg
// Знак перед оградой на северной кромке южной проезжей части. Это переход
// 594711453, а не площадка у дверей трамвая и не переход на Шаболовке.
const cell=gridKey(-7,33)
const post={x:-825.6,z:4274.9}
const left={x:-828.72,z:4273.43},right={x:-823.76,z:4273.66}

function sameCorner(g:Roads,world:CityData){
  const edge=g.grid.get(cell)?.some(i=>{
    const c=g.b[i]
    return g.pointFlags[c]===2&&Math.abs(g.x[c]+822)<.1&&Math.abs(g.z[c]-4283.7)<.1&&
      g.name(i)==='улица Серпуховский Вал'&&g.x[g.a[i]]<g.x[c]
  })
  return edge&&world.owned(cell).some(f=>f.kind===PARK&&f.seed===369&&
    Math.abs(f.minX+825)<.1&&Math.abs(f.maxZ-4276.2)<.1)
}

// Синяя табличка с белым треугольником, без современной наружной рамки.
// Пиктограмма выполнена гранями, для неё нет отдельного атласа.
function crossing(b:Batch,d:Decor){
  const {x,z}=post,a=new Elevation(b,x,z,-1.48)
  b.level=ground(x,z)
  a.box(0,-.12,0,.068,2.96,.068,0x939698)
  a.box(0,2.42,.045,.71,.71,.042,0x888d90)
  a.panel(0,2.425,.068,.70,.70,0xe3e6e5)
  a.panel(0,2.439,.072,.672,.672,0x1d4e9a)
  b.triangle(a.pt(-.304,2.496,.076),a.pt(.304,2.496,.076),a.pt(0,3.051,.076),0xf5f2e7)
  const ink=0x20232b
  for(let i=-2;i<=2;i++)a.panel(i*.098,2.519,.081,.066,.029,ink)
  a.disk(-.049,2.858,.084,.037,ink,.037,8)
  const line=(x:number,y:number,u:number,v:number,w:number)=>a.beam(x,y,.104,u,v,.104,w,ink)
  line(-.024,2.812,.023,2.69,.052)
  line(-.015,2.792,-.105,2.706,.031)
  line(-.006,2.805,.091,2.77,.029)
  line(.091,2.77,.105,2.705,.028)
  line(.017,2.697,-.061,2.646,.042)
  line(-.061,2.646,-.112,2.56,.039)
  line(.022,2.692,.137,2.563,.042)
  d.obstacles.push({x,z,w:.075,d:.075,heading:-a.turn})
}

// Видимый отрезок вдоль светлого цоколя, до створа перехода. Ограду
// не продолжаем за край кадра. Поперечины повторяют уклон бульвара.
function railing(b:Batch,d:Decor){
  const dx=right.x-left.x,dz=right.z-left.z,w=Math.hypot(dx,dz)
  const x=(left.x+right.x)/2,z=(left.z+right.z)/2
  const a=new Elevation(b,x,z,Math.atan2(-dz,dx))
  b.level=null
  const metal=0x2d3034
  a.box(0,-.14,0,w,.398,.32,0xc8c3b9,0xd5d0c4)
  for(const h of [.31,1.065])a.beam(-w/2,h,0,w/2,h,0,.042,metal)
  const n=Math.round(w/.165)
  for(let i=0;i<=n;i++)a.box(w*(i/n-.5),.25,0,.031,.823,.031,metal)
  d.obstacles.push({x,z,w:w+.032,d:.32,heading:-a.turn})
}

export function tramAlmaz(b:Batch,k:number,d:Decor,g:Roads,world:CityData){
  if(k!==cell||!sameCorner(g,world))return
  const clear=(p:Vec,q:Vec,r:number)=>{
    const close=(v:Vec,pad:number)=>segmentDistance2(v.x,v.z,p.x,p.z,q.x,q.z)<(r+pad)**2
    if(d.obstacles.some(o=>close(o,.5*Math.hypot(o.w,o.d)))||
       d.props.some(v=>close(v,.7))||d.plants.some(v=>close(v,.45))||
       d.cars.some(v=>close(v,2.6)))return false
    const n=Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)*2))
    for(let i=0;i<=n;i++){
      const x=p.x+(q.x-p.x)*i/n,z=p.z+(q.z-p.z)*i/n
      if(world.onTrack(x,z,r+1)||world.onPath(x,z,r+.6)||world.blocked(x,z,r+.5)||
        !clearOfRoads(g,x,z,r+1))return false
    }
    return true
  }
  const level=b.level
  if(clear(post,post,.12))crossing(b,d)
  if(clear(left,right,.18))railing(b,d)
  b.level=level
}
