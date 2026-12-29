import {portal} from '../../world/site-bases.ts'
import type {Sight} from '../sights.ts'
import type {Vec} from '../../math.ts'
import {gateOffset, gateSamples, parkGate} from './gorky-gate.ts'
import {artistsHouse, gallerySamples} from './gorky-gallery.ts'

// Абсолютные отметки относятся к центру ориентированного габарита.
// У ворот начало разбивки находится под серединой антаблемента.
const house={x:-887.29,z:1670.58,rotation:-2.38016}

function project({x,z,rotation}:Vec & {rotation:number},u:number,v:number){
  const c=Math.cos(rotation),s=Math.sin(rotation)
  return {x:x+u*c+v*s,z:z-u*s+v*c}
}

export const gorky: (Sight & Vec)[] = [
  {id:'gorkyGate',name:'Главный вход в Парк Горького',rotation:portal.rotation,
    ...project(portal,0,gateOffset),radius:0,range:1050,build:parkGate,
    samples:gateSamples.map(([u,v])=>project(portal,u,v))},
  {id:'krymskyGallery',name:'Центральный дом художника и Третьяковская галерея',...house,
    radius:0,range:1320,build:artistsHouse,samples:gallerySamples.map(([u,v])=>project(house,u,v))}
]
