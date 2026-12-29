import {clamp,mix} from '../math.ts'
import {DATUM,ground} from './relief.ts'

// Длина вдоль Октябрьской от пересечения у метро. Положительное
// направление к Ленинградскому вокзалу. Архивная линия идёт обратно.
export const ox=-2750.986,oz=-9449.128
export const east=.66005,south=Math.sqrt(1-east*east)
export const octoberAt=(x:number,z:number)=>(x-ox)*east+(z-oz)*south
export const lowerTracks=(seed:number,x:number,z:number)=>
  seed===21268&&x> -3639.5&&x< -2237.8&&z> -10461.1&&z< -8860.2
export const upperTracks=(seed:number,x:number,z:number)=>x> -2970&&x< -2530&&
  (seed===39927||seed===18369&&z> -10105.6||seed===39928&&z< -8886.9)

// У метро в 2009 году путепровод был западнее сегодняшней пары мостов.
// Отметки головок оценены по рельефу и габариту нижнего хода. Крайние
// сечения сопрягаются с обычным одноосным представлением путей в архиве.
const profile=[
  [-2627.8,-10105.6,161.58],[-2602.5,-10027.7,163.08],[-2589.2,-9960.2,164.31],
  [-2586.1,-9867.7,165.97],[-2591.5,-9789,167.39],[-2608,-9704.6,168.94],
  [-2636.8,-9636,170.27],[-2665.6,-9567.5,171.59],[-2707.4,-9509.5,172.68],
  [-2749.2,-9451.6,172.96],[-2791.1,-9393.6,172.7],[-2832.9,-9335.6,171.53],
  [-2864.4,-9259.4,170.04],[-2895.8,-9183.1,168.55],[-2903.2,-9113.3,167.28],
  [-2910.6,-9043.4,166.01],[-2918,-8973.6,164.78],[-2915,-8886.9,163.33],
]
const tangent=(i:number)=>{
  const [x,z]=profile[i],[a,b]=profile[i+1],l=Math.hypot(a-x,b-z)
  return [(a-x)/l,(b-z)/l]
}
// На отдельном плане 2016 года старые пролёты 106514433 и 23043063
// прорисованы раздельно. На удалении от них возвращаемся к оси 2009 г.
const axis=profile.map(([x,z,y],i)=>{
  const [u,v]=tangent(Math.max(0,i-1)),[r,t]=tangent(Math.min(profile.length-2,i))
  const k=1/(1+u*r+v*t)
  const d=(x-ox)*-.585+(z-oz)*.811
  const factor=clamp((340-Math.abs(d))/274,0,1)
  const dx=4.48*factor,dz=3.41*factor
  const spacing=i>0&&i<profile.length-1?2.54+factor*1.04:0
  return {x:Math.fround(x+dx),z:Math.fround(z+dz),y:y-DATUM,nx:-(v+t)*k,nz:(u+r)*k,d,spacing}
})
export type RailFace=typeof axis[number]
const positions=new Map(profile.map(([,z],i)=>[Math.fround(z),i]))
const span=16.5
function cut(a:RailFace,b:RailFace,d:number):RailFace{
  const k=(d-a.d)/(b.d-a.d)
  return {x:mix(a.x,b.x,k),z:mix(a.z,b.z,k),y:172.96-DATUM,d,spacing:3.58,
    nx:mix(a.nx,b.nx,k),nz:mix(a.nz,b.nz,k)}
}
const parts=axis.slice(1).map((b,j)=>{
  const a=axis[j]
  const edge=a.d< -span&&b.d>=-span?-span:a.d<span&&b.d>=span?span:null
  const p=edge===null?[a,b]:[a,cut(a,b,edge),b]
  return p.slice(1).map((q,i)=>({a:p[i],b:q,open:p[i].d>=-span&&q.d<=span}))
})

export const linkAt=(z:number)=>parts[positions.get(z)??-1]
export function railY(a:RailFace,side:number){
  return a.spacing?a.y:ground(a.x+side*a.nx,a.z+side*a.nz)
}
export const shoulder=(p:RailFace)=>2.625+p.spacing
// За торговым рядом места хватает только для узкой подпорной стенки.
export const foot=(p:RailFace,s:number)=>{
  const width=clamp(8.7-Math.abs(p.d)*.015,.82,8.4)
  const limit=s>0&&p.d<0?clamp((-p.d-71)*.14+1.6,1.6,9):9
  return shoulder(p)+Math.min(width,limit,.82+Math.max(0,Math.abs(p.d)-span)*.19)
}
// Эти же боковые грани удерживают игрока и отводят камеру.
// Ширина в выемке оставляет открытыми все три пути внизу.
export const railBanks=parts.flat().filter(p=>!p.open).map(({a,b})=>{
  const side=(p:RailFace,s:number)=>[p.x+p.nx*s,p.z+p.nz*s]
  return {x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,height:Math.max(1.1,8.6-Math.abs(a.d+b.d)*.007),
    p:new Float32Array([...side(a,foot(a,1)),...side(b,foot(b,1)),...side(b,-foot(b,-1)),...side(a,-foot(a,-1))])}
})
