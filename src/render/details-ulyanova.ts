import {gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {LIT,METAL,type Batch,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor,Plant} from './streets.ts'

// Перекрёсток улиц Гримау и Дмитрия Ульянова, снимок 12 марта 2009 года от
// дома 13/23 к дому 24. Камера найдена по углам и кровле дома 24.

const along={x:-.5215,z:.8532},west={x:-.8532,z:-.5215},origin={x:-2727,z:7000.3}
/** s в метрах вдоль Гримау к Дмитрия Ульянова, n от оси улицы к западу. */
export const place=(s:number,n:number):Vec=>({
  x:origin.x+s*along.x+n*west.x,z:origin.z+s*along.z+n*west.z
})
const local=(p:Vec)=>{
  const x=p.x-origin.x,z=p.z-origin.z
  return {s:x*along.x+z*along.z,n:x*west.x+z*west.z}
}
// Лицом к едущим в сторону Ульянова, вправо от зрителя запад.
const turn=Math.atan2(-along.x,-along.z)

type Pole={s:number;n:number;arms:number[];no?:string;bracket?:true}
/** Фонари, светильник на высоте 9,8 м. Номера 2 и 4 прочитаны на снимке. */
export const LAMP=9.8
export const poles:Pole[]=[
  {s:-39.5,n:-11.4,arms:[-1,1],bracket:true},
  {s:-17.5,n:-10.6,arms:[-1,1]},
  {s:8.6,n:-8.9,arms:[1]},
  {s:-19,n:7.6,arms:[-1],no:'4'},
  {s:6.8,n:7.6,arms:[-1],no:'2'},
  {s:52,n:9.5,arms:[-1]}
]
/** Ряды подвесных знаков «Направление движения по полосе». */
export const rows=[
  {s:-20.5,posts:[-8,9.2],top:8.8,sign:7.75,signs:[.4,3.1,5.6]},
  {s:6.5,posts:[-7.8,9.3],top:8,sign:7,signs:[.2,2.9,5.5]}
]
export const signalPost=place(5.4,7)
export const board={s:46.5,n:21.5}
export const birches:Plant[]=([[24,22,4.1,311],[31,26,4.3,527],[23.5,30,3.9,843]] as const)
  .map(([s,n,r,seed])=>({...place(s,n),r,seed,type:1}))
/** Расчётные фонари, на месте которых снимок показывает свои опоры. */
export const spare=(p:Vec)=>{
  const {s,n}=local(p),k=Math.abs(n)
  return s>-35&&s<8&&k>6.5&&k<8.5||s>43&&s<50&&n>3&&n<6
}

const steel=0x8d9da3,joint=0x74858c,dark=0x24282b,back=0x8b9193,red=0xb3302c,white=0xeeeeea,blue=0x173a78,ink='#1d2023'

function tube(a:Elevation,y:number,top:number,r:number,q:number,c:number,n=8){
  const p=(i:number,h:number,k:number)=>a.pt(Math.cos(i/n*Math.PI*2)*k,h,Math.sin(i/n*Math.PI*2)*k)
  for(let i=0;i<n;i++)a.b.quad(p(i+1,y,r),p(i,y,r),p(i,top,q),p(i+1,top,q),c,METAL,.3,(top-y)/2)
}

/** Стальная опора из двух труб, вверху одна или две дуги со светильниками. */
function pole(a:Elevation,{arms,no,bracket}:Pole,plates:Address[]){
  const bend=LAMP-1.35
  tube(a,-.2,5.1,.105,.1,steel)
  tube(a,5.1,5.22,.1,.075,joint)
  tube(a,5.22,bend,.075,.055,steel)
  for(const side of arms){
    let x=0,y=bend
    for(let i=1;i<=5;i++){
      const t=i/5*Math.PI/2,u=side*1.25*(1-Math.cos(t)),v=bend+1.35*Math.sin(t)
      a.beam(x,y,0,u,v,0,.065,steel)
      x=u;y=v
    }
    const l=x+side*.3
    a.box(l,y-.07,0,.68,.15,.25,0x9fb0c0)
    a.b.quad(a.pt(l-.26,y-.078,-.09),a.pt(l+.26,y-.078,-.09),a.pt(l+.26,y-.078,.09),a.pt(l-.26,y-.078,.09),0xffdf9c,LIT)
  }
  if(no){
    a.panel(0,1.95,.112,.16,.24,0xdedfa6)
    a.sign(plates,0,1.98,.117,1.1,.18,no,'',ink,'bold 38px Arial')
  }
  // Пустая рамка от снятого щитка.
  if(bracket){
    for(const y of [3,3.64])a.beam(-.08,y,0,.44,y,0,.03,0x3b2f2b)
    a.beam(.13,3,0,.13,3.64,0,.03,0x3b2f2b)
  }
}

/** Знак 5.15.2, квадрат 0,6 м. */
function lane(a:Elevation,x:number,y:number,right:boolean){
  a.box(x,y-.3,-.012,.6,.6,.02,back)
  a.panel(x,y-.3,.003,.6,.6,white)
  a.panel(x,y-.28,.007,.56,.56,blue)
  const l=right?-.15:-.16,r=right?.1:.16,line=(u:number,v:number,w:number,h:number)=>a.panel(x+u,y+v,.012,w,h,white)
  for(let i=0;i<3;i++)for(const u of [l,r])line(u,-.27+i*.12,.02,.08)
  if(right){
    line(-.03,-.27,.05,.34)
    line(.045,.07,.2,.05)
    a.b.triangle(a.pt(x+.13,y+.01,.012),a.pt(x+.245,y+.095,.012),a.pt(x+.13,y+.18,.012),white)
  }else{
    line(0,-.27,.05,.38)
    a.b.triangle(a.pt(x-.08,y+.09,.012),a.pt(x+.08,y+.09,.012),a.pt(x,y+.24,.012),white)
  }
}

/** Провод с провисом. Концы заданы в абсолютных высотах. */
function rope(b:Batch,a:P3,c:P3,sag:number,w:number,color:number){
  const p=(t:number):P3=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t-4*sag*t*(1-t),a[2]+(c[2]-a[2])*t]
  for(let i=0;i<4;i++)b.beam(p(i/4),p(i/4+.25),w,color)
}

