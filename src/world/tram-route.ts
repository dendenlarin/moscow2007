import {clamp,mix} from '../math.ts'
import {ground} from './relief.ts'
import {tramHeight} from './railway.ts'
import route from './line26.json' with {type:'json'}

// Положение измеряем от «Университета» до центра переднего вагона.
// В файле координаты в сантиметрах относительно нуля сцены и путь
// до остановок в дециметрах. В симуляции все расстояния в метрах.
let total=0
const line=route.path.map(([x,z],i)=>{
  if(i)total+=Math.hypot(x-route.path[i-1][0],z-route.path[i-1][1])*.01
  return {x:x*.01,z:z*.01,s:total}
})
export const tramPath:readonly {x:number;z:number}[]=line
export const loopLength=total
export const platforms=route.stops.map(([seed,s],i)=>({seed,s:s*.1,name:route.names[i]}))
export const wrapTrack=(s:number)=>s>=0&&s<total?s:(s%total+total)%total

export function onRails(s:number){
  s=wrapTrack(s)
  let lo=0,hi=line.length-1
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(line[mid].s<=s)lo=mid
    else hi=mid
  }
  const a=line[lo],b=line[hi],t=(s-a.s)/(b.s-a.s)
  const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t)
  // Между узлами пути есть переломы рельефа и свод моста. Тележка
  // опирается на головку рельса прямо под ней, в том числе над выемкой.
  return {x,z,y:ground(x,z)+tramHeight(x,z)+.1}
}

// Лимит в поворотах действует от передней до задней тележки состава.
// Перед виражом оставляем место для торможения с 45 км/ч.
const limits=new Float32Array(Math.ceil(total)).fill(12.5)
for(let i=1;i<line.length-1;i++){
  const a=line[i-1],b=line[i],c=line[i+1]
  const dot=(b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z)
  const angle=Math.acos(clamp(dot/((c.s-b.s)*(b.s-a.s)),-1,1))
  if(angle<.035)continue
  const radius=(c.s-a.s)*.5/angle
  const cap=clamp(Math.sqrt(radius*1.08),3.7,angle>.5?4.8:12.5)
  if(cap>=12.5)continue
  for(let j=Math.floor(b.s)-70;j<=b.s+26;j++){
    const n=(j+limits.length)%limits.length
    limits[n]=Math.min(limits[n],Math.sqrt(cap*cap+2.6*Math.max(0,b.s-j-8)))
  }
}
export const tramLimit=(s:number)=>limits[Math.floor(wrapTrack(s))]

export function carriage(s:number){
  const a=onRails(s-3.675),b=onRails(s+3.675)
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
  return {x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,y:(a.y+b.y)*.5,
    ux:dx/len,uz:dz/len,heading:Math.atan2(dx,-dz),pitch:Math.atan2(b.y-a.y,len)}
}
export type Carriage=ReturnType<typeof carriage>
