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
