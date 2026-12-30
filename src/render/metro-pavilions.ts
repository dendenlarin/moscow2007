import {leninskyBuilding,roofAd} from './leninsky.ts'
import {pavilionPlan,leninskyFront} from '../world/metro-pavilions.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {CURTAIN,FELT,GRAIN,LIT,OFFICE,PLAIN,POSTER,SLABS,white,type Batch} from './batch.ts'
import type {Address} from './plates.ts'

type Plan=NonNullable<ReturnType<typeof pavilionPlan>>
const ivory=0xeee9da,aluminium=0xbfc6bf,graphite=0x383c3e,stone=0x615954

// Два места в атласе вместо растяжки длинной надписи на одну ячейку.
function title(a:Elevation,p:Plan,plates:Address[],y:number,d:number,w:number,h:number){
  const c=(p.left+p.right)/2
  const word=(x:number,width:number,text:string)=>
    a.sign(plates,c+w*x,y,d,w*width,h,[...text].join('  '),'','#555451','bold 27px Arial')
  word(-.32,.36,'СТАНЦИЯ')
  word(.199,.602,p.entry.name.toUpperCase())
}

// Ось буквы и центр створок лежат на одной нормали к стене. Лицевая
// плоскость козырька проходит над outside, стоек на пути игрока нет.
function emblem(a:Elevation,y:number,d:number){
  const edge=[[-.8,0,-.55,0],[-.43,1.04,-.37,.53],[0,.49,0,.026],
    [.43,1.04,.37,.53],[.8,0,.55,0]]
  for(let i=1;i<edge.length;i++){
    const [x,h,u,v]=edge[i-1],[r,t,s,k]=edge[i]
    a.b.quad(a.pt(x,y+h,d),a.pt(u,y+v,d),a.pt(s,y+k,d),a.pt(r,y+t,d),0xe3262b,LIT)
    a.b.quad(a.pt(r,y+t,d-.11),a.pt(s,y+k,d-.11),a.pt(u,y+v,d-.11),a.pt(x,y+h,d-.11),0x982328)
    a.b.quad(a.pt(x,y+h,d-.11),a.pt(x,y+h,d),a.pt(r,y+t,d),a.pt(r,y+t,d-.11),0x8c2023)
    a.b.quad(a.pt(u,y+v,d),a.pt(u,y+v,d-.11),a.pt(s,y+k,d-.11),a.pt(s,y+k,d),0x752027)
  }
  for(const s of [-1,1])a.box(s*.66,y-.04,d-.05,.5,.13,.14,0xb61e27,0xfb5041)
}

function doors(a:Elevation,y:number,plates?:Address[]){
  // На Ленинском две группы разнесены на 15 м. Низ каждой повторяет
  // свою отметку тротуара, фрамуга под общим козырьком горизонтальна.
  const sill=ground(a.x,a.z)-a.b.level!+.045,head=y+2.35
  a.panel(0,sill-.19,.052,4.94,y+2.91-sill,aluminium)
  a.glass(0,sill+.12,.073,4.76,head-sill-.17,4,1,0x697972,CURTAIN)
  a.panel(0,head,.083,4.76,.31,0x252928)
  if(!plates)return
  // Вторая пара дверей видна в глубине за раздвинутыми наружными
  // створками. Переход между сценами по-прежнему у стекла.
  for(let i=-2;i<=2;i++)a.box(i*1.19,sill+.02,.101,.078,head-sill-.03,.08,aluminium)
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      const x=s*1.19+t*.12
      a.box(x,sill+.78,.158,.044,.48,.096,0xe2d6b7)
      a.panel(s*1.19+t*.58,sill+1.66,.102,.36,.1,0xf2f1e4)
    }
    const leaf=a.at(s*2.05,.17,s*.235)
    leaf.glass(0,sill+.1,0,.68,head-sill-.15,1,1,0x475e63,CURTAIN)
    leaf.panel(0,sill+.91,.012,.68,.069,aluminium)
    leaf.panel(-s*.32,sill+.05,.016,.047,head-sill-.08,aluminium)
    leaf.panel(-s*.24,sill+.71,.024,.044,.52,0xe2d6b7)
  }
  a.panel(0,sill+.89,.109,4.73,.049,aluminium)
  a.box(0,sill-.18,.109,4.98,.2,.24,stone,0xb5b3a5)
  a.box(0,head-.11,.166,4.94,.09,.221,graphite)
  a.panel(0,head-.093,.282,4.55,.047,0xffefbf,LIT)
  a.sign(plates,0,y+2.365,.108,3.3,.28,'ВХОД В МЕТРО','','#fff2c5')
}

