import type {Feature} from './tiles.ts'

/** Институт органической химии. Ленинский проспект, 47, корпус с портиком. */
export const isZelinsky=(f:Feature)=>f.kind===0&&f.seed===21789&&f.house?.street==='Ленинский проспект'&&
  f.house.no==='47'&&f.p.length===48&&Math.hypot(f.x+3022.05,f.z-5337.05)<.2
/** В слое карты было 13,2 м, четыре этажа по 3,3. На снимке 29 августа 2009
 * года этажи по 4,3 м, верх карниза на 21,5 м. Погрешность около 1,5 м. */
export const zelinskyHeight=21.5

export function raiseZelinsky(f:Feature|undefined){
  if(f&&isZelinsky(f))f.height=zelinskyHeight
}
