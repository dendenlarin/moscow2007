import {gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {trackOffset} from '../world/turnouts.ts'
import {Elevation} from './architecture.ts'
import {GRAIN,LIT,METAL,type Batch} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

// Перекрёсток Большой Черёмушкинской и Шверника, остановка трамвая.
// Шесть снимков А. Светлова, 4 и 30 апреля 2005 года. Камеры найдены по углам
// домов 11 к3 и 13 с1 и двум опорам, которые видны на нескольких кадрах.

/** Ось двух путей от Шверника на юг. s в метрах вдоль неё, n поперёк, к востоку. */
const axis=[[-1473.4,6781.7],[-1482.8,6797.5],[-1489.4,6808.7],[-1497.7,6821.8],[-1504.7,6831.7],[-1519.1,6858.8],[-1527.7,6875.8]]
const origin=18.4
export function place(s:number,n:number){
  let rest=s+origin
  for(let i=1;;i++){
    const [x,z]=axis[i-1],dx=axis[i][0]-x,dz=axis[i][1]-z,l=Math.hypot(dx,dz)
    if(rest>l&&i<axis.length-1){rest-=l;continue}
    const u=dx/l,v=dz/l
    // Лицом на север, навстречу снимавшему. Вправо от зрителя запад.
    return {x:x+u*rest+v*n,z:z+v*rest-u*n,turn:Math.atan2(-u,-v)}
  }
}

/** Опоры сети на этом отрезке видны на снимках, расчётные здесь не ставим. */
export function photographedMasts(x:number,z:number){
  const dx=axis[5][0]-axis[1][0],dz=axis[5][1]-axis[1][1],l=Math.hypot(dx,dz)
  const s=((x-axis[1][0])*dx+(z-axis[1][1])*dz)/l
  return s>-5&&s<76&&Math.abs((x-axis[1][0])*dz-(z-axis[1][1])*dx)/l<8
}

export const spots={
  stop:place(35.4,6.8),     // бетонная опора с табличкой остановки
  south:place(72.8,6.3),    // следующая такая же
  mast:place(49.4,-5.95),   // стальная опора контактной сети
  island:place(31.3,6.4),   // трамвайный светофор на островке
  corner:place(2.4,-4.3)    // светофор на северном углу Шверника
}
/** Фонари, которых на снимках нет. Вместо четырёх стоят две опоры. */
export const absent:Vec[]=[{x:-1478.6,z:6803.6},{x:-1493.6,z:6828.5},{x:-1502.8,z:6843.6},{x:-1514.3,z:6862.7}]
// Концы секций вдоль s, поперечное смещение, высота.
export const fences=[[15.9,18.2,24,.85],[23.3,26.6,24,.85],[56.5,65.5,-3.8,.55]]
export const tubs=[place(30.6,26.2)]

const concrete=0xa09d94,steel=0x7d8c93,lime=0xe4e3dc,dark=0x25292c,green=0x2f8f5b,paper=0xe9e8e1,amber=0xff8a12

function tube(a:Elevation,y:number,top:number,r:number,q:number,c:number,tile=GRAIN,n=10){
  const p=(i:number,h:number,k:number)=>a.pt(Math.cos(i/n*Math.PI*2)*k,h,Math.sin(i/n*Math.PI*2)*k)
  for(let i=0;i<n;i++)a.b.quad(p(i+1,y,r),p(i,y,r),p(i,top,q),p(i+1,top,q),c,tile,.3,(top-y)/2)
}

/** Знак 3.30: стоянка запрещена по чётным числам. */
export function evenDays(a:Elevation,y:number,d:number){
  a.disk(0,y,d,.35,0xe9e7e0,.35,20)
  a.disk(0,y,d+.006,.335,0xc02f2c,.335,20)
  a.disk(0,y,d+.012,.272,0x2456a6,.272,20)
  for(const x of [-.07,.07])a.panel(x,y-.17,d+.018,.065,.34,0xeeeeea)
  a.beam(-.19,y+.19,d+.01,.19,y-.19,d+.01,.06,0xc02f2c)
}

/** Бетонная опора: побеленный низ, два фонаря в сторону проезжей части. */
function column(a:Elevation){
  const top=10.2
  tube(a,-.15,1.25,.28,.26,lime)
  tube(a,1.25,1.31,.26,.2,lime)
  tube(a,1.31,1.62,.2,.2,lime)
  tube(a,1.62,top,.2,.155,concrete)
  // Чёрные косые полосы со стороны машин, краска местами сбита.
  const p=(t:number,y:number)=>a.pt(Math.cos(t)*.293,y,Math.sin(t)*.293)
  for(const y of [.12,.47,.82])for(let i=0;i<3;i++){
    const t=1.9+i*.42,h=y+(2-i)*.09
    a.b.quad(p(t+.42,h-.09),p(t,h),p(t,h+.17),p(t+.42,h+.08),dark)
  }
  for(const [out,rise] of [[2.6,1.35],[1.95,1]]){
    let x=0,y=top-.12
    for(let i=1;i<=5;i++){
      const t=i/5*Math.PI/2,u=-out*(1-Math.cos(t)),v=top+rise*Math.sin(t)
      a.beam(x,y,0,u,v,0,.07,steel)
      x=u;y=v
    }
    a.box(x-.22,y-.07,0,.62,.13,.24,0xb9bfbd)
    a.b.quad(a.pt(x-.48,y-.075,-.09),a.pt(x+.04,y-.075,-.09),a.pt(x+.04,y-.075,.09),a.pt(x-.48,y-.075,.09),0xffdf9c,LIT)
  }
}

function stopColumn(a:Elevation,plates:Address[]){
  column(a)
  for(const y of [3.2,3.36,3.86])tube(a,y,y+.05,.205,.205,dark,METAL)
  // Табличка на кронштейне с двух сторон. Номера маршрутов не разобрать.
  a.box(.5,3.43,0,.66,.035,.035,dark)
  a.box(.57,3.02,0,.56,.42,.04,dark)
  for(const f of [a.at(.57,0),a.at(.57,0,Math.PI)]){
    f.panel(0,3.045,.024,.5,.37,paper)
    f.sign(plates,.045,3.285,.034,.38,.1,'УЛ. ШВЕРНИКА','#b2b1ac','#25292c')
    f.panel(-.2,3.305,.029,.065,.075,dark)
    for(const x of [-.05,.07])f.panel(x,3.21,.028,.07,.035,0x777a79)
  }
  evenDays(a.at(-.06,0),5.6,.21)
  evenDays(a.at(.06,0,Math.PI),5.6,.21)
  for(const [t,y,w,h,c] of [[1.35,2.08,.17,.27,0xe7ded6],[1.2,2.4,.1,.1,paper],[-1.4,1.95,.18,.2,paper],[-1.9,2.3,.12,.16,0xd8d6cb]])
    a.at(Math.cos(t)*.2,Math.sin(t)*.2,Math.PI/2-t).panel(0,y,.012,w,h,c)
  // Урна с юго-западной стороны.
  a.box(.55,-.1,-.2,.4,.82,.38,0x2c6650)
  a.box(.55,.72,-.2,.44,.05,.42,0x214c3d,0x1b2724)
}

function southColumn(a:Elevation){
  column(a)
  // Щит и жёлтая табличка на снимках не читаются.
  a.box(-.05,1.1,.33,.8,.78,.04,dark)
  a.panel(-.05,1.13,.353,.74,.72,0xcfd4d4)
  a.box(-.42,3.05,.05,.5,.36,.03,0xd9a51f)
}

const lens=(a:Elevation,y:number,c:number)=>{
  a.disk(0,y,.004,.1,c,.1,12)
  a.box(0,y+.1,.1,.24,.02,.2,dark)
}
/** Две пешеходные секции в корпусе, лицом по нормали a. */
function walkers(a:Elevation,y:number){
  a.box(0,y,-.09,.3,.62,.18,dark)
  lens(a,y+.45,0x4a2021);lens(a,y+.16,0x173a2b)
}
function tramSignal(a:Elevation){
  tube(a,-.1,1.75,.075,.07,0x84918f,METAL,8)
  tube(a,1.75,3.42,.056,.05,0x9aa5a3,METAL,8)
  a.box(0,3.36,.1,.4,.42,.16,dark)
  a.disk(0,3.57,.184,.16,0x4b2408,.16,14)
  // LIT всегда светится белым, поэтому оранжевая буква ярче лишь по оси.
  a.panel(0,3.615,.19,.23,.065,amber)
  a.panel(0,3.465,.19,.08,.155,amber)
  a.panel(0,3.637,.194,.2,.02,amber,LIT)
  a.panel(0,3.48,.194,.024,.157,amber,LIT)
  for(let i=0;i<6;i++){
    const t=i/6*Math.PI,u=(i+1)/6*Math.PI,r=.17
    a.b.quad(a.pt(Math.cos(t)*r,3.57+Math.sin(t)*r,.18),a.pt(Math.cos(u)*r,3.57+Math.sin(u)*r,.18),
      a.pt(Math.cos(u)*r,3.57+Math.sin(u)*r,.31),a.pt(Math.cos(t)*r,3.57+Math.sin(t)*r,.31),0x14181a)
  }
}

/** Стальная труба и прямой кронштейн над обоими путями на двух оттяжках. */
function mast(a:Elevation,n:number){
  const arm=7,end=n-2.4,wire=5.93
  tube(a,-.2,9.7,.16,.115,steel,METAL)
  a.box(end/2,arm-.05,0,-end,.1,.1,steel)
  for(const [y,x] of [[9.35,end+.25],[8.9,end*.52]])a.beam(0,y,0,x,arm+.05,0,.028,dark)
  for(const y of [arm-.09,8.86,9.31])tube(a,y,y+.12,.17,.17,0x4c565a,METAL,8)
  for(const s of [-trackOffset,trackOffset]){
    const x=n-s
    a.beam(x,arm-.05,0,x,wire+.32,0,.04,dark)
    a.beam(x-.42,wire+.32,0,x+.42,wire+.32,0,.026,dark)
    for(const q of [-.42,.42])a.beam(x+q,wire+.32,0,x,wire,0,.022,dark)
  }
}

/** Сварная секция: две полосы и цепочка вытянутых шестиугольников. */
function fence(b:Batch,d:Decor,[from,to,n,h]:number[]){
  const p=place(from,n),q=place(to,n),w=Math.hypot(q.x-p.x,q.z-p.z)
  const x=(p.x+q.x)/2,z=(p.z+q.z)/2,a=new Elevation(b,x,z,Math.atan2(-(q.z-p.z),q.x-p.x))
  const low=.2,top=h-.05,mid=(low+top)/2,k=(top-low)*.23
  b.level=null
  for(const y of [low,top])a.beam(-w/2,y,0,w/2,y,0,.035,green)
  const posts=Math.max(1,Math.round(w/2.3)),cells=Math.round(w/.62),u=w/cells
  for(let i=0;i<=posts;i++)a.box(w*(i/posts-.5),-.1,0,.05,h+.13,.05,green)
  for(let i=0;i<cells;i++){
    const l=i*u-w/2,m=[l+u*.12,l+u*.3,l+u*.7,l+u*.88]
    for(const s of [-1,1]){
      a.beam(m[0],mid,0,m[1],mid+s*k,0,.02,green)
      a.beam(m[1],mid+s*k,0,m[2],mid+s*k,0,.02,green)
      a.beam(m[2],mid+s*k,0,m[3],mid,0,.02,green)
    }
    a.beam(m[3]-u,mid,0,m[0],mid,0,.02,green)
    a.beam(l+u/2,mid+k,0,l+u/2,top,0,.02,green)
    a.beam(l+u/2,low,0,l+u/2,mid-k,0,.02,green)
  }
  d.obstacles.push({x,z,w,d:.08,heading:-a.turn})
}

/** Вытоптанная полоса за плитами пути и старый бортовой камень. */
function verge(b:Batch){
  b.level=null
  for(let s=19;s<26;s++){
    const p=place(s,-3.74),q=place(s+1,-3.74),r=place(s+1,-5.1),t=place(s,-5.1)
    b.quad([t.x,.05,t.z],[r.x,.05,r.z],[q.x,.05,q.z],[p.x,.05,p.z],s%3?0x8b7a63:0x7d6d58,GRAIN,.5,.4,s*.3)
    const u=place(s+.02,-5.18),v=place(s+.97,-5.18)
    if(s!==23)b.beam([u.x,.05,u.z],[v.x,s===21?.02:.05,v.z],.16,s%2?0xaaa79c:0x9b988d,GRAIN)
  }
}

export function detailsShvernika(b:Batch,key:number,d:Decor,plates:Address[]){
  const here=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))===key
  if(absent.some(here))d.props=d.props.filter(p=>p.kind!=='lamp'||!absent.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<1.5))
  const level=b.level
  const stand=(p:typeof spots.stop,w:number,draw:(a:Elevation)=>void)=>{
    if(!here(p))return false
    const y=b.level=ground(p.x,p.z),before=plates.length
    draw(new Elevation(b,p.x,p.z,p.turn))
    for(const v of plates.slice(before))v.y+=y
    d.obstacles.push({x:p.x,z:p.z,w,d:w,heading:-p.turn})
    return true
  }
  const {stop,south,mast:pole,island,corner}=spots
  for(const [p,draw] of [[stop,(a:Elevation)=>stopColumn(a,plates)],[south,southColumn]] as const)if(stand(p,.5,draw)){
    // Свет фонаря без стандартной модели, лампы выше обычных.
    d.props.push({x:p.x,z:p.z,y:.034,kind:'lamp',heading:Math.PI/2-p.turn,bare:true,lift:3.95})
  }
  if(here(stop)){
    const q=new Elevation(b,stop.x,stop.z,stop.turn).pt(.55,0,-.2)
    d.obstacles.push({x:q[0],z:q[2],w:.42,d:.4,heading:-stop.turn})
  }
  stand(pole,.32,a=>mast(a,-5.95))
  stand(island,.16,a=>{
    tramSignal(a)
    a.box(.27,3.3,-.12,.24,.42,.2,dark)
    walkers(a.at(-.02,-.17,-Math.PI/2),2.1)
  })
  stand(corner,.16,a=>{
    tramSignal(a)
    a.box(0,3.2,-.16,.32,.34,.16,dark)
    for(const y of [2.2,2.62])a.box(.3,y,0,.6,.03,.03,0x4c565a)
    walkers(a.at(.62,-.05,Math.PI),2.1)
  })
  for(const p of tubs)stand(p,1.15,a=>{
    a.box(0,-.15,0,1.15,.7,.55,0x2f9a5c,0x276f45)
    a.box(0,.5,0,1,.06,.42,0x5a4836)
  })
  for(const f of fences)if(here(place((f[0]+f[1])/2,f[2])))fence(b,d,f)
  if(here(place(22,-4)))verge(b)
  b.level=level
}
