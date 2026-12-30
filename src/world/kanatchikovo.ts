import type {Feature} from './tiles.ts'

/** Дом южнее станции Канатчиково, которого нет в слое карты.
 * Контур 124793971 внесён в OpenStreetMap 5 августа 2011 года. */
const p=new Float32Array([-1742.63,5437.8,-1731.64,5432.95,-1721.44,5455.99,-1732.44,5460.84])
export const store={seed:12479,x:-1732.04,z:5446.9,height:6.2}
export const kanatchikovoStore=(kind:number):Feature=>({
  kind,style:5,height:store.height,seed:store.seed,x:store.x,z:store.z,
  minX:-1742.63,minZ:5432.95,maxX:-1721.44,maxZ:5460.84,p:p.slice(),
  house:{levels:1,year:0,flags:0,material:0,roof:0,walls:0,cover:0}
} as Feature)
