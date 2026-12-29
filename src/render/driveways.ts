import type {Driveway} from '../world/access.ts'
import {randomSequence} from '../math.ts'
import {ASPHALT,GRAIN,type Batch,type P3} from './batch.ts'
import {projected} from './surface.ts'

type Place=(t:number,d:number,y:number)=>P3

/** Проезд пересекает тротуар по направлению оси двора. Расширение
 * у края дороги оставляет место задним колёсам при повороте. */
export function driveway(b:Batch,point:Place,entry:Driveway,kerb:number,pavement:number){
  const {side,at,slope,half,gap}=entry
  const depth=Math.min(pavement-kerb,entry.depth||Infinity)
  const atEdge=(r:number,w:number,y:number)=>point(at+r*slope+w,side*(kerb+r),y)
  const corner=Math.min(1.86,depth+.2)
  const sections=[
    [-.54,gap,.088],[.04,gap,.087],[corner*.18,half+.82,.084],
    [corner*.53,half+.26,.079],[corner,half,.076],[depth+.45,half,.071]
  ]
  for(let i=1;i<sections.length;i++){
    const [r,w,h]=sections[i-1],[t,v,y]=sections[i]
    if(t-r<.01)continue
    projected(b,atEdge(r,-side*w,h),atEdge(t,-side*v,y),
      atEdge(t,side*v,y),atEdge(r,side*w,h),0xebe6dc,ASPHALT,12)
    if(i===1||entry.paired)continue
    // Пониженный камень на скруглении постепенно сходит к уровню двора.
    for(const s of [-1,1]){
      const a=atEdge(r,s*(w+.07),i===2?.126:.107)
      const c=atEdge(t,s*(v+.07),i===sections.length-1?.026:.107)
      b.beam(a,c,.132,0xb6b0a2)
    }
  }
}

/** Редкие следы подземных работ и люки, без объектов физики и отдельных материалов. */
export function laneRepair(b:Batch,seed:number,x:number,z:number,bx:number,bz:number,y:number,width:number){
  const length=Math.hypot(bx-x,bz-z)
  if(length<13||seed%5===1)return
  const u=(bx-x)/length,v=(bz-z)/length
  const rnd=randomSequence(seed*113+7907)
  const t=4+rnd()*(length-8),d=width*(rnd()-.5)*.49
  const a=x+t*u-d*v,c=z+t*v+d*u
  const point=(k:number,r:number,h:number):P3=>[a+k*u-r*v,y+h,c+k*v+r*u]
  if(seed%7===0){
    b.disk(a,y+.007,c,.44,0x8b877c,GRAIN,3,14)
    b.disk(a,y+.012,c,.361,0x3e403d,GRAIN,2,14)
    for(let i=-2;i<=2;i++){
      const s=i*.105,w=.254-Math.abs(s)*.36
      b.quad(point(-w,s-.015,.017),point(-w,s+.015,.017),point(w,s+.015,.017),point(w,s-.015,.017),0x686661,GRAIN)
    }
  }else{
    const w=.31+rnd()*.51,k=.33+rnd()*1.84
    projected(b,point(-k-.08,-w,.007),point(-k,w,.007),
      point(k,w-.057,.007),point(k-.09,-w+.036,.007),seed%3===0?0xc2bdb4:0xd9d3c8,ASPHALT,8.5)
  }
}
