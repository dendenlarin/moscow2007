import type {Feature} from './tiles.ts'

/** Шверника, 15 к1. Шестнадцатиэтажная пластина у Новочерёмушкинской. */
export const isSlab=(f:Feature)=>f.seed===42525&&f.house?.street==='улица Шверника'&&f.house.no==='15 к1'

/** Дорожка у торца 13 к1 заведена позже. В 2010 году её последние
 * десять метров занимал торговый ряд, обход идёт за ним. */
export function shvernikaWalk(layers:(Feature|undefined)[][]){
  for(const layer of layers)for(const f of layer){
    if(f?.seed!==60194||f.p.length!==8||Math.hypot(f.p[6]+1929,f.p[7]-6522)>2)continue
    f.p=f.p.slice(0,4)
  }
}
