import type {Feature} from './tiles.ts'
import type {AddressInfo} from './addresses.ts'

// Новочерёмушкинская, 23 к5, way 40541 по модулю 65536. Углы в метрах.
const corners=[-2512,7698.2,-2507.6,7698.7,-2495.3,7706.2,-2509.8,7730,-2519.4,7724.6,
  -2523.4,7721.6,-2524.5,7718.8,-2524.2,7713.4,-2520.1,7706.3,-2516.5,7701.3]
const street='Новочерёмушкинская улица',no='23 к5',old=16

/** В карте стояло 16 м. По контуру и снимку 21 марта 2011 года
 * боковые парапеты на 24 м, шаг окон 3,3 м. Точность около полуметра. */
export const centreHeight=24.2

export const isServiceCentre=(f:Feature)=>f.seed===40541&&f.kind===0&&f.house?.no===no&&
  f.house.street===street&&!f.holes&&!f.volumes&&f.p.length===corners.length&&
  corners.every((v,i)=>Math.abs(f.p[i]-v)<.06)

export function raiseServiceCentre(f:Feature){
  if(isServiceCentre(f)&&f.height===old)f.height=centreHeight
}
export function serviceCentreAddress(a:AddressInfo){
  if(a.street===street&&a.no===no&&a.x===-2511&&a.z===7713&&a.height===old)a.height=centreHeight
}
