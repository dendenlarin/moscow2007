import {gridKey,ungrid,type Vec} from '../math.ts'
import {portals} from '../world/academic.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import {STOP,type CityData} from '../world/tiles.ts'
import {ADVERT,Batch,LIT,POSTER,SLABS,white} from './batch.ts'
import {Elevation} from './architecture.ts'
import {boarding} from './tram-stop.ts'
import type {Address} from './plates.ts'
import type {Decor,Prop} from './streets.ts'

const key=(x:number,z:number)=>gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
const board=(x:number,z:number,turn:number,front:number,back:number)=>({x,z,turn,front,back,key:key(x,z)})

export const boards=[
  // Два щита на разделительной. Расстояния оценены по снимку ноября 2008.
  board(-3038.45,7106.55,-.77,4,0),
  board(-2986.45,7028.18,-.69,5,3),
  board(-3002.76,7099.49,-.35,2,3),   // Профсоюзная, 3
  board(-3139.83,7230.65,2.82,0,2),          // Профсоюзная, 14
  board(-3119.6,6802.3,1.98,3,0)      // Дмитрия Ульянова, 13–16
]

// Центр растяжки и боковые смещения стоек от оси разделительной полосы.
const spans=[
  {x:-3004.91,z:7055.56,turn:-.554,sides:[-19.5,1,20.7],sheet:0},
  {x:-2905.48,z:6894.83,turn:-.554,sides:[-19.5,1,20],sheet:1}
]
export const spanPosts=spans.flatMap(a=>a.sides.map(d=>({
  x:a.x+d*Math.cos(a.turn),z:a.z-d*Math.sin(a.turn)
})))

function banner(b:Batch,p:typeof spans[number],d:Decor){
  const a=new Elevation(b,p.x,p.z,p.turn)
  const base=ground(p.x,p.z)
  const posts=p.sides
  b.level=base
  for(const x of posts){
    const [u,,v]=a.pt(x,0,0),y=ground(u,v)-base
    a.box(x,y-.07,0,.24,.71,.24,0x596568)
    a.box(x,y+.64,0,.13,7.36-y,.13,0x909a98)
    d.obstacles.push({x:u,z:v,w:.23,d:.23,heading:0})
  }
  for(let i=0;i<2;i++){
    const l=posts[i],r=posts[i+1],m=(l+r)/2
    for(const y of [6.61,7.8]){
      a.beam(l,y,0,m,y-.14,0,.029,0x444849)
      a.beam(m,y-.14,0,r,y,0,.029,0x444849)
    }
    // Над Профсоюзной два полотна, за площадью одно.
    if(p.sheet&&i===0)continue
    for(const s of [-1,1])a.beam(m+6.14*s,6.53,0,m+6.14*s,7.76,0,.049,0xb7b0a7)
    for(const s of [-1,1]){
      const row=s===1?p.sheet:1-p.sheet
      const face=s===1?a:a.at(0,0,Math.PI)
      face.panel(s*m,6.55,.007,12.25,1.14,white,POSTER,.993,.053,.003,.3165-row*.0625)
    }
  }
  b.level=null
}

const empty=()=>false
const aroundStation=new Set<number>()
for(const p of [...portals,...boards,...spanPosts])for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  aroundStation.add(key(p.x+i*CELL,p.z+j*CELL))
}

function poster(a:Elevation,id:number){
  if(id===4||id===5){
    a.panel(0,3.4,.175,6,3,white,POSTER,.49,.241,id===4?.005:.505,.004)
    return
  }
  // Придуманные макеты. Под рисунком та же полоса, что на перетяжке.
  const cream=0xffefc6
  a.panel(0,3.4,.175,6,3,id===2?0xf9c24b:id===3?0x412d74:0x1552a3)
  a.panel(0,3.4,.181,6,.83,white,ADVERT,.996,.12,.002,(7-id)*.125+.0025)
  if(id===2){
    // Катушка плёнки и компактная «мыльница».
    a.panel(-.8,4.23,.18,4.4,2.17,0xe47529)
    for(let i=0;i<7;i++){
      const x=-2.75+i*.625
      a.panel(x,4.39,.19,.33,.13,cream)
      a.panel(x,6.11,.19,.33,.13,cream)
    }
    a.disk(1.88,5.32,.19,.97,0x29544b)
    for(let i=0;i<5;i++){
      const u=i*Math.PI*.4
      a.disk(1.88+.56*Math.sin(u),5.32+.56*Math.cos(u),.195,.221,cream,.221,8)
    }
    a.panel(-1,4.61,.2,2.85,1.42,0xe3e1cf)
    a.panel(-1.83,5.63,.213,.7,.21,0x262b32)
    a.disk(-.53,5.32,.214,.65,0x344442)
    a.disk(-.53,5.32,.225,.48,0x161e2e)
    a.disk(-.71,5.56,.24,.122,0xb9dfef)
  }else if(id===3){
    for(let i=0;i<5;i++)a.panel(-2.51+i*.57,4.49,.18,.41,.26+i*.35,0xf6a052)
    a.disk(1.66,5.33,.18,.97,0xe54f66)
    a.panel(1.36,4.34,.19,1.17,1.95,0xe9e5e3)
    a.panel(1.36,5.09,.2,1.02,1.1,0x192842)
    a.panel(1.36,5.19,.21,.9,.81,0x49b8cb)
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)
      a.panel(1.03+i*.33,4.45+j*.19,.2,.26,.12,0x4a4663)
  }else{
    for(let i=-9;i<=9;i++){
      const h=.29+1.53*Math.abs(Math.sin(i*.89)*Math.cos(i*.21))
      a.panel(i*.302,5.32-h*.5,.18,.232,h,i%2?0xe1e6de:0xff9f40)
    }
    a.disk(0,5.33,.19,.98,0xe2552d)
    a.arc(0,5.25,.21,.64,.117,cream,.64,0,Math.PI,12)
    for(const s of [-1,1])a.panel(.591*s,4.86,.22,.33,.55,cream)
  }
}

