import {bastions,bridgeHead,bridgeMid,byTower,curtain,memorial,resurrection,riverGates,tribunes} from '../../world/fortress.ts'
import {bastion} from './bastions.ts'
import {gateway,sideGate} from './gates.ts'
import {gardenBridge,mausoleum,resurrectionGate,kazan,lobnoye,tribune,paradeSamples,parade} from './red-square.ts'
import {spasskaya} from './spasskaya.ts'
import {rampart} from './rampart.ts'
import type {Sight} from '../sights.ts'
import type {Vec} from '../../math.ts'

export const fortress:(Sight&Vec)[]=[
  {id:'kazan-red',x:-45.7,z:-608.9,name:'Казанский собор',rotation:-.76,range:905,radius:0,build:kazan},
  {id:'lobnoye',x:157.4,z:-364.1,name:'Лобное место',rotation:-2.09,range:750,radius:0,build:lobnoye},
  ...tribunes.map((v,i)=>({id:'grandstand-'+i,...v,name:'Гранитные трибуны',radius:0,range:892,build:tribune})),
  ...bastions.map(v=>({
    ...v,radius:0,range:v.star?1600:995,
    build:v.id==='spasskaya'?spasskaya:()=>v.arch||v.id==='pine'?gateway(v):bastion(v)
  })),
  {id:'pine-gate',...riverGates,name:'Боровицкие ворота',radius:0,range:995,build:sideGate},
  {id:'resurrection',...resurrection,name:'Воскресенские ворота',radius:0,range:960,build:resurrectionGate},
  {id:'parade',...memorial,name:'Красная площадь',radius:0,range:936,samples:paradeSamples(memorial),build:parade},
  {id:'memorial',...memorial,name:'Мавзолей',radius:0,range:930,build:mausoleum},
  {id:'garden-bridge',x:bridgeHead.x,z:bridgeHead.z,rotation:bridgeHead.rotation,
    name:'Троицкий мост',radius:0,range:1000,build:gardenBridge,samples:[bridgeHead,byTower.trinity,bridgeMid]},
  ...curtain.map((v,i)=>({
    id:'wall-'+i,name:'Кремлёвская стена',x:v.x,z:v.z,rotation:v.rotation,radius:0,
    range:1040+v.length*.5,samples:v.points,build:(levels?:number[])=>rampart(v,levels)
  }))
]