/** Белый экран, секция со стрелкой, «СТОП» и «Уступите дорогу» у светофора. */
function stopLight(a:Elevation,plates:Address[]){
  for(const [x,y,w,h] of [[0,2.04,.76,1.55],[.5,2.04,.3,.62]])a.box(x,y,.19,w,h,.02,white)
  a.box(.42,2.13,.27,.38,.42,.15,0x252c31)
  // Стрелка на снимке горит при красном сигнале.
  a.panel(.38,2.31,.35,.14,.05,0x4dffb0,LIT)
  a.b.triangle(a.pt(.44,2.25,.35),a.pt(.55,2.335,.35),a.pt(.44,2.42,.35),0x4dffb0,LIT)
  a.box(0,1.76,.1,.7,.24,.02,back)
  a.panel(0,1.765,.113,.69,.23,white)
  a.sign(plates,0,1.78,.118,1.24,.2,'СТОП','',ink,'bold 38px Arial')
  tube(a,3.4,4.5,.024,.024,back,6)
  const shape=(q:Elevation,k:number,d:number,c:number)=>
    q.b.triangle(q.pt(0,4.22-.4*k,d),q.pt(.35*k,4.22+.2*k,d),q.pt(-.35*k,4.22+.2*k,d),c)
  shape(a,1,.035,red)
  shape(a,.74,.041,white)
  shape(a.at(0,0,Math.PI),1,-.03,back)
}

/** Щит 6 на 3 м на разделительном газоне. Рекламный текст не повторяется. */
function advert(a:Elevation){
  for(const x of [-1.1,1.1])tube(a.at(x,0),-.2,3.2,.13,.13,0x6b7478)
  a.box(0,3.1,0,6,3,.3,0xd9dcd8)
  a.panel(0,3.18,.157,5.86,2.84,0x3f63b4,undefined,1,1,0,0,0xdfe8f4)
  a.panel(1.35,3.18,.162,3.1,2.84,0xa9bfe6,undefined,1,1,0,0,0xf2f5f8)
  a.panel(-2.3,3.5,.168,.5,1.55,0xe8cf5a)
  a.panel(-1.85,4.6,.168,1.4,.45,0xe8cf5a)
  a.b.triangle(a.pt(-1.2,4.35,.168),a.pt(-.5,4.83,.168),a.pt(-1.2,5.3,.168),0xe8cf5a)
  for(let i=0;i<4;i++)a.panel(1.5,5.5-i*.34,.168,1.7,.11,0x44557f)
  a.panel(.7,3.55,.168,3.6,.42,0x2b3350)
  a.at(0,0,Math.PI).panel(0,3.18,.157,5.86,2.84,0xc9d3dc)
  // Торцевая панель владельца щита, текст с телефоном не повторяется.
  const end=a.at(3.03,0,Math.PI/2)
  end.panel(0,3.1,.012,.36,3,0x8b9291)
  end.panel(0,5.1,.018,.36,1,0x1c1e20)
  for(const x of [-2,0,2]){
    a.beam(x,6.1,.1,x,6.25,.95,.05,0x4a5154)
    a.box(x,6.17,.95,.3,.12,.16,0x3a4043)
  }
}