function hoarding(b:Batch,p:typeof boards[number],decor:Decor){
  const a=new Elevation(b,p.x,p.z,p.turn)
  b.level=ground(p.x,p.z)
  const steel=p.front===4?0xebe9d8:0x5f6b6b
  a.box(0,-.23,0,1.19,.41,1.02,0x858380)
  a.box(0,.18,0,.46,3.14,.46,steel)
  a.box(0,3.1,0,5.13,.22,.26,steel)
  a.box(0,3.31,0,6.19,3.18,.32,0xcacbc1)
  for(const s of [-1,1]){
    a.beam(0,2.4,0,s*1.72,3.18,0,.14,steel)
    const face=s===1?a:a.at(0,0,Math.PI)
    poster(face,s===1?p.front:p.back)
    for(const x of [-1.56,1.56]){
      face.box(x,6.42,.37,.09,.08,.92,steel)
      face.box(x,6.36,.74,.57,.14,.23,steel)
      face.panel(x,6.362,.864,.49,.088,0xd9d7c6,LIT)
    }
  }
  decor.obstacles.push({x:p.x,z:p.z,w:.65,d:.65,heading:-p.turn})
  b.level=null
}

export function roadside(b:Batch,k:number,d:Decor,_g:Roads,world:CityData,plates:Address[]){
  // Навесы и указатели остановок уже поставлены в terrain по точкам платформ.
  const reserved:Vec[]=[]
  for(const p of d.props)if(p.kind==='stop'){
    reserved.push(p)
    const a=new Elevation(b,p.x,p.z,-p.heading)
    b.level=null
    // С двух сторон навеса оставляем полосу для прохода вдоль улицы.
    b.quad(a.pt(-3.81,.039,2.16),a.pt(3.81,.039,2.16),a.pt(3.81,.039,-2.16),a.pt(-3.81,.039,-2.16),
      0xe9e4da,SLABS,.75,.425)
    if(p.stopName)a.sign(plates,.008,ground(p.x,p.z)+p.y+2.264,1.167,3.38,.442,
      p.stopName.toUpperCase(),'#184688','#fffdeb')
  }
  for(const p of d.props)if(p.kind==='busSign'&&p.stopName){
    reserved.push(p)
    const a=new Elevation(b,p.x,p.z,-p.heading-Math.PI/2)
    b.level=null
    b.quad(a.pt(-4,.039,1.05),a.pt(3,.039,1.05),a.pt(3,.039,-1.05),a.pt(-4,.039,-1.05),0xe2ddce,SLABS,.7,.21)
    a.sign(plates,0,ground(p.x,p.z)+1.77,.066,2.1,.29,p.stopName.toUpperCase(),'#184688','#fffdeb')
  }
  for(const f of world.owned(k))if(f.kind===STOP&&f.p.length===10){
    const platform=boarding(b,d,plates,f,world)
    reserved.push(platform,{x:platform.poleX,z:platform.poleZ})
  }
  for(const p of boards)if(p.key===k)hoarding(b,p,d)
  for(const p of spans)if(key(p.x,p.z)===k)banner(b,p,d)
  const local=aroundStation.has(k)
  if(!local&&!reserved.length)return empty
  // У шва резервируем место под соседнюю платформу, не создавая второй навес.
  if(local){
    const [i,j]=ungrid(k)
    for(let a=i-1;a<=i+1;a++)for(let c=j-1;c<=j+1;c++){
      if(a===i&&c===j)continue
      for(const f of world.owned(gridKey(a,c)))if(f.kind===STOP)reserved.push(f)
    }
  }
  const close=(x:number,z:number,r:number,kind?:Prop['kind'])=>{
    const radius=kind==='flowers'||kind==='kiosk'?6.34:r+2.45
    for(const p of reserved)if((x-p.x)**2+(z-p.z)**2<radius**2)return true
    if(local){
      for(const p of boards)if((x-p.x)**2+(z-p.z)**2<(kind==='billboard'?85:r+2)**2)return true
      for(const p of spanPosts)if((x-p.x)**2+(z-p.z)**2<(r+.67)**2)return true
    }
    return false
  }
  return close
}
