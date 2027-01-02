import {gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {GRAIN,LIT,MEADOW,SLABS,type Batch,type P3} from './batch.ts'
import {crossing} from './details-grimau.ts'
import {shaft,spiral} from './details-nakhim-stop.ts'
import {evenDays} from './details-shvernika.ts'
import type {Decor,Plant} from './streets.ts'

// Тротуар у дома 10/1 к1 и остановка «Улица Ивана Бабушкина».
// https://commons.wikimedia.org/wiki/File:Улица_Дм._Ульянова.JPG, 15.11.2008, 15:12
// https://commons.wikimedia.org/wiki/File:Улица_Дм._Ульянова_2.JPG, 30.12.2008, 12:07
// Обе камеры найдены по осям арок дома, расстояния сверены между снимками.

const along={x:.8535,z:.5212},origin={x:-3365.1,z:6704.3}
/** s в метрах от угла дома вдоль улицы к площади, d от стены к проезжей части. */
export const place=(s:number,d:number):Vec=>({
  x:origin.x+s*along.x+d*along.z,z:origin.z+s*along.z-d*along.x
})
const local=(p:Vec)=>{
  const x=p.x-origin.x,z=p.z-origin.z
  return {s:x*along.x+z*along.z,d:x*along.z-z*along.x}
}
// Лицом к идущим от Бабушкина, вправо от зрителя дом.
const turn=Math.atan2(-along.x,-along.z)

/** Опоры: у перехода, с часами у остановки и следующая на месте фонаря игры. */
export const poles={corner:place(-1.9,5.5),clock:place(37.2,5.7),next:place(85.4,5.7)}
export const LAMP=11.4
/** Газоны за забором. Конец третьего на снимках не виден. */
export const lawns=[{from:8.6,to:24.3},{from:25.9,to:37.6},{from:50,to:60.2}]
export const fence={road:5.7,house:3.8,height:.68}
export const shelter={from:42,to:46,back:3.5,front:4.95}
export const bins=[place(37.75,5.42),place(49.4,5.5)]
export const board={...place(57,3.8),left:5.15,width:6,bottom:4.3}
/** Ближние деревья бульвара с белёными стволами. Порода условна. */
export const trees:Plant[]=([[35,20.5,3.7,214],[46.7,20.5,3.9,655],[55.5,19.8,3.6,871],[38.6,25.3,3.5,342],[43,24.6,3.4,98],[50,24.8,3.8,433],[57.2,23.9,3.4,760]] as const)
  .map(([s,d,r,seed])=>({...place(s,d),r,seed,type:3}))
/** Места ожидающих на мощёной площадке у навеса. */
export const queue=[place(40.3,4.5),place(48,4.7)]
/** Фонари игры, которых на снимках нет, и тот, что заменён опорой со снимка. */
export const spare=(p:Vec)=>{const {s,d}=local(p);return d>4&&d<7&&s>5&&s<90}

const steel=0x6c7578,thin=0x59625f,white=0xdcdad2,green=0x2c6a5a,dull=0x29493f,yellow=0xa8954f
const frame=0x2b3436,dark=0x24282b,navy=0x20264a

/** Покрытие: асфальт тротуара, газоны и плиты между ними. */
function surface(b:Batch,here:(p:Vec)=>boolean){
  b.level=null
  const patch=(s0:number,s1:number,d0:number,d1:number,y:number,color:number,tile:number,scale:number)=>{
    const n=Math.max(1,Math.round((s1-s0)/4)),step=(s1-s0)/n
    for(let i=0;i<n;i++){
      const l=s0+i*step,r=l+step
      if(!here(place((l+r)/2,(d0+d1)/2)))continue
      const at=(s:number,d:number):P3=>{const p=place(s,d);return [p.x,y,p.z]}
      b.quad(at(l,d1),at(l,d0),at(r,d0),at(r,d1),color,tile,(d1-d0)/scale,step/scale,0,l/scale)
    }
  }
  patch(-5,60.2,.05,6.2,.056,0x6e6b66,GRAIN,3)
  for(const {from,to} of lawns)patch(from-.1,to+.1,fence.house-.1,6.15,.075,0xe9e3ca,MEADOW,6)
  patch(24.45,25.75,3.75,6.15,.078,0xc9c6bd,SLABS,3)
}

/** Секция забора: рама, жёлтая вставка со смещением и короткие связи. */
function section(b:Batch,p:Vec,q:Vec,c:number){
  const pt=(t:number,y:number):P3=>{const x=p.x+(q.x-p.x)*t,z=p.z+(q.z-p.z)*t;return [x,ground(x,z)+y,z]}
  const bar=(t:number,y:number,u:number,v:number,w:number,k:number)=>b.beam(pt(t,y),pt(u,v),w,k)
  bar(0,.64,1,.64,.045,c)
  bar(0,.13,1,.13,.035,c)
  for(const t of [.05,.95])bar(t,.13,t,.64,.032,c)
  bar(.16,.47,.86,.47,.026,yellow)
  bar(.16,.29,.86,.29,.026,yellow)
  for(const t of [.16,.5,.86])bar(t,.29,t,.47,.026,yellow)
  for(const t of [.34,.68]){
    bar(t,.47,t,.64,.024,c)
    bar(t,.13,t,.29,.024,c)
  }
  bar(.05,.33,.16,.33,.024,c)
  bar(.86,.42,.95,.42,.024,c)
}

function fences(b:Batch,here:(p:Vec)=>boolean){
  const post=(p:Vec,c:number)=>{
    if(!here(p))return
    const y=ground(p.x,p.z)
    b.box(p.x,y-.1,p.z,.06,fence.height+.1,.06,c,-turn)
    b.box(p.x,y+fence.height,p.z,.08,.03,.08,c,-turn)
  }
  const line=(a:Vec,c:Vec,n:number,color:number)=>{
    const at=(i:number):Vec=>({x:a.x+(c.x-a.x)*i/n,z:a.z+(c.z-a.z)*i/n})
    for(let i=0;i<=n;i++)post(at(i),color)
    for(let i=0;i<n;i++)if(here(at(i+.5)))section(b,at(i),at(i+1),color)
  }
  b.level=0
  for(const {from,to} of lawns){
    line(place(from,fence.road),place(to,fence.road),Math.round((to-from)/2.55),dull)
    for(const s of [from,to])if(s!==lawns[2].to)line(place(s,fence.road),place(s,fence.house),1,green)
  }
}

/** Гнутая труба со светильником над проезжей частью. */
function lamp(a:Elevation){
  shaft(a,-.2,4.6,.125,.12,steel,10)
  shaft(a,4.6,8.7,.1,.09,steel)
  shaft(a,8.7,9.1,.09,.035,thin)
  let x=0,y=LAMP-1.3
  a.beam(0,9.05,0,0,y,0,.07,thin)
  for(let i=1;i<=5;i++){
    const t=i/5*Math.PI/2,u=-1.05*(1-Math.cos(t)),v=LAMP-1.3+1.2*Math.sin(t)
    a.beam(x,y,0,u,v,0,.06,thin)
    x=u;y=v
  }
  a.box(-1.35,LAMP-.14,0,.66,.17,.27,0xc8cbc6)
  a.b.quad(a.pt(-1.62,LAMP-.15,-.1),a.pt(-1.15,LAMP-.15,-.1),a.pt(-1.15,LAMP-.15,.1),a.pt(-1.62,LAMP-.15,.1),0xffdf9c,LIT)
}

/** Белый верх и чёрная спираль, как на обеих опорах. */
function stripes(a:Elevation,r:number){
  shaft(a,-.1,2.02,r+.006,r+.006,white,10)
  spiral(a,r+.008,1.72)
}

/** Цифра высотой 11 см из прямых штрихов. */
const strokes:Record<number,string>={1:'br',2:'tbmlu',3:'tbmru',6:'tamlru',9:'tabmru'}
function digit(f:Elevation,n:number,x:number,y:number){
  const at:Record<string,[number,number,boolean]>={t:[0,.045,true],m:[0,0,true],u:[0,-.045,true],
    a:[-.026,.023,false],b:[.026,.023,false],l:[-.026,-.023,false],r:[.026,-.023,false]}
  for(const k of strokes[n]){
    const [u,v,flat]=at[k],w=flat?.064:.014,h=flat?.014:.05
    f.panel(x+u,y+v-h/2,.112,w,h,dark)
  }
}

/** Часы на двух кронштейнах. Стрелки стоят на 15:12, как на снимке. */
function clock(a:Elevation){
  const x=-.8,y=5.05,w=1.12
  for(const h of [-.28,.24])a.beam(x,y+h,0,0,y+h,0,.045,dark)
  a.box(x,y-w/2,0,w,w,.2,navy)
  for(const side of [0,Math.PI]){
    const f=a.at(x,0,side),k=w-.22
    f.panel(0,y-k/2,.105,k,k,0xe3e6e6)
    for(let i=0;i<12;i++)if(i%3){
      const t=i*Math.PI/6
      f.panel(Math.sin(t)*.36,y+Math.cos(t)*.36-.012,.11,.024,.024,dark)
    }
    for(const [n,u,v] of [[1,-.045,.3],[2,.04,.3],[3,.3,0],[6,0,-.3],[9,-.3,0]])digit(f,n,u,y+v)
    for(const [t,l,q] of [[(3+12/60)/12,.22,.035],[12/60,.34,.024]]){
      const n=t*Math.PI*2
      f.beam(-Math.sin(n)*.06,y-Math.cos(n)*.06,.122,Math.sin(n)*l,y+Math.cos(n)*l,.122,q,dark)
    }
  }
}

/** Жёлтая табличка остановки. Строки на снимках не читаются. */
function timetable(a:Elevation){
  a.box(.38,2.14,0,.5,.38,.03,dark)
  for(const side of [0,Math.PI]){
    const f=a.at(.38,0,side)
    f.panel(0,2.17,.018,.45,.32,0xb89a35)
    for(const [x,y,w] of [[.02,2.43,.26],[-.1,2.37,.18],[.1,2.3,.16]])f.panel(x,y,.022,w,.014,0x4a4020)
  }
  a.box(.12,1.74,.06,.16,.34,.14,0xb9bab4)
}

/** Навес открыт к проезжей части, ближний торец закрыт рекламным щитом. */
function pavilion(a:Elevation){
  const l=shelter.to-shelter.from,back=.72,front=-.73
  const arc=[[-.98,2.34],[-.78,2.5],[-.4,2.64],[0,2.7],[.4,2.64],[.72,2.52],[.94,2.36]]
  for(let i=1;i<arc.length;i++){
    const [x,y]=arc[i-1],[u,v]=arc[i]
    a.b.quad(a.pt(x,y,.1),a.pt(u,v,.1),a.pt(u,v,-l-.1),a.pt(x,y,-l-.1),0x788386)
    a.b.quad(a.pt(u,y<v?v-.03:v-.03,.1),a.pt(x,y-.03,.1),a.pt(x,y-.03,-l-.1),a.pt(u,v-.03,-l-.1),0x4d575a)
    for(const d of [.1,-l/2,-l-.1])a.beam(x,y-.01,d,u,v-.01,d,.07,frame)
  }
  for(const [x,y] of [arc[0],arc.at(-1)!])a.beam(x,y-.02,.1,x,y-.02,-l-.1,.07,frame)
  for(const d of [0,-l/3,-l*2/3,-l])a.box(back,-.1,d,.09,2.6,.09,frame)
  for(const d of [0,-l]){
    a.beam(front-.2,2.3,d,back,2.3,d,.1,frame)
    a.beam(front-.2,2.3,d,front-.2,2.42,d,.06,frame)
  }
  // Заднее стекло между стойками.
  const wall=a.at(back,-l/2,-Math.PI/2)
  for(const side of [0,Math.PI])wall.at(0,0,side).panel(0,.3,.012,l-.1,1.95,0x93a4a5)
  for(const y of [.25,2.24])wall.box(0,y,0,l,.05,.06,frame)
  // Рисунок плаката не повторён.
  a.box(-.08,.36,0,1.3,1.92,.16,frame)
  for(const side of [0,Math.PI]){
    const f=a.at(-.08,0,side)
    f.panel(0,.48,.085,1.14,1.68,0x6f8672,undefined,1,1,0,0,0x8fa3a0)
    f.panel(0,.48,.09,1.14,.2,0xa9854a)
  }
  a.box(-.08,-.05,0,.9,.42,.12,frame)
  a.box(back-.3,.42,-l/2,.36,.06,l-1,0x59524a)
  for(const d of [-1,-l+1])a.box(back-.3,-.05,d,.06,.48,.06,frame)
}

function bin(a:Elevation){
  for(const x of [-.1,.1])a.box(x,-.1,0,.035,.95,.035,dark)
  a.box(0,.36,.02,.32,.44,.26,0x23483a)
  a.box(0,.8,.02,.35,.03,.29,0x1b382e)
}

/** Щит 6 на 3 м на одной ноге. Сюжеты рекламы не повторены. */
function billboard(a:Elevation){
  // Нога стоит ближе к левому краю полотна.
  const {bottom:y,width:w}=board,x=local(board).d-board.left+w/2
  shaft(a,-.2,y+.1,.19,.19,0x7b868a,12)
  a.box(x,y,-.1,w,3.06,.3,0x9ca3a4)
  for(const side of [0,Math.PI]){
    const f=a.at(x,-.1,side)
    f.panel(0,y+.28,.155,w-.16,2.7,0x23282d,undefined,1,1,0,0,0x363d44)
    f.panel(-1.75,y+.55,.16,1.9,2.15,0x4b5a62,undefined,1,1,0,0,0x2e3940)
    for(const [q,h] of [[2.3,2.2],[1.75,1.5],[1.4,1.1]])f.panel(1.1,y+q,.16,h,.1,0xaeb4b6)
    f.panel(0,y+.05,.157,.72,.18,0xe5e6e2)
    for(const u of [-1.5,1.5]){
      f.beam(u,y+3.05,.1,u,y+3.3,.6,.04,dark)
      f.box(u,y+3.2,.6,.26,.16,.18,dark)
    }
  }
}

/** Провод с провисом между точками в абсолютных высотах. */
function rope(b:Batch,a:P3,c:P3,sag:number,w:number){
  const p=(t:number):P3=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t-4*sag*t*(1-t),a[2]+(c[2]-a[2])*t]
  for(let i=0;i<8;i++)b.beam(p(i/8),p((i+1)/8),w,dark)
}

