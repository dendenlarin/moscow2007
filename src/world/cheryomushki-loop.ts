import {PATH,type Feature} from './tiles.ts'

// Трамвайное кольцо «Черёмушки» на Большой Черёмушкинской улице.
// Пути отстоя с брусчаткой между рельсами, остальные целиком в плитах.
const parking=new Set([28169,28170,28171,28175,17725])
const through=new Set([28173,28176,28178,28348])
export function loopTrack(f:Feature):'cobbles'|'slabs'|undefined{
  if(Math.hypot(f.x+2158,f.z-7780)>75)return
  return parking.has(f.seed)?'cobbles':through.has(f.seed)?'slabs':undefined
}

export const isLoopHouse=(f:Feature)=>f.seed===40217&&f.p.length===8&&
  f.house?.street==='Большая Черёмушкинская улица'&&f.house.no==='26 к1'

/** На снимках 2005 года на стене к трамваю одни окна. Расчётные подъезды
 * переносим на дворовую стену, к проезду вдоль неё. */
export function loopDoors(layers:(Feature|undefined)[][]){
  const f=layers.flat().find(f=>f&&isLoopHouse(f))
  if(!f||f.entrances||f.estimatedDoors?.join()!=='2,118,2,353,2,588')return
  const doors=[82,258,447,623]
  f.estimatedDoors=doors.flatMap(dm=>[0,dm])
  const grounds=layers.find(l=>l.some(o=>o?.kind===PATH&&o.seed===f.seed&&o.style===4))
  if(!grounds)return
  for(const o of grounds)if(o?.kind===PATH&&o.seed===f.seed&&o.style===4)o.kind=-1
  // Ось дворового проезда за домом.
  const lane=[-2162,7714,-2200,7736,-2220,7748]
  const p=f.p,dx=p[0]-p[6],dz=p[1]-p[7],w=Math.hypot(dx,dz)
  // Начало на отмостке в 1,35 м от стены, наружу от трамвая.
  const nx=(p[6]-p[4])/Math.hypot(p[6]-p[4],p[7]-p[5]),nz=(p[7]-p[5])/Math.hypot(p[6]-p[4],p[7]-p[5])
  for(const dm of doors){
    const u=p[6]+dx*dm*.1/w+1.35*nx,v=p[7]+dz*dm*.1/w+1.35*nz
    let x=u,z=v,best=Infinity
    for(let i=2;i<lane.length;i+=2){
      const a=lane[i-2],b=lane[i-1],s=lane[i]-a,t=lane[i+1]-b
      const k=Math.max(0,Math.min(1,((u-a)*s+(v-b)*t)/(s*s+t*t))),d=Math.hypot(a+s*k-u,b+t*k-v)
      if(d<best){best=d;x=a+s*k;z=b+t*k}
    }
    grounds.push({kind:PATH,style:4,seed:f.seed,height:0,p:new Float32Array([u,v,x,z]),
      x:(u+x)/2,z:(v+z)/2,minX:Math.min(u,x),maxX:Math.max(u,x),minZ:Math.min(v,z),maxZ:Math.max(v,z)})
  }
}
