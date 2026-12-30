import {gridKey,type Vec} from '../math.ts'
import {CELL} from './roads.ts'
import type {Feature} from './tiles.ts'

/** ТРЦ «РИО», Большая Черёмушкинская, 1. Контур 12626 из слоя домов,
 * стоянка 43043. Точки снимаем в порядке обхода контура. */
export const isRio=(f:Feature)=>f.seed===12626&&f.house?.no==='1'&&
  f.house.street==='Большая Черёмушкинская улица'&&f.p.length===22
export const rioLot=[-1304,6672,-1296,6666,-1241,6630,-1226,6642,-1207,6628,-1123,6698,-1223,6765]

/** Оси стоянки. X идёт вдоль золотистого фасада от скруглённого торца,
 * Z отсчитывается от фасада к улице. */
export const front={x:-1203,z:6623,c:.7503,s:.6611}
export const atFront=(x:number,z:number):Vec=>({x:front.x+front.c*x-front.s*z,z:front.z+front.s*x+front.c*z})
export const cellOf=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))

// Оси в метрах вдоль фасада и от него. Точка у въезда — OSM 10224123084,
// проезд 40735831. Профиль, сетка опор и границы зала реконструированы.
export const garage={axis:-4.8,half:4.22,start:10,end:44,left:-19,right:74,back:102,roof:3.26}
export function garageMouth(){
  const {axis,half,start,end}=garage
  return [[axis-half,start],[axis-half,end],[axis+half,end],[axis+half,start]]
    .flatMap(([u,v])=>{const p=atFront(u,v);return [p.x,p.z]})
}
