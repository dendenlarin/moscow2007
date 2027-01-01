import {HOUSE,type Feature} from './tiles.ts'

/** Вавилова, 48, угол с Дмитрия Ульянова. Высоты отсчитаны от тротуара
 * на углу, метры сняты со снимка 16 мая 2009 года из башни музея. */
export const eaves=37.4
/** Та же отметка карниза, 66,7 м, от земли в середине контура. */
export const height=32.7

export const isVavilova48=(f:Feature)=>f.kind===HOUSE&&f.seed===54659&&f.p.length===28&&
  f.house?.street==='улица Вавилова'&&f.house.no==='48'&&
  Math.abs(f.x+3798)<.1&&Math.abs(f.z-6529.2)<.1

/** В слое карты 39,8 м отложены от двора, который выше угла почти на пять
 * метров. Карниз из-за этого поднимался на два этажа. Дверь у арки
 * на снимке через окно от неё, в 8,3 м от оси проезда. */
export function vavilovaCorner(f:Feature|undefined){
  if(!f||!isVavilova48(f)||f.height<39)return
  f.height=height
  const e=f.entrances
  if(e?.length===14&&e[12]===11&&e[13]===998)f.entrances=[...e.slice(0,13),967]
}
