import type {Sight} from '../sights.ts'
import type {Vec} from '../../math.ts'
import {Model,lit,type Point} from './geometry.ts'
import {residences} from './das-towers.ts'
import {commonHall} from './das-hall.ts'

// Центр и длинная ось габарита отношения 3029491. Разбивка на
// площадке дана в осях корпуса 3, местный +Z направлен к Шверника.
const origin={x:-1554.99,z:6660.5,rotation:1.22341}
const turn=-.514166,cos=Math.cos(turn),sin=Math.sin(turn)
const name='Дом аспиранта и стажёра МГУ'
const samples:Vec[]=[]
function mark(x:number,z:number){
  const i=samples.push({x:origin.x+x*cos+z*sin,z:origin.z-x*sin+z*cos})-1
  return {x,z,i}
}

// Входная площадка и диагональные подходы между газонами. Высоты
// приходят из Relief и в основном потоке, и при сборке в воркере.
function row(x:number,z:number,dx:number,dz:number,n:number){
  return Array.from({length:n+1},(_,i)=>mark(x+i*dx/n,z+i*dz/n))
}
const apron=[8.31,11.3,13.19,15.23].map(z=>row(-39.25,z,75.92,0,24))
const east=[15.23,18.86,22.58,25.24].map((z,i)=>row(i===3?8:-1.29,z,i===3?26.4:35.69,0,12))
// Площадка разгрузки в незастроенной выемке между служебными
// корпусами. В западной части её граница уходит к проезду.
const service=Array.from({length:7},(_,i)=>{
  const t=i/6,x=-19.94-2.27*t-8.6*Math.max(0,2*t-1)
  return row(x,-51.68+24.47*t,12.97-x,.09+1.23*t,9)
})
const walk=[
  row(-3.29,15.23,4.14,0,2),
  row(-11.86,20.49,2.4,2.24,2),
  ...Array.from({length:11},(_,i)=>row(-11.86-2.59*(i+1),20.49+3.75*(i+1),2.4,2.24,2))
]
const edges=[
  [[-33.8,60.45],[-20.8,55.25],[-9.5,50.7],[-.2,44.82],[8.9,42.92],[18.6,40.86]],
  [[22.42,41.87],[30.78,46.2],[38.44,50.39],[38.48,62.76],[38.47,74.59]],
  [[-34.4,62.07],[-34.34,72.7],[-21.08,73.43],[-8.26,74.22],[4.42,74.93],[17.31,75.66],[30.03,76.45],[38.47,76.98]]
].map(p=>p.map(([x,z])=>mark(x,z)))
const trees=[mark(-12.2,17.4),mark(5.24,24.99),mark(31,28.76)]
const lights=[mark(-21.18,32.62),mark(10.03,27.28)]
const seats=[mark(12.1,24.23),mark(30.42,24.23),mark(-24.68,14.52)]
const bowls=[-25.93,-19.81,-13.6,-7.36,5.08,11.31,17.49,23.72,29.89].map(x=>mark(x,13.26))
const paving=[0xbab5a8,0xb7b2a7,0xb4afa6,0xbab4ac],grey=0x9b9b93,zinc=0x858d8a,
  iron=0x415055,green=0x41695b,ivory=0xdad7c9,wood=0x936643

// Свисающие концы ветвей чередуются с более короткими боковыми.
function spruce(a:Model,height:number){
  a.cyl(0,-.17,0,.115,1.8,0x635548,6)
  for(let k=0;k<6;k++){
    const r=height*(.322-.041*k),b=a.at(0,height*(.127+k*.128),0,k*.46)
    const green=[0x314d41,0x3b5848,0x456754,0x436454,0x52705a,0x58785e][k]
    const point=(j:number):Point=>{
      const d=j%2 ? .54 : .97+.11*Math.cos(9*(j%14)+k)
      return [r*d*Math.cos(j*Math.PI/7),r*(1-d)*.61,r*d*Math.sin(j*Math.PI/7)]
    }
    for(let i=0;i<14;i++){
      const p=point(i),q=point(i+1)
      b.face(green,q,p,[0,height*.274,0])
      b.face(0x2d463b,p,q,[0,.12,0])
    }
  }
}