// Три гранёные витрины Шаболовской. Фаска видна при подходе сбоку,
// но даже её ближнее ребро остаётся в пределах радиуса пешехода 0,31 м.
function shop(a:Elevation,y:number,top:number,slot:number,plates?:Address[]){
  const dy=top-y
  for(const s of [-1,0,1]){
    const face=s?a.at(s*1.68,.136,s*Math.atan2(.202,1.12)):a
    const w=s?Math.hypot(1.12,.202):2.24,d=s?0:.237
    face.panel(0,y-.17,d,w,dy+.17,stone)
    face.panel(0,y+.31,d+.01,w,dy-.31,0xd3d1c5)
    face.glass(0,y+2.91,d+.025,w-.084,dy-3.04,1,1,0x566468,CURTAIN)
    if(!plates){
      face.panel(0,y+.42,d+.026,w-.12,1.86,0x646251)
      continue
    }
    // Одна витрина непрерывно переходит с откоса на центральную часть.
    face.display(0,y+.42,d+.026,w-.12,1.86,slot,s<0?0:s>0?.75:.25,0,s?.25:.5,1)
    face.panel(0,y+2.32,d+.033,w-.08,.058,0xffdb94,LIT)
    face.panel(0,top-.51,d+.045,w,.05,aluminium)
  }
  if(plates&&slot!==4)a.sign(plates,0,y+2.41,.285,2.05,.34,
    slot===15?'ЦВЕТЫ':'ПОДАРКИ','#913632','#ffe7a4')
}

// Существующие рисунки из общего атласа. Нижняя адресная полоса
// плаката с пальто относится к другому району, поэтому обрезаем её.
function roofBoards(a:Elevation,y:number,near:boolean){
  for(const side of [-1,1]){
    const x=side*5.18
    for(const s of [-1,1]){
      a.box(x+s*2.7,y,-1.65,.145,1.8,.15,graphite)
      if(near)a.beam(x+s*2.7,y,-1.65,x,y+1.59,-1.65,.085,graphite)
    }
    a.box(x,y+1.62,-1.65,7.52,3.72,.22,graphite)
    a.panel(x,y+1.71,-1.51,7.33,3.54,white,POSTER,.49,side<0?.195:.241,
      side<0?.005:.505,side<0?.05:.004)
    if(near)for(const d of [-2.7,0,2.7]){
      a.beam(x+d,y+5.33,-1.65,x+d,y+6.03,-.91,.042,graphite)
      a.box(x+d,y+5.99,-.91,.23,.12,.19,graphite)
    }
  }
}

function shabolovskaya(a:Elevation,p:Plan,y:number,plates?:Address[]){
  const {left:l,right:r,gap:d}=p,w=r-l,c=(l+r)/2,soffit=y+5.08,h=y+7.86
  a.panel(c,y-.24,.016,w,.99,stone,GRAIN,w/4,.22)
  a.panel(2.55,y+.07,.026,20.25,4.99,0x403f3c)
  a.glass(-10.2,y+.68,.044,4.88,4.21,3,2,0x4f5651,CURTAIN)
  a.glass(0,y+2.73,.044,4.81,2.16,4,1,0x6a7668,CURTAIN)
  for(const [x,slot] of [[-5.22,15],[5.22,4],[10.37,5]]){
    const [u,,v]=a.pt(x,0,0)
    shop(a.at(x,0),ground(u,v)-a.b.level!+.04,soffit,slot,plates)
  }
  a.ledge(c,soffit,d/2,w+.52,h-soffit,d,ivory)
  a.panel(c,soffit+.84,d+.016,w+.51,.041,0xa39e91)
  a.box(0,h-.42,d-.054,2.05,1.59,.18,0xcac9be)
  emblem(a,h-.19,d+.145)
  if(plates){
    for(let i=-5;i<=5;i++)a.panel(c+i*2.63,soffit+.89,d+.015,.022,1.87,0xccc8b9)
    title(a,p,plates,soffit+.056,d+.046,23.5,.755)
  }
  // Отступающий корпус на кровле оставляет открытым передний парапет.
  a.box(1.04,h-.06,-16.16,24.1,2.72,13.4,0xc9bca5,0x817c71)
  a.glass(1.04,h+.36,-9.434,22.64,1.44,15,1,0x7d817f,OFFICE)
  roofBoards(a,h,!!plates)
}

