import {gridKey,randomSequence,type Vec} from '../math.ts'
import {parkingKey} from '../net/protocol.ts'
import {pavelSite} from '../world/railways.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import type {CityData} from '../world/tiles.ts'
import {Batch,SLABS,ASPHALT,MEADOW,GRAIN,tint} from './batch.ts'
import {clearOfRoads,paints,type Decor} from './streets.ts'

/** Общественное пространство со стороны подъезда. Размеры стоянок
 * приблизительные. Уровень покрытия ниже тротуаров и полос движения. */
function apron(x:number,z:number,r:number,width:number,depth:number,style:number){
  const c=Math.cos(r),s=Math.sin(r)
  const point=(u:number,v:number)=>({x:x+c*u+s*v,z:z+c*v-s*u})
  const key=gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
  return {x,z,c,s,r,key,point,width,depth,style}
}
const courts=[
  apron(2224,-2890,.355,112,85,1),apron(2277,-2920,.357,85,133,2),
  apron(2354,-2930,.277,136,86,3),apron(2251,-2722,-2.814,246,128,4),
  apron(-3287,741,2.015,128,72,5),apron(-3427,747,-2.6977,266,61,6),
  apron(-2393,-2927,1.752,129,91,7),apron(-2351,-3018,.794,128,77,8),
  apron(1212,2231,-3.0097,274,53,9),apron(-1999,-4932,.0716,90,64,10),
  apron(806,-4776,1.63429,201,34,11),apron(2540,-809,-1.3089,201,55,12)
]
// Широкая полоса щебня и асфальта под пакетом перронных путей.
const beds=[
  apron(2219,-3126,.355,69,355,1),apron(2362,-3060,.271,148,340,2),
  apron(-3311,751,2.015,54,480,3),apron(-2427,-2955,2.016,53,302,4),
  apron(2251,-2625,-1.244,161,361,5),
  apron(1305,2287,-3.0097,92,354,6),apron(-1968,-4991,.0716,67,349,7),
  apron(761,-4718,.0635,21,337,8),apron(2692,-690,-.2619,72,340,9)
]
const byCell=new Map<number,typeof courts>()
const covered=new Map<number,typeof courts>()
for(const p of courts){
  const list=byCell.get(p.key)??[]
  list.push(p)
  byCell.set(p.key,list)
  const radius=Math.hypot(p.width/2,p.depth)
  for(let i=Math.floor((p.x-radius)/CELL);i<=Math.floor((p.x+radius)/CELL);i++){
    for(let j=Math.floor((p.z-radius)/CELL);j<=Math.floor((p.z+radius)/CELL);j++){
      const k=gridKey(i,j),near=covered.get(k)??[]
      near.push(p)
      covered.set(k,near)
    }
  }
}

export function forecourt(x:number,z:number){
  // Перед главным входом «Атриума» просвет между двумя группами деревьев.
  if(x>2372&&x<2406&&z< -766&&z> -813)return true
  const near=covered.get(gridKey(Math.floor(x/CELL),Math.floor(z/CELL)))
  if(!near)return false
  for(const a of near){
    const u=x-a.x,v=z-a.z,d=u*a.s+v*a.c
    if(d>-18&&d<a.depth&&Math.abs(u*a.c-v*a.s)<a.width/2)return true
  }
  return false
}

const yardKey=gridKey(Math.floor(pavelSite.x/CELL),Math.floor(pavelSite.z/CELL))

// По границе котлована рельеф меняется на 2,5 м. Секции опираются на
// грунт независимо, чтобы у верхнего входа не образовалось щели.
function pavelFence(b:Batch,detail:boolean){
  const p=pavelSite.p
  b.level=null
  b.plane(p,-.023,0xb8a38e,GRAIN,9)
  for(let i=0;i<p.length;i+=2){
    const j=(i+2)%p.length,dx=p[j]-p[i],dz=p[j+1]-p[i+1]
    const len=Math.hypot(dx,dz),n=Math.ceil(len/(detail?3.7:8.5)),r=Math.atan2(dz,dx)
    for(let k=0;k<n;k++){
      const x=p[i]+dx*(k+.5)/n,z=p[i+1]+dz*(k+.5)/n
      b.level=ground(x,z)
      b.box(x,-.29,z,len/n+.02,2.77,.16,k%6?0x477973:0x507e77,r,0x718f88)
      if(!detail)continue
      b.box(x,.12,z,len/n,.39,.39,0x9e9689,r)
      b.box(x-dx*.5/n,-.09,z-dz*.5/n,.14,2.71,.31,0x646863,r)
      if(k%3===0)b.box(x,1.36,z,1.43,.69,.19,0xe3dcc3,r)
    }
  }
  b.level=ground(1191,2102)
  b.box(1191,-2,2102,122,2.49,28,0x92816d,-.211,0x725f51)
  for(let k=0;k<8;k++)b.box(1141+14*k,.49,2113-3*k,.52,.52,28,0x626569,-.211)
  for(let k=0;k<5;k++){
    const x=1262+3.9*k,z=2076+9.4*k
    b.level=ground(x,z)
    b.box(x,-.52,z,7.92,3.54,3.13,k%2?0xb7b8ac:0x83715d,1.135,0x5e6a71)
  }
  b.level=null
}

