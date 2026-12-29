import {ground} from '../world/relief.ts'
import {Elevation} from './architecture.ts'
import {ASPHALT,LIT,SLABS,type Batch} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

// Узел 303385589, декабрь 2009. Общая точка четырёх служебных проездов.
// Фриз ориентирован вдоль 102291 и 102289, марка станции неизвестна.
export const filling={x:-2937.5,z:-9770.6,turn:.286}
const cream=0xe6e1d3,green=0x28645b,ochre=0xe3aa38,iron=0x394244

function dispenser(a:Elevation,y:number,plates:Address[],grade:string){
  a.box(0,y,0,1.35,1.19,.55,green)
  a.box(0,y+1.19,0,1.51,.85,.67,cream)
  a.box(0,y+2.04,0,1.57,.14,.72,ochre)
  for(const turn of [0,Math.PI]){
    const p=a.at(0,0,turn)
    p.panel(0,y+1.3,.351,1.27,.64,iron)
    p.panel(0,y+1.54,.376,.62,.23,0xaed1b4,LIT)
    p.sign(plates,0,y+.61,.3,.78,.31,grade,'#f5edcf','#214942')
    p.panel(.86,y+.42,.36,.057,1.36,iron)
    p.panel(.802,y+1.73,.36,.174,.059,iron)
    p.arc(.675,y+.42,.36,.157,.057,iron,.173,Math.PI,Math.PI*2,6)
    p.panel(.49,y+.42,.36,.057,.59,iron)
    p.beam(.49,y+1,.37,.63,y+1.24,.37,.105,ochre)
  }
}

function booth(a:Elevation,d?:Decor,plates?:Address[]){
  const y=ground(a.x,a.z)
  a.box(0,y-.26,0,5.4,3.54,3.8,cream,0x737572)
  if(!d||!plates)return
  d.obstacles.push({x:a.x,z:a.z,w:5.4,d:3.8,heading:-a.turn})
  const f=a.at(0,1.9)
  a.box(0,y-.26,0,5.44,.68,3.84,0x868580)
  a.ledge(0,y+2.87,.29,5.78,.44,4.59,green)
  f.panel(0,y+.89,.034,5.23,1.79,iron)
  f.glass(-.79,y+1.06,.062,3.51,1.52,4,1,0x3f5154)
  f.panel(-.75,y+1.11,.082,.714,.25,iron)
  f.ledge(-.75,y+1.01,.22,1.26,.088,.59,0x878b84)
  f.panel(1.81,y+.11,.066,1.17,2.38,green)
  f.glass(1.81,y+.54,.083,.977,1.77)
  f.box(1.47,y+.95,.105,.05,.49,.084,iron)
  f.sign(plates,-.75,y+2.91,.713,2.78,.35,'К А С С А','#28645b','#fff7db')
}

export function fuelStop(b:Batch,d?:Decor,plates?:Address[]){
  const {x,z,turn}=filling,a=new Elevation(b,x,z,turn)
  const roof=ground(x,z)+4.96
  if(d){
    b.level=null
    // Покрытие под существующими проездами и отдельно подход к кассе.
    const pavement=(u:number,from:number,to:number,w:number,y:number,tile:number)=>{
      const [x,,z]=a.pt(u,0,from),[p,,q]=a.pt(u,0,to)
      b.strip(x,z,p,q,y,y,w,0xe6e2d8,tile,w/9,(to-from)/9)
    }
    pavement(0,-13.6,10.6,22.68,.012,ASPHALT)
    pavement(-.6,-15.58,-12.56,7.16,.024,SLABS)
  }
  // Высоты абсолютные. Навес плоский, подошва каждой колонки своя.
  b.level=0
  a.ledge(0,roof,0,19.36,.95,15.46,cream)
  a.box(0,roof+.036,0,19.48,.21,15.58,green)
  for(const s of [-1,1]){
    const p=a.at(s*5.25,s*4.65),y=ground(p.x,p.z)
    for(const u of [-1.88,1.88])p.box(u,y-.17,0,.37,roof-y+.17,.37,0xadb1ab)
    if(!d||!plates)continue
    d.obstacles.push({x:p.x,z:p.z,w:5.28,d:1.3,heading:-turn})
    p.box(0,y-.18,0,5.28,.335,1.3,iron)
    p.box(0,y+.155,0,5.28,.063,1.3,ochre,0xb5b09f)
    dispenser(p,y+.218,plates,s>0?'АИ-95':'АИ-92')
    p.ledge(0,roof-.19,0,5.78,.19,.52,iron)
    for(const v of [-1.28,1.28]){
      const h=roof-.04
      b.quad(p.pt(-1.64,h,v-.16),p.pt(1.64,h,v-.16),p.pt(1.64,h,v+.16),p.pt(-1.64,h,v+.16),0xffedb5,LIT)
    }
    const end=a.at(9.68*s,0,s*Math.PI/2)
    end.panel(0,roof+.82,.033,15.47,.112,ochre)
    end.sign(plates,0,roof+.298,.058,3.21,.46,'А З С','#e6e1d3','#155a47')
  }
  booth(a.at(-.6,-17.2),d,plates)
  b.level=null
}
