import type * as T from 'three'
import {darwin} from './sights/darwin.ts'
import {das} from './sights/das.ts'
import {tec} from './sights/tec.ts'
import {gorky} from './sights/gorky.ts'
import {mayakovka} from './sights/mayakovka.ts'
import {taganka} from './sights/taganka.ts'
import {trainSheds} from './sights/platforms.ts'
import {atrium} from './sights/atrium.ts'
import {stations} from './sights/stations.ts'
import {waterfront} from './sights/waterfront.ts'
import {ostankino,cosmos} from './sights/north.ts'
import {triumph} from './sights/triumph.ts'
import {gum} from './sights/gum.ts'
import {historic} from './sights/museum.ts'
import {bolshoi} from './sights/theatre.ts'
import {sportsPalace,minorArena,druzhba,swimmingPool} from './sights/sports.ts'
import {mainArena} from './sights/stadium.ts'
import {founder,north,centre,sport} from '../world/landmarks.ts'
import {monument} from './sights/tverskaya.ts'
import { cathedralSquare } from './sights/cathedral.ts'
import { fortress } from './sights/fortress.ts'
import { project,type Vec } from '../math.ts'
import { christSaviour, stBasil } from './sights/churches.ts'

export type Sight = {
  id:string; name:string; radius:number; rotation:number; range?:number
  samples?:Vec[]
  elevation?:number
  build:(levels?:number[])=>T.Group
}

const landmarks: (Sight&{lat:number;lon:number})[]=[
  {id:'druzhba',...sport.druzhba,radius:0,build:druzhba},
  {id:'minor',...sport.minor,radius:0,build:minorArena},
  {id:'palace',...sport.palace,radius:0,build:sportsPalace},
  {id:'pool',...sport.pool,radius:0,build:swimmingPool},
  {id:'bsa',...sport.luzhniki,radius:0,range:1550,build:mainArena},
  {id:'gum',...centre.gum,radius:0,build:gum},
  {id:'historic',...centre.historic,radius:0,build:historic},
  {id:'theatre',...centre.teatr,radius:0,build:bolshoi},
  {id:'ostankino',...north.ostankino,range:3520,radius:0,build:ostankino},
  {id:'cosmos',...north.vdnh,radius:0,build:cosmos},
  {id:'triumph',...north.victory,radius:0,build:triumph},
  {id:'founder',...founder,radius:0,build:monument},
  {id:'basil',name:'Собор Василия Блаженного',lat:55.7524863,lon:37.6230618,rotation:.475,radius:35,build:stBasil},
  {id:'saviour',name:'Храм Христа Спасителя',lat:55.744592,lon:37.6054514,rotation:2.556,radius:55,build:christSaviour}
]
export const sights:(Sight & Vec)[]=[...landmarks.map(s=>({...s,...project(s.lat,s.lon)})),...fortress,...cathedralSquare,...waterfront,...stations,...trainSheds,
  ...darwin,...das,...tec,...gorky,...mayakovka,...taganka,
  {id:'atrium',name:'Атриум',x:2455.3,z:-797.55,rotation:0,range:1050,radius:0,build:atrium}]
// Точные опоры уже есть в CityData. Окружность оставляем только для
// свободно стоящих комплексов без подробного фундамента.
export const radialSights=sights.filter(s=>s.radius>0)
