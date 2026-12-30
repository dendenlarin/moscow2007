import type {Feature} from './tiles.ts'

/** Большая Черёмушкинская, 13 с1. В слое карты стояло девять этажей
 * и 27,5 м. Высота и этажность сняты со снимка 23 февраля 2009 года. */
export const isRedOffice=(f:Feature)=>f.seed===15263&&f.house?.no==='13 с1'&&
  f.house.street==='Большая Черёмушкинская улица'
export const redHeight=24.1

export function raiseRedOffice(f:Feature){
  if(!f.house||!isRedOffice(f))return
  f.height=redHeight
  f.house.levels=5
}