export function detailsUlyanova(b:Batch,key:number,d:Decor,plates:Address[]){
  const here=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))===key
  d.props=d.props.filter(p=>p.kind!=='lamp'||p.bare||!spare(p))
  const posts=[...poles.map(p=>place(p.s,p.n)),...rows.flatMap(r=>r.posts.map(n=>place(r.s,n)))]
  // Кроны закрывали опоры и знаки, на снимке вокруг опор свободно.
  d.plants=d.plants.filter(p=>p.type===8||!posts.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<4.6))
  d.plants=d.plants.filter(p=>{const q=local(p);return Math.abs(q.s-board.s)>6||Math.abs(q.n-board.n)>4.2})
  d.cars=d.cars.filter(p=>!posts.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<3))
  const level=b.level
  const stand=(p:Vec,w:number,draw:(a:Elevation)=>void,angle=turn,depth=w)=>{
    const y=b.level=ground(p.x,p.z),before=plates.length
    draw(new Elevation(b,p.x,p.z,angle))
    for(const v of plates.slice(before))v.y+=y
    d.obstacles.push({x:p.x,z:p.z,w,d:depth,heading:-angle})
  }
  for(const q of poles){
    const p=place(q.s,q.n)
    if(!here(p))continue
    stand(p,.24,a=>pole(a,q,plates))
    // Свет без стандартной модели. Ореол стоит в 2,27 м от точки предмета.
    for(const side of q.arms){
      const x=side*west.x,z=side*west.z
      d.props.push({x:p.x-x*.72,z:p.z-z*.72,y:.034,kind:'lamp',heading:Math.atan2(-x,z),bare:true,lift:LAMP-7.25})
    }
  }
  for(const r of rows){
    const ends=r.posts.map(n=>place(r.s,n))
    for(const p of ends)if(here(p))stand(p,.26,a=>{
      tube(a,-.2,r.top,.12,.095,steel)
      for(const h of [.2,.82])tube(a,r.top-h-.05,r.top-h,.106,.106,joint)
    })
    if(!here(place(r.s,0)))continue
    const c=place(r.s,0),base=ground(c.x,c.z)
    b.level=0
    for(const [h,up] of [[r.top-.2,.31],[r.top-.82,-.31]]){
      const [p,q]=ends.map(e=>[e.x,ground(e.x,e.z)+h,e.z] as P3)
      const mid=base+r.sign+up
      rope(b,p,q,(p[1]+q[1])/2-mid,.022,dark)
    }
    b.level=base
    const a=new Elevation(b,c.x,c.z,turn)
    r.signs.forEach((n,i)=>lane(a,n,r.sign,i===2))
  }
  // Светлый витой кабель между соседними опорами по обеим сторонам Гримау.
  b.level=0
  for(const [i,j] of [[0,1],[1,2],[3,4]]){
    const [p,q]=[poles[i],poles[j]].map(v=>place(v.s,v.n))
    if(here(p))rope(b,[p.x,ground(p.x,p.z)+6.7,p.z],[q.x,ground(q.x,q.z)+6.7,q.z],.3,.035,0xc9ccc8)
  }
  if(here(signalPost)){
    // Светофор остаётся обычным предметом игры, меняется только его место.
    const old=d.props.find(p=>{const q=local(p);return p.kind==='signal'&&q.s>-4&&q.s<1&&q.n>6&&q.n<9})
    if(old){old.x=signalPost.x;old.z=signalPost.z;old.heading=-turn}
    b.level=ground(signalPost.x,signalPost.z)
    const before=plates.length
    if(old)stopLight(new Elevation(b,signalPost.x,signalPost.z,turn),plates)
    for(const v of plates.slice(before))v.y+=b.level
  }
  const p=place(board.s,board.n)
  if(here(p)){
    const face=Math.atan2(-west.x,-west.z)
    stand(p,2.5,advert,face,.3)
  }
  const lawn=birches.filter(here)
  if(lawn.length){
    d.plants=d.plants.filter(p=>!lawn.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<4))
    d.plants.unshift(...lawn)
  }
  b.level=level
}
