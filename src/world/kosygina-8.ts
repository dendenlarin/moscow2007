import {HOUSE,type Feature} from './tiles.ts'

/** Улица Косыгина, 8. */
export const isKosygina8=(f:Feature)=>f.kind===HOUSE&&f.seed===60694&&f.p.length===8&&
  f.house?.street==='улица Косыгина'&&f.house.no==='8'&&Math.hypot(f.x+3472.8,f.z-4741.8)<.3

/** Верх парапета по снимку 2009 года. В карте было пять этажей по три метра. */
export const kosyginaHeight=19.3

export function raiseKosygina(f:Feature|undefined){
  if(f&&isKosygina8(f))f.height=kosyginaHeight
}
