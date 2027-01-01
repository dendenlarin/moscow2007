import type {Feature} from './tiles.ts'

/** Гараж Академии наук, Вавилова, 21 с1, и две вентиляционные будки перед ним. */
const at=(f:Feature,x:number,z:number)=>Math.abs(f.x-x)<1&&Math.abs(f.z-z)<1
export const isGarage=(f:Feature)=>f.seed===30185&&f.house?.no==='21 с1'&&f.house.street==='улица Вавилова'
export const isVent=(f:Feature)=>f.seed===58983&&at(f,-2748.8,5636.2)||f.seed===54372&&at(f,-2830.65,5716.9)

// Свои оси: u вдоль улицы на северо-восток, v к трамвайным путям.
const centre=[-2768.3,5696]
export const spot=(u:number,v:number):[number,number]=>
  [centre[0]+(u-v)*Math.SQRT1_2,centre[1]-(u+v)*Math.SQRT1_2]

/** Высоты сняты с двух кадров 14 апреля 2012 года, расхождение меньше метра. */
export const garage={wing:18.4,hall:19.2,tower:20.3,vent:4.4}
/** Фасад одноэтажной пристройки между башнями. */
export const annex={from:26,to:-28.8,v:31.3,h:5.25}

/** Уличная ограда из слоя карты, от будки 21 с23 до проезда у 21 с21. */
export const fence={from:64,to:-65.9,v0:64.1,v1:64.7}
const isFence=(f:Feature)=>f.kind===16&&f.style===7&&f.seed===48300&&f.p.length===6&&
  Math.hypot(f.p[0]-spot(fence.to,fence.v0)[0],f.p[1]-spot(fence.to,fence.v0)[1])<.3

/** В слое карты стояла расчётная высота 15 м, а пристройки перед залом не было.
 * Добавляем её в контур, чтобы она учитывалась и в физике. */
export function raiseGarage(f:Feature|undefined){
  if(!f)return
  // Обычная низкая ограда уступает место сетке на столбах из модели.
  if(isFence(f))f.kind=-1
  if(f.kind!==0)return
  if(isVent(f))f.height=garage.vent
  if(!isGarage(f)||f.p.length!==66||f.height===garage.hall)return
  f.height=garage.hall
  // Углы 6–10 закрыты пристройкой: четыре стены зала и хвосты обеих башен.
  f.p=new Float32Array([...f.p.slice(0,12),...spot(annex.from,annex.v),...spot(annex.to,annex.v),...f.p.slice(22)])
  if(f.entrances)f.entrances=f.entrances.map((n,i)=>i%2||n<11?n:n-3)
}
