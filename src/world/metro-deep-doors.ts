import {dir} from '../math.ts'
import type {Gate} from '../metro/gates.ts'
import {landing,porchClear,porchHalf,porchRun,stairClear,stairsHalf,stairsRun} from '../metro/layout.ts'
import type {MetroDoor} from './metro-doors.ts'
import type {MetroEntrance,MetroStation} from './metro.ts'
import type {Relief} from './relief.ts'

// У лестницы стык заканчивается перед первым подступенком. У наземного
// павильона — у края ровного пола за входным пандусом.
export function deepDoor(s:MetroStation,e:MetroEntrance):MetroDoor{
  const l=s.plan!,step=l.stairs.find(t=>t.gate.number===e.seed)
  const {x:ux,z:uz}=dir(e.inside.heading)
  const y=s.y+l.concourse+(step?.drop??0)
  return {entry:e,x:e.x,z:e.z,y,ux,uz,half:step?stairClear:porchClear,
    street:step?-.36:-porchRun,hall:step?landing:0}
}

// Собственная карта для каждого рельефа. Номера выходов разных станций
// повторяются. Один и тот же Gate связывает уличную ячейку с планом.
const installed=new WeakMap<Relief,Map<Gate,number>>()
export function deepLevel(model:Relief|undefined,g:Gate){
  return model&&installed.get(model)?.get(g)
}

export function registerDeepMouths(model:Relief,stations:readonly MetroStation[]):void{
  let levels=installed.get(model)
  if(!levels){levels=new Map();installed.set(model,levels)}
  // Обход по часовой стрелке в XZ, как у excavate.
  function cut(x:number,z:number,ux:number,uz:number,half:number,start:number,end:number){
    const p=(a:number,b:number)=>[x+a*ux+b*uz,z+a*uz-b*ux]
    model.cuts.add([...p(start,half),...p(start,-half),...p(end,-half),...p(end,half)],true)
  }
  for(const s of stations){
    const l=s.plan
    if(!l||levels.has(l.entrances[0]))continue
    for(const g of l.entrances){
      levels.set(g,s.y+l.concourse)
      const ux=Math.sin(g.yaw),uz=Math.cos(g.yaw)
      if(s.id==='petro')cut(g.x,g.z,ux,uz,porchHalf,-porchRun+.04,0)
      else cut(g.x,g.z,ux,uz,stairsHalf+.12,.06,stairsRun)
    }
    if(s.id==='petro'){
      // Под павильоном 18256 земля пересекает западный край зала и
      // первые метры эскалатора. Проём ограничен наружными стенами зала.
      cut(s.x+11*s.tz,s.z-11*s.tx,s.tx,s.tz,21,-202,-162)
    }
  }
}
