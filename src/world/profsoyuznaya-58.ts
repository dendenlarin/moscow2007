import type {Feature} from './tiles.ts'

/** Профсоюзная, 58 к1 и к2: панельные пятиэтажки буквой Г у метро
 * «Новые Черёмушки». Короткий ключ повторяется, поэтому сверяем и адрес. */
export const novyeHouse=(f:Feature)=>{
  const h=f.house
  if(h?.street!=='Профсоюзная улица'||f.p.length!==8)return
  if(f.seed===5981&&h.no==='58 к1'&&Math.hypot(f.x+4256.6,f.z-8972.9)<1)return 1
  if(f.seed===5982&&h.no==='58 к2'&&Math.hypot(f.x+4248.6,f.z-9027.2)<1)return 2
}
export const novyeHeight=16.2

/** В слое у к2 нет этажности, а высота 12,8 м. На снимке 1 июня 2012 года
 * у него пять этажей, как у к1, поэтому и высота взята та же. */
export function raiseNovye(f:Feature){
  if(!f.house||novyeHouse(f)!==2)return
  f.height=novyeHeight
  f.house.levels=5
}
