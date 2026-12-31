import {gridKey,type Vec} from '../math.ts'
import {portals} from '../world/academic.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation,shell} from './architecture.ts'
import {GRAIN,MASONRY,METAL,PANE,tint,type Batch,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

// Южные выходы «Академической» у Профсоюзной, 1. Два снимка 9 ноября 2008 года:
// Akademicheskaja.JPG (13:29) и Площадь_Хо_Ши_Мина.JPG (13:31). Обе точки
// съёмки посчитаны по домам и лестнице, см. docs/places/details-academy.md.
type Detail={decor:Decor;plates:Address[]}

/** Марши с голубой плиткой. Буквы «М» на их парапетах нет, она на стеле. */
export const tiled=new Set([18744,189])
const south=portals.find(p=>p.seed===18744)!
const dark=0x4b4744,cap=0x625c57,tile=0xa5cbe2
const iron=0x3a4144,grey=0x8d9594,blue=0x2c4f9e,red=0xb3232b,white=0xf0efe8

/** Метры от центра ближнего марша. Ось X к проезжей части, D от верхней
 * ступени к площади. Парапет в игре на 70 см шире настоящего, поэтому
 * знак и урна отодвинуты от него к бордюру, указатель — к дому. */
export const exitThings={
  bin:{x:3.66,d:4.75,w:.46,l:.4},
  crossing:{x:4.12,d:5.1,w:.12,l:.12},
  litter:{x:4.3,d:-1.35,w:.34,l:.26},
  advert:{x:4.5,d:-3,w:1.5,l:.26},
  wall:{x:3.8,d:-5.1,w:.12,l:3.9},
  bench:{x:4.08,d:-5.2,w:.42,l:1.9},
  pole:{x:5.3,d:-9.2,w:.2,l:.2},
  pylon:{x:4.45,d:-11.6,w:1.04,l:.34},
  phone:{x:-4.05,d:-7.6,w:1.2,l:1.7},
  pot:{x:-5.3,d:-1.4,w:.72,l:.72},
  pointer:{x:-3.85,d:-21.6,w:.12,l:.12}
} as const
/** Разделительная напротив. Стенки стоят перед концом заезда. */
export const medianThings={
  planterA:{x:22.5,d:11.6,w:5.2,l:1.4,h:.62},
  planterB:{x:26.6,d:11.3,w:2.7,l:1.3,h:.42},
  planterC:{x:28.65,d:10.8,w:1.3,l:1.2,h:.36},
  bowls:{x:18.7,d:12.6,w:.8,l:.8,h:0}
} as const

const at=(x:number,d:number):Vec=>{
  const c=Math.cos(south.rotation),s=Math.sin(south.rotation)
  return {x:south.x+c*x+s*d,z:south.z-s*x+c*d}
}
export const exitPoint=at
const cell=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const cells={
  exit:cell(south),
  pointer:cell(at(exitThings.pointer.x,exitThings.pointer.d)),
  median:cell(at(medianThings.planterA.x,medianThings.planterA.d))
}

/** Облицовка борта и перемычки. Кромка повторяет уклон улицы. */
export function tiledStairs(a:Elevation,drop:number,plates:Address[]){
  const b=a.b,level=b.level!
  const top=(x:number,d:number)=>{
    const [u,,v]=a.pt(x,0,d)
    return ground(u,v)-level+.86
  }
  // Плитка поставлена на торец, поэтому рисунок кладки повёрнут на четверть.
  const face=(l:[number,number],r:[number,number],bottom:number)=>{
    const w=Math.hypot(r[0]-l[0],r[1]-l[1]),h=top(...l)-bottom
    b.quad(a.pt(r[0],bottom,r[1]),a.pt(r[0],top(...r),r[1]),a.pt(l[0],top(...l),l[1]),a.pt(l[0],bottom,l[1]),
      tile,MASONRY,h/.5,w/.25)
  }
  const n=4
  for(let i=0;i<n;i++){
    const d=5.41-i*10.6/n,e=5.41-(i+1)*10.6/n
    face([-2.893,d],[-2.893,e],-drop)
    face([2.893,e],[2.893,d],-drop)
  }
  const beam=top(0,-5.19)-1.05
  face([-2.89,-5.18],[2.89,-5.18],beam)
  a.box(0,beam-.38,-5.17,5.78,.38,.12,0xc9cccb)
  a.sign(plates,0,level+beam-.33,-5.09,4.6,.27,'СТАНЦИЯ   АКАДЕМИЧЕСКАЯ','','#747c81','bold 19px Arial')
}

export const tiledPaint={wall:dark,cap,top:cap,rail:0x39332f}

/** Обод диска, чтобы часы и эмблема не исчезали при взгляде сбоку. */
function rim(a:Elevation,x:number,y:number,d:number,r:number,half:number,color:number){
  const n=20,p=(i:number,v:number)=>{
    const t=i*Math.PI*2/n
    return a.pt(x+Math.cos(t)*r,y+Math.sin(t)*r,d+v)
  }
  for(let i=0;i<n;i++)a.b.quad(p(i,half),p(i,-half),p(i+1,-half),p(i+1,half),color)
}

function crossingSign(a:Elevation){
  const {x,d}=exitThings.crossing
  a.box(x,-.05,d,.076,3.12,.076,grey)
  // Щиток развёрнут к углу дома: на снимке правый край ближе левого.
  const f=a.at(x,d,-.75)
  f.box(0,2.33,.065,.74,.74,.025,0xdfe3e1)
  f.panel(0,2.355,.08,.69,.69,0x1f8fd0)
  const line=(p:number[],w:number)=>{
    for(let i=2;i<p.length;i+=2)f.beam(p[i-2],2.7+p[i-1],.088,p[i],2.7+p[i+1],.088,w,white)
  }
  line([-.25,-.27,-.12,-.27,-.12,-.19,.01,-.19,.01,-.11,.14,-.11,.14,-.03,.3,-.03],.035)
  f.disk(.045,2.965,.09,.04,white,.047,9)
  line([.05,.2,.025,.06],.085)
  line([.03,.06,.05,-.05,-.005,-.1],.045)
  line([.02,.06,-.03,-.06,-.07,-.17],.045)
  line([.08,.18,.12,.08],.028)
  line([.02,.17,-.05,.09],.028)
}

function shelter(a:Elevation){
  const ad=exitThings.advert,l=ad.x-.72,r=ad.x+.72,far=-7.05,y=2.16
  // Торцевой рекламный короб. Рисунок условный, подсветка не показана.
  a.box(ad.x,.02,ad.d,1.12,.3,.2,iron)
  a.box(ad.x,.3,ad.d,1.44,1.86,.22,iron)
  for(const s of [0,Math.PI]){
    const f=a.at(ad.x,ad.d,s)
    f.panel(0,.41,.115,1.22,1.65,0xc9bb95)
    f.panel(0,1.5,.12,1.02,.34,0x74624e)
    f.panel(0,.56,.12,1.02,.2,0xa2563a)
    f.disk(.12,1.14,.12,.23,0xb98c4d,.23,12)
  }
  for(const x of [l,r])a.box(x,-.04,ad.d,.085,2.26,.085,iron)
  for(const d of [-5,far])a.box(l,-.04,d,.075,2.26,.075,iron)
  a.box(r,-.04,far,.075,2.26,.075,iron)
  for(const x of [l,r])a.box(x,y,(ad.d+far)/2,.09,.1,ad.d-far+.5,iron)
  // Стекло сзади и у дальнего торца прозрачно, показаны только его рамы.
  const mid=(ad.d+far)/2,run=ad.d-far
  for(const v of [.26,1.9]){
    a.box(l,v,mid,.04,.05,run,iron)
    a.box(ad.x,v,far,1.44,.05,.04,iron)
  }
  // Дуга перекинута поперёк тротуара, свод тянется вдоль улицы.
  const steps=8,span=.93,rise=.36,near=ad.d+.28,end=far-.24
  const arc=(i:number,d:number,dy=0):P3=>{
    const t=-1+2*i/steps
    return a.pt(ad.x+span*t,y+.08+rise*(1-t*t)+dy,d)
  }
  for(let i=0;i<steps;i++){
    a.b.quad(arc(i,near,.02),arc(i+1,near,.02),arc(i+1,end,.02),arc(i,end,.02),0xd9cfa6)
    a.b.quad(arc(i+1,near),arc(i,near),arc(i,end),arc(i+1,end),0xe9dfb6)
    for(const d of [near,-4.25,-5.75,end])a.b.beam(arc(i,d,.025),arc(i+1,d,.025),.055,iron)
  }
  const {x,d}=exitThings.bench
  for(const s of [-1,1])a.box(x,-.03,d+s*.75,.3,.43,.06,iron)
  for(let i=0;i<4;i++)a.box(x-.15+i*.1,.4,d,.08,.045,1.9,0x8d6e4c)
}

function clockPole(a:Elevation,decor:Decor){
  const {x,d}=exitThings.pole,p=at(x,d)
  // Фонарная опора из общего набора, вынос над проезжей частью.
  decor.props.push({...p,kind:'lamp',heading:-south.rotation,y:.034})
  for(const y of [3.72,4.04])a.beam(x,y,d,x+.4,y,d,.03,iron)
  for(const s of [0,Math.PI]){
    const f=a.at(x+.62,d,s)
    f.disk(0,3.88,.055,.31,0x6b7478,.31,20)
    f.disk(0,3.88,.062,.28,0xf4f3ea,.28,20)
    for(let i=0;i<12;i++){
      const t=i*Math.PI/6
      f.panel(.225*Math.sin(t),3.868+.225*Math.cos(t),.067,.026,.026,0x24282b)
    }
    // На снимке около половины второго, как и в его данных.
    f.beam(0,3.88,.071,.1,3.99,.071,.026,0x24282b)
    f.beam(0,3.88,.074,.01,3.68,.074,.02,0x24282b)
  }
  rim(a,x+.62,3.88,d,.31,.055,0x6b7478)
  a.box(x-.62,3.2,d,.8,1.1,.1,0x39458e)
  for(const y of [3.28,4.2])a.beam(x-.25,y,d,x,y,d,.03,iron)
  for(const s of [0,Math.PI]){
    const f=a.at(x-.62,d,s)
    f.disk(0,3.86,.056,.31,0xf0a03a,.31,16)
    f.panel(0,3.31,.056,.64,.09,0xd9dce6)
  }
}

function pylon(a:Elevation,plates:Address[]){
  const {x,d,w,l}=exitThings.pylon
  a.box(x,-.12,d,w+.14,.2,l+.14,0x6f7274)
  a.box(x,.08,d,w,3.7,l,0x53699c)
  for(const s of [0,Math.PI]){
    const f=a.at(x,d,s),q=l/2
    f.panel(0,.62,q+.006,w-.1,2.42,red,METAL)
    f.panel(0,3.3,q+.006,w-.08,.4,0x7e8dab)
    f.panel(0,3.33,q+.012,w-.12,.34,red)
    f.sign(plates,0,a.b.level!+3.37,q+.022,w-.14,.17,'АКАДЕМИЧЕСКАЯ','#b3232b','#fbf4ea','bold 28px Arial')
    f.panel(0,3.585,q+.02,.5,.035,0xf1dfd8)
    // Круглая эмблема стоит на верхней кромке.
    f.disk(0,4.03,.066,.29,0x5f6a78,.29,20)
    f.disk(0,4.03,.072,.255,white,.255,20)
    const m=[-.15,3.91,-.085,4.16,0,3.98,.085,4.16,.15,3.91]
    for(let i=2;i<m.length;i+=2)f.beam(m[i-2],m[i-1],.08,m[i],m[i+1],.08,.058,red)
  }
  rim(a,x,4.03,d,.29,.066,0x5f6a78)
  a.box(x,3.76,d,.2,.05,.13,0x5f6a78)
}

function phoneBooth(a:Elevation,plates:Address[]){
  const {x,d,w,l}=exitThings.phone,frame=0xb9bfbf
  a.box(x,-.12,d,w,.22,l,0x80827f)
  for(const s of [-1,1])for(const t of [-1,1])a.box(x+s*(w/2-.05),.1,d+t*(l/2-.05),.1,2.02,.1,frame)
  a.box(x,2.12,d,w+.04,.27,l+.04,frame)
  const p=(u:number,v:number)=>a.pt(x+u*(w/2+.1),2.39,d+v*(l/2+.1))
  const peak=a.pt(x,2.68,d)
  for(const [q,r] of [[p(-1,1),p(1,1)],[p(1,1),p(1,-1)],[p(1,-1),p(-1,-1)],[p(-1,-1),p(-1,1)]])
    a.b.triangle(q,r,peak,0x8b9091,METAL)
  for(let i=0;i<4;i++){
    const even=i%2===0,f=a.at(x,d,i*Math.PI/2),width=even?w:l,q=(even?l:w)/2
    if(i<2){
      // К лестнице и к проезжей части обращены зелёные плакаты.
      f.panel(0,.24,q-.02,width-.18,1.82,0x4f9a3a)
      f.panel(0,.36,q-.012,width-.4,.95,0x79b83f)
      f.disk(0,.9,q-.004,.25,0xd8c04a,.17,14)
      f.panel(-.08,1.62,q-.012,width-.5,.13,0xe9efd8)
    }else{
      f.glass(0,.24,q-.02,width-.18,1.82,2,1,0x8c9ea0)
      f.panel(0,1.1,q-.01,width-.18,.05,frame)
    }
    if(!i)f.sign(plates,0,a.b.level!+2.16,q+.03,width-.1,.18,'ТАКСОФОН','#d6d9d4','#2b3a44','bold 28px Arial')
  }
}

function pot(a:Elevation){
  const {x,d,w}=exitThings.pot,r=w/2,n=8
  const p=(i:number,k:number,y:number)=>{
    const t=(i+.5)*Math.PI*2/n
    return a.pt(x+Math.cos(t)*r*k,y,d+Math.sin(t)*r*k)
  }
  const stone=0xb9a39a
  for(let i=0;i<n;i++){
    a.b.quad(p(i+1,.86,-.08),p(i,.86,-.08),p(i,1,.5),p(i+1,1,.5),tint(stone,.92+i%2*.08),GRAIN)
    a.b.quad(p(i+1,1,.5),p(i,1,.5),p(i,.78,.5),p(i+1,.78,.5),tint(stone,1.08))
    a.b.triangle(p(i,.78,.44),p(i+1,.78,.44),a.pt(x,.44,d),0x4d443b)
  }
}

function pointer(a:Elevation,plates:Address[]){
  const {x,d}=exitThings.pointer,green=0x2f7a4e,y=a.b.level!
  a.box(x,-.08,d,.09,3.75,.09,green)
  for(const v of [2.42,3.62])a.beam(x-1.1,v,d,x+1.1,v,d,.035,green)
  for(const s of [0,Math.PI]){
    const f=a.at(x,d,s)
    // Слева банк, справа улица и под ней яркая реклама. Оборот не виден.
    const [u,v]=s?[.61,-.6]:[-.61,.6]
    f.box(u,2.43,0,1.06,1.17,.05,white)
    f.box(v,3.27,0,1.04,.35,.05,white)
    f.box(v,2.43,0,1.04,.8,.05,white)
    if(s)continue
    f.panel(u,2.45,.03,1,.13,0x2e4e93)
    f.panel(u-.07,3.36,.03,.16,.13,0xa3283a)
    f.panel(u+.07,3.36,.03,.16,.13,0x2e4e93)
    f.sign(plates,u,y+2.98,.034,1,.19,'МОСКОВСКИЙ  КРЕДИТНЫЙ  БАНК','#f0efe8','#8f2436','bold 21px Arial')
    f.panel(v,2.47,.03,.98,.72,0xf0a12d)
    f.b.triangle(f.pt(v-.36,2.72,.036),f.pt(v+.3,2.62,.036),f.pt(v+.02,3.12,.036),0x6b3f86)
    f.panel(v-.4,3.3,.03,.18,.29,0x2857a8)
    f.beam(v-.4,3.34,.036,v-.4,3.53,.036,.035,white)
    f.sign(plates,v+.1,y+3.36,.034,.76,.16,'УЛИЦА  КЕДРОВА','#f0efe8','#1f2f55','bold 26px Arial')
  }
}

function planter(a:Elevation,p:{x:number;d:number;w:number;l:number;h:number}){
  const brick=0x9c4a35,dark=0x74342a
  a.box(p.x,-.2,p.d,p.w,p.h+.2,p.l,brick,0x5a4a3c)
  a.box(p.x,p.h-.06,p.d,p.w+.06,.07,p.l+.06,0xa8604a,0x5d4c3d)
  // Вертикальные рёбра видны на всех трёх стенках.
  for(let i=0;i<4;i++){
    const even=i%2===0,f=a.at(p.x,p.d,i*Math.PI/2),width=even?p.w:p.l,q=(even?p.l:p.w)/2
    const n=Math.round(width/.26)
    for(let k=0;k<n;k++)f.panel(((k+.5)/n-.5)*width,-.15,q+.006,.05,p.h+.09,dark)
  }
}

function bowls(a:Elevation){
  const {x,d}=medianThings.bowls,metal=0xc8c9c3
  a.box(x,-.12,d,.72,.2,.72,0x8a8782)
  // Пять изогнутых стоек, на четырёх видны плоские чаши.
  for(const [u,v,h,r] of [[0,0,2.02,.3],[-.52,.1,1.58,.27],[.4,-.12,1.52,.28],[.86,.2,1.08,.27],[-.3,-.4,1.2,0]]){
    a.beam(x+u*.25,.05,d+v*.25,x+u*.72,h*.52,d+v*.72,.07,metal)
    a.beam(x+u*.72,h*.52,d+v*.72,x+u,h,d+v,.06,metal)
    if(!r)continue
    const n=10,p=(i:number,k:number,y:number)=>{
      const t=i*Math.PI*2/n
      return a.pt(x+u+Math.cos(t)*k,y,d+v+Math.sin(t)*k)
    }
    for(let i=0;i<n;i++){
      a.b.quad(p(i+1,.09,h-.02),p(i,.09,h-.02),p(i,r,h+.13),p(i+1,r,h+.13),0xa9a79c)
      a.b.triangle(p(i,r,h+.13),p(i+1,r,h+.13),a.pt(x+u,h+.02,d+v),0x6d675c)
    }
  }
}

type Footprint={x:number;d:number;w:number;l:number}
function occupy(decor:Decor,...things:Footprint[]){
  for(const p of things)decor.obstacles.push({...at(p.x,p.d),w:p.w,d:p.l,heading:-south.rotation})
}
function level(b:Batch,p:{x:number;d:number}){
  const {x,z}=at(p.x,p.d)
  b.level=ground(x,z)
}

export function southExit(b:Batch,key:number,detail?:Detail){
  if(key!==cells.exit&&key!==cells.pointer&&key!==cells.median)return
  const a=new Elevation(b,south.x,south.z,south.rotation),t=exitThings,m=medianThings
  if(key===cells.median){
    for(const p of [m.planterA,m.planterB,m.planterC]){
      level(b,p)
      planter(a,p)
    }
    if(detail){
      level(b,m.bowls)
      bowls(a)
      occupy(detail.decor,m.planterA,m.planterB,m.planterC,m.bowls)
      const near=Object.values(m).map(p=>({...at(p.x,p.d),r:Math.max(p.w,p.l)/2+.6}))
      detail.decor.plants=detail.decor.plants.filter(p=>!near.some(q=>(p.x-q.x)**2+(p.z-q.z)**2<q.r**2))
    }
  }
  if(detail&&key===cells.pointer){
    level(b,t.pointer)
    pointer(a,detail.plates)
    occupy(detail.decor,t.pointer)
  }
  if(detail&&key===cells.exit){
    const {decor,plates}=detail
    level(b,t.crossing)
    crossingSign(a)
    level(b,t.bin)
    a.box(t.bin.x,-.05,t.bin.d,t.bin.w,.77,t.bin.l,0xc4c8c6)
    a.box(t.bin.x,.72,t.bin.d,t.bin.w+.03,.13,t.bin.l+.03,0x24272a)
    level(b,t.litter)
    for(const s of [-1,1])a.box(t.litter.x+s*.15,-.05,t.litter.d,.03,.95,.03,0x1f4a34)
    a.box(t.litter.x,.32,t.litter.d,.29,.52,.24,0x2a6b48,0x17301f)
    level(b,{x:t.advert.x,d:-5})
    shelter(a)
    level(b,t.pole)
    clockPole(a,decor)
    level(b,t.pylon)
    pylon(a,plates)
    level(b,t.phone)
    phoneBooth(a,plates)
    level(b,t.pot)
    pot(a)
    occupy(decor,t.bin,t.crossing,t.litter,t.advert,t.wall,t.bench,t.pole,t.pylon,t.phone,t.pot)
  }
  b.level=null
}

/** Павильон у дома 24 с двумя шатрами. Лицом к лестнице «Принт» и «Билет». */
export function pressPavilion(b:Batch,f:Feature,plates?:Address[]){
  const h=f.height,navy=0x31406f,frame=0x263c8c,truss=0x2f67b4,roof=0x3a3d42
  shell(b,f,0x6f7684,navy,roof,GRAIN)
  eachWall(b,f.p,(w,width)=>{
    if(width<2.4)return
    const front=Math.cos(w.turn-south.rotation)>.99&&width>5
    const y=ground(w.x,w.z)-b.level!
    w.box(0,h-.62,.07,width,.6,.2,blue)
    w.panel(0,y-.25,.02,width,.6,0x565a60)
    if(front)return
    // Бока и задняя сторона не сняты: те же синие рамы без надписей.
    if(plates){
      const n=Math.max(1,Math.round(width/1.4)),step=width/n
      for(let i=0;i<n;i++){
        const x=(i+.5)*step-width/2
        w.panel(x,y+.4,.03,step-.06,h-1.1-y,frame)
        w.glass(x,y+.48,.05,step-.24,h-1.26-y,1,2,0x7f8f98)
      }
    }else w.panel(0,y+.4,.03,width-.1,h-1.1-y,0x4c5f86,PANE,3,1)
  })
  const a=new Elevation(b,south.x,south.z,south.rotation),d=-31.9
  // Две крутые крыши под синими фермами.
  for(const [l,r] of [[-3.35,.35],[.35,4.05]]){
    const e=-32.02,back=-37.7,y=h+.03,m=(l+r)/2,k=(e+back)/2
    const p=[a.pt(l,y,e),a.pt(r,y,e),a.pt(r,y,back),a.pt(l,y,back)],peak=a.pt(m,y+1.35,k)
    for(let i=0;i<4;i++)b.triangle(p[i],p[(i+1)%4],peak,tint(roof,i%2?.8:1.05),METAL)
    if(!plates)continue
    const up=(q:P3,v:number):P3=>[q[0],q[1]+v,q[2]]
    const top=up(peak,.38)
    for(const q of p){
      const mix=(s:P3,e:P3,t:number):P3=>[s[0]+(e[0]-s[0])*t,s[1]+(e[1]-s[1])*t,s[2]+(e[2]-s[2])*t]
      const low=up(q,.06),high=up(q,.42)
      b.beam(low,up(peak,.04),.06,truss)
      b.beam(high,top,.06,truss)
      b.beam(low,high,.06,truss)
      // Раскосы между поясами фермы.
      for(let i=0;i<4;i++)b.beam(mix(low,peak,i/4),mix(high,top,(i+.8)/4),.035,truss)
    }
  }
  if(!plates)return
  const base=ground(at(0,d).x,at(0,d).z)-b.level!,top=h-.64
  // Левая половина под «Принтом», правая под «Билетом».
  a.box(2.1,h-.63,d+.1,3.15,.62,.22,0xc9402a)
  a.sign(plates,2.15,h-.53,d+.225,2.45,.4,'БИЛЕТ','#c9402a','#fbf3ea','bold 34px Arial')
  a.disk(-1.35,h-.32,d+.185,.56,0x8fb6e0,.21,18)
  a.sign(plates,-1.35,h-.42,d+.2,.8,.19,'ПРИНТ','','#1d3b86','bold 34px Arial')
  const door=(x:number,w:number)=>{
    a.panel(x,base,d+.03,w,top-base,frame)
    const n=w>1.7?4:3,step=(w-.12)/n
    for(let i=0;i<n;i++)for(let j=0;j<3;j++){
      const u=x+(i-(n-1)/2)*step,v=base+.14+j*(top-base-.2)/3
      a.glass(u,v,d+.05,step-.12,(top-base-.2)/3-.1,1,1,0x8c9aa6)
      if((i+j)%3===0)a.panel(u,v+.1,d+.062,step*.45,.24,0xdfe0d8)
    }
  }
  door(-1.15,1.65)
  door(2.35,1.85)
  a.panel(-2.5,base+.05,d+.04,.95,top-base-.1,0xa84062)
  a.panel(-2.5,base+.12,d+.05,.72,.45,0x36323a)
  a.panel(-2.5,top-.55,d+.05,.72,.05,0xf0d9df)
  a.panel(-2.5,top-.68,d+.05,.6,.05,0xf0d9df)
  a.panel(.15,base+.75,d+.04,.75,top-base-.8,0xc64234)
  a.panel(.15,base+1.12,d+.05,.62,.42,0xe9e3dc)
  a.panel(1,base,d+.03,.7,top-base,0x5d6470)
  a.panel(3.5,base+.5,d+.04,.4,top-base-.55,0x40202a)
  a.panel(3.5,top-.42,d+.05,.26,.28,0xd9473f)
  // Овалы на стойках над козырьком.
  for(const [x,y,text] of [[-2.3,h+.62,'ЖУРНАЛЫ'],[.2,h+.72,'КНИГИ']] as const){
    for(const s of [-1,1])a.beam(x+s*.3,h-.05,d+.1,x+s*.3,y,d+.1,.04,truss)
    a.disk(x,y,d+.14,.78,0xd9d6e6,.42,22)
    a.disk(x,y,d+.15,.745,0x54408f,.385,22)
    const back=a.at(x,d+.1,Math.PI)
    back.disk(0,y,0,.78,0x54408f,.42,22)
    a.sign(plates,x,y-.13,d+.165,1.24,.24,text,'','#f4f1f8','bold 34px Arial')
  }
}
