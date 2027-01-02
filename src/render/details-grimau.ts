import {gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {GRAIN,LIT,METAL,type Batch,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor,Plant} from './streets.ts'

// Улица Гримау между домами 16 и 10, снимок 6 ноября 2008 года с оси улицы
// в сторону Шверника. Камера найдена по углам дома 10 и трубам ТЭЦ-20.

const along={x:.5215,z:-.8532},origin={x:-2735,z:7014}
/** s в метрах от Дмитрия Ульянова к Шверника, n от оси улицы к востоку. */
export const place=(s:number,n:number):Vec=>({
  x:origin.x+s*along.x-n*along.z,z:origin.z+s*along.z+n*along.x
})
// Лицом к снимавшему, вправо от зрителя восток.
const turn=Math.atan2(-along.x,-along.z)

type Pole={s:number;n:number;arms:number[];white:number;lamp:number;no?:string}
/** Фонари по порядку от камеры. Номера 11 и 15 прочитаны на снимке. */
export const poles:Pole[]=[
  {s:205,n:7.6,arms:[-1],white:0,lamp:9.9,no:'11'},
  {s:233,n:7.2,arms:[-1],white:1.4,lamp:9.9},
  {s:262,n:6.85,arms:[-1],white:1.4,lamp:9.9,no:'15'},
  {s:287,n:6.65,arms:[-1,1],white:1.4,lamp:9.6},
  {s:317,n:6.4,arms:[-1,1],white:1.3,lamp:9.3},
  {s:223,n:-7.9,arms:[1],white:0,lamp:9.9},
  {s:253,n:-8.35,arms:[1],white:1,lamp:9.8},
  {s:284,n:-8.55,arms:[1],white:1.2,lamp:9.7},
  {s:316,n:-8.75,arms:[1],white:1.2,lamp:9.6},
  {s:346.5,n:-8.95,arms:[1],white:1.3,lamp:9.6}
]
/** Расчётные фонари, на месте которых снимок показывает свой ряд. Западный
 * фонарь у s 196 и восточный у s 337 остаются, их места на снимке не видно. */
export const spare=(p:Vec)=>{
  const x=p.x-origin.x,z=p.z-origin.z,s=x*along.x+z*along.z,n=z*along.x-x*along.z
  return n>5&&n<10&&s>190&&s<330||n<-5&&n>-10&&s>210&&s<350
}
export const crossingPost=place(319.5,7.1)
// Побелённые деревья на газоне у опоры 11.
export const trees:Plant[]=([[233.5,9.6,3.3,41],[243.5,13.3,3.6,18],[257,18.4,3.5,63]] as const)
  .map(([s,n,r,seed])=>({...place(s,n),r,seed,type:5}))

const steel=0x8d9da3,lime=0xe6e5df,dark=0x24282b,back=0x8b9193,red=0xc3322d,white=0xeeeeea,blue=0x1f56a3,ink='#1d2023'

function tube(a:Elevation,y:number,top:number,r:number,q:number,c:number,tile=METAL,n=8){
  const p=(i:number,h:number,k:number)=>a.pt(Math.cos(i/n*Math.PI*2)*k,h,Math.sin(i/n*Math.PI*2)*k)
  for(let i=0;i<n;i++)a.b.quad(p(i+1,y,r),p(i,y,r),p(i,top,q),p(i+1,top,q),c,tile,.3,(top-y)/2)
}

/** Стальная опора из двух труб, выше дуга с одним или двумя светильниками. */
function pole(a:Elevation,{arms,white:paint,lamp,no}:Pole,plates:Address[]){
  const bend=lamp-1.35
  tube(a,-.2,4.7,.1,.095,steel)
  tube(a,4.7,4.82,.095,.07,0x74858c)
  tube(a,4.82,bend,.07,.055,steel)
  if(paint)tube(a,-.05,paint,.108,.104,lime,GRAIN)
  for(const y of [4.1,5.6])tube(a,y,y+.05,.104,.104,dark)
  for(const side of arms){
    let x=0,y=bend
    for(let i=1;i<=5;i++){
      const t=i/5*Math.PI/2,u=side*1.25*(1-Math.cos(t)),v=bend+1.35*Math.sin(t)
      a.beam(x,y,0,u,v,0,.065,steel)
      x=u;y=v
    }
    const l=x+side*.3
    a.box(l,y-.07,0,.68,.15,.25,0x9ba3a4)
    a.b.quad(a.pt(l-.26,y-.078,-.09),a.pt(l+.26,y-.078,-.09),a.pt(l+.26,y-.078,.09),a.pt(l-.26,y-.078,.09),0xffdf9c,LIT)
  }
  if(no){
    a.panel(0,1.8,.116,.17,.26,0xdedfc4)
    a.sign(plates,0,1.835,.121,1.2,.19,no,'',ink,'bold 38px Arial')
  }
}

/** Диск или треугольник с красной каймой и серым оборотом. Сторона 0,7 м. */
function round(a:Elevation,y:number,text:string,plates:Address[]){
  a.disk(0,y,.125,.3,red,.3,20)
  a.disk(0,y,.131,.245,white,.245,20)
  a.at(0,0,Math.PI).disk(0,y,-.12,.3,back,.3,20)
  a.sign(plates,0,y-.17,.137,2.18,.34,text,'',ink,'bold 40px Arial')
}
function warning(a:Elevation,y:number,children:boolean){
  const shape=(b:Elevation,k:number,d:number,c:number)=>
    b.b.triangle(b.pt(-.35*k,y-.2*k,d),b.pt(.35*k,y-.2*k,d),b.pt(0,y+.406*k,d),c)
  shape(a,1,.125,red)
  shape(a,.74,.131,white)
  shape(a.at(0,0,Math.PI),1,-.12,back)
  const line=(x:number,h:number,u:number,v:number,w:number)=>a.beam(x,y+h,.139,u,y+v,.139,w,dark)
  if(children)for(const [x,k] of [[-.075,.8],[.07,1]]){
    const p=(u:number,h:number)=>[x+u*k,-.13+h*k] as const
    a.disk(x+.02*k,y-.13+.262*k,.143,.026*k,dark,.026*k,8)
    for(const [u,h,v,g,w] of [[.01,.23,-.02,.12,.04],[-.02,.12,.055,.07,.025],[.055,.07,.03,0,.022],
      [-.02,.12,-.05,.05,.025],[-.05,.05,-.1,.04,.02],[.005,.21,.07,.16,.018],[.005,.21,-.06,.18,.018]])
      line(...p(u,h),...p(v,g),w)
  }else for(let i=0;i<8;i++){
    const t=i/8*Math.PI,q=(i+1)/8*Math.PI
    a.b.triangle(a.pt(0,y-.12,.139),a.pt(Math.cos(t)*.13,y-.12+Math.sin(t)*.09,.139),a.pt(Math.cos(q)*.13,y-.12+Math.sin(q)*.09,.139),dark)
  }
}
/** Табличка 8.2.1 «зона действия 200 м». */
function zone(a:Elevation,y:number,plates:Address[]){
  a.box(0,y-.14,.12,.57,.28,.012,back)
  a.panel(0,y-.13,.13,.55,.26,white)
  for(const x of [-.215,.215]){
    a.beam(x,y-.09,.139,x,y+.03,.139,.02,dark)
    a.b.triangle(a.pt(x-.035,y+.02,.139),a.pt(x+.035,y+.02,.139),a.pt(x,y+.095,.139),dark)
  }
  a.sign(plates,0,y-.08,.137,.95,.15,'200 м','',ink,'bold 34px Arial')
}
/** Знак «Пешеходный переход», квадрат 0,6 м. */
export function crossing(a:Elevation,y:number){
  a.box(0,y-.3,.11,.6,.6,.02,back)
  a.panel(0,y-.295,.123,.59,.59,white)
  a.panel(0,y-.28,.127,.56,.56,blue)
  a.b.triangle(a.pt(-.25,y-.22,.131),a.pt(.25,y-.22,.131),a.pt(0,y+.235,.131),white)
  for(let i=-2;i<=2;i++)a.panel(i*.078,y-.205,.135,.05,.025,dark)
  a.disk(-.035,y+.085,.139,.03,dark,.03,8)
  for(const [x,h,u,v,w] of [[-.02,.05,.015,-.05,.042],[-.015,.03,-.085,-.035,.024],[-.005,.04,.075,.01,.023],
    [.01,-.045,-.05,-.09,.033],[-.05,-.09,-.09,-.155,.03],[.015,-.05,.11,-.155,.034]])
    a.beam(x,y+h,.139,u,y+v,.139,w,dark)
}
/** Щиток на двух кронштейнах. Сам текст на снимке не разобрать. */
function advert(a:Elevation){
  const x=.57
  for(const y of [2.62,3.38])a.beam(0,y,0,-x-.3,y,0,.03,0x6d767a)
  a.box(-x,2.49,0,.71,1.02,.04,0xdfe3de)
  for(const f of [a.at(-x,0),a.at(-x,0,Math.PI)]){
    f.panel(0,2.52,.024,.66,.96,0xecd23a)
    f.panel(0,2.62,.027,.66,.33,0x8cc63e)
    f.panel(0,3.36,.029,.66,.12,0x2f7d49)
    f.panel(0,2.52,.029,.66,.08,0x2f7d49)
    for(const y of [3.24,3.12,3])f.panel(-.08,y,.029,.4,.045,0xd9762b)
  }
}

export function detailsGrimau(b:Batch,key:number,d:Decor,plates:Address[]){
  const here=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))===key
  d.props=d.props.filter(p=>p.kind!=='lamp'||p.bare||!spare(p))
  const level=b.level
  const stand=(p:Vec,w:number,draw:(a:Elevation)=>void)=>{
    const y=b.level=ground(p.x,p.z),before=plates.length
    draw(new Elevation(b,p.x,p.z,turn))
    for(const v of plates.slice(before))v.y+=y
    d.obstacles.push({x:p.x,z:p.z,w,d:w,heading:-turn})
  }
  for(const q of poles){
    const p=place(q.s,q.n)
    if(!here(p))continue
    stand(p,.24,a=>{
      pole(a,q,plates)
      if(q.no==='15'){warning(a,4.22,true);round(a,3.6,'50',plates)}
      if(q.s===287){warning(a,4.25,true);zone(a,3.86,plates)}
      if(q.s===317){warning(a,4.28,false);zone(a,3.87,plates);round(a,3.4,'30',plates)}
      if(q.s===316)advert(a)
      if(q.s===346.5)crossing(a,2.3)
    })
    // Свет без стандартной модели. Ореол стоит в 2,27 м от точки предмета.
    for(const side of q.arms){
      const x=-side*along.z,z=side*along.x
      d.props.push({x:p.x-x*.72,z:p.z-z*.72,y:.034,kind:'lamp',heading:Math.atan2(-x,z),bare:true,lift:q.lamp-7.25})
    }
  }
  if(here(crossingPost))stand(crossingPost,.08,a=>{
    tube(a,-.1,2.6,.032,.032,0xa7adad,METAL,6)
    crossing(a.at(0,-.08),2.3)
  })
  // Стволы побелены примерно до груди, рядом колышки.
  const lawn=trees.filter(here)
  if(lawn.length){
    d.plants=d.plants.filter(p=>!lawn.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<3.5))
    d.plants.unshift(...lawn)
    for(const p of lawn){
      b.level=ground(p.x,p.z)
      const a=new Elevation(b,p.x,p.z,turn),r=p.r*.064
      tube(a,-.1,1.25,r*1.3,r*1.1,lime,GRAIN,9)
      a.beam(.5,-.1,.35,.42,1.35,.3,.055,0x594b3e)
    }
  }
  b.level=level
}
