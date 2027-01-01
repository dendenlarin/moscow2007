import {TAU,gridKey,mix,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import type {CityData} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {GRAIN,KERB,MEADOW,SLABS,tint,type Batch,type P3} from './batch.ts'
import type {Decor} from './streets.ts'

// Трамвайная остановка «Улица Шверника» в сторону «Черёмушек» и сто метров
// путей к северу от неё. Всё ниже измерено по снимку 30.04.2005:
// https://commons.wikimedia.org/wiki/File:Moscow_tram_0123_2005-04_1114882107_Bolshaya_Cheryomushkinskaya_Street_Tatra_T3.jpg
// Точка съёмки найдена по рельсам и углам трёх домов, ошибка на местности
// 1–2 м. Край плит, песок и первая опора проверены по кадру 04.04.2005 с перекрёстка.
const cell=gridKey(-12,52)

// Ось между путями, та же ломаная, что у линии 26-го маршрута. s — метры
// по ней от перекрёстка к РИО, o — метры вбок, плюс к проезжей части.
const axis:Vec[]=[{x:-1482.8,z:6797.5},{x:-1473.4,z:6781.7},{x:-1436.2,z:6721.9},{x:-1422.7,z:6700.3},{x:-1407.7,z:6679.3}]
const legs=axis.slice(1).map((q,i)=>{
  const p=axis[i],len=Math.hypot(q.x-p.x,q.z-p.z)
  return {p,len,u:(q.x-p.x)/len,v:(q.z-p.z)/len,from:0}
})
for(let i=1;i<legs.length;i++)legs[i].from=legs[i-1].from+legs[i-1].len

export function alongTrack(p:Vec){
  let best={s:0,o:Infinity},near=Infinity
  for(const l of legs){
    const x=p.x-l.p.x,z=p.z-l.p.z,t=Math.max(0,Math.min(l.len,x*l.u+z*l.v))
    const d=(x-l.u*t)**2+(z-l.v*t)**2
    if(d<near){
      near=d
      best={s:l.from+t,o:z*l.u-x*l.v}
    }
  }
  return best
}
function place(s:number,o:number):Vec{
  const l=legs.filter(l=>l.from<=s).at(-1)??legs[0],t=s-l.from
  return {x:l.p.x+l.u*t-l.v*o,z:l.p.z+l.v*t+l.u*o}
}

export const masts=[{x:-1478.1,z:6780.8,reach:3.5},{x:-1448.6,z:6733.9,reach:4.5}]
// Бетонные столбы стоят через 40 м. Замер даёт 3,6–4 м от оси, здесь все
// вынесены за край плит. Третий далеко от камеры, он точен метров до восьми.
export const lamps=[[41.6,3.98],[81.7,3.98],[121.7,3.98]].map(([s,o])=>place(s,o))

/** На этом отрезке провода держат опоры со снимка, расчётные не нужны. */
export function ownMasts(x:number,z:number){
  if(x< -1484||x> -1430||z<6715||z>6790)return false
  const {s,o}=alongTrack({x,z})
  return s>9&&s<100&&Math.abs(o)<9
}

const steel=0x7c8587,concrete=0xa49c8c,paper=0xe9e6dc,orange=0xe8792c

/** Круглый ствол с сужением. */
function shaft(b:Batch,p:Vec,y:number,r:number,top:number,r1:number,color:number,n=8){
  const at=(i:number,h:number,w:number):P3=>[p.x+Math.cos(i*TAU/n)*w,h,p.z+Math.sin(i*TAU/n)*w]
  for(let i=0;i<n;i++)b.quad(at(i+1,y,r),at(i,y,r),at(i,top,r1),at(i+1,top,r1),color)
}

function mast(b:Batch,d:Decor,p:typeof masts[number],stop:boolean){
  const {o,s}=alongTrack(p),q=place(s,p.reach)
  // Локальная ось X идёт поперёк путей, лицо обращено к перекрёстку.
  const a=new Elevation(b,p.x,p.z,Math.atan2(-(q.z-p.z),q.x-p.x)),reach=p.reach-o
  b.level=ground(p.x,p.z)
  shaft(b,p,-.15,.165,4.33,.165,steel,10)
  shaft(b,p,4.33,.15,9.48,.12,steel)
  shaft(b,p,4.25,.182,4.35,.182,0x596163)
  a.beam(0,7.04,0,reach,7.04,0,.085,0x596163)
  a.beam(.1,8.72,0,reach-.05,7.1,0,.032,0x3f4543)
  a.beam(.1,8.3,0,reach*.5,7.1,0,.032,0x3f4543)
  for(const wire of [-1.67,1.67])a.beam(wire-o,5.86,0,wire-o,7.02,0,.03,0x3f4543)
  d.obstacles.push({x:p.x,z:p.z,w:.33,d:.33,heading:0})
  if(!stop){
    a.panel(-.03,1.9,.17,.2,.3,orange)
    a.panel(.02,1.72,.171,.16,.17,paper)
    return
  }
  // Табличка в тёмной рамке, левый угол синий. Левее 0,6 м край кадра,
  // полная ширина оценена. Надпись не прочитана, поэтому поле чистое.
  a.box(-.56,3.9,0,.76,.4,.035,0x33383a)
  for(const turn of [0,Math.PI]){
    const f=a.at(-.56,0,turn),k=turn?-1:1
    f.panel(0,3.925,.021,.71,.35,0xeceeea)
    if(k>0)b.triangle(f.pt(-.355,3.925,.024),f.pt(-.2,3.925,.024),f.pt(-.355,4.2,.024),0x2f6fae)
    else b.triangle(f.pt(.2,3.925,.024),f.pt(.355,3.925,.024),f.pt(.355,4.2,.024),0x2f6fae)
  }
  for(const h of [3.86,4.76])shaft(b,p,h,.176,h+.05,.176,0x4d5557)
  // Остатки объявлений на уровне глаз, без текста.
  const scrap=(x:number,y:number,w:number,h:number,c:number,turn=0)=>a.at(0,0,turn).panel(x,y,.171,w,h,c)
  scrap(-.03,2.1,.17,.34,orange,-.35)
  scrap(.03,1.92,.19,.25,paper,.1)
  scrap(-.02,1.74,.15,.19,paper,-.45)
  scrap(0,1.36,.18,.21,paper,-.15)
  scrap(-.01,1.12,.1,.12,paper,-.3)
}

function lamp(b:Batch,p:Vec,first:boolean){
  const q=place(alongTrack(p).s,9)
  const a=new Elevation(b,p.x,p.z,Math.atan2(-(q.z-p.z),q.x-p.x))
  b.level=ground(p.x,p.z)
  shaft(b,p,-.15,.2,8.42,.125,concrete)
  shaft(b,p,8.38,.1,9.4,.07,steel,6)
  // Свет от предмета lamp с пометкой bare, его светильник вынесен на 2,27 м.
  // Два рожка один над другим, оба к проезжей части.
  for(const [reach,top] of [[2.1,10.55],[1.5,10.13]]){
    const bend=[[0,top-1.25],[.14,top-.6],[.55,top-.17],[reach,top]]
    for(let i=1;i<bend.length;i++)a.beam(bend[i-1][0],bend[i-1][1],0,bend[i][0],bend[i][1],0,.055,steel)
    a.box(reach+.24,top-.05,0,.56,.12,.24,0x8b9294,0x6d7476)
    a.box(reach+.27,top-.1,0,.4,.05,.19,0xe9e6d8)
  }
  a.beam(.75,10.03,0,.75,10.42,0,.03,steel)
  if(!first)return
  // Жёлтая табличка на западной стороне. Тёмные строки не читаются.
  a.box(-.36,5.07,0,.46,.49,.03,0xd9ae24)
  for(const [y,w] of [[5.42,.34],[5.3,.28],[5.16,.36]])a.panel(-.36,y,.018,w,.045,0x3a3524)
}

/** Полоса вдоль путей между двумя отступами от оси. */
function band(b:Batch,s0:number,s1:number,o0:number,o1:number,y:number,color:number,tile:number,scale=4){
  const cuts=[s0,...legs.map(l=>l.from).filter(s=>s>s0+.01&&s<s1-.01),s1]
  for(let i=1;i<cuts.length;i++){
    const lo=cuts[i-1],hi=cuts[i],at=(s:number,o:number):P3=>{const p=place(s,o);return [p.x,y,p.z]}
    b.quad(at(lo,o0),at(lo,o1),at(hi-.001,o1),at(hi-.001,o0),color,tile,(o1-o0)/scale,(hi-lo)/scale,0,lo/scale)
  }
}

// Ближе к перекрёстку начинается соседний участок, его не трогаем.
const start=4.5,edge=12.5,fade=100
const blend=(p:number,q:number,k:number)=>[16,8,0].reduce((c,n)=>c|Math.round(mix(p>>n&255,q>>n&255,k))<<n,0)
function surface(b:Batch){
  b.level=null
  // Асфальт тротуара и бетонный бордюр западнее путей.
  band(b,start,74,-7.05,-3.78,.052,0x8f8e8a,GRAIN,3)
  const kerb=(s:number):P3=>{const p=place(s,-3.69);return [p.x,.092,p.z]}
  for(let s=start;s<74;s+=4.5)b.beam(kerb(s),kerb(Math.min(74,s+4.5)),.17,0x9b988f,KERB)
  // Полотно из серых бетонных плит, рельсы лежат выше.
  // Где плиты кончаются, по снимкам не видно, поэтому к концам участка серый
  // цвет плавно переходит в прежний цвет путей.
  for(let s=start;s<124;){
    const end=s<edge?s+1:s<fade?fade:Math.min(124,s+1.5)
    const m=(s+end)/2,k=Math.min(1,(m-start)/(edge-start),(124-m)/(124-fade))
    band(b,s,end,-2.98,3.02,.077,blend(0xb6aaa0,0xc6d3dc,k),SLABS,4)
    s=end
  }
  // У столба вместо плит голая земля с травой у бордюра.
  band(b,start,18.2,-3.6,-2.98,.079,0x84715c,GRAIN)
  for(const [s,l,w] of [[6.1,1.2,.2],[11.3,1.6,.26],[13.7,2.3,.3],[16.7,.9,.2]])band(b,s,s+l,-3.6,-3.6+w,.084,0xe9e3ca,MEADOW,2)
  // Второй ряд плит — площадка у вагона, дальше на его месте трава.
  band(b,18.2,49.6,-3.57,-3.04,.079,0xd3dde3,SLABS,2.6)
  band(b,18.2,49.6,-3.04,-2.98,.081,0x59544c,GRAIN)
  band(b,49.6,124,-3.6,-2.88,.079,0xe9e3ca,MEADOW)
  // Песок, наметённый между крайним рельсом и проезжей частью.
  band(b,start,124,3.02,3.9,.079,0xb09f82,GRAIN,3)
}

/** Шесть плит по газону от дальнего тротуара. В игре он шире на метр,
 * поэтому первая плита лежит у его кромки, а не в точке замера. */
export const slab={x:-1435,z:6774.2}
function steps(b:Batch){
  const {s,o}=alongTrack(slab),q=place(s,o+1)
  const turn=Math.atan2(-(q.z-slab.z),q.x-slab.x)
  for(let i=0;i<6;i++){
    const p=place(s,o+i*.37)
    b.level=ground(p.x,p.z)
    new Elevation(b,p.x,p.z,turn).box(0,-.06,0,.31,.1+i*.012,1.05,0x7d7a72,0x96938a)
  }
}

function feeder(b:Batch){
  // Толстый провод провисает от столба к столбу.
  const foot=lamps.map(p=>ground(p.x,p.z)+6.94)
  b.level=0
  for(let i=1;i<lamps.length;i++){
    const p=lamps[i-1],q=lamps[i],n=5
    const at=(k:number):P3=>{
      const t=k/n
      return [p.x+(q.x-p.x)*t,foot[i-1]+(foot[i]-foot[i-1])*t-2.4*t*(1-t),p.z+(q.z-p.z)*t]
    }
    for(let k=0;k<n;k++)b.beam(at(k),at(k+1),.045,0x35393a)
  }
}

export function detailsRio(b:Batch,key:number,d:Decor,g:Roads,world:CityData){
  // Звено улицы может принадлежать соседней ячейке, а фонари его стоят здесь.
  if(key!==cell&&key!==gridKey(-12,53)&&key!==gridKey(-11,52)||!world.onTrack(-1454.8,6751.8)||
    !g.grid.get(cell)?.some(i=>g.name(i)==='Большая Черёмушкинская улица'))return
  // Прежние фонари этой стороны стояли там, где на снимке едут машины.
  d.props=d.props.filter(p=>{
    if(p.kind!=='lamp')return true
    const {s,o}=alongTrack(p)
    return !(s>9&&s<130&&o>4.5&&o<9)
  })
  if(key!==cell)return
  const level=b.level
  surface(b)
  masts.forEach((p,i)=>mast(b,d,p,i===0))
  lamps.forEach((p,i)=>{
    lamp(b,p,i===0)
    const q=place(alongTrack(p).s,9)
    d.props.push({...p,y:0,kind:'lamp',heading:Math.atan2(p.x-q.x,q.z-p.z),bare:true,lift:3.14})
    d.obstacles.push({...p,w:.36,d:.36,heading:0})
  })
  feeder(b)
  steps(b)
  b.level=level
}
