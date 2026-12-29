import {distance,mix,type Vec} from '../math.ts'
import {foundation} from './landmarks.ts'

// Точки даны в той же касательной плоскости WGS-84, что и архив дорог.
// По центру следуем линии OSM 22566944 из среза 30.12.2009.
// Третий столбец — оценка высоты боевого хода по участкам стены.
const line=[
  [-391.1,211.2,8.5],[-465.5,109.5,10.5],[-410.4,-39,12.25],[-340.6,-226.9,13],
  [-215.9,-568.1,14.4],[-137.1,-484.7,11],[99.5,-269.2,10.5],[148.9,-126,10.5],
  [184.5,-18.4,11.3],[201.7,31.2,8.75],[132.4,35,7.6],[28.3,45.2,7.5],
  [-15.3,53.6,7.5],[-57.7,56.6,7.45],[-126.5,73.2,7.21],[-188.6,81.6,7.75],
  [-256.4,117.6,8.1],[-296,146.9,8.4],[-391.1,211.2,8.5]
]
export const wallSeed=22566944%65536
type Frame=Vec&{rotation:number}
type Foot=Frame&{width:number;depth:number;height:number;arch:number}
export type Tower=Foot&{id:string;name:string;star:boolean}
function tower(id:string,name:string,x:number,z:number,rotation:number,width:number,depth:number,height:number,arch=0,star=false):Tower{
  return {id,name:name+' башня',x,z,rotation,width,depth,height,arch,star}
}
// Начало местной системы — ось основного объёма, а не всего контура
// вместе с выступающими воротами. Поворот задан наружу от стены.
export const bastions=[
  tower('water','Водовзводная',-394,210,.24,12.6,12.6,61.25,0,true),
  tower('pine','Боровицкая',-463.9,120.4,-1.05,13.7,14.6,54.05,0,true),
  tower('arms','Оружейная',-451,61.4,-1.87,10.4,9.3,32.65),
  tower('command','Комендантская',-402.8,-68.3,-1.95,10.18,8.93,41.25),
  tower('trinity','Троицкая',-336.2,-252.1,-1.82,20.18,20.9,80,2.86,true),
  tower('kutafya','Кутафья',-453.5,-281.9,-1.82,15.34,22.94,13.5,3),
  tower('middle','Средняя Арсенальная',-276.8,-414.1,-1.922,13.62,10.2,38.5),
  tower('arsenal','Угловая Арсенальная',-218,-572.3,-2.62,17.1,17.1,60.2),
  tower('nikolskaya','Никольская',-136.1,-490,2.357,15.24,15.6,70.4,2.49,true),
  tower('senate','Сенатская',-26.9,-389.6,2.4,9.89,8.42,34),
  tower('spasskaya','Спасская',85.25,-279.75,2.398,16.3,16.3,71,2.68,true),
  tower('royal','Царская',104.8,-253.8,1.91,4.85,4.09,16),
  tower('alarm','Набатная',122,-206.3,1.88,9.84,8.7,38),
  tower('constantine','Константино-Еленинская',150.5,-133.9,1.964,16,14.65,36.8),
  tower('beklemishev','Беклемишевская',202.6,29.4,.84,10.2,10.2,46.2),
  tower('peter','Петровская',133.6,36.4,.058,12.05,10.86,27.15),
  tower('second','Вторая Безымянная',26,47,.095,10.3,9.25,30.2),
  tower('first','Первая Безымянная',-63.7,59,.233,12.31,11.47,34.15),
  tower('secret','Тайницкая',-131.8,74.9,.228,20.39,16.4,38.4),
  tower('annunciation','Благовещенская',-298.1,149.85,.589,11.3,9.55,32.4),
]
export const byTower=Object.fromEntries(bastions.map(v=>[v.id,v]))
export const riverGates={x:-465.5,z:109.5,rotation:-1.64,width:11.85,depth:13.6,height:13.5,arch:2.86}
export const resurrection={x:-122.45,z:-629.4,rotation:-2.444}
export const memorial={x:-6,z:-415,rotation:2.4116}
export const tribunes=[
  {x:-60.5,z:-456.7,rotation:2.4326},{x:43.6,z:-367.4,rotation:2.4286}
]
export const bridgeHead=byTower.kutafya
export const bridgeLength=distance(bridgeHead,byTower.trinity)
export const spanAxis={x:-Math.sin(bridgeHead.rotation),z:-Math.cos(bridgeHead.rotation)}
export const bridgeMid={x:bridgeHead.x+spanAxis.x*bridgeLength*.5,z:bridgeHead.z+spanAxis.z*bridgeLength*.5}
export const arches=[[39,49],[52,62],[65,75],[78,88]]
export function spanHeight(s:number,rise:number,middle:number){
  // Просвет центральной аллеи отсчитываем от поверхности сада.
  // Пять метров до верха настила — оценка для игровой модели.
  const u=Math.max(0,Math.min(1,s/bridgeLength))
  const camber=Math.max(0,5+middle-rise*.5)
  return rise*u+camber*Math.sin(Math.PI*u)**2
}
export function acrossGarden(x:number,z:number){
  if(x < -464||x > -327||z < -294||z > -239)return
  const dx=x-bridgeHead.x,dz=z-bridgeHead.z
  const s=spanAxis.x*dx+spanAxis.z*dz,side=spanAxis.z*dx-spanAxis.x*dz
  if(s<0||s>bridgeLength||Math.abs(side)>5.75)return
  return {s,side}
}
export const outerGates:Record<string,[number,number,number,number]>={
  spasskaya:[10.4,8.35,12.4,2.48],
  trinity:[15.9,12.38,20.35,2.84],
  nikolskaya:[12.59,11.65,13.81,2.48],
}