// Узор из смещённых прямоугольных просветов. Тёмная глубина с более
// светлым нижним откосом вместо отдельных коробок для каждого блока.
function screen(a:Elevation,x:number,w:number,y:number,near:boolean){
  a.panel(x,y-.22,.028,w,.84,stone)
  a.panel(x,y+.48,.042,w,3.98,ivory)
  const rows=near?8:4,cols=Math.floor(w/(near?1.18:2.36))
  const dx=(w-.21)/cols,h=3.72/rows
  for(let j=0;j<rows;j++){
    const bottom=y+.61+j*h
    for(let i=0;i<cols;i++){
      const u=x+(i-(cols-1)/2)*dx,shift=(j%2?1:-1)*dx
      a.panel(u-.15*shift,bottom+h*.19,.061,dx*.59,h*.6,0x776b59,PLAIN,1,1,0,0,0x252722)
      if(near)a.panel(u+.31*shift,bottom+.017,.061,dx*.166,h-.034,0x615d52,PLAIN,1,1,0,0,0x252522)
    }
  }
  a.box(x,y+.43,.073,w+.12,.14,.174,ivory)
}

// Передний и южный свесы — единая изогнутая плита с видимым снизу
// подшивным потолком. Последний пролёт приподнят над решёткой.
function wing(a:Elevation,p:Plan,y:number,near:boolean){
  const {left:l,right:r,gap:d}=p,n=near?6:3
  const depths=near?[-14.6,0,d*.35,d*.7,d]:[-14.6,0,d]
  const edge=(i:number,h:number,depth:number)=>{
    const t=Math.max(0,(i-1)/(n-1))
    const x=i===0?l-.65:r-2+4.8*t
    return a.pt(x,y+4.4+h+.73*t*t+.36*Math.max(0,depth/d)**2,depth)
  }
  for(let i=0;i<n;i++){
    for(let j=1;j<depths.length;j++){
      const q=depths[j-1],s=depths[j]
      a.b.quad(edge(i,0,q),edge(i+1,0,q),edge(i+1,0,s),edge(i,0,s),0xbcb7a6)
      a.b.quad(edge(i,.44,s),edge(i+1,.44,s),edge(i+1,.44,q),edge(i,.44,q),ivory)
      if(i===0)a.b.quad(edge(0,0,q),edge(0,0,s),edge(0,.44,s),edge(0,.44,q),ivory)
      if(i===n-1)a.b.quad(edge(n,0,s),edge(n,0,q),edge(n,.44,q),edge(n,.44,s),ivory)
    }
    const back=depths[0]
    a.b.quad(edge(i+1,0,back),edge(i,0,back),edge(i,.44,back),edge(i+1,.44,back),ivory)
    a.b.quad(edge(i,0,d),edge(i+1,0,d),edge(i+1,.44,d),edge(i,.44,d),ivory)
  }
  const x=(l+r)/2
  a.box(x,y+4.64,d-.036,16.3,.81,.19,ivory)
  a.box(0,y+5.45,d-.063,1.94,.085,.23,graphite)
  emblem(a,y+5.55,d+.041)
}