const area=new Set([-4,25,45,60,86].flatMap(s=>[0,26].map(d=>{
  const p=place(s,d)
  return gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
})))

export function detailsUlyanova10(b:Batch,key:number,d:Decor){
  if(!area.has(key))return
  const here=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))===key
  d.props=d.props.filter(p=>p.kind!=='lamp'||p.bare||!spare(p))
  // На снимках тротуар до угла дома свободен от деревьев и машин.
  const clear=(p:Vec)=>{const q=local(p);return q.s>-5&&q.s<61&&q.d>.5&&q.d<7}
  d.plants=d.plants.filter(p=>!clear(p))
  d.cars=d.cars.filter(p=>!clear(p))
  let n=0
  for(const w of d.walks)if(w.kind==='wait'&&clear(w.a)){
    const p=queue[n++%queue.length],x=w.b.x-w.a.x,z=w.b.z-w.a.z
    w.a={...p}
    w.b={x:p.x+x,z:p.z+z}
  }
  const level=b.level
  surface(b,here)
  fences(b,here)
  const stand=(p:Vec,draw:(a:Elevation)=>void,w=0,depth=w)=>{
    if(!here(p))return
    b.level=ground(p.x,p.z)
    draw(new Elevation(b,p.x,p.z,turn))
    if(w)d.obstacles.push({x:p.x,z:p.z,w,d:depth,heading:-turn})
  }
  // Забор низкий, но насквозь через него не ходят.
  for(const {from,to} of lawns){
    const wall=(s:number,q:number,w:number,depth:number)=>{
      const p=place(s,q)
      if(here(p))d.obstacles.push({...p,w,d:depth,heading:-turn})
    }
    const count=Math.round((to-from)/2.55),step=(to-from)/count
    for(let i=0;i<count;i++)wall(from+(i+.5)*step,fence.road,.08,step)
    for(const s of [from,to])if(s!==lawns[2].to)wall(s,(fence.road+fence.house)/2,fence.road-fence.house,.08)
  }
  stand(poles.corner,a=>{
    shaft(a,-.2,4.6,.125,.12,steel,10)
    shaft(a,4.6,9,.1,.09,steel)
    stripes(a,.125)
    crossing(a.at(0,.13),2.83)
    evenDays(a,4.48,.14)
  },.26)
  stand(poles.clock,a=>{
    lamp(a)
    stripes(a,.125)
    clock(a)
    timetable(a)
    for(const [y,l] of [[6.85,.75],[3.95,.65]])a.beam(0,y,0,-l,y,0,.04,dark)
  },.26)
  stand(poles.next,a=>{lamp(a);stripes(a,.125)},.26)
  for(const p of [poles.clock,poles.next])if(here(p)){
    // Ореол стоит в 2,27 м от точки предмета, светильник в 1,35 м от опоры.
    d.props.push({x:p.x-along.z*.92,z:p.z+along.x*.92,y:.034,kind:'lamp',
      heading:Math.atan2(-along.z,-along.x),bare:true,lift:LAMP-7.25})
  }
  const mid=(shelter.back+shelter.front)/2
  stand(place(shelter.from,mid),pavilion)
  for(const [s,q,w,depth] of [[shelter.from,mid+.08,1.35,.16],[(shelter.from+shelter.to)/2,shelter.back,.1,4.1]]){
    const p=place(s,q)
    if(here(p))d.obstacles.push({...p,w,d:depth,heading:-turn})
  }
  for(const p of bins)stand(p,bin,.34)
  stand(board,billboard,.4)
  b.level=0
  const hook=(p:Vec,y:number):P3=>[p.x,ground(p.x,p.z)+y,p.z]
  for(const [p,q] of [[poles.corner,poles.clock],[poles.clock,poles.next]])if(here({x:(p.x+q.x)/2,z:(p.z+q.z)/2})){
    rope(b,hook(p,7.6),hook(q,7.6),.55,.05)
    rope(b,hook(p,7.15),hook(q,7.05),.75,.03)
  }
  // Стволы побелены примерно до полутора метров.
  const lawn=trees.filter(here)
  d.plants=d.plants.filter(p=>p.type===8||!trees.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<3.5))
  d.plants.unshift(...lawn)
  for(const p of lawn){
    b.level=ground(p.x,p.z)
    shaft(new Elevation(b,p.x,p.z,turn),-.1,1.45,p.r*.083,p.r*.071,white,9)
  }
  b.level=level
}
