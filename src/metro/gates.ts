import {type Vec} from '../math.ts'
import {offset} from './line.ts'

// yaw направлен с улицы в павильон. Номера нужны для сверки подходов,
// на табличках 2009 года указываем ориентиры.
export interface Gate extends Vec {
  station:number
  number:number
  label:string
  yaw:number
  outside:Vec
  door:Vec
  face:number
  back:Vec
}
function lobby(number:number,west:boolean,side:number):Gate{
  // Размеры и группы стеклянных дверей в src/render/petro.ts.
  const wall=west?{x:-2801.75,z:-9636.25,yaw:-1.89734}:{x:-2774.9,z:-9648.05,yaw:2.81472}
  const w=(west?33.89:37.59)*side
  const door=(k:number)=>west?{x:-10,z:-182+k*w}:{x:11-k*w,z:-202}
  return {station:1,number,label:west?'К торговым рядам':'К остановкам',yaw:wall.yaw+Math.PI,
    ...offset(wall,.355*w,1.3),outside:offset(wall,.13*w,2.1),door:door(.355),back:door(.13),face:west?Math.PI/2:0}
}
function stair(station:number,number:number,label:string,x:number,z:number,yaw:number,u:number,v:number,face:number):Gate{
  const door={x:u,z:v}
  return {station,number,label,x,z,yaw,outside:offset({x,z,yaw},0,-1.7),door,back:door,face}
}
const up=Math.PI,left=-Math.PI/2,right=Math.PI/2
export const gates=[
  lobby(1,false,-1),lobby(2,false,1),lobby(3,true,-1),lobby(4,true,1),
  stair(2,1,'Дмитровское шоссе',-2809,-7642,-2.84,-22,-194,up),
  stair(2,2,'Дмитровское шоссе',-2819,-7695,.3,-22,-240,0),
  stair(2,3,'К улице Костякова',-2847,-7634,-2.84,-61,-194,up),
  stair(2,4,'Дмитровское шоссе',-2866,-7676,.29,-61,-240,0),
  stair(2,5,'К платформе',-2723,-7680,-2.76,67,-198,up),
  stair(2,6,'К монорельсу по улице',-2747,-7720,.41,67,-240,0),
  stair(3,1,'Бутырская улица',-2477,-6437,-2.80,-41,-148,up),
  stair(3,2,'К железнодорожной платформе',-2494,-6447,1.87,-63,-167,right),
  stair(3,3,'Дмитровское шоссе',-2430,-6473,1.84,8,-179,right),
  stair(3,4,'К железнодорожной платформе',-2396,-6485,-1.38,49,-179,left),
  stair(4,1,'Бутырская улица',-2060,-4903,.12,-22,-200,0),
  stair(4,2,'Савёловский вокзал',-1956,-4935,-.54,82,-183,0),
  stair(4,3,'Савёловский вокзал',-1898,-4908,-.48,134,-135,0),
  stair(4,4,'К торговому комплексу',-1866,-4888,-.47,151,-100,left),
  stair(4,5,'Сущёвский Вал',-1882,-4862,2.66,121,-83,up)
]

// В исходном тайле встречаются и повторяющиеся seed, и условные точки,
// сдвинутые к ближайшей дороге. Заменяем только метки трёх нужных узлов.
const markers=[
  [30649,-2825,-7691],[30650,-2858.7,-7683],[24849,-2736,-7712.2],
  [53082,-2058.4,-4899],[53107,-1951.8,-4915.1],[51162,-1895.3,-4895.2],
  [64175,-1866.2,-4887.8],[51161,-1880.8,-4860.3]
]
export const replacesMarker=(p:Vec&{seed:number})=>
  markers.some(([seed,x,z])=>p.seed===seed&&Math.abs(p.x-x)<.4&&Math.abs(p.z-z)<.4)
