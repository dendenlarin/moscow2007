import {randomSequence} from '../math.ts'
import {parkingKey} from '../net/protocol.ts'
import {atFront,cellOf,front,garage} from '../world/rio.ts'
import {alongRio,downRio,garageFloor,garageTurn,lowerFloor,supports,wash} from '../world/rio-deck.ts'
import {ground} from '../world/relief.ts'
import {Elevation} from './architecture.ts'
import {ASPHALT,Batch,DRAIN,GRAIN,LIT,METAL,ROAD,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import {paints,type Parked} from './streets.ts'

const {axis,half,start,end,left,right,back,roof}=garage
const ochre=0xe5a92a,white=0xe5e3d3,concrete=0xa7a6a0,navy=0x284463
const base=(b:Batch)=>new Elevation(b,front.x,front.z,-garageTurn)
const height=(u:number,v:number)=>{
  const p=atFront(u,v)
  return ground(p.x,p.z)
}
const mouthCell=cellOf(atFront(axis,23))
export const hallCell=cellOf(atFront(26,69))

function arrow(e:Elevation,x:number,z:number,turn=0){
  const a=e.at(x,z,turn)
  a.box(0,.01,0,.19,.012,2.4,white)
  for(const s of [-1,1])a.at(.32*s,.85,-s*.64).box(0,.01,0,.18,.012,1.08,white)
}

// Открытый съезд, до камеры и после выхода на тихую дорогу есть место
// развернуть машину. Весь асфальт в вырезе повторяет профиль движения.
export function rioRamp(b:Batch,key:number,plates:Address[]){
  if(key!==mouthCell)return
  const e=base(b),a=axis-half,c=axis+half
  b.level=null
  const pad=[a-1,start,c+1,start,c+5,4,-3,.5,-10,-1,-16,3,-12,9]
  const apron=[]
  for(let i=0;i<pad.length;i+=2){
    const p=atFront(pad[i],pad[i+1])
    apron.push(p.x,p.z)
  }
  b.plane(apron,.058,0xf5f2e9,ASPHALT,9)
  b.level=0
  b.profile=(x,z)=>garageFloor(alongRio(x,z),downRio(x,z))
  for(let v=start;v<end;v++){
    b.quad(e.pt(a,-.045,v+1),e.pt(c,-.045,v+1),e.pt(c,-.045,v),e.pt(a,-.045,v),
      0xe7e2d9,ROAD,1,.13,0,v*.13)
    for(const x of [a+.42,c-.42])e.box(x,-.036,v+.5,.11,.015,1,white)
    if(v%3!==0)e.box(axis,-.035,v+.5,.108,.012,1,ochre)
  }
  for(const v of [start+.5,end-.5])b.quad(e.pt(a,-.014,v+.18),e.pt(c,-.014,v+.18),
    e.pt(c,-.014,v-.18),e.pt(a,-.014,v-.18),0x6a6e71,DRAIN,12,1)
  for(const v of [18,33]){
    arrow(e,axis-1.96,v)
    arrow(e,axis+1.96,v,Math.PI)
  }
  b.profile=undefined
  for(const s of [-1,1]){
    const x=axis+s*(half+.18)
    for(let v=start;v<end;v+=2){
      const top=height(x,v+1)+.72
      const floor=garageFloor(x,v+2)-.18
      e.box(x,floor,v+1,.36,top-floor,2.015,concrete)
      e.box(x,top,v+1,.42,.09,2.015,0xddd8c9)
      e.box(x,top+.09,v,.059,.43,.059,0x576369)
      e.beam(x,top+.52,v,x,height(x,v+3)+1.24,v+2,.065,0x6e777c)
      const stripe=(z:number,h:number)=>e.pt(x-s*.19,garageFloor(x,z)+h,z)
      const from=s>0?v:v+2,to=s>0?v+2:v
      b.quad(stripe(from,.57),stripe(to,.57),stripe(to,.86),stripe(from,.86),navy)
      if(v%6===0)e.at(x-s*.205,v+1,-s*Math.PI/2)
        .panel(0,garageFloor(x,v+1)+.67,0,.82,.09,0xffd686,LIT)
    }
    const p=e.at(x,start,Math.PI)
    p.box(0,height(x,start),0,.32,3.8,.33,navy)
    for(let i=0;i<5;i++)p.box(0,height(x,start)+.22+i*.28,0,.37,.11,.37,ochre)
  }
  const cap=height(axis,start)+3.18
  e.box(axis,cap,start,2*half+.77,.8,.4,navy)
  e.box(axis,cap+.8,start,2*half+.95,.11,.46,ochre)
  e.at(axis,start,Math.PI).sign(plates,0,cap+.085,.214,7.92,.62,'ВЫЕЗД       Р  −1      ВЪЕЗД ↓','#153a61')
  e.sign(plates,axis,cap+.085,start+.214,7.62,.62,'←  Б. ЧЕРЁМУШКИНСКАЯ','#153a61')
  const over=lowerFloor(end)+roof
  e.box(axis,over,end+.20,2*half+.72,height(axis,end)+.82-over,.4,concrete)
  e.box(axis,height(axis,end)+.82,end+.2,2*half+.78,.095,.46,0xd4cdbc)
  e.at(axis,end,Math.PI).sign(plates,0,over+.18,.02,6.7,.58,'РИО     ПАРКОВКА     −1','#8d3026')
  b.level=null
}

// Один буфер квартала, без новых источников света и обновлений на каждом кадре.
export function rioBasement(b:Batch,plates:Address[],cars:Parked[]){
  const e=base(b),middle=(left+right)/2,w=right-left,d=back-end
  b.level=0
  b.profile=(x,z)=>lowerFloor(downRio(x,z))
  const floor=(x:number,z:number):P3=>e.pt(x,-.045,z)
  // Тень под балками и вдоль стен, без отдельной текстуры и света на каждую лампу.
  const bands=[end,48.7,57,65.6,74,82.5,91,98.8,back]
  const shade=(i:number)=>i%2?0xa9a9a4:0x64666a
  for(let i=1;i<bands.length;i++){
    const a=bands[i-1],z=bands[i]
    b.quad(floor(left,z),floor(right,z),floor(right,a),floor(left,a),
      shade(i),GRAIN,w/4,(z-a)/4,0,(back-z)/4,shade(i-1))
  }
  b.quad(e.pt(left,roof,end),e.pt(right,roof,end),e.pt(right,roof,back),e.pt(left,roof,back),0x888d90,GRAIN,w/6,d/6)
  const wall=(a:Elevation,width:number)=>{
    a.panel(0,-.12,0,width,roof+.19,0xcacbc1,GRAIN,width/3,1,0,0,0x93928d)
    a.panel(0,-.1,.02,width,.57,0x51545a)
    a.panel(0,.83,.03,width,.38,navy)
    a.panel(0,1.22,.03,width,.071,ochre)
  }
  wall(e.at(middle,back,Math.PI),w)
  wall(e.at(left,(end+back)/2,Math.PI/2),d)
  wall(e.at(right,(end+back)/2,-Math.PI/2),d)
  wall(e.at((left+axis-half)/2,end),axis-half-left)
  wall(e.at((right+axis+half)/2,end),right-axis-half)
  e.sign(plates,axis,lowerFloor(end)+2.64,.27+end,6.6,.47,'↑  ВЫЕЗД  ↑','#184b38')
  for(const s of supports){
    e.box(s.u,-.13,s.v,s.w,roof+.13,s.d,concrete)
    e.box(s.u,.12,s.v,.72,1.2,.72,ochre)
    for(let i=0;i<3;i++)e.box(s.u,.18+.34*i,s.v,.73,.11,.73,0x272d34)
    e.box(s.u,1.43,s.v,.7,.33,.7,navy)
    e.box(s.u,roof-.55,s.v,1.17,.54,1.17,0x737573)
  }
  for(const v of [57,74,91]){
    e.ledge(middle,roof-.36,v,w,.36,.78,0x7d7e7b)
    for(const dz of [1.32,1.55])e.beam(left,2.86,v+dz,right,2.86,v+dz,.088,0x883b32)
  }
  // Номер ряда читается от съезда. Одна строка атласа на каждую секцию.
  for(const [i,v] of [57,74,91].entries()){
    const label='РЯД  '+(i+1),bg=['#215477','#226755','#99432b'][i]
    for(const u of [3,67])for(const side of [-1,1]){
      e.at(u,v,side*Math.PI/2).sign(plates,0,lowerFloor(v)+1.85,.352,.64,.34,label,bg)
    }
  }
  for(const v of [48.7,65.6,82.5,98.8]){
    e.beam(left,3.11,v,right,3.11,v,.14,0x5e6367)
    for(let u=-12;u<right;u+=10){
      e.box(u,2.98,v,3.86,.13,.45,0x696d71)
      for(const z of [-.11,.11]){
        const at=(s:number,t:number)=>e.pt(u+s,2.97,v+z+t)
        b.quad(at(-1.83,-.056),at(1.83,-.056),at(1.83,.056),at(-1.83,.056),0xe2f3ff,LIT)
      }
    }
  }
  const rnd=randomSequence(494963177)
  const types=['classic','sedan','hatch','compact','suv','wagon'] as const
  for(const v of [54.25,59.75,71.25,76.75,88.25,93.75]){
    for(let i=0;i<=24;i++){
      const u=3+i*8/3
      if(v>84&&u>=13&&u<=27)continue
      e.box(u,-.033,v,.092,.01,4.76,white)
      if(i===24||rnd()>.27)continue
      const p=atFront(u+1.33,v)
      cars.push({...p,kind:types[Math.floor(rnd()*types.length)],color:paints[Math.floor(rnd()*paints.length)],
        y:lowerFloor(v)-ground(p.x,p.z),heading:garageTurn+(rnd()<.5?0:Math.PI),key:parkingKey(p.x,p.z)})
    }
  }
  for(const v of [48.7,65.6,82.5]){
    for(const u of [10,37,62])arrow(e,u,v,-Math.PI/2)
    e.at(right,v,-Math.PI/2).sign(plates,0,lowerFloor(v)+1.55,.06,5.5,.57,'ВЫЕЗД   →','#174a34')
  }
  for(const v of [49,65,81,96])arrow(e,axis,v,Math.PI)
  const washFront=wash.v-wash.d/2
  e.box(wash.u,-.06,wash.v,wash.w,roof,wash.d,0x557882)
  const bay=e.at(wash.u,washFront,Math.PI)
  bay.sign(plates,0,lowerFloor(washFront)+2.38,.05,7,.54,'АВТОМОЙКА','#225172')
  for(const side of [-2.1,2.1]){
    bay.panel(side,0,.04,3.62,2.21,0x859097,METAL,3,7)
    bay.panel(side,1.35,.055,3.3,.46,0x323d46)
    for(const x of [-.82,0,.82])bay.box(side+x,1.33,.066,.054,.51,.04,0xc0caca)
  }
  b.level=null
  b.profile=undefined
}
