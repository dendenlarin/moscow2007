import {audioSource} from '../assets.ts'

declare const __MSK_RADIO__:string

// На сайте запись передаёт nginx. В автономном HTML берём встроенную копию.
const broadcast=typeof __MSK_RADIO__==='string'?__MSK_RADIO__:''
export const stations=broadcast?['Радио выкл.','Радио 2007']:['Радио выкл.']
export const hasRadio=!!broadcast
export function tune(){
  return broadcast&&globalThis.window?.__cityFiles?audioSource('radio2007'):broadcast
}
