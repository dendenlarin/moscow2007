import {inSquare} from '../world/academic.ts'
import {gridKey,inside} from '../math.ts'
import {memorial} from '../world/fortress.ts'
import {founder,north,foundation} from '../world/landmarks.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {ASPHALT,Batch,SLABS,MEADOW} from './batch.ts'
import {Elevation} from './architecture.ts'
import type {Address} from './plates.ts'

// В старой схеме один газон протянулся от памятника до сквера.
// Граница каменной части проходит внутри трёх переулков и Тверской.
const paving=[-651.7,-1315.3,-650.9,-1319.5,-615.6,-1338.1,-611.2,-1337.3,
  -586.3,-1300.7,-587.7,-1296.4,-621.9,-1276.6,-625.1,-1276.5]
const corner=gridKey(Math.floor(founder.x/CELL),Math.floor(founder.z/CELL))

const arch=north.victory
const square=gridKey(Math.floor(arch.x/CELL),Math.floor(arch.z/CELL))
const landing=new Float32Array(44)
for(let i=0;i<22;i++){
  const t=(i%11-5)*Math.PI/10+(i>=11?Math.PI:0)
  const x=12.8*Math.sin(t),z=12.8*Math.cos(t)+(i>=11?-24:24)
  landing[2*i]=arch.x+x*Math.cos(arch.rotation)+z*Math.sin(arch.rotation)
  landing[2*i+1]=arch.z+z*Math.cos(arch.rotation)-x*Math.sin(arch.rotation)
}

// Небольшие отмостки и площадки перед входами. Из одного плана берём
// покрытие и свободный от деревьев, парковки и киосков габарит.
type Court={p:Float32Array;key:number;tile:number;tone:number;y:number}
const courts=new Map<number,Court[]>()
function court(x:number,z:number,w:number,d:number,rotation:number,tone=0xd6cdbd,tile=SLABS,y=.004){
  const ring=foundation({x,z,rotation},0,0,w,d,0).p
  const key=gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
  const item={p:ring,key,tone,tile,y}
  const radius=Math.hypot(w,d)*.5
  for(let i=Math.floor((x-radius)/CELL);i<=Math.floor((x+radius)/CELL);i++){
    for(let j=Math.floor((z-radius)/CELL);j<=Math.floor((z+radius)/CELL);j++){
      const k=gridKey(i,j)
      if(!courts.has(k))courts.set(k,[])
      courts.get(k)!.push(item)
    }
  }
}

// Площадь у старого вестибюля, посадочные полосы и дорожки рынка.
court(-2781,-9629,91,78,-.327,0xd7cbb7,SLABS,.012)
court(-2815,-9688,158,51,.852,0xd7cdb5,SLABS,.016)
court(-2782,-9652,89,28,.852,0xdbd1be,SLABS,.019)
court(-2922,-9680,291,34,-.844,0xd3c6b0,SLABS,-.027)
court(-2776,-9534,143,41,-.856,0xbfb5aa,SLABS,-.025)
court(-2840,-9606,89,47,.73,0xd0c3ad,SLABS,-.021)
court(-3196,-10107,56,48,.217,0xbab3a4,SLABS,.008)
court(-3177,-10161.1,22.58,10.22,1.779,0xc0ad9c,SLABS,.017)
court(-3175,-10139,23.53,3.46,-1.34,0xbcaa93,SLABS,.009)
court(-3169.6,-10184,38.17,3.58,-1.34,0xbcaa93,SLABS,.009)
court(-3308.8,-10035.2,38,19,-.85,0xc0ad8e,SLABS,.003)
court(-3192,-9984,78,25,-.85,0xb7aa94,SLABS,-.016)
court(-3223.5,-9960,46,16.3,-.85,0xb7aa94,SLABS,-.016)
// Гримау, северный вестибюль «Академической», торговые павильоны.
court(-2584.5,6745.66,42.6,26.8,1.005,0xe2d7c3)
court(-2853.7,6859.4,22,44.7,-.551,0xd4cabe,SLABS,-.003)
court(-2845,6873,29,25.9,-.551,0xd2cabb,SLABS,-.011)
court(-2891,6829.2,19.5,53.8,-.551,0xcbc4b8,SLABS,-.005)
court(-2953.2,7027.4,17.4,42,-.551,0xd4cbb9,SLABS,-.002)
court(-3000.6,7011.2,17.4,47,-.551,0xd4cbb9,SLABS,-.002)
// Дарвиновский музей и подход к общественному корпусу ДАС.
court(-3676.1,6567.2,63.4,42,2.574,0xd5ccbc)
court(-3628.2,6562.7,43.8,34.2,-2.755,0xbfb9af,SLABS,.001)
court(-3657,6552,35.6,22.4,.986,0xdfd5c5,SLABS,.009)
court(-1567.6,6682.3,55.8,27,-.514,0xc9c5b8)
court(-1586,6715.4,10.6,65.3,-.514,0xe8e3d8,ASPHALT,.009)
// Четыре одинаковых площадки у крыльев «Пирамиды».
for(let i=0;i<4;i++){
  const a=-.553+i*Math.PI/2
  court(-2168.55+43*Math.sin(a),7258.99+43*Math.cos(a),13.3,12,a,0xcac1b2)
}
// Въезд на Конный двор и отмостка вдоль портиков.
court(-2171.04,7906.74,63.4,8.5,.545,0xb7ae9e)
court(-2182.55,7887.72,10.05,41.8,.545,0xd1c4ac,SLABS,.012)
// Выход на Крымский Вал, галерея, площади перед театрами.
court(-1029.2,2044.7,111,85.8,2.632292,0xd2c7ba)
court(-1069.6,2117,32.2,74,2.632292,0xbab4aa,SLABS,.008)
court(-961,1776,206,64,-2.38,0xcac0b2)
court(-1004.7,1853.8,27.2,155.5,-.4,0xd8d2c8,SLABS,.009)
court(-1549,-2162,127,81,-2.325,0xc7bcab,SLABS,.008)
court(-1511,-2121,96,23,-2.325,0xdcd2c2)
court(2110.5,805,72,17.4,-.577,0xcbbfb0)
court(2119,848,24,16,1.2257,0xbdb7ab)

