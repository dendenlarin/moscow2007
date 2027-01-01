import {TAU} from '../math.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {Batch,METAL,PANE,tint,type P3} from './batch.ts'
import type {Address} from './plates.ts'

/** Главный дом усадьбы Черёмушки-Знаменское: Большая Черёмушкинская, 25,
 * строение 1. Конный двор через улицу лежит в estate.ts. */
export const isManor=(f:Feature)=>f.seed===50789&&f.p.length===16&&
  f.house?.street==='Большая Черёмушкинская улица'&&f.house.no==='25'&&
  Math.hypot(f.x+2079.3,f.z-8055)<2

const wall=0xf3e3c8,trim=0xf1ece0,stone=0xa9a59a,tin=0xb4babb,frame=0xf2efe6,dark=0x33383a,pane=0x3c444a,far=0x6a747a

// Парадная стена по контуру: от северо-восточного угла к юго-западному.
const left=[-2068.5,8037.8],right=[-2099.4,8057],length=Math.hypot(right[0]-left[0],right[1]-left[1])
const ux=(right[0]-left[0])/length,uz=(right[1]-left[1])/length
/** Ось портика от левого угла. Двухэтажная часть симметрична ей. */
const axis=19.46
const deep=18.1,half=13.45,eaves=11.75,wing=6.25
const ends=[[-axis,-half],[half,length-axis]] as const
/** Окна двухэтажной части по три с каждой стороны от портика и за ним. */
const outer=[7.15,9.65,12.05],inner=[-3.65,0,3.65]

export const manorFront=(b:Batch)=>new Elevation(b,left[0]+ux*axis,left[1]+uz*axis,Math.atan2(-uz,ux))

function light(a:Elevation,x:number,y:number,w:number,h:number,rows:number){
  a.panel(x,y-.09,.03,w+.2,h+.18,frame)
  a.glass(x,y,.05,w,h,1,rows/2,pane,PANE)
}
/** Полукруг над окном: белый наличник и тёмное стекло с переплётом. */
function fan(a:Elevation,x:number,y:number,r:number,d:number,band=.13){
  a.arc(x,y,d,0,r+band,frame,0,0,Math.PI,8)
  a.arc(x,y,d+.02,0,r,pane,0,0,Math.PI,8)
  for(const t of [Math.PI/3,Math.PI*2/3])
    a.beam(x,y,d+.03,x+Math.cos(t)*r,y+Math.sin(t)*r,d+.03,.05,frame)
}
function arched(a:Elevation,x:number,y:number,w:number,h:number){
  light(a,x,y,w,h,4)
  fan(a,x,y+h,w/2,.06)
}
/** Трёхчастное окно крыла с аркой над средней створкой. */
function serliana(a:Elevation,x:number,k:number){
  a.panel(x,.7,.03,3.9*k,2.85,trim)
  for(const s of [-1,1])a.glass(x+s*1.4*k,.85,.05,.62*k,2.45,.5,2,pane,PANE)
  a.glass(x,.85,.05,1.4*k,2.45,1,2,pane,PANE)
  a.ledge(x,3.45,.08,3.95*k,.16,.18,trim)
  fan(a,x,3.61,.86*k,.04,.2)
}

function wings(a:Elevation,near:boolean){
  for(const [l,r] of ends){
    const w=r-l,x=(l+r)/2,k=Math.min(1,(w-.4)/3.9),out=l<0?-1:1
    a.box(x,-.6,-deep/2,w,wing+.6,deep,wall,tin)
    if(!near){
      a.panel(x,.8,.03,3.3*k,2.7,far)
      a.box(x,wing,-deep/2,w,1,deep,trim,tin)
      continue
    }
    const side=a.at(out<0?l:r,-deep/2,out*Math.PI/2),back=a.at(x,-deep,Math.PI)
    serliana(a,x,k)
    // Русты на наружном углу, карниз и балюстрада по краю кровли.
    for(let i=0;i<9;i++)a.panel((out<0?l:r)-out*(i%2?.27:.4),.4+i*.62,.02,i%2?.5:.76,.56,trim)
    for(const [e,s] of [[a.at(x,0),w],[side,deep],[back,w]] as const){
      e.panel(0,-.6,.03,s,1,stone)
      e.ledge(0,wing-.32,.12,s+.4,.32,.44,trim)
      e.panel(0,wing-.75,.02,s,.1,trim)
      e.rail(0,wing,-.1,s-.1,.95,trim,.26)
      for(const q of [-1,1])e.box(q*(s/2-.25),wing,-.12,.42,1.02,.3,trim)
    }
  }
}

