import {acrossGarden,spanAxis} from './fortress.ts'
import {gardenDeck,ground} from './relief.ts'
import {alongRio,downRio,garageFloor,garageLevel} from './rio-deck.ts'
import {tramDeck,tramHeight} from './railway.ts'
import type {Roads} from './roads.ts'
import {rampLength,yardAsphalt} from './access.ts'
import {clamp,mix} from '../math.ts'
import {shapes,type CarKind} from '../models/cars/spec.ts'

/** Отметка центра кузова зависит от двух осей, в том числе задним ходом.
 * У следа шины и пешехода одна точка контакта. Уклон земли учитывает grade. */
export function crossingPose(roads:Roads,x:number,z:number,heading:number,kind?:CarKind){
  const r=roads.courts?.rampAt(x,z)
  if(!r)return
  const t=(x-r.x)*r.ux+(z-r.z)*r.uz
  const s=Math.sin(heading),c=Math.cos(heading)
  const along=s*r.ux-c*r.uz,across=c*r.ux+s*r.uz
  const level=(d:number)=>mix(.09,yardAsphalt+.006,clamp((t+d)/rampLength,0,1))
  const width=kind?shapes[kind].body*.8:.32
  const bank=(level(across*width*.5)-level(-across*width*.5))/width
  if(!kind)return {y:level(0),rise:(level(.16*along)-level(-.16*along))/.32,bank}
  const [front,rear]=shapes[kind].axles
  const a=level(-front*along),b=level(-rear*along)
  const rise=(a-b)/(rear-front)
  return {y:a+front*rise,rise,bank}
}

/** Отдельный уклон въезда на мост. Координаты передней и задней оси
 * проецируются вдоль движения, в том числе при езде обратно по полосе. */
export function grade(x:number,z:number,ux:number,uz:number,span=3,roads?:Roads,level=.09){
  const u=ux*span*.5,v=uz*span*.5
  if(garageLevel(x,z,level)!==undefined){
    const a=garageFloor(alongRio(x+u,z+v),downRio(x+u,z+v))
    const b=garageFloor(alongRio(x-u,z-v),downRio(x-u,z-v))
    return (a-b)/span
  }
  const front=ground(x+u,z+v),rear=ground(x-u,z-v)
  const incline=(front-rear)/span
  if(!roads)return incline
  const y=level-.09
  // На земле и дворовый асфальт, и более высокое полотно улицы.
  const atGrade=level>=0&&level<.125
  const tram=tramDeck(x,z)
  if(tram&&Math.abs(tram.level-y)<.52)
    return incline+(tramHeight(x+u,z+v)-tramHeight(x-u,z-v))/span
  if(atGrade&&!roads.atApproach(x,z))return incline
  const deck=acrossGarden(x,z)
  if(deck&&Math.abs(gardenDeck(deck.s)-ground(x,z)-level+.09)<.52){
    const t=span*.5*(ux*spanAxis.x+uz*spanAxis.z)
    return (gardenDeck(deck.s+t)-gardenDeck(deck.s-t))/span
  }
  // На шве под осями могут быть два разных звена. Сравниваем их
  // абсолютные отметки, так как земля под пролётом резко меняется.
  const height=ground(x,z)+y
  const a=roads.nearest({x:x+u,z:z+v},19,undefined,height-front)
  const b=roads.nearest({x:x-u,z:z-v},19,undefined,height-rear)
  if(a&&b){
    const fa=roads.junctionHeight(a,x+u,z+v),ba=roads.junctionHeight(b,x-u,z-v)
    if((fa||a.distance<roads.width[a.id]*.5+1.4)&&(ba||b.distance<roads.width[b.id]*.5+1.4)){
      const fy=fa||a.y,ry=ba||b.y
      const slope=incline+(fy-ry)/span
      if(Math.abs(slope)<.12&&Math.abs((front+fy+rear+ry)*.5-height)<1.1)return slope
    }
  }
  if(atGrade)return incline
  const edge=roads.nearest({x,z},20,undefined,y)
  return edge?roads.deckGrade(edge,ux,uz,incline):incline
}
