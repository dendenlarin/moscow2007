import {area,segmentDistance2} from '../math.ts'
import {inFeature} from '../world/houses.ts'
import {ground} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import {HOUSE,LOT,PITCH,WALL,WATER,type CityData,type Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import type {Batch} from './batch.ts'
import {clearOfRoads,type Decor} from './streets.ts'

// Габариты снарядов в метрах. Вторая половина ряда добавляется на просторных площадках.
const sizes={bar:[2.68,.17],dip:[2.08,.76],walk:[1.36,1],press:[2.5,.84],ladder:[2.68,.17],short:[1.5,.17]}
const order=['bar','dip','walk','press','ladder','walk','dip','bar'] as const

/** Только инвентарь на уже покрытом контуре PITCH. */
export function fitness(b:Batch,d:Decor,g:Roads,world:CityData,f:Feature){
  const {p,seed}=f,small=Math.abs(area(p))<55
  if(f.kind!==PITCH||p.length<6)return
  let longest=0,turn=0
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const dx=p[i]-p[j],dz=p[i+1]-p[j+1],len=Math.hypot(dx,dz)
    if(len>longest){longest=len;turn=Math.atan2(-dz,dx)}
  }
  const axes=new Elevation(b,f.x,f.z,turn),c=Math.cos(turn),s=Math.sin(turn)
  let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity
  for(let i=0;i<p.length;i+=2){
    const x=p[i]-f.x,z=p[i+1]-f.z,u=x*c-z*s,v=x*s+z*c
    left=Math.min(left,u);right=Math.max(right,u)
    back=Math.min(back,v);front=Math.max(front,v)
  }
  const clear=(x:number,z:number,r:number)=>{
    const near=(q:Float32Array,pad=r,loop=true)=>{
      for(let i=loop?0:2,j=loop?q.length-2:0;i<q.length;j=i,i+=2)
        if(segmentDistance2(x,z,q[j],q[j+1],q[i],q[i+1])<pad*pad)return true
      return false
    }
    if(!inFeature(f,x,z)||near(p)||f.holes?.some(h=>near(h)))return false
    if(world.blocked(x,z,r)||world.onPaving(x,z,r)||world.onTrack(x,z,r)||!clearOfRoads(g,x,z,r))return false
    for(const o of world.at(x,z)){
      if(x<o.minX-r-2.55||x>o.maxX+r+2.55||z<o.minZ-r-2.55||z>o.maxZ+r+2.55)continue
      if(o.kind===WALL&&near(o.p,r+2.55,false))return false
      if((o.kind===HOUSE||o.kind===WATER||o.kind===LOT)&&near(o.p))return false
    }
    for(const o of d.obstacles){
      const dx=x-o.x,dz=z-o.z,cs=Math.cos(o.heading),sn=Math.sin(o.heading)
      if(Math.abs(dx*cs+dz*sn)<o.w/2+r&&Math.abs(dz*cs-dx*sn)<o.d/2+r)return false
    }
    return true
  }
  const cols=small?1:Math.max(1,Math.min(4,Math.floor((right-left)/4.7)))
  const rows=small?1:Math.max(1,Math.min(3,Math.floor((front-back)/4.5)))
  const du=(right-left)/cols,dv=(front-back)/rows,old=b.level
  const iron=seed%2?0x176878:0x335d91,paint=seed%3?0xf5b632:0xeb7037,rubber=0x323d46
  let n=0
  for(const row of rows===3?[0,2,1]:rows===2?[0,1]:[0])for(let i=0;i<cols&&n<order.length;i++){
    const kind=small?'short':order[n],[w,depth]=sizes[kind]
    const u=left+du*(i+.5),v=back+dv*(row+.5),span=w/2-.085
    // Три перекрывающихся круга оставляют проход даже вдоль вогнутого края.
    const a=[0,-.28,.28].map(k=>axes.at(u,v+k*dv)).find(site=>[-span,0,span].every(t=>{
      const [x,,z]=site.pt(t,0,0)
      return clear(x,z,small?.82:.9+depth/2)&&Math.abs(ground(x,z)-ground(site.x,site.z))<.2
    }))
    if(!a)continue
    const base=ground(a.x,a.z)
    b.level=base
    // Перекладины горизонтальны, у каждой стойки своя отметка заглубления.
    const post=(u:number,v:number,h:number,width=.114)=>{
      const [x,,z]=a.pt(u,0,v),y=ground(x,z)-base-.18
      a.box(u,y,v,width,h-y,width,iron,rubber)
      if(width>.1)a.box(u,y,v,width+.05,.28,width+.05,rubber)
    }
    if(kind==='dip'){
      for(const z of [-.32,.32]){
        for(const x of [-.78,.78])post(x,z,1.19,.09)
        a.box(0,1.17,z,2.08,.072,.072,paint)
      }
    }else if(kind==='walk'){
      for(const k of [-1,1]){
        const x=k*.55
        post(x,0,1.16)
        a.box(x,.92,0,.26,.18,.18,rubber)
        a.beam(x,1.1,0,x,1.25,-.44,.07,iron)
        a.beam(k*.46,1,0,k*.46,.2,k*.2,.084,paint)
        a.box(k*.29,.16,k*.2,.41,.09,.46,paint,rubber)
      }
      a.box(0,1.21,-.44,1.22,.08,.08,paint)
      for(const x of [-.32,.32])a.box(x,1.203,-.44,.25,.094,.094,rubber)
    }else if(kind==='press'){
      post(0,0,1.48,.18)
      a.box(0,1.27,0,.37,.18,.32,rubber)
      for(const k of [-1,1]){
        a.beam(k*.12,1.36,0,k*.94,.48,0,.116,paint)
        a.box(k*.94,.43,0,.54,.092,.52,iron,rubber)
        a.box(k*1.17,.49,0,.104,.48,.44,rubber,paint)
        a.box(k*.16,.28,0,.16,.29,.51,paint,rubber)
        a.box(k*1.04,.37,0,.074,.075,.84,rubber)
      }
    }else{
      post(-span,0,2.48)
      post(span,0,small?2.48:2.02)
      if(!small)post(0,0,2.48)
      a.beam(-span,2.34,0,small?span:0,2.34,0,.056,paint)
      if(!small)a.beam(0,1.89,0,span,1.89,0,.056,paint)
      if(kind==='ladder')for(let j=1;j<=7;j++)a.beam(0,j*.235,0,span,j*.235,0,.047,paint)
    }
    d.obstacles.push({x:a.x,z:a.z,w,d:depth,heading:-turn})
    n++
  }
  b.level=old
}