export function drawAprons(b:Batch,key:number,detail?:{decor:Decor;roads:Roads;world:CityData}){
  if(key===yardKey)pavelFence(b,!!detail)
  for(const a of beds)if(key===a.key){
    const from=a.point(0,0),to=a.point(0,-a.depth)
    b.level=null
    b.strip(from.x,from.z,to.x,to.z,-.044,-.044,a.width,0xa4998d,GRAIN,a.width/9,a.depth/9)
  }
  const list=byCell.get(key)
  if(!list)return
  b.level=null
  for(const court of list){
    const {r,width,depth,style,point}=court
    const stripe=(u:number,v:number,w:number,d:number,y:number,col:number,kind=SLABS)=>{
      const p=point(u-w/2,v),q=point(u+w/2,v)
      b.strip(p.x,p.z,q.x,q.z,y,y,d,kind===ASPHALT?tint(col,1.16):col,kind,d/10,w/10)
    }
    const half=width/2
    stripe(0,(depth-18)/2,width,depth+18,-.019+(style-1)%8*.003,0xdfd5c3)
    const walk=style===2||style===4?24:style===3||style===11?15:19
    if(style!==2)stripe(0,walk+5,width-7,12,.006,0xffffff,ASPHALT)
    if(style===9){
      // Второй ряд стоянки со стороны трамвайных путей.
      stripe(-2,44,width-15,11.06,.002,0xf5f2ee,ASPHALT)
      for(let j=0;j<52;j++)stripe(124-j*4.88,45.4,.103,5.19,.014,0xdedbc9,GRAIN)
    }
    if(style===4){
      stripe(-6,82,158,17,.005,0x88af6f,MEADOW)
      stripe(-6,73.46,159,.39,.014,0xdaceb6)
      stripe(-6,90.59,159,.39,.014,0xdaceb6)
      for(let j=0;j<8;j++)stripe(59.3-j*18.54,82,12.06,5.37,.011,0x938457,GRAIN)
    }
    stripe(0,walk-1.11,width-7,.48,.012,0x927c6c,GRAIN)
    stripe(0,walk-1.66,width-7,.36,.011,0x948378,GRAIN)
    const count=Math.floor((width-18)/6.43)
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*6.43
      stripe(u,walk*.44,.205,walk-.49,.008,0xb49883)
      if(style!==2)stripe(u,walk+2.6,.107,4.52,.012,0xe9e5d7,GRAIN)
    }
    if(!detail)continue
    const {decor,roads:g,world}=detail
    const clear=(q:Vec,margin:number)=>!world.blocked(q.x,q.z,margin)&&clearOfRoads(g,q.x,q.z,margin)
    const random=randomSequence(2243+style*531)
    const kinds=['classic','sedan','hatch','van','suv'] as const
    if(style===9)for(let j=0;j<51;j++){
      const p=point(121.56-j*4.88,45.4)
      if(random()<.52||!clear(p,2.95)||world.onPath(p.x,p.z,2,true))continue
      decor.cars.push({...p,kind:kinds[Math.floor(random()*kinds.length)],color:paints[Math.floor(random()*paints.length)],
        key:parkingKey(p.x,p.z),heading:Math.PI*.5-r+(random()-.5)*.064,y:.037})
    }
    for(let j=0;j<count-1;j++){
      const x=(j-(count-2)/2)*6.43
      if(style===2||Math.abs(x)<8||random()>.64)continue
      const p=point(x,walk+1.97)
      if(!clear(p,2.81))continue
      decor.cars.push({...p,kind:kinds[Math.floor(random()*kinds.length)],color:paints[Math.floor(random()*paints.length)],
        key:parkingKey(p.x,p.z),heading:Math.PI*.5-r+(random()-.5)*.045,y:.04})
    }
    for(let i=0;i<5;i++){
      const x=(i-2)*width*.165,v=walk-2.96
      if(Math.abs(x)<9.2)continue
      const p=point(x,v)
      if(!clear(p,1.2))continue
      decor.props.push({...p,kind:'lamp',heading:-r,y:.024})
      if(clear(point(x+2,v),1.2))decor.props.push({...point(x+2,v),kind:'bench',heading:-r,y:.027})
      if(clear(point(x-1.16,v),.61))decor.props.push({...point(x-1.16,v),kind:'bin',heading:-r,y:.028})
    }
    for(let i=0;i<12;i++){
      const x=(random()-.5)*(width-26),v=walk-4-random()*6
      const a=point(x-10,v),b=point(x+10,v)
      if(clear(a,.71)&&clear(b,.71)&&clear(point(x,v),.79))
        decor.walks.push({a,b,style:1+Math.floor(random()*7),phase:random()})
    }
    for(const dir of [-1,1]){
      const x=dir*(half-9),p=point(x,walk-6.1)
      if(style!==2&&clear(p,3.8))decor.props.push({...p,kind:dir===1?'flowers':'kiosk',heading:-r,y:.012})
    }
  }
}