function body(a:Elevation,near:boolean){
  const w=half*2
  a.box(0,-.6,-deep/2,w,eaves+.6,deep,wall,tin)
  const back=a.at(0,-deep,Math.PI)
  const sides=[[a,w],[back,w],[a.at(-half,-deep/2,-Math.PI/2),deep],[a.at(half,-deep/2,Math.PI/2),deep]] as const
  for(const [e,s] of sides){
    e.ledge(0,eaves-.4,.2,s+1.1,.4,.7,trim)
    if(!near)continue
    e.panel(0,-.6,.02,s,1,stone)
    e.ledge(0,5.9,.05,s+.2,.26,.16,trim)
    e.ledge(0,eaves-.92,.05,s+.2,.12,.16,trim)
  }
  // Задний фасад на снимках не виден: те же оси окон, без дверей и портика.
  for(const e of [a,back]){
    if(!near){
      for(const y of [.8,7.1])for(const s of [-1,1])for(const x of outer)e.panel(s*x,y,.03,1.2,y<1?2.7:2,far)
      continue
    }
    for(const x of [...outer.map(x=>-x),...inner,...outer]){
      light(e,x,7.1,1.1,2,3)
      if(e===back||Math.abs(x)>4)light(e,x,.8,1.12,2.7,4)
    }
  }
  if(!near){
    for(const x of inner){a.panel(x,.5,.03,1.2,3.4,far);a.panel(x,7.1,.03,1.1,2,far)}
    return
  }
  for(const s of [-1,1]){
    // Среднее нижнее окно в раме из пилястр с карнизом.
    for(const q of [-1,1])a.box(s*outer[1]+q*1.15,-.1,.06,.6,4.2,.14,trim)
    a.box(s*outer[1],4.1,.06,3.05,.34,.16,trim)
    a.ledge(s*outer[1],4.44,.14,3.3,.18,.34,trim)
    a.box(s*(half-.18),.3,.12,.13,eaves-.7,.13,tin)
    a.box(s*1.85,3.3,.16,.22,.42,.22,dark)
  }
  for(const x of [-3.65,3.65])arched(a,x,.75,1.2,2.55)
  // Средний проём служит дверью.
  a.panel(0,.35,.03,1.45,3,frame)
  for(const s of [-1,1]){
    a.panel(s*.33,.45,.045,.56,.75,tint(frame,.9))
    a.glass(s*.33,1.28,.05,.54,2,.5,1.5,pane,PANE)
  }
  fan(a,0,3.35,.62,.06)
  // Доски у входа видны, но не читаются.
  for(const [x,y,u,h] of [[-5.3,2,.65,.85],[1.85,1.9,.6,.75],[12.95,1.6,.45,.4]])a.panel(x,y,.04,u,h,dark)
}

