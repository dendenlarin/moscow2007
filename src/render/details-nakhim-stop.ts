import {TAU,gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {LIT,MARKING,METAL,Batch,tint,type P3} from './batch.ts'
import {nakhimovsky,suspension} from './nakhimovsky.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

// Остановка «Новочерёмушкинская улица» на южной стороне Нахимовского проспекта.
// Снимки троллейбусов 24 и 28.09.2005, главный из них
// https://commons.wikimedia.org/wiki/File:Moscow_trolleybus_VMZ-5298.01_8930_2005-09_1127923612_Nakhimovsky_Prospekt.jpg
// Опоры у остановки видны и 8.08.2007:
// https://commons.wikimedia.org/wiki/File:Moscow_trolleybus_BTZ-52761_8913_2007-08_1186578149_Nakhimovsky_Prospekt.JPG
// Точки съёмки найдены общим расчётом, места вышли с точностью 2–5 м.

const AVENUE='Нахимовский проспект'
/** Метры вдоль проспекта на юго-восток и поперёк от оси южного полотна к югу. */
export const at=(s:number,d:number):Vec=>({x:-3059.8+.857*s-.515*d,z:8353.1+.515*s+.857*d})
/** Повороты: лицом к подходящему транспорту, к проезжей части, к югу. */
export const west=-2.112,road=Math.atan2(.515,-.857),lawn=Math.atan2(-.515,.857)

/** Опоры с запада на восток: фонарь и опора троллейбусной сети у угла,
 * гладкая опора у остановки, фонарь с номером 139, светлая опора за ним. */
export const poles={lamp:at(64.3,6.5),bracket:at(66.6,6.5),plain:at(82,6.5),numbered:at(112.7,6.5),pale:at(120.4,7.1)}
export const cabinet=at(113.3,6.5)
export const bin=at(94,9.2)
/** Навес: середина переднего края, длина, глубина. */
export const shelter={...at(97.1,9.4),length:3.3,depth:1.35}
/** Киоск: середина западной стены, ширина, длина вдоль проспекта. */
export const kiosk={...at(98.95,9.15),width:1.7,length:3}
/** Места двух ожидающих: у края навеса и перед урной. */
export const queue=[at(96.6,8.2),at(91.6,8.3)]
/** Жёлтый зигзаг: вершины через 1,6 м у бордюра и на 1,5 м от него. */
export const zigzag={from:79.4,to:98.6,step:1.6,near:5.2,far:4}
/** Побелённые бортовые камни через один. */
export const kerb={from:64.9,to:112,step:1.83,stone:.9}

const home=gridKey(Math.floor(kiosk.x/CELL),Math.floor(kiosk.z/CELL))
const around=new Set([-24,-23].flatMap(i=>[65,66].map(j=>gridKey(i,j))))
const steel=0x7f898c,zinc=0xa5acab,white=0xdedcd2,black=0x26292a,dark=0x394145
const red=0xc2401f,crimson=0xa8202f,yellow=0xcfa738,frame=0xe6e3dc
/** Рожки у этих фонарей на 12,5 м, у фонаря игры на 7,2 м. */
const lift=5.2

const local=(p:Vec)=>{
  const x=p.x+3059.8,z=p.z-8353.1
  return [.857*x+.515*z,.857*z-.515*x]
}

export function shaft(a:Elevation,y:number,top:number,r:number,q:number,c:number,n=8){
  const p=(i:number,h:number,k:number)=>a.pt(Math.cos(i/n*TAU)*k,h,Math.sin(i/n*TAU)*k)
  for(let i=0;i<n;i++)a.b.quad(p(i+1,y,r),p(i,y,r),p(i,top,q),p(i+1,top,q),c,METAL,.3,(top-y)/2)
}

/** Две дуги с плафонами, верхняя длиннее. */
function lamps(a:Elevation){
  for(const [x,out,top] of [[-.06,3.1,12.75],[.06,2.1,12.4]]){
    let d=0,y=top-1.7
    a.beam(x,9.2,0,x,y,0,.07,steel)
    for(let i=1;i<=4;i++){
      const t=i/4*Math.PI/2,u=(out-.3)*(1-Math.cos(t)),v=top-1.7+1.7*Math.sin(t)
      a.beam(x,y,d,x,v,u,.06,steel)
      d=u;y=v
    }
    a.box(x,top-.08,out,.27,.15,.66,0xa3a9a9)
    a.b.quad(a.pt(x-.1,top-.085,out-.26),a.pt(x+.1,top-.085,out-.26),
      a.pt(x+.1,top-.085,out+.26),a.pt(x-.1,top-.085,out+.26),0xcf9a4a,LIT)
  }
}

/** Стальная опора: широкий низ, уступ на пяти метрах. */
function post(a:Elevation,top:number,r=.13){
  shaft(a,-.2,5,r,r-.015,steel)
  shaft(a,5,top,r-.035,r-.05,steel)
}

/** Чёрная спираль по белёному низу. */
export function spiral(a:Elevation,r:number,h:number){
  const n=8,pitch=.42,k=r+.008
  const p=(i:number,y:number)=>a.pt(Math.cos(i/n*TAU)*k,Math.max(.1,Math.min(h-.08,y)),Math.sin(i/n*TAU)*k)
  for(let j=-1;j<h/pitch;j++)for(let i=0;i<n;i++){
    const y=j*pitch+i/n*pitch,z=y+pitch/n,w=pitch*.5
    if(z+w<=.1||y>=h-.08)continue
    a.b.quad(p(i+1,z),p(i,y),p(i,y+w),p(i+1,z+w),black)
  }
}

/** Навес с дуговой крышей. Передние стойки, торцевой щит и начало дуги видны
 * на снимках, задняя стенка и обратный скат достроены. */
function pavilion(b:Batch,place:(p:Vec,turn:number)=>Elevation){
  const a=place(shelter,road),half=shelter.length/2,back=-shelter.depth
  for(const x of [-half,half])for(const z of [0,back])a.box(x,-.1,z,.08,2.64,.08,dark)
  const arc=[[.28,2.47],[0,2.61],[-.4,2.74],[-.8,2.76],[-1.2,2.68],[-1.55,2.5]]
  const l=-half-.14,r=half+.14
  for(let i=1;i<arc.length;i++){
    const [z,y]=arc[i-1],[u,v]=arc[i]
    b.quad(a.pt(l,y+.05,z),a.pt(r,y+.05,z),a.pt(r,v+.05,u),a.pt(l,v+.05,u),0x59646a)
    b.quad(a.pt(r,y,z),a.pt(l,y,z),a.pt(l,v,u),a.pt(r,v,u),0x3f484c)
    for(const x of [l,r])a.beam(x,y+.02,z,x,v+.02,u,.07,dark)
  }
  a.beam(l,2.49,.28,r,2.49,.28,.07,dark)
  a.beam(l,2.52,-1.55,r,2.52,-1.55,.07,dark)
  for(const y of [.38,1.1,2.2])a.box(0,y,back,shelter.length,.05,.05,dark)
  a.box(0,.43,back,shelter.length-.1,1.74,.03,0x8b9ea2)
  // Торцевой щит. Сама афиша не повторена.
  const end=a.at(half,back/2,Math.PI/2),w=shelter.depth-.08
  end.box(0,.38,0,w,1.78,.12,dark)
  for(const side of [0,Math.PI])end.at(0,0,side).panel(0,.62,.065,w-.14,1.38,0x5b6a71)
  // Две жёлтые таблички маршрутов на углу. Их текст на снимке не читается.
  const flag=end.at(-shelter.depth/2-.36,.03)
  flag.box(0,2.2,0,.52,.34,.03,0x8d8f86)
  flag.panel(0,2.21,.02,.5,.32,yellow)
  flag.box(0,1.86,0,.52,.31,.03,0x8d8f86)
  flag.panel(0,1.87,.02,.5,.29,0x9b8234)
  for(const y of [1.95,2.4])flag.beam(-.2,y,-.03,.36,y,-.03,.03,dark)
}

/** Красный киоск. Западная стена и короб со снимка, длина по дальнему углу,
 * окно под козырьком и прочие стены достроены. */
function stall(a:Elevation,out:Address[]){
  const {width:w,length:l}=kiosk
  a.box(0,-.1,-l/2,w-.06,.24,l-.06,0x3a3634)
  a.box(0,.12,-l/2,w,2.6,l,red,0x7d7a74)
  a.panel(-w/2+.2,.14,.012,.38,2.54,crimson)
  // Белая рама с тёмным стеклом до правого края.
  a.panel(.24,.26,.012,1.12,2.14,frame)
  a.panel(.26,.36,.02,.96,1.95,0x54364a)
  a.panel(.26,1.32,.026,.96,.05,frame)
  const top=2.7
  a.box(0,top,-.32,w+.12,.84,.88,0xd9dadb,0x8b8d8d)
  a.panel(0,top,.13,w+.1,.17,0xe3e6ea)
  a.panel(0,top+.17,.13,w+.1,.15,0xb3262b)
  a.panel(0,top+.32,.13,w+.1,.5,0xdfe5ec)
  a.sign(out,0,top+.015,.14,1.35,.14,'ПРОЕЗДНЫЕ БИЛЕТЫ','#e3e6ea','#3c5a96')
  a.sign(out,0,top+.18,.14,1.6,.13,'КАРТЫ ЭКСПРЕСС-ОПЛАТЫ','#b3262b','#f3e4e0')
  const side=a.at(-w/2,-l/2,-Math.PI/2)
  for(const x of [-l/2+.04,l/2-.04])side.panel(x,.14,.012,.08,2.56,frame)
  side.panel(-.1,1.05,.012,1.7,1.1,frame)
  side.panel(-.1,1.12,.02,1.56,.96,0x2f3438)
  side.box(-.1,.98,.12,1.7,.05,.26,0xa9aaa7)
  // Дальняя стена: светлый угол, тёмное сверху и красное снизу.
  const far=a.at(0,-l,Math.PI)
  far.panel(w/2-.04,.14,.012,.08,2.56,frame)
  far.panel(-.02,1.3,.012,1.5,1.05,0x2f3438)
  const p=(x:number,y:number,z:number)=>side.pt(x,y,z)
  const u=-1.2,v=1
  a.b.quad(p(u,2.62,.5),p(v,2.62,.5),p(v,2.92,0),p(u,2.92,0),0xd8d2c4)
  a.b.quad(p(v,2.6,.5),p(u,2.6,.5),p(u,2.9,0),p(v,2.9,0),tint(0xd8d2c4,.6))
  side.box((u+v)/2,2.47,.5,v-u,.16,.02,crimson)
  for(const x of [u,v])a.b.beam(p(x,2.6,.49),p(x,2.55,.02),.025,dark)
}

export function detailsNakhimStop(b:Batch,key:number,d:Decor,plates:Address[],roads:Roads){
  if(!around.has(key))return
  // На снимках на тротуаре у остановки деревьев нет, они дальше на газоне.
  d.plants=d.plants.filter(p=>{
    const [s,t]=local(p)
    return !(s>62&&s<122&&t>5&&t<11.6)
  })
  if(key!==home)return
  // Между опорами со снимков других фонарей на этой стороне не видно.
  d.props=d.props.filter(p=>{
    if(p.kind!=='lamp'||p.bare||!p.wires)return true
    const [s,t]=local(p)
    return !(s>56&&s<122&&t>5.5&&t<8)
  })
  // Пассажиры карты стояли бы внутри навеса, теперь ждут перед ним.
  let n=0
  for(const w of d.walks)if(w.kind==='wait'&&Math.hypot(w.a.x-kiosk.x,w.a.z-kiosk.z)<9){
    const {x,z}=queue[n++%queue.length],u=w.b.x-w.a.x,v=w.b.z-w.a.z
    w.a={x,z}
    w.b={x:x+u,z:z+v}
  }

  const level=b.level
  const before=plates.length
  const place=(p:Vec,turn:number)=>{
    b.level=ground(p.x,p.z)
    return new Elevation(b,p.x,p.z,turn)
  }
  const block=(p:Vec,w=.32,depth=w,turn=0)=>d.obstacles.push({x:p.x,z:p.z,w,d:depth,heading:-turn})
  for(const p of [poles.lamp,poles.numbered]){
    const a=place(p,road)
    post(a,9.3,.14)
    lamps(a)
    d.props.push({...p,kind:'lamp',heading:-road,y:.034,bare:true,lift})
  }
  post(place(poles.bracket,road),8.8,.12)
  for(const p of [poles.lamp,poles.bracket])shaft(place(p,road),-.2,1.6,.147,.147,white)
  const numbered=place(poles.numbered,west)
  shaft(numbered,-.2,1.5,.147,.147,white)
  spiral(numbered,.147,1.5)
  numbered.box(-.24,3.4,.03,.3,.19,.02,black)
  // Номер опоры 139, каждая цифра из прямых штрихов.
  for(const [x,y,w,h] of [[-.09,.02,.02,.13],[-.03,.02,.06,.02],[-.03,.075,.06,.02],[-.03,.13,.06,.02],[.01,.02,.02,.13],
    [.05,.02,.06,.02],[.05,.075,.06,.02],[.05,.13,.06,.02],[.05,.075,.02,.07],[.09,.02,.02,.13]])
    numbered.panel(-.24+x+w/2,3.41+y,.045,w,h,0xe8e6df)
  // Контактная пара держится на двух опорах, где на снимках есть кронштейны.
  for(const p of [poles.bracket,poles.numbered]){
    const near=roads.nearest(p,16,i=>roads.name(i)===AVENUE)
    const span=near&&nakhimovsky(new Batch(),roads,near.id,AVENUE,near.x)
    if(span)suspension(b,p,span(near.t))
  }
  shaft(place(poles.plain,road),-.2,9.6,.12,.09,zinc)
  shaft(place(poles.pale,road),-.2,10,.145,.1,0xb7b5ab)
  for(const p of Object.values(poles))block(p)

  const box=place(cabinet,west)
  box.box(0,-.1,0,.6,.72,.42,0x74797a)
  box.box(0,.61,0,.7,.05,.52,0x969a99)
  block(cabinet,.7,.52,west)

  const urn=place(bin,west)
  for(const x of [-.2,.2])urn.box(x,-.1,0,.045,1.15,.045,0x2f4436)
  shaft(urn,.28,.86,.14,.17,0x2f5a3c)
  urn.disk(0,.3,.02,.1,0x1d2b21)
  block(bin,.45,.36,west)

  pavilion(b,place)
  const half=shelter.length/2,s0=97.1,d0=9.4
  block(at(s0-half,d0+shelter.depth/2),shelter.depth,.16,west)
  block(at(s0,d0+shelter.depth),shelter.length,.16,lawn)
  block(at(s0+half,d0),.14)
  stall(place(kiosk,west),plates)
  block(at(98.95+kiosk.length/2,9.15),kiosk.width+.05,kiosk.length,west)

  for(const o of plates.slice(before))o.y+=ground(o.x,o.z)

  // Разметка и бортовой камень повторяют уклон дороги.
  b.level=null
  const paint=(p:Vec,q:Vec,w:number)=>{
    const l=Math.hypot(q.x-p.x,q.z-p.z),u=(q.z-p.z)/l*w/2,v=(p.x-q.x)/l*w/2
    const c=(o:Vec,k:number):P3=>[o.x+u*k,.081,o.z+v*k]
    b.quad(c(p,1),c(p,-1),c(q,-1),c(q,1),0xc9a22e,MARKING,w/2,l/6)
  }
  for(let i=0,s=zigzag.from;s<zigzag.to-.1;i++,s+=zigzag.step)
    paint(at(s,i%2?zigzag.far:zigzag.near),at(s+zigzag.step,i%2?zigzag.near:zigzag.far),.1)
  const rim=(s:number):P3|undefined=>{
    const p=at(s,4),near=roads.nearest(p,9,i=>roads.name(i)===AVENUE)
    if(!near)return
    const k=roads.width[near.id]/2+.16
    return [near.x-.515*k,.112,near.z+.857*k]
  }
  for(let s=kerb.from;s<kerb.to;s+=kerb.step){
    const p=rim(s),q=rim(s+kerb.stone)
    if(p&&q)b.beam(p,q,.2,0xd6d3c7)
  }
  b.level=level
}