export const onPlaza=(x:number,z:number)=>
  courts.get(gridKey(Math.floor(x/CELL),Math.floor(z/CELL)))?.some(q=>inside(x,z,q.p))||
  inSquare(x,z)||Math.abs(x-arch.x)<41&&Math.abs(z-arch.z)<32&&inside(x,z,landing)||
  x>=-653&&x<=-582&&z>=-1340&&z<=-1274&&inside(x,z,paving)

const centre=gridKey(Math.floor(memorial.x/CELL),Math.floor(memorial.z/CELL))
function redSquare(b:Batch){
  b.level=null
  const frame=new Elevation(b,memorial.x,memorial.z,memorial.rotation)
  const surface=(x:number,z:number,w:number,d:number,y:number,color:number,tile=SLABS)=>{
    const p=[]
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const [a,,c]=frame.pt(x+i*w*.5,0,z+j*d*.5)
      p.push(a,c)
    }
    b.plane(p,y,color,tile,8)
  }
  surface(-4,49,287,78,-.003,0xa9a7a4)
  for(const z of [14.5,17.33,77.45,82.48])surface(-4,z,286,.16,.008,0xe5d5c2)
  for(const i of [-1,1]){
    surface(68*i,-18.54,87,16.56,-.012,0x658449,MEADOW)
    surface(68*i,8.52,84.31,4.14,.005,0xa0877a)
  }
}

export function plaza(b:Batch,key:number,plates?:Address[]){
  b.level=null
  for(const area of courts.get(key)??[])if(area.key===key)b.plane(area.p,area.y,area.tone,area.tile,8)
  if(key===centre)redSquare(b)
  if(key===square){
    b.level=null
    b.plane(landing,.021,0xd3c9b9,SLABS,11)
    b.level=ground(arch.x,arch.z)
    const a=new Elevation(b,arch.x,arch.z,arch.rotation)
    a.box(0,-1.7,0,23.5,1.76,11.8,0x897568,0xd8c6b3)
    b.level=null
  }
  if(key!==corner)return
  b.level=null
  b.plane(paving,-.028,0xddcdb3,SLABS,11)
  if(!plates)return
  const {x,z,rotation}=founder
  const u=new Elevation(b,x,z,rotation)
  const frame=u.at(0,0,.103)
  for(const [w,d] of [[15.48,19.02],[16.65,20.18],[21.4,24.88]]){
    const p=(s:number,t:number)=>frame.pt(w*.5*s,0,d*.5*t)
    const ring=[p(-1,-1),p(1,-1),p(1,1),p(-1,1)]
    for(let i=0;i<4;i++){
      const [x0,,z0]=ring[i],[x1,,z1]=ring[(i+1)%4]
      b.strip(x0,z0,x1,z1,-.016,-.016,w<17?.2:.1,0x927c71)
    }
  }
  const base=ground(x,z)
  const legend=['ОСНОВАТЕЛЮ','МОСКВЫ','ЮРИЮ','ДОЛГОРУКОМУ','ПАМЯТНИК','СООРУЖЕН',
    'В ОЗНАМЕНОВАНИЕ','800 ЛЕТИЯ','МОСКВЫ','1147–1947']
  for(let i=0;i<legend.length;i++){
    const y=i<4?5.15-i*.328:3.18-(i-4)*.201
    u.sign(plates,0,base+y,2.75,legend[i].length*(i<4?.174:.097),i<4?.296:.174,
      legend[i],'#4b3b39','#c39d64','bold 34px Georgia')
  }
}