function portico(a:Elevation,near:boolean){
  const w=12.1,d=4,sill=.35,top=10.1
  a.box(0,-.6,d/2,w,.6+sill,d,stone,tint(stone,1.12))
  for(const x of [-5.3,-1.77,1.77,5.3]){
    if(near)a.column(x,sill,d-.8,.54,top-sill,trim,12)
    else a.box(x,sill,d-.8,.95,top-sill,.95,trim)
  }
  if(near)for(const s of [-1,1])a.box(s*5.45,sill,.12,.85,top-sill,.24,trim)
  a.ledge(0,top,d/2-.05,w-.35,1.12,d-.1,trim)
  a.ledge(0,top+1.12,d/2+.1,w+.75,.36,d+.5,trim)
  if(near){
    a.panel(0,top+.5,d-.08,w-.35,.07,tint(trim,.82))
    for(let i=0;i<27;i++)a.panel((i-13)*.455,top+.92,d-.06,.2,.17,tint(trim,.8))
  }
  const y=top+1.48,rise=1.95,edge=w/2+.45,face=d+.1
  if(near)a.pediment(0,y,face,w,rise-.2,trim,wall)
  else a.b.triangle(a.pt(-edge,y,face),a.pt(edge,y,face),a.pt(0,y+rise,face),tint(trim,.94))
  // Двускатная кровля уходит под основание бельведера.
  const e=(x:number,h:number,q:number)=>a.pt(x,y+h,q)
  a.b.quad(e(-edge,.18,face+.2),e(0,rise+.24,face+.2),e(0,rise+.24,-5),e(-edge,.18,-5),tin,METAL,3,3)
  a.b.quad(e(0,rise+.24,face+.2),e(edge,.18,face+.2),e(edge,.18,-5),e(0,rise+.24,-5),tin,METAL,3,3)
}

function belvedere(a:Elevation,near:boolean){
  const front=-4.9,s=4.35,base=13,top=16.2,mid=front-s
  // Скаты от карниза к кубу.
  const o=half+.5,rim=(k:number,w:number,d:number,y:number):P3=>a.pt([-1,1,1,-1][k%4]*w,y,mid+[1,1,-1,-1][k%4]*d)
  for(let k=0;k<4;k++){
    const outerRim=(i:number):P3=>a.pt([-1,1,1,-1][i%4]*o,eaves+.02,i%4<2?.5:-deep-.5)
    a.b.quad(outerRim(k),outerRim(k+1),rim(k+1,s,s,base),rim(k,s,s,base),tin,METAL,k%2?6:9,4)
  }
  a.box(0,eaves,mid,s*2,top-eaves,s*2,wall,tin)
  a.ledge(0,top-.34,mid,s*2+.7,.34,s*2+.7,trim)
  // Полукруглое и круглые окна видны только с парадной стороны.
  const e=a.at(0,front)
  fan(e,0,14.25,.95,.03,.14)
  for(const x of [-2.75,2.75]){e.disk(x,14.75,.03,.5,frame,.5,10);e.disk(x,14.75,.05,.37,pane,.37,10)}
  // Пологий жестяной купол и шпиль.
  const n=near?16:8,rings=near?3:2,r=3.1,h=1.05
  const p=(i:number,k:number)=>{
    const t=TAU*i/n,q=k/rings*Math.PI/2
    return a.pt(Math.cos(t)*r*Math.cos(q),top+h*Math.sin(q),mid+Math.sin(t)*r*Math.cos(q))
  }
  for(let k=0;k<rings;k++)for(let i=0;i<n;i++){
    if(k===rings-1)a.b.triangle(p(i+1,k),p(i,k),p(i,k+1),tin)
    else a.b.quad(p(i+1,k),p(i,k),p(i,k+1),p(i+1,k+1),tin)
  }
  a.box(0,top+h-.05,mid,.09,1.2,.09,dark)
  a.box(-7.5,12,-8,.8,1.9,.8,trim,stone)
}

/** Дом по снимку Cheremushki Estate Flickr 06. Высоты сняты по ширине
 * портика 12,1 м в контуре: карниз 11,75 м, щипец 13,7 м, купол 17,2 м. */
export function manor(b:Batch,f:Feature,plates?:Address[]){
  if(!isManor(f))return false
  const a=manorFront(b),near=!!plates
  wings(a,near)
  body(a,near)
  portico(a,near)
  belvedere(a,near)
  return true
}