function court(m:Model,levels:number[]){
  const h=(p:ReturnType<typeof mark>)=>levels[p.i]??0
  for(const rows of [apron,east,walk,service]){
    const vertex=(p:ReturnType<typeof mark>):Point=>[p.x,h(p)+.058,p.z]
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i]
      for(let j=1;j<b.length;j++){
        const c=rows===service?0x858584:paving[(i*3+j*5)%4]
        m.face(c,vertex(b[j-1]),vertex(b[j]),vertex(a[j]),vertex(a[j-1]))
      }
    }
  }
  // Вестибюль горизонтален. Нижняя ступень уходит в пологий уклон.
  m.box(-1.24,-.56,9.96,11.8,1.49,3.54,grey,ivory)
  for(let i=0;i<4;i++)m.box(-1.24,-.48,11.89+i*.34,11.81,1.29-i*.125,.342,grey,ivory)
  for(const s of [-1,1]){
    m.box(-1.24+s*6.02,-.52,10.64,.27,1.59,4.69,grey,ivory)
    m.box(-1.24+s*4.86,.89,11.58,.058,.93,.058,iron)
    m.box(-1.24+s*4.86,.28,13.09,.058,1,.058,iron)
    m.beam([-1.24+s*4.86,1.82,11.58],[-1.24+s*4.86,1.28,13.09],.076,iron)
  }
  for(let i=0;i<3;i++)m.box(-37.92,-.72,11.27+.34*i,2.32,1.01-i*.117,.34,grey,ivory)
  // Низкие трубчатые ограждения по внутренней стороне проезда.
  for(const line of edges){
    for(let j=1;j<line.length;j++){
      const p=line[j-1],q=line[j],n=Math.ceil(Math.hypot(p.x-q.x,p.z-q.z)/2.54)
      m.beam([p.x,h(p)+.46,p.z],[q.x,h(q)+.46,q.z],.067,green)
      for(let k=j===1?0:1;k<=n;k++){
        const t=k/n
        m.box(p.x+(q.x-p.x)*t,h(p)+(h(q)-h(p))*t-.24,p.z+(q.z-p.z)*t,.065,.71,.065,green)
      }
    }
  }
  for(const p of bowls){
    const a=m.at(p.x,h(p),p.z)
    a.lathe(0,0,[[-.18,.43],[.19,.44],[.49,1.01],[.62,1.01],[.62,.88],[.49,.78]],
      6,(_,k)=>k<2?grey:k>3?0x584e39:ivory,0,true,.66)
    for(let j=-1;j<=1;j++){
      a.taper(j*.38,.48,0,.53,.27,.68,.38,.42,0x617043,j===0?0xc68a44:0xad5942)
    }
  }
  for(const p of seats){
    const a=m.at(p.x,h(p),p.z)
    for(const x of [-1.12,1.12]){
      a.box(x,-.21,0,.18,.66,.63,grey)
      a.beam([x,.32,.18],[x,.97,.34],.071,iron)
    }
    for(let k=0;k<3;k++){
      a.box(0,.45,k*.18-.22,2.86,.069,.16,wood)
      a.box(0,.584+k*.141,.23+k*.038,2.86,.113,.065,wood)
    }
  }
  for(const [i,p] of trees.entries())spruce(m.at(p.x,h(p),p.z),[4.3,3.4,4.8][i])
  for(const p of lights){
    const a=m.at(p.x,h(p),p.z)
    a.cyl(0,-.3,0,.103,4.82,zinc,8,.071)
    a.cyl(0,-.3,0,.18,.99,green,8,.14)
    a.cyl(0,4.51,0,.19,.41,lit(0xfde5b5),8,.34)
    a.cyl(0,4.92,0,.42,.14,iron,8,.13)
  }
}

function build(levels:number[]=[]){
  const root=new Model(),m=root.at(0,0,0,turn-origin.rotation)
  residences(m)
  commonHall(m)
  court(m,levels)
  return root.finish(name)
}

export const das: (Sight & Vec)[] = [
  {id:'das',name,...origin,radius:0,range:1280,samples,build}
]
