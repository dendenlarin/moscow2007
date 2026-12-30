import {clamp} from '../math.ts'
import {ground} from './relief.ts'
import {front,atFront,garage} from './rio.ts'

const {axis,half,start,end,left,right,back}=garage
export const garageTurn=Math.atan2(front.s,front.c)
const inv=1/(front.c**2+front.s**2)
export const alongRio=(x:number,z:number)=>((x-front.x)*front.c+(z-front.z)*front.s)*inv
export const downRio=(x:number,z:number)=>((z-front.z)*front.c-(x-front.x)*front.s)*inv
export const byGarage=(x:number,z:number)=>x>-1300&&x< -1134&&z>6604&&z<6768
export const inGarageHall=(x:number,z:number,y:number)=>y< -1.6&&byGarage(x,z)&&downRio(x,z)>=end&&garageLevel(x,z,y)!==undefined

// Под верхним асфальтом свой пол. Небольшой продольный уклон зала и
// две плавные вертикальные кривые на перегибах вместо излома под колёсами.
const bank=.022
export const lowerFloor=(v:number)=>1.28+bank*(v-end)
export function garageFloor(u:number,v:number){
  if(v>=end)return lowerFloor(v)
  const p=atFront(u,start)
  const a=ground(p.x,p.z)+.058
  const t=clamp(v-start,0,end-start),blend=4,last=end-start
  const slope=(lowerFloor(end)-a-bank*blend/2)/(last-blend)
  if(t<blend)return a+slope*t*t/(2*blend)
  if(t>last-blend)return lowerFloor(v)+(bank-slope)*(last-t)**2/(2*blend)
  return a+slope*(t-blend/2)
}

// y — превышение относительно земли. По краям закрытого зала оставляем
// запас под радиус корпуса до расчёта столкновения со стеной.
export function garageLevel(x:number,z:number,y:number){
  if(!byGarage(x,z))return
  const v=downRio(x,z),u=alongRio(x,z)
  if(v<start||v>back+2||u<left-2||u>right+2)return
  if(v<end&&Math.abs(u-axis)<half+.06||y< -1.6&&v>end-2){
    const floor=garageFloor(u,v)-ground(x,z)
    if(y< -1.6||Math.abs(y-floor)<.7)return floor
  }
}

type Wall={x:number;z:number;w:number;d:number;heading:number;u:number;v:number}
function box(u:number,v:number,w:number,d:number):Wall {
  return {...atFront(u,v),u,v,w,d,heading:garageTurn}
}
const sides=[-1,1].map(s=>box(axis+s*(half+.18),(start+end)/2,.36,end-start))
const rim=box(axis,end+.2,2*half+.72,.4)
export const supports=[57,74,91].flatMap(v=>[3,19,35,51,67].map(u=>box(u,v,.68,.68)))
export const wash=box(20,93,9.3,17.8)
const upper=[...sides,rim]
const lower=[
  ...sides,
  box(left-.2,(end+back)/2,.4,back-end),
  box(right+.2,(end+back)/2,.4,back-end),
  box((left+right)/2,back+.2,right-left,.4),
  box((left+axis-half)/2,end-.2,axis-half-left,.4),
  box((right+axis+half)/2,end-.2,right-axis-half,.4),
  ...supports,wash
]
export function garageWalls(x:number,z:number,y:number){
  if(!byGarage(x,z))return
  return y< -1.6?lower:upper
}

export function garageBlocked(x:number,z:number,y:number,r:number){
  const walls=garageWalls(x,z,y)
  if(!walls)return false
  const u=alongRio(x,z),v=downRio(x,z)
  if(y< -1.6&&garageLevel(x,z,y)===undefined)return true
  return walls.some(b=>Math.abs(u-b.u)<b.w/2+r&&Math.abs(v-b.v)<b.d/2+r)
}

// Отсекаем луч у стоек и стен, включая задний вид при выезде из зала.
// Аналитическое пересечение в осях стоянки, без raycast по треугольникам.
export function garageView(x:number,z:number,ux:number,uz:number,distance:number){
  const u=alongRio(x,z),v=downRio(x,z)
  const du=-ux*front.c-uz*front.s,dv=ux*front.s-uz*front.c
  let limit=distance
  for(const b of lower){
    const ox=b.u-u,oz=b.v-v
    const a=ox/(du||1e-8),c=oz/(dv||1e-8)
    const w=(b.w/2+.24)/Math.abs(du||1e-8),d=(b.d/2+.24)/Math.abs(dv||1e-8)
    const t=Math.max(0,a-w,c-d)
    if(t<limit&&t<=Math.min(a+w,c+d))limit=t
  }
  return limit
}
