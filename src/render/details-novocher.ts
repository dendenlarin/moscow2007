import {TAU,gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {LIT,METAL,Batch,tint,type P3} from './batch.ts'
import {nakhimovsky} from './nakhimovsky.ts'
import type {Decor,Prop} from './streets.ts'

// Перекрёсток Новочерёмушкинской улицы и Нахимовского проспекта.
// Восемь снимков троллейбусов от 24 и 28.09.2005 и 20.05.2007, среди них
// https://commons.wikimedia.org/wiki/File:Moscow_trolleybus_BTZ-52761_8909_2005-09_1127920247_Nakhimovsky_Prospekt.jpg
// https://commons.wikimedia.org/wiki/File:Moscow_trolleybus_ZiU-10_8674_2005-09_1127923285_Nakhimovsky_Prospekt.jpg
// https://commons.wikimedia.org/wiki/File:Moscow_trolleybus_ZiU-9_8408_2007-05_1179672359_Nakhimovsky_Prospekt.JPG
// Точки съёмки найдены общим расчётом по бордюрам карты, башне Нахимовский, 32
// и самим столбам. Точность мест около 3 м, взаимное положение точнее.

const AVENUE='Нахимовский проспект'
/** Метры вдоль проспекта на юго-восток и поперёк от оси южного полотна к югу. */
export const at=(s:number,d:number):Vec=>({x:-3059.8+.857*s-.515*d,z:8353.1+.515*s+.857*d})
/** Повороты: лицом к едущим с запада, к едущим с востока. */
export const west=-2.112,east=1.03

/** Южный угол: опора с часами, две соседние, шкаф. На 1,5 м дальше
 * от проспекта, чем вышло по снимкам, чтобы тротуар остался свободен. */
export const south={clock:at(18.4,9),middle:at(17,8.9),near:at(14.7,9.2),cabinet:at(16.1,9.7)}
/** Северный угол: фонарь, полосатая и светлая опоры, шкафы, столбик. */
export const north={lamp:at(19.4,-21.9),striped:at(17,-22),plain:at(13.6,-23.5),
  cabinets:[at(18,-23.6),at(17.3,-24.9)],post:at(18.5,-25)}
export const board=at(19,-26.5)
export const anchor=at(15.4,-29.3)
/** Консольные светофоры. Вылет над проезжей частью. */
export const masts=[{...at(28.5,9.6),turn:west},{...at(6.4,-21),turn:east}]
export const reach=9.5
/** Знаки полос на поперечном тросе, метры от оси южного полотна. */
export const lanes=[6.2,2.4,-1.3,-7.5,-11.4,-15.4]
/** Крашеный бордюр северного угла: белые и тёмные камни по метру. */
export const kerb=[9,39]

const home=gridKey(Math.floor(south.clock.x/CELL),Math.floor(south.clock.z/CELL))
/** Уличные деревья у проспекта приходят и из соседних клеток. */
const around=new Set([-25,-24,-23].flatMap(i=>[64,65,66].map(j=>gridKey(i,j))))
const steel=0x8a9396,grey=0x9da19e,white=0xdedcd2,black=0x26292a,iron=0x33373a
/** Верхняя линза игрового светофора и шаг линз. */
const lens=3.234,step=.405
const HEAD=3.91,ARM=8.05
const lift=5.95

function shaft(a:Elevation,y:number,top:number,r:number,q:number,c:number,n=8){
  const p=(i:number,h:number,k:number)=>a.pt(Math.cos(i/n*TAU)*k,h,Math.sin(i/n*TAU)*k)
  for(let i=0;i<n;i++)a.b.quad(p(i+1,y,r),p(i,y,r),p(i,top,q),p(i+1,top,q),c,METAL,.3,(top-y)/2)
}

/** Белёный низ с чёрной спиралью. */
function stripes(a:Elevation,r:number,h=2){
  shaft(a,-.2,h,r,r,white)
  const n=8,pitch=.42,k=r+.006
  const p=(i:number,y:number)=>a.pt(Math.cos(i/n*TAU)*k,Math.max(.12,Math.min(h-.1,y)),Math.sin(i/n*TAU)*k)
  for(let j=-1;j<h/pitch;j++)for(let i=0;i<n;i++){
    const y=j*pitch+i/n*pitch,z=y+pitch/n,w=pitch*.5
    if(z+w<=.12||y>=h-.1)continue
    a.b.quad(p(i+1,z),p(i,y),p(i,y+w),p(i+1,z+w),black)
  }
}

/** Опора с двумя рожками, лицом к проезжей части. */
function twin(a:Elevation){
  shaft(a,-.2,4.9,.17,.15,steel)
  shaft(a,4.9,9.3,.125,.105,steel)
  stripes(a,.18)
  for(const [x,out,top] of [[-.07,2.75,13.6],[.07,1.85,13]]){
    let d=0,y=top-1.9
    a.beam(x,9.2,0,x,y,0,.075,steel)
    for(let i=1;i<=4;i++){
      const t=i/4*Math.PI/2,u=(out-.3)*(1-Math.cos(t)),v=top-1.9+1.9*Math.sin(t)
      a.beam(x,y,d,x,v,u,.065,steel)
      d=u;y=v
    }
    a.box(x,top-.08,out,.27,.15,.66,0xa3a9a9)
    a.b.quad(a.pt(x-.1,top-.085,out-.26),a.pt(x+.1,top-.085,out-.26),
      a.pt(x+.1,top-.085,out+.26),a.pt(x-.1,top-.085,out+.26),0xcf9a4a,LIT)
  }
}

/** Двусторонние квадратные часы. На снимке 20.05.2007 видно 14:45. */
function clock(a:Elevation){
  const y=5.35,x=-1.02
  for(const h of [-.33,.33])a.box(-.4,y+h,0,.66,.05,.05,iron)
  a.box(x,y-.54,0,1.02,1.08,.2,0x5b2b34)
  for(const side of [0,Math.PI]){
    const f=a.at(x,0,side)
    f.panel(0,y-.47,.105,.9,.94,0xe9ebe8)
    for(let i=0;i<12;i++){
      const t=i*TAU/12,r=i%3?.36:.35,l=i%3?.03:.05,u=Math.sin(t),v=Math.cos(t)
      f.beam(u*(r-l),y+v*(r-l),.11,u*(r+l),y+v*(r+l),.11,.022,i%3?0x4a4d50:0xa23a3a)
    }
    f.beam(0,y,.125,-.31,y,.125,.028,black)
    const t=14.75*TAU/12
    f.beam(0,y,.125,Math.sin(t)*.2,y+Math.cos(t)*.2,.125,.04,black)
  }
}

/** Головка с тремя линзами. top — высота центра верхней. */
function head(a:Elevation,x:number,top:number){
  a.box(x,top-2*step-.19,.26,.36,2*step+.38,.2,black)
  for(let i=0;i<3;i++){
    const y=top-i*step
    a.disk(x,y,.366,.13,[0x4e1512,0x5a3a10,0x0f4431][i],.13,10)
    a.box(x,y+.12,.45,.27,.025,.2,black)
    for(const s of [-1,1])a.box(x+s*.13,y-.02,.42,.02,.15,.13,black)
  }
}

function mast(a:Elevation){
  const o=.1
  shaft(a,-.2,5.3,.1,.09,grey)
  shaft(a,5.3,7,.08,.075,grey)
  a.beam(0,6.95,0,-.3,7.25,0,.13,grey)
  a.beam(-.25,7.25,0,-reach*.72,ARM-.52,0,.13,grey)
  a.beam(-reach*.72,ARM-.52,0,-reach-.2,ARM-.33,0,.075,grey)
  a.beam(0,6,0,-1.35,7.33,0,.07,grey)
  head(a,0,HEAD)
  head(a.at(0,0,Math.PI),0,HEAD)
  head(a,-reach,ARM)
  // «Главная дорога»: ромб, жёлтая середина с белой каймой.
  const rhomb=(r:number,d:number,c:number,back=false)=>{
    const p=[a.pt(0,4.68-r,d),a.pt(r,4.68,d),a.pt(0,4.68+r,d),a.pt(-r,4.68,d)] as const
    if(back)a.b.quad(p[3],p[2],p[1],p[0],c)
    else a.b.quad(p[0],p[1],p[2],p[3],c)
  }
  rhomb(.55,o,0x9da3a3,true)
  rhomb(.55,o+.01,0xe4e5df)
  rhomb(.35,o+.02,0xd9a21c)
  a.box(0,2.03,o+.02,1.05,.37,.03,0x9da3a3)
  a.panel(0,2.03,o+.04,1.05,.37,0xe4e5df)
  // СТОП: каждая буква из прямых штрихов.
  const strokes=[[0,0,.03,.2],[0,0,.13,.03],[0,.17,.13,.03],
    [.2,.17,.15,.03],[.26,0,.03,.2],
    [.42,0,.03,.2],[.53,0,.03,.2],[.42,0,.14,.03],[.42,.17,.14,.03],
    [.63,0,.03,.2],[.74,0,.03,.2],[.63,.17,.14,.03]]
  for(const [x,y,w,h] of strokes)a.panel(x-.385+w/2,2.115+y,o+.05,w,h,0x202325)
  a.box(.16,1.33,0,.18,.38,.2,grey)
}

/** Синий знак полосы лицом к движению, с тыла серый. */
function lane(a:Elevation,y:number,right:boolean){
  const w=.84,line=0xe8edf0
  a.box(0,y,0,w,w,.03,0x9aa1a3)
  a.panel(0,y+.01,.018,w-.02,w-.02,0x1d4c9c)
  a.panel(0,y+.13,.024,.07,.4,line)
  const tip=(x:number,v:number,u:number,z:number)=>{
    const p=(k:number,s:number)=>a.pt(x+u*k-z*s,v+z*k+u*s,.024)
    a.b.triangle(p(0,-.12),p(.2,0),p(0,.12),line)
  }
  tip(0,y+.5,0,1)
  if(right){
    a.panel(.09,y+.32,.024,.16,.07,line)
    tip(.15,y+.355,1,0)
  }
  for(const s of [-1,1])for(const h of [.1,.3,.5])a.panel(s*.33,y+h,.024,.03,.12,line)
  for(const s of [-.3,.3])a.beam(s,y+w,0,s,y+w+.17,0,.02,iron)
}

/** Щит 6 на 3 м. Весной 2007 года поле жёлтое, реклама не повторяется. */
function hoarding(a:Elevation){
  a.box(0,-.2,-.18,.34,3.2,.3,0x808a8c)
  a.box(0,2.75,0,6.1,3.4,.24,0x2d4f94)
  a.panel(0,3.05,.125,5.9,.62,0x23262a)
  a.panel(0,3.67,.125,5.9,2.38,0xd8c21f)
  a.panel(0,2.83,.125,.72,.2,0xc9d0d2)
  a.at(0,0,Math.PI).panel(0,2.8,.125,6,3.3,0x858c8d)
  for(const x of [-1.6,1.6])for(const s of [-1,1]){
    a.beam(x+s*.15,6.12,0,x+s*.95,6.72,.5,.05,grey)
    a.beam(x+s*.95,6.72,.5,x+s*1.2,6.55,.75,.05,grey)
    a.box(x+s*1.24,6.36,.78,.24,.24,.18,iron)
  }
}

/** Якорь на плите. Веретено, пятка и длинная наклонная часть видны на снимках.
 * Верх веретена закрыт щитом, лапы у пятки достроены условно. */
function monument(a:Elevation){
  const dark=0x2c2d2e
  a.box(0,-.3,1.32,1.2,.72,3.35,0xb3a78f,0xa39a87)
  a.beam(0,.62,0,0,1.75,.52,.24,dark)
  a.beam(0,1.7,.5,0,3.35,1.25,.17,dark)
  a.beam(0,.6,-.12,0,.62,1.05,.32,dark)
  for(const s of [-1,1]){
    a.beam(0,.6,0,s*.42,.6,.12,.22,dark)
    a.beam(s*.42,.58,.1,s*.36,.72,.95,.17,dark)
  }
  a.beam(0,1.55,.44,0,1.1,1.75,.12,dark)
  a.beam(0,1.1,1.75,0,.44,2.8,.12,dark)
}

function taper(a:Elevation,y:number,top:number,w:number,q:number,c:number){
  const p=(i:number,h:number,k:number)=>a.pt((i&2?-1:1)*k/2,h,((i+1)&2?-1:1)*k/2)
  for(let i=0;i<4;i++)a.b.quad(p(i,y,w),p(i+1&3,y,w),p(i+1&3,top,q),p(i,top,q),i&1?tint(c,.93):c)
}

/** Огни консольной головки и головки с тыльной стороны стойки. */
function lights(m:typeof masts[number]):Prop[]{
  const u=Math.cos(m.turn),v=Math.sin(m.turn),far={x:m.x-u*reach,z:m.z+v*reach}
  const turned=(p:Vec,turn:number,top:number):Prop=>({...p,kind:'signal',heading:-turn,bare:true,
    y:top-lens+ground(m.x,m.z)-ground(p.x,p.z)})
  return [turned(m,m.turn,HEAD),turned(m,m.turn+Math.PI,HEAD),turned(far,m.turn,ARM)]
}

export function detailsNovocher(b:Batch,key:number,d:Decor,roads:Roads){
  if(!around.has(key))return
  const local=(p:Vec)=>{
    const x=p.x+3059.8,z=p.z-8353.1
    return [.857*x+.515*z,.857*z-.515*x]
  }
  // На снимках между бордюром и якорем газон без деревьев.
  d.plants=d.plants.filter(p=>{
    const [s,t]=local(p)
    return !(s>3&&s<33&&t> -34&&t< -15)&&!(s>11&&s<32&&t>5&&t<12.5)
  })
  if(key!==home)return
  const level=b.level
  // Два игровых фонаря у этих углов становятся опорами со снимков,
  // контактная пара висит на них же. Светофор на углу переходит на консоль.
  const poles:[Vec,number][]=[[south.clock,Math.atan2(.515,-.857)],[north.lamp,Math.atan2(-.515,.857)]]
  for(const [p,turn] of poles){
    const own=(q:Prop)=>q.kind==='lamp'&&!!q.wires&&!q.bare&&Math.hypot(q.x-p.x,q.z-p.z)<11
    d.props=d.props.filter(q=>!own(q))
    const near=roads.nearest(p,16,i=>roads.name(i)===AVENUE)
    const span=near&&nakhimovsky(new Batch(),roads,near.id,AVENUE,near.x)
    d.props.push({...p,kind:'lamp',heading:-turn,y:.034,bare:true,lift,...span?{wires:span(near.t)}:{}})
  }
  d.props=d.props.filter(q=>q.kind!=='signal'||q.bare||masts.every(m=>
    Math.hypot(q.x-m.x,q.z-m.z)>5||Math.cos(q.heading+m.turn)<.8))
  for(const m of masts)d.props.push(...lights(m))

  const place=(p:Vec,turn:number)=>{
    b.level=ground(p.x,p.z)
    return new Elevation(b,p.x,p.z,turn)
  }
  const block=(p:Vec,w=.36,depth=w,turn=0)=>d.obstacles.push({x:p.x,z:p.z,w,d:depth,heading:-turn})
  for(const [p,turn] of poles){twin(place(p,turn));block(p)}
  clock(place(south.clock,west))
  for(const p of [south.middle,south.near,north.striped,north.plain]){
    const a=place(p,west),light=p===north.plain
    shaft(a,-.2,light?9.3:5,light?.14:.17,light?.1:.155,light?0xb5b4a9:steel)
    if(!light)shaft(a,5,9.3,.125,.105,steel)
    if(p===north.striped)stripes(a,.18)
    block(p)
  }
  place(south.cabinet,west).box(0,-.1,0,.66,1.2,.45,0x59605f,0x6d7473)
  block(south.cabinet,.66,.45,west)
  for(const p of north.cabinets){
    place(p,east).box(0,-.1,0,.45,1.75,.5,0x9b9e9b,0x858988)
    block(p,.45,.5,east)
  }
  const stone=place(north.post,east)
  taper(stone,-.1,1.12,.46,.24,0xb9b2a0)
  taper(stone,1.12,1.2,.24,.42,0xb9b2a0)
  taper(stone,1.2,1.48,.42,.42,0xb9b2a0)
  stone.box(0,1.48,0,.36,.07,.36,0xc4bdac)
  block(north.post,.46)
  hoarding(place(board,.692))
  block(board,.4)
  const pedestal=place(anchor,Math.atan2(.515,-.857)),[mx,,mz]=pedestal.pt(0,0,1.32)
  monument(pedestal)
  block({x:mx,z:mz},1.2,3.35,pedestal.turn)
  for(const m of masts){
    mast(place(m,m.turn))
    block(m,.3)
  }

  // Поперечный трос от опоры с часами к полосатой опоре на севере.
  b.level=0
  const from=south.clock,to=north.striped
  const high=(p:Vec,h:number)=>ground(p.x,p.z)+h
  const rope=(t:number):P3=>[from.x+(to.x-from.x)*t,
    high(from,8.7)*(1-t)+high(to,9.1)*t-1.6*t*(1-t),from.z+(to.z-from.z)*t]
  for(let i=0;i<8;i++)b.beam(rope(i/8),rope((i+1)/8),.028,iron)
  lanes.forEach((o,i)=>{
    const [x,y,z]=rope((9-o)/31)
    lane(new Elevation(b,x,z,i<3?west:east),y-1.02,i===0||i===5)
  })
  // Стяжки между тремя опорами южного угла.
  for(const [p,q] of [[south.clock,south.middle],[south.middle,south.near]])
    for(const h of [7.2,8.9])b.beam([p.x,high(p,h),p.z],[q.x,high(q,h),q.z],.035,iron)

  b.level=null
  const rim=(s:number):P3|undefined=>{
    const p=at(s,-14),near=roads.nearest(p,9,i=>roads.name(i)===AVENUE)
    if(!near)return
    const k=roads.width[near.id]/2+.16
    return [near.x+.515*k,.114,near.z-.857*k]
  }
  for(let s=kerb[0];s<kerb[1];s++){
    const p=rim(s),q=rim(s+1)
    if(p&&q)b.beam(p,q,.212,(s-kerb[0])%2?0x373b3d:0xd3cfc0)
  }
  b.level=level
}
