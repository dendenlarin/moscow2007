import type {Feature} from './tiles.ts'

const at=(f:Feature,x:number,z:number,n:number)=>f.kind===0&&f.p.length===n&&
  f.house?.street==='Нахимовский проспект'&&Math.abs(f.x-x)<1&&Math.abs(f.z-z)<1
/** Институт океанологии. Нахимовский проспект, 36 с внутренним двором
 * и четырнадцатиэтажная пластина 36 к1 за ним. */
export const isOcean=(f:Feature)=>f.seed===63598&&f.house?.no==='36'&&at(f,-3213.1,8138.7,8)
export const isOceanSlab=(f:Feature)=>f.seed===54400&&f.house?.no==='36 к1'&&at(f,-3155.6,8076.8,8)
/** В слое карты стояло 21,6 м, оценка по семи этажам. На снимке 27 января
 * 2011 года оба дома, при пластине 52,4 м корпус поднимается на 27 м. */
export const oceanHeight=27

export function raiseOcean(f:Feature|undefined){
  if(f&&isOcean(f))f.height=oceanHeight
}
