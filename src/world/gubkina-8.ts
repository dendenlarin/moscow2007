import type {Feature} from './tiles.ts'

/** Улица Губкина, 8. В слое карты этажность неизвестна, а 27,2 м стоят
 * по умолчанию. Высота снята со снимка 8 апреля 2006 года, ±1,5 м. */
export const isSteklov=(f:Feature)=>f.seed===3253&&f.house?.no==='8'&&
  f.house.street==='улица Губкина'&&f.p.length===8
export const steklovHeight=34

export function raiseSteklov(f:Feature){
  if(!f.house||!isSteklov(f))return
  f.height=steklovHeight
  f.house.levels=9
}
