import {TAU,gridKey,segmentDistance2,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {GRAIN,LIT,tint,type Batch,type P3} from './batch.ts'
import type {Decor} from './streets.ts'

// Пути и край проезда у путепровода рядом с РИО. Измерено по двум снимкам
// 20.06.2009 с путепровода, точки съёмки разнесены на 14 м:
// https://commons.wikimedia.org/wiki/File:Kanatchikovo_station.jpg
// https://commons.wikimedia.org/wiki/File:Kanatchikovo_station1.jpg
// Обе точки найдены по рельсам, стрелкам, башне РАН, дому Вавилова, 7
// и градирне. Рельсы сошлись с картой до 2 м, стрелки до 10 м вдоль путей.

/** Вдоль путей в сторону от путепровода. Лицом предметы стоят к нему. */
const along={x:-.556,z:-.831}
const turn=Math.atan2(-along.x,-along.z)

/** Упоры на концах двух тупиков. Поворот — куда смотрит сторона с рельсами. */
export const stops=[
  {x:-1322.7,z:6260.8,turn,lantern:1.05},
  {x:-1318.7,z:6315.4,turn:turn+Math.PI,lantern:1.05},
]
/** Маневровые светофоры, на обоих снимках горят синим. */
export const signals:Vec[]=[{x:-1236.3,z:6393.5},{x:-1229.3,z:6393.3},{x:-1282.5,z:6334.4}]
/** Полосатый предельный столбик у первой стрелки. Остальные столбики со
 * снимка в игре попали бы на рельсы: стрелки там стоят иначе. */
export const stakes:Vec[]=[{x:-1248.9,z:6376.2}]
/** Путевые ящики на ножках: ширина, высота. */
export const boxes=[
  {x:-1323.5,z:6282.5,w:.62,h:.62},{x:-1283.2,z:6352.6,w:.6,h:.58},
  {x:-1281,z:6336.9,w:.8,h:.33},
  {x:-1232.4,z:6388.2,w:.42,h:.84},{x:-1326.6,z:6247.6,w:.7,h:.5},
]
/** Стрелочные приводы, тяга идёт к пути. */
export const drives=[{x:-1282.1,z:6325,rod:1},{x:-1279.6,z:6357.3,rod:1},{x:-1233,z:6389.2,rod:-1}]
export const poles=[
  {x:-1276.8,z:6362.1,h:6.7,kind:'horn'},
  {x:-1323.4,z:6294.5,h:7.7,kind:'line'},
  {x:-1329.5,z:6284.6,h:6.75,kind:'box'},
] as const
/** Фонари по краю откоса. Первый измерен по основанию, у остальных оно
 * закрыто кустами, место взято из направления и общей высоты. */
export const lamps:Vec[]=[{x:-1183.3,z:6426.1},{x:-1205.9,z:6393.7},{x:-1224,z:6366.9},{x:-1245,z:6335.7}]
const across={x:.829,z:-.559}
/** Высота светильника над землёй. */
const glow=9.6

const white=0xdcded8,black=0x2b2d2e,concrete=0xa9a69c,steel=0x7e888b,cabinet=0xbcc7ca

function shaft(b:Batch,p:Vec,y:number,r:number,top:number,r1:number,color:number,n=8){
  const at=(i:number,h:number,w:number):P3=>[p.x+Math.cos(i*TAU/n)*w,h,p.z+Math.sin(i*TAU/n)*w]
  for(let i=0;i<n;i++)b.quad(at(i+1,y,r),at(i,y,r),at(i,top,r1),at(i+1,top,r1),color)
}

/** Побелённый блок с наклонными гранями. Размеры снизу и сверху. */
function block(a:Elevation,y:number,h:number,z0:number,z1:number,w0:number,w1:number,slope:number){
  const p=(s:number,k:number,t:number)=>a.pt(s*(t?w1:w0)/2,y+t*h,k?z1+t*slope:z0-t*slope)
  const c=[[-1,0],[1,0],[1,1],[-1,1]]
  for(let i=0;i<4;i++){
    const [s,k]=c[i],[u,m]=c[(i+1)%4]
    a.b.quad(p(s,k,0),p(u,m,0),p(u,m,1),p(s,k,1),white,GRAIN,.8,.4,i*.3)
  }
  a.b.quad(p(-1,0,1),p(1,0,1),p(1,1,1),p(-1,1,1),tint(white,.93),GRAIN)
}

function bufferStop(b:Batch,s:typeof stops[number]){
  const a=new Elevation(b,s.x,s.z,s.turn)
  // Низкая часть у рельсов, за ней высокая. Длина 4,7 м видна сбоку.
  block(a,-.1,.62,.05,-3.6,3.02,2.86,.12)
  block(a,-.1,1.35,-3.45,-4.65,2.95,2.5,.2)
  for(const x of [-.72,.72])a.box(x,1.2,-4,.14,.3,.14,black)
  // Брус из девяти равных полей, крайние белые.
  for(let i=0;i<9;i++)a.box((i-4)*.29,1.42,-4,.29,.36,.16,i%2?black:white)
  a.box(s.lantern,1.78,-4,.2,.24,.16,black)
}

function signal(b:Batch,p:Vec){
  const a=new Elevation(b,p.x,p.z,turn)
  a.box(0,-.1,0,.14,.6,.14,white)
  a.box(0,.4,.02,.36,.15,.1,white)
  a.box(0,.56,0,.26,.54,.2,black)
  a.disk(0,.72,.105,.095,0x1f35c8,.095,8)
  a.panel(0,.67,.112,.1,.1,0x2440ff,LIT)
  a.disk(0,.96,.105,.08,0x15181b,.08,8)
  for(const y of [.72,.96])a.box(0,y+.09,.16,.2,.025,.12,black)
}

function stake(b:Batch,p:Vec){
  const a=new Elevation(b,p.x,p.z,turn),w=.07,h=.61
  a.box(0,-.1,0,w*2,h+.1,w*2,white)
  // Косые чёрные полосы на всех четырёх гранях.
  for(let side=0;side<4;side++){
    const f=a.at(0,0,side*Math.PI/2)
    for(const y of [.1,.26,.42])b.quad(f.pt(-w,y,w+.004),f.pt(w,y+.05,w+.004),f.pt(w,y+.13,w+.004),f.pt(-w,y+.08,w+.004),black)
  }
}

function relay(b:Batch,p:typeof boxes[number]){
  const a=new Elevation(b,p.x,p.z,turn)
  a.box(0,-.1,0,p.w*.7,.22,.2,concrete)
  a.box(0,.1,0,p.w,p.h-.1,.34,cabinet,0xd2dadb)
}

function drive(b:Batch,p:typeof drives[number]){
  const a=new Elevation(b,p.x,p.z,turn)
  a.box(0,.02,0,.34,.3,.86,cabinet,0xced6d8)
  a.box(0,.32,.12,.26,.1,.42,cabinet)
  for(const z of [-.22,.12])a.beam(p.rod*.15,.14,z,p.rod*1.45,.14,z,.05,0x4b4743)
}

function pole(b:Batch,p:typeof poles[number]){
  const a=new Elevation(b,p.x,p.z,turn),dark=p.kind==='line'
  shaft(b,p,-.15,.15,p.h,.1,dark?0x726a5e:concrete)
  // Нижние полтора метра побелены.
  shaft(b,p,-.1,.162,1.4,.15,white)
  if(p.kind==='horn'){
    // Тёмный прибор на верхушке, похож на громкоговоритель.
    a.box(0,p.h-.35,.16,.42,.4,.3,black)
  }else if(p.kind==='line'){
    for(const y of [.5,1,1.5])a.box(0,p.h-y,0,.5,.07,.07,0x4c4842)
  }else a.box(.3,5.15,.02,.74,.95,.3,cabinet)
}

function lamp(b:Batch,p:Vec){
  const a=new Elevation(b,p.x,p.z,Math.atan2(-across.z,across.x))
  shaft(b,p,-.15,.17,2,.16,0x98a2a5)
  shaft(b,p,2,.15,7.7,.105,steel)
  shaft(b,p,7.66,.05,8.4,.045,steel,6)
  // Рожок выгнут дугой к проезду, светильник чуть задран.
  const bend=[[0,8.4],[.07,8.85],[.27,9.25],[.6,9.52],[1.02,9.66]]
  for(let i=1;i<bend.length;i++)a.beam(bend[i-1][0],bend[i-1][1],0,bend[i][0],bend[i][1],0,.06,steel)
  a.box(1.12,9.62,0,.26,.13,.15,0x8d989d)
  a.box(1.38,9.68,0,.4,.15,.26,0x8d989d)
  a.box(1.38,9.58,0,.34,.1,.2,0xe9e6d8)
}

/** Прежний фонарь этой же стороны проезда на измеренном отрезке. */
export function replaced(p:Vec){
  for(let i=1;i<lamps.length;i++)
    if(segmentDistance2(p.x,p.z,lamps[i-1].x,lamps[i-1].z,lamps[i].x,lamps[i].z)<2.6**2)return true
  return Math.hypot(p.x-lamps[0].x,p.z-lamps[0].z)<4
}

export function detailsRioMall(b:Batch,key:number,d:Decor){
  if(![-11,-10].some(i=>[48,49,50].some(j=>gridKey(i,j)===key)))return
  // Звено проезда может принадлежать соседней ячейке, фильтр работает в каждой.
  d.props=d.props.filter(p=>p.kind!=='lamp'||!replaced(p))
  // Машины у бордюра не должны стоять на новых столбах.
  d.cars=d.cars.filter(c=>lamps.every(p=>Math.hypot(c.x-p.x,c.z-p.z)>2.9))
  const level=b.level
  const each=<T extends Vec>(list:readonly T[],w:number,make:(p:T)=>void)=>{
    for(const p of list){
      if(gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))!==key)continue
      d.plants=d.plants.filter(q=>Math.hypot(q.x-p.x,q.z-p.z)>1.6)
      b.level=ground(p.x,p.z)
      make(p)
      if(w)d.obstacles.push({x:p.x,z:p.z,w,d:w,heading:-turn})
    }
  }
  each(stops,0,p=>{
    bufferStop(b,p)
    const [x,,z]=new Elevation(b,p.x,p.z,p.turn).pt(0,0,-2.3)
    d.plants=d.plants.filter(q=>Math.hypot(q.x-x,q.z-z)>3.4)
    d.obstacles.push({x,z,w:3,d:4.7,heading:-p.turn})
  })
  each(signals,.3,p=>signal(b,p))
  each(stakes,.2,p=>stake(b,p))
  each(boxes,.6,p=>relay(b,p))
  each(drives,.6,p=>drive(b,p))
  each(poles,.32,p=>pole(b,p))
  each(lamps,.36,p=>{
    lamp(b,p)
    // Вплотную к столбам на снимке деревьев нет, низкие кусты остаются.
    d.plants=d.plants.filter(q=>q.r<1.2||Math.hypot(q.x-p.x,q.z-p.z)>4)
    // Свет игра рисует в 2,27 м от точки предмета, рожок здесь короче.
    const back=2.27-1.38
    d.props.push({x:p.x-across.x*back,z:p.z-across.z*back,y:0,kind:'lamp',
      heading:Math.atan2(-across.x,across.z),bare:true,lift:glow-7.16})
  })
  b.level=level
}
