import type {Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {LINK,type Roads} from '../world/roads.ts'
import type {Batch,P3} from './batch.ts'

const through=(s:string)=>s==='Нахимовский проспект'||s==='площадь Иосипа Броз Тито'

// Одна нормаль в узле, в том числе у смены числа полос и на площади.
function contact(g:Roads,n:number,d:number):P3{
  let u=0,v=0
  for(let k=g.offsets[n];k<g.offsets[n+1];k++){
    const i=g.edges[k]
    if(g.attr[i]&LINK||!through(g.name(i)))continue
    u+=(g.x[g.b[i]]-g.x[g.a[i]])/g.len[i]
    v+=(g.z[g.b[i]]-g.z[g.a[i]])/g.len[i]
  }
  const r=d/(Math.hypot(u,v)||1)
  return [g.x[n]-v*r,5.96,g.z[n]+u*r]
}

// Маршрут 49, схема 03.2007. Обе стороны от Вавилова до Кржижановского.
// На востоке у Тито также trolley_wire=yes на плане 31.12.2012.
export function nakhimovsky(b:Batch,g:Roads,i:number,name:string,x:number){
  if(!through(name)||x< -4263||x>=-2640)return
  const pair=[3.2,3.8].map(d=>{
    const a=contact(g,g.a[i],d),c=contact(g,g.b[i],d)
    const m:P3=[(a[0]+c[0])/2,5.86,(a[2]+c[2])/2]
    b.beam(a,m,.032,0x454746)
    b.beam(m,c,.032,0x454746)
    return [a,m,c].map(([x,y,z]):P3=>[x,y+ground(x,z),z])
  })
  return (t:number)=>pair.map(([a,m,c]):P3=>{
    const p=t<.5?a:c,r=2*Math.abs(t-.5)
    return [m[0]+r*(p[0]-m[0]),m[1]+r*(p[1]-m[1]),m[2]+r*(p[2]-m[2])]
  })
}

// Модельное крепление только на уже отобранных фонарях, без новых опор.
export function suspension(b:Batch,p:Vec,pair:P3[]){
  const level=b.level,h=ground(p.x,p.z)
  b.level=0
  const [x,y,z]=pair[0],end:P3=[x,y+.22,z],mid:P3=[pair[1][0],y+.22,pair[1][2]]
  b.beam([p.x,h+6.17,p.z],mid,.057,0x484d50)
  b.beam(mid,end,.057,0x484d50)
  b.beam([p.x,h+6.57,p.z],end,.042,0x626264)
  for(const q of pair)b.beam(q,[q[0],y+.23,q[2]],.06,0x454746)
  b.level=level
}
