import {gridKey,mix,randomSequence,TAU,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {GRAIN,LIT,METAL,type Batch,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

// Большая Черёмушкинская у красного корпуса 13 с1, северный угол с улицей
// Винокурова. Всё измерено по снимку 23 февраля 2009 года:
// https://commons.wikimedia.org/wiki/File:Moscow_bus_09307_2009-02_1235403299_Bolshaya_Cheryomushkinskaya_Street_Volzanin-6270.JPG
// Камера найдена по окнам корпуса, средняя ошибка 5 пикселей из 3872.

// u в метрах на восток от уличной стены корпуса, v на север от его южного угла.
const corner={x:-1639.7,z:7114.1},east={x:.8524,z:.5229},north={x:.5229,z:-.8524}
export const place=(u:number,v:number):Vec=>({
  x:corner.x+u*east.x+v*north.x,z:corner.z+u*east.z+v*north.z
})
export const frame=(p:Vec)=>{
  const x=p.x-corner.x,z=p.z-corner.z
  return {u:x*east.x+z*east.z,v:x*north.x+z*north.z}
}
const south=Math.atan2(-north.x,-north.z)

export const signals={near:place(-18.3,.8),far:place(-18,5.2)}
export const lamps=[place(-7.9,7.4),place(-7.9,39.5)]
export const tubs=[21.3,19.95,16.2,13.3].map(v=>place(-.85,v))
/** Столбики стоят в 1,3 м за бортом, как на снимке. */
export const bollards=[place(6,-17.75),place(6.85,-17.95),place(9.9,-16.1)]

/** Расчётные предметы, на месте которых снимок показывает пустое место. */
export function absent(p:Vec,kind:string){
  const {u,v}=frame(p)
  if(kind==='signal')return Math.hypot(u+17.8,v+7.3)<2
  if(kind==='tree')return v>-19&&v<-13&&u>-10&&u<12
  if(kind==='car')return u>-22&&u<-17&&v>-12&&v<32
  return kind==='lamp'&&(u>-11&&u<-6&&v>-16&&v<54||u>-20&&u<-16&&v>-16&&v<14)
}

const steel=0xaab0ad,dark=0x25292b,black=0x131517,back=0xb4bab9,white=0xf0f0ea,concrete=0xa9a69c

/** Труба с наклоном. Сдвиг k в метрах на метр высоты. */
function tube(a:Elevation,y:number,top:number,r:number,q:number,c:number,k=0,tile=METAL,n=8){
  const p=(i:number,h:number,w:number):P3=>a.pt(k*h+Math.cos(i*TAU/n)*w,h,Math.sin(i*TAU/n)*w)
  for(let i=0;i<n;i++)a.b.quad(p(i+1,y,r),p(i,y,r),p(i,top,q),p(i+1,top,q),c,tile,.3,(top-y)/2)
}

/** Секция из трёх линз с козырьками. Линзы гаснут и горят в actors.ts. */
function head(a:Elevation,x:number,casing:number){
  a.box(x,2.47,.21,.36,1.44,.22,casing)
  a.box(x,2.43,.1,.42,1.52,.03,dark)
  for(let i=0;i<3;i++){
    const y=3.57-i*.405
    a.disk(x,y,.33,.14,[0x581d1e,0x52391d,0x103f34][i],.14,12)
    for(let j=0;j<6;j++){
      const p=(t:number,d:number)=>a.pt(x+Math.cos(t*Math.PI/6)*.165,y+Math.sin(t*Math.PI/6)*.165,d)
      a.b.quad(p(j+1,.32),p(j,.32),p(j,.52),p(j+1,.52),0x3a4043)
      a.b.quad(p(j,.32),p(j+1,.32),p(j+1,.52),p(j,.52),black)
    }
  }
}

/** Знак «Главная дорога». К перекрёстку он стоит серым оборотом. */
function diamond(a:Elevation,y:number){
  const shape=(e:Elevation,r:number,d:number,c:number)=>e.b.quad(e.pt(0,y-r,d),e.pt(r,y,d),e.pt(0,y+r,d),e.pt(-r,y,d),c)
  shape(a,.495,-.07,back)
  a.panel(0,y-.2,-.06,.05,.4,0x8d9493)
  const front=a.at(0,0,Math.PI)
  shape(front,.495,.085,white)
  shape(front,.31,.09,0xf2b51f)
}

function signal(b:Batch,p:Vec,near:boolean){
  const a=new Elevation(b,p.x,p.z,south),lean=near?-.045:-.065
  tube(a,-.2,2.2,.075,.065,near?0x9c9d92:0x8d8a72,lean)
  tube(a,2.2,5.35,.055,.04,steel,lean)
  const top=a.at(lean*4.9,0)
  diamond(top,4.9)
  const box=a.at(lean*3.2,0)
  head(box,.22,near?0x5b6163:dark)
  if(!near){
    head(box.at(0,0,Math.PI),.2,dark)
    return
  }
  // Табличка тоже видна только с оборота. Лицо оставлено чистым.
  a.box(lean*4.1,3.96,-.085,1.19,.37,.02,back,white)
  a.at(lean*4.1,-.1,Math.PI).panel(0,3.97,.002,1.17,.35,white)
  // Две боковые секции замотаны чёрной плёнкой, снизу висит обрывок.
  const rnd=randomSequence(2309)
  for(const [x,d] of [[.58,-.02],[-.2,-.06]])for(let i=0;i<5;i++){
    const w=.27+rnd()*.12
    box.box(x+(rnd()-.5)*.07,2.42+i*.29,d+(rnd()-.5)*.08,w,.33,.3+rnd()*.1,i%2?black:0x1d2022)
  }
  box.b.triangle(box.pt(.32,1.85,.06),box.pt(.6,2.45,.05),box.pt(.2,2.45,.07),black)
  box.b.triangle(box.pt(.32,1.85,.06),box.pt(.2,2.45,.07),box.pt(.6,2.45,.05),black)
}

/** Стальной фонарь с двумя рожками к проезжей части. */
function lamp(a:Elevation,marked:boolean,plates:Address[]){
  tube(a,-.2,7.1,.135,.105,marked?0xe9e8e0:0xb9bdb8)
  tube(a,7.02,7.16,.125,.125,0x9ba19f)
  for(const [reach,top,z] of [[2.3,10.3,.05],[1.65,9.82,-.05]]){
    const from=top-1.15,p=(t:number):P3=>[-reach*(1-Math.cos(t)),from+1.15*Math.sin(t),z]
    a.beam(0,7.1,z,0,from,z,.075,steel)
    for(let i=0;i<5;i++)a.beam(...p(i*Math.PI/10),...p((i+1)*Math.PI/10),.065,steel)
    a.box(-reach-.28,top-.08,z,.7,.15,.26,0x969d9c)
    a.b.quad(a.pt(-reach-.55,top-.086,z-.09),a.pt(-reach-.03,top-.086,z-.09),a.pt(-reach-.03,top-.086,z+.09),a.pt(-reach-.55,top-.086,z+.09),0xffdf9c,LIT)
  }
  a.beam(-.85,9.63,-.05,-.85,10.05,.05,.03,steel)
  if(!marked)return
  // Белый низ с косыми чёрными полосами и жёлтый поясок.
  tube(a,1.42,1.72,.143,.142,0xf0b81c)
  const n=12,r=.146,at=(i:number,y:number):P3=>a.pt(Math.cos(i*TAU/n)*r,y,Math.sin(i*TAU/n)*r)
  for(let j=0;j<5;j++)for(let i=0;i<n;i++){
    const rise=(k:number)=>.12+j*.24-.12*Math.cos(k*TAU/n)
    b4(a.b,at(i+1,rise(i+1)),at(i,rise(i)),at(i,rise(i)+.1),at(i+1,rise(i+1)+.1))
  }
  a.box(0,3.4,.15,.7,.7,.02,back)
  a.panel(0,3.4,.163,.7,.7,white)
  a.panel(0,3.43,.167,.64,.64,0x1f5fae)
  a.panel(-.11,3.51,.172,.09,.48,white)
  for(let i=0;i<8;i++){
    const p=(k:number,w:number)=>a.pt(.02+Math.sin(k*Math.PI/8)*w,3.84+Math.cos(k*Math.PI/8)*w,.172)
    a.b.quad(p(i+1,.07),p(i+1,.15),p(i,.15),p(i,.07),white)
  }
  for(const y of [3.69,3.91])a.panel(-.03,y,.172,.12,.08,white)
  a.box(0,3,.15,.7,.36,.02,back)
  a.panel(0,3,.163,.7,.36,white)
  // Третья строка на снимке не читается.
  a.sign(plates,0,3.19,.168,.9,.13,'ДЛЯ А/М','','#3a3d40','bold 30px Arial')
  a.sign(plates,0,3.05,.168,.9,.13,'КАФЕ','','#3a3d40','bold 30px Arial')
}
const b4=(b:Batch,p:P3,q:P3,r:P3,s:P3)=>b.quad(p,q,r,s,0x202325,GRAIN)

/** Провод между фонарями провисает примерно на 60 см. */
function cable(b:Batch){
  const [p,q]=lamps,y0=ground(p.x,p.z)+6.8,y1=ground(q.x,q.z)+6.95,n=8
  const at=(i:number):P3=>{const t=i/n;return [mix(p.x,q.x,t),mix(y0,y1,t)-2.4*t*(1-t),mix(p.z,q.z,t)]}
  b.level=0
  for(let i=0;i<n;i++)b.beam(at(i),at(i+1),.035,0x2b2e30)
}

/** Ёлочка в светлой кадке у стены. */
function fir(a:Elevation,seed:number){
  const tall=1.1+seed%3*.12
  const ring=(i:number,y:number,r:number)=>a.pt(Math.cos(i*TAU/8)*r,y,Math.sin(i*TAU/8)*r)
  tube(a,-.05,.4,.15,.2,0xe6dfae,0,GRAIN)
  for(let i=0;i<8;i++)a.b.triangle(a.pt(0,.37,0),ring(i+1,.37,.2),ring(i,.37,.2),0x4b3f33)
  for(let j=0;j<4;j++){
    const y=.42+j*(tall-.42)*.22,r=.27-j*.06,top=y+(tall-.42)*.42
    for(let i=0;i<8;i++)a.b.triangle(ring(i+1,y,i%2?r:r*.72),ring(i,y,i%2?r*.72:r),a.pt(0,top,0),j%2?0x4d6b4f:0x3f5d45,GRAIN,.4,.4)
  }
}

// Середина между путями в игре. На снимке пути на четыре метра восточнее,
// поэтому плиты привязаны к рельсам игры, а не к стене.
export const bed={u:-26.45,half:3.7,seam:-11.5,from:-19.2,full:22,to:42}
const blend=(p:number,q:number,k:number)=>[16,8,0].reduce((c,n)=>c|Math.round(mix(p>>n&255,q>>n&255,k))<<n,0)
const rails=[-2.43,-.91,.91,2.43]
function paving(b:Batch,here:(p:Vec)=>boolean){
  b.level=null
  const rnd=randomSequence(6270)
  const quad=(l:number,r:number,v:number,w:number,y:number,c:number)=>{
    const p=(u:number,t:number):P3=>{const q=place(bed.u+u,t);return [q.x,y,q.z]}
    b.quad(p(l,v),p(r,v),p(r,w),p(l,w),c,GRAIN,(r-l)/3,(w-v)/3,rnd(),rnd())
  }
  const lanes=[[-bed.half,rails[0]],[rails[0],rails[1]],[rails[1],0],[0,rails[2]],[rails[2],rails[3]],[rails[3],bed.half]]
  // На перекрёстке тёмные рифлёные плиты, дальше узкие бетонные поперёк пути.
  for(let v=bed.from;v<bed.seam-.1;v+=1.925){
    if(!here(place(bed.u,v+.9)))continue
    quad(-bed.half,bed.half,v,v+1.925,.0725,0x34322f)
    for(const [l,r] of lanes)quad(l+.02,r-.02,v+.02,v+1.905,.078,tintBy(0x615f5e,rnd()))
  }
  for(let v=bed.seam;v<bed.to;v+=.62){
    if(!here(place(bed.u,v+.3)))continue
    // К северному концу цвет плавно сходится с прежним полотном.
    const k=Math.max(0,(v-bed.full)/(bed.to-bed.full)),gap=mix(.035,.004,k)
    // Прежнее полотно видно чуть уже, край сводим и по ширине.
    const w=mix(bed.half,3.3,k),fit=(u:number)=>Math.max(-w,Math.min(w,u))
    quad(-w,w,v,v+.62,.0725,blend(0x5f594f,0x6c5e53,k))
    for(const [l,r] of lanes)quad(fit(l)+gap*.5,fit(r)-gap*.5,v,v+.62-gap,.078,blend(tintBy(0xaaa699,rnd()),0x6c5e53,k))
  }
}
const tintBy=(c:number,t:number)=>blend(0,c,.86+t*.14)

/** Земляной вал между рельсом и проезжей частью, в нём стоят светофоры. */
export const bank={from:-9.6,to:30}
function earth(b:Batch,here:(p:Vec)=>boolean){
  b.level=null
  const line=(i:number)=>{
    const v=bank.from+i*1.65,t=Math.min(1,i/3,(bank.to-v)/14),w=(k:number)=>Math.sin(i*2.1+k*1.7)*.13
    return [-20.1+w(0)+(1-t)*.8,-19.3+w(1)*.6+(1-t)*.3,-18.2+w(2)*.4,-17.62].map((u,k)=>{
      const p=place(u,v)
      return [p.x,k===0?.04:k===3?.1:.1+t*(k===1?.1:.12)+w(k)*.12*t,p.z] as P3
    })
  }
  const n=Math.round((bank.to-bank.from)/1.65)
  for(let i=0;i<n;i++){
    if(!here(place(-18.8,bank.from+(i+.5)*1.65)))continue
    const p=line(i),q=line(i+1)
    for(let k=0;k<3;k++)b.quad(p[k],p[k+1],q[k+1],q[k],[0x877563,0x7c6a57,0x857462][k],GRAIN,.5,.7,k*.3,i*.4)
  }
}

/** Чёрно-белый борт на северном углу улицы Винокурова. */
export const painted={u:4.6,v:-19.05,count:5}

export function detailsBchSouth(b:Batch,key:number,d:Decor,plates:Address[]){
  const here=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))===key
  d.props=d.props.filter(p=>p.bare||!absent(p,p.kind))
  d.plants=d.plants.filter(p=>p.type===8||!absent(p,'tree'))
  d.cars=d.cars.filter(p=>!absent(p,'car'))
  const level=b.level
  const stand=(p:Vec,w:number,draw:(a:Elevation)=>void)=>{
    if(!here(p))return
    const y=b.level=ground(p.x,p.z),before=plates.length
    draw(new Elevation(b,p.x,p.z,south))
    for(const v of plates.slice(before))v.y+=y
    d.obstacles.push({x:p.x,z:p.z,w,d:w,heading:-south})
  }
  paving(b,here)
  earth(b,here)
  for(const p of [signals.near,signals.far]){
    const near=p===signals.near
    stand(p,.18,()=>signal(b,p,near))
    if(!here(p))continue
    // Огни стандартного светофора, модель своя. Линзы на 34 см выше.
    const light=(u:number,heading:number)=>d.props.push({x:p.x+east.x*u,z:p.z+east.z*u,y:.374,kind:'signal',heading,bare:true})
    light(.02,Math.atan2(north.x,-north.z))
    if(!near)light(-.4,Math.atan2(-north.x,north.z))
  }
  lamps.forEach((p,i)=>{
    stand(p,.3,a=>lamp(a,!i,plates))
    if(here(p))d.props.push({...p,y:.034,kind:'lamp',heading:Math.atan2(east.x,-east.z),bare:true,lift:2.95})
  })
  if(here(lamps[0]))cable(b)
  tubs.forEach((p,i)=>stand(p,.4,a=>fir(a,i)))
  for(const p of bollards)stand(p,.12,a=>{
    tube(a,-.1,.66,.045,.045,concrete)
    a.disk(0,.66,0,.045,concrete)
  })
  if(here(place(painted.u,painted.v))){
    b.level=null
    for(let i=0;i<painted.count;i++){
      const at=(k:number):P3=>{const p=place(painted.u+k*.75,painted.v);return [p.x,.1,p.z]}
      b.beam(at(i+.01),at(i+.99),.2,i%2?0xdcd9cd:0x2c2e2f,GRAIN)
    }
  }
  b.level=level
}
