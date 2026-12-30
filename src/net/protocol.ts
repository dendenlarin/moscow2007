import {CAR_SIZE, type CarKind} from '../models/cars/spec.ts'
import type { Vec } from '../math.ts'

// Все виды постоянных стоянок используют одно имя места с точностью
// до дециметра. Сервер может проверить расстояние без загрузки квартала.
export const parkingKey=(x:number,z:number)=>'p'+Math.round(x*10)+'_'+Math.round(z*10)
export function parkingSpot(key:string):Vec|undefined{
  const match=/^p(-?\d{1,6})_(-?\d{1,6})$/.exec(key)
  if(!match)return
  const x=Number(match[1])/10,z=Number(match[2])/10
  if(parkingKey(x,z)===key)return {x,z}
}

export const version=9
export const roomSize=4
export const peopleColors=['#60dcef','#f285b0','#99de7b','#bbadff']
export const memberColor=(slot:number)=>peopleColors[slot%peopleColors.length]
// Модели видны до 185 м. Запас оставляет время на первый снимок.
export const cityRange=220,cityNeighbors=10
// Для обзора города не нужны 3D-модели, скорость и повреждения дальних машин.
export type CityPlayer=Vec&{id:number;slot:number;name:string;h:number;f:number;driver:number}
export const bitFoot=1,bitBrake=2,bitBoost=4,bitAway=8,bitSiren=16,bitMetro=32,bitTransit=64
export const nameLimit=18
export const cleanName=(s:string)=>s.replace(/[^\p{L}\p{M}\p{N}_ .-]/gu,'').trim().replace(/ +/g,' ').slice(0,nameLimit)
export const cleanCode=(s:string)=>s.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6)
export const defaultPath='/play'
export const netKinds:CarKind[]=['sedan','classic','hatch','taxi','police','van','suv','bus',
  'wagon','compact','delivery','executive','trail','bike']
export type Pose=Vec & {y:number;h:number;vx:number;vz:number;k:CarKind;c:number;f:number;dents?:number;lean?:number}
export type Member={id:number;name:string;slot:number;online:boolean;driver?:number}
// Пешком можно подойти к любой стороне кузова. На разных ярусах
// моста машины рядом только на плане. Сервер оставляет запас на задержку.
export const seatRange=3.7
export const moving=(p:Pose)=>p.vx*p.vx+p.vz*p.vz>2.7**2
export function seatDistance(walker:Vec & {y:number},p:Pose){
  if(p.f&bitFoot || Math.abs(walker.y-p.y)>1.8)return Infinity
  const dx=walker.x-p.x,dz=walker.z-p.z,ux=Math.sin(p.h),uz=-Math.cos(p.h)
  const {width,length}=CAR_SIZE[p.k]
  const x=Math.max(0,Math.abs(dx*uz-dz*ux)-width*.5)
  const z=Math.max(0,Math.abs(dx*ux+dz*uz)-length*.5)
  return Math.hypot(x,z)
}
export type Weather={minutes:number;automatic:boolean;rain:boolean}
export type Destination=Vec&{name:string;y:number}
export const courses={
  centre:{from:'tverskaya',to:'teatr',finish:'Большой театр'},
  academy:{from:'academy',to:'zagorod',finish:'Загородный путепровод'}
} as const
export type Course=keyof typeof courses
export type Race={
  course:Course
  phase:'loading'|'countdown'|'racing'|'result'
  start:number
  finish:Record<number,number>
  gate:Record<number,number>
  gates:(Vec & {y:number})[]
  participants:number[]
}
export type BusFrame=[id:number,centimetres:number,speed:number,doors:number]
export type TramFrame=[id:number,centimetres:number,speed:number,doors:number]
// В девятом числе младший бит — тормоз, следующие 32 — повреждения, затем патруль.
export const patrolSignal=2**33
export const carSignals=(brake:boolean,dents=0,patrol=false)=>dents*2+Number(brake)+(patrol?patrolSignal:0)
// Только у машин в заносе в конце пакета есть обе компоненты скорости и вращение.
export type TrafficFrame=[number,number,number,number,number,number,number,number,number,number?,number?,number?]
export type Bump={type:'bump';id:number;dx:number;dz:number;h:number;vx:number;vz:number;yaw:number}
export type Impact={type:'impact';k:CarKind;x:number;z:number;dx:number;dz:number;dvx:number;dvz:number;yaw:number;speed:number;contact:{x:number;z:number;nx:number;nz:number}}
export type Message=
  | {type:'hello';version:number;common?:true;code:string;name:string;token?:string;pose:Pose;weather:Weather}
  | {type:'name';name:string}
  | {type:'move';pose:Pose;warp?:boolean;wanted?:true}
  | {type:'weather';weather:Weather}
  | {type:'pin';pin:(Vec&{y?:number})|null}
  | {type:'race';course?:Course}
  | {type:'ready'|'cancel'|'leave'}
  | {type:'seat';driver:number} // Ноль — выйти из машины.
  | Bump
  | {type:'take';id:number}
  | {type:'parked';key:string}
  | {type:'ping';t:number}
  | {type:'players'}
export type Update=
  | Impact
  | {type:'players';players:CityPlayer[]}
  | {type:'welcome';common?:true;invite?:string;code:string;id:number;token:string;resumed:boolean;pin:Destination|null;parked:string[];weather:Weather;time:number;race:Race|null}
  | {type:'roster';members:Member[];host:number}
  | {type:'frame';poses:[number,Pose][];cars?:TrafficFrame[];trams?:TramFrame[];buses?:BusFrame[];time:number;tick:number;
      online?:number;members?:Member[];parked?:string[]}
  | {type:'weather';weather:Weather}
  | {type:'pin';pin:Destination|null}
  | {type:'parked';key:string}
  | {type:'race';race:Race|null;time:number}
  | {type:'pong';t:number;time:number}
  | {type:'error';text:string;fatal:boolean}