function oktyabrskaya(a:Elevation,p:Plan,f:Feature,y:number,plates?:Address[]){
  const {left:l,right:r,gap:d}=p,near=!!plates,split=2.58
  const start=l+.54,span=split-start
  a.panel(start+span/2,y-.21,.018,span,4.76,graphite)
  a.glass(start+span/2,y+2.71,.036,span-.1,1.74,9,1,0x837c60,CURTAIN)
  a.glass((start-2.55)/2,y+.17,.036,-2.55-start,2.4,6,1,0x696b5d,CURTAIN)
  a.box(l+.21,y-.18,.065,.42,4.77,.17,ivory)
  if(near){
    for(let i=0;i<=9;i++)a.panel(start+span*i/9,y+2.69,.06,.076,1.79,aluminium)
    a.panel((start-2.55)/2,y+.94,.06,-2.55-start,.1,aluminium)
    a.panel(start+span/2,y+4.32,.066,span-.37,.046,0xffedb5,LIT)
  }
  screen(a,(r+split)/2,r-split,y,near)
  // Стена 8→7 перпендикулярна Якиманке с небольшой поправкой на угол.
  const wall=f.p,turn=Math.atan2(wall[17]-wall[15],wall[14]-wall[16])
  screen(new Elevation(a.b,wall[16],wall[17],turn),7.3,14.6,y,near)
  wing(a,p,y,near)
  roofAd(a.at((l+r)/2,-1.92),y+5.23,plates,true)
  if(plates)title(a,p,plates,y+4.72,d+.087,15.46,.66)

  // Низкий тёмный купол позади козырька.
  const n=near?20:10
  const rim=(i:number,r:number,h:number)=>{
    const t=i*Math.PI*2/n
    return a.pt(1+r*Math.sin(t),y+h,-11.3+r*Math.cos(t))
  }
  const peak=a.pt(1,y+6.36,-11.3)
  for(let i=0;i<n;i++){
    const left=rim(i,5.32,5.83),right=rim(i+1,5.32,5.83)
    a.b.triangle(peak,left,right,0x535856,FELT)
    a.b.quad(left,rim(i,8.8,4.52),rim(i+1,8.8,4.52),right,0x494e4e,FELT)
  }
}

// Тонкое мощение повторяет те же треугольники рельефа, что и тротуар.
// У Шаболовской до первой линии PATH (grounds/-1_1, 215) около 41 м.
function paving(a:Elevation,p:Plan,sh:boolean){
  const b=a.b,base=b.level
  b.level=null
  const slabs=(l:number,r:number,from:number,to:number)=>{
    const pt=(x:number,d:number)=>a.pt(x,-.018,d)
    b.quad(pt(l,to),pt(r,to),pt(r,from),pt(l,from),0xd1c7b9,SLABS,
      (r-l)/8,(to-from)/8,l/8,-to/8)
  }
  const edge=sh?7.2:3.85
  slabs(p.left,p.right,-.08,edge)
  if(sh)slabs(-3.65,3.65,edge,41)
  b.level=base
}

/** Вызывается после foundation в обоих режимах. Уровень и высоты
 * табличек относительны основанию, его прибавляет building ровно раз. */
export function metroPavilion(b:Batch,f:Feature,plates?:Address[]){
  if(f.seed===29938||f.seed===48338){
    if(!leninskyBuilding(b,f,plates,doors))return false
    const site=leninskyFront(f)!
    const a=new Elevation(b,site.x,site.z,site.turn)
    emblem(a,ground(site.x,site.z)-b.level!+3.68,2.52)
    return true
  }
  const p=pavilionPlan(f)
  if(!p)return false
  const sh=p.entry.station==='shabolovskaya',a=new Elevation(b,p.x,p.z,p.turn)
  const y=ground(p.x,p.z)-b.level!+.045,h=y+(sh?7.86:4.55)
  b.walls(f.p,-.075,h+.075,sh?0xb7ac9a:0xbcb8a9,GRAIN,6,1.6,ivory)
  b.plane(f.p,h,0x7d7e76,FELT)
  paving(a,p,sh)
  doors(a,y,plates)
  if(sh)shabolovskaya(a,p,y,plates)
  else oktyabrskaya(a,p,f,y,plates)
  return true
}
