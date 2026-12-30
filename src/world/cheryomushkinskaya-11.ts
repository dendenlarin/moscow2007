import type {Feature} from './tiles.ts'

const at=(f:Feature,x:number,z:number)=>Math.abs(f.x-x)<1&&Math.abs(f.z-z)<1
/** Большая Черёмушкинская, 11 к3. Магазин и панельная башня за ним. */
export const isDiet=(f:Feature)=>f.seed===2113&&f.house?.no==='11 к3'
export const isDietTower=(f:Feature)=>f.seed===12629&&at(f,-1471.7,6905)
/** Высоты стен магазина сняты со снимков 30 апреля 2005 года. */
export const diet={height:5.5,wing:4.3}

export function raiseDiet(f:Feature|undefined){
  if(f&&f.kind===0&&isDiet(f))f.height=diet.height
}