const base:(ReturnType<typeof foundation>&{underpass?:boolean})[]=[]
function feet(v:Foot,at=0){
  const w=v.width/2
  if(v.arch){
    for(const i of [-1,1])base.push(foundation(v,i*(v.arch+w)/2,at,w-v.arch,v.depth,v.height))
  }else base.push(foundation(v,0,at,v.width,v.depth,v.height))
}
for(const v of bastions){
  if(v.id==='royal')continue // беседка стоит на верхней площадке прясла
  if(['water','arsenal','beklemishev'].includes(v.id)){
    const p=new Float32Array(32)
    for(let i=0;i<16;i++){
      p[2*i]=v.x+Math.sin(i*Math.PI/8)*v.width*.5
      p[2*i+1]=v.z+Math.cos(i*Math.PI/8)*v.width*.5
    }
    base.push({x:v.x,z:v.z,p,height:v.height})
  }else feet(v)
  const extension=outerGates[v.id]
  if(extension){
    const [width,depth,height,arch]=extension
    feet({...v,width,depth,height,arch},(v.depth+depth)/2-.08)
  }
}
feet(riverGates)
let previous=11.4
for(const [lo,hi] of [...arches,[98,98]]){
  base.push({...foundation(bridgeHead,0,-(lo+previous)*.5,10.4,lo-previous,4.7),underpass:true})
  previous=hi
}
for(const i of [-1,1])base.push(foundation(resurrection,12.92*i,0,8.02,11.55,17))
base.push(foundation(resurrection,0,0,6.12,11.55,17),foundation(resurrection,0,8.47,5.63,5.42,10))
for(const v of tribunes)base.push(foundation(v,0,0,81.79,14.22,3.8))
base.push(foundation(memorial,0,0,37.7,28.6,6),foundation(memorial,0,8.7,20.2,11.7,12))

// Расстояния вдоль ломаной. Окно только под сводом проездной башни.
// Боковые части кладки входят в устои на 1–3 м, не доходя до проёма.
const openings=[[119.6,132.16],[501.54,515.2],[953.74,965.38],[1259.43,1270.32]]
export type WallPoint=Vec&{height:number;s:number}
export type WallRun=Frame&{points:WallPoint[];length:number}
export const curtain:WallRun[]=[]
export let wallLength=0
for(let i=1;i<line.length;i++){
  const [x,z,height]=line[i-1],[u,v,h]=line[i]
  const len=Math.hypot(u-x,v-z)
  const start=wallLength,end=start+len
  const rotation=-Math.atan2(v-z,u-x)
  const sample=(s:number):WallPoint=>{
    const t=(s-start)/len
    return {s,x:mix(x,u,t),z:mix(z,v,t),height:mix(height,h,t)}
  }
  const span=(a:number,b:number)=>{
    if(a>=b)return
    const n=Math.ceil((b-a)/19)
    const points=Array.from({length:n+1},(_,k)=>sample(mix(a,b,k/n)))
    const run={...sample((a+b)/2),rotation,points,length:b-a}
    curtain.push(run)
    base.push(foundation(run,0,0,b-a+.45,4.72,run.height+2))
  }
  let a=start
  for(const [lo,hi] of openings){
    if(hi<=a||lo>=end)continue
    span(a,lo)
    a=hi
  }
  span(a,end)
  wallLength=end
}
export const fortressBases=base
