import {audioSource} from '../assets.ts'

declare const __MSK_RADIO__:string

// Независимая раздача большого эфира на сайте. В локальной сборке берём
// только запись владельца. Старые индексы станций в сохранениях не меняются.
const broadcast=typeof __MSK_RADIO__==='string'?__MSK_RADIO__:''
export const stations=['Радио выкл.','Контур FM','Импульс']
export const frequencies=['АМ · FM','103.2 FM','97.4 FM']
if(broadcast){
  stations.push('Радио 2007')
  frequencies.push('Архив • 2007')
}
export function tune(station:number){
  if(station===3&&broadcast)return globalThis.window?.__cityFiles?audioSource('radio2007'):broadcast
  return station===1?audioSource('kontur'):station===2?audioSource('impuls'):''
}
