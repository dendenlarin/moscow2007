import {ground} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import type {CityData} from '../world/tiles.ts'
import type {Batch} from './batch.ts'
import type {Decor} from './streets.ts'

/** Проверяем обе ноги опоры и пространство под ригелем. Если мешает
 * путь или нижняя улица, даём пролёту продолжиться до следующей опоры. */
export function support(b:Batch,decor:Decor,g:Roads,world:CityData,x:number,z:number,
    heading:number,width:number,level:number,tram=false){
  if(level<4.2||g.nearest({x,z},width*.5+4,id=>!g.raised(id)))return false
  const ux=Math.cos(heading),uz=Math.sin(heading)
  const foot=width*.29
  for(const s of [-foot,0,foot]){
    const px=x+s*ux,pz=z+s*uz
    if(world.onTrack(px,pz,2.4,true)||world.blocked(px,pz,.9))return false
  }
  b.level=ground(x,z)+level
  const top=tram?-.89:-.7
  b.box(x,top-.86,z,width*.91,.88,1.8,0x928e84,heading)
  b.box(x,top-.9,z,width*.88,.16,1.84,0x776e63,heading)
  for(const s of [-foot,foot]){
    const px=x+s*ux,pz=z+s*uz,base=ground(px,pz)-b.level
    if(base>top-1)continue
    b.box(px,base-1.6,pz,1.24,top-base+.8,1.39,0x867f75,heading)
    b.box(px,base-.87,pz,1.6,1.27,1.68,0x67665f,heading)
    b.box(px,top-1.14,pz,1.55,.29,1.52,0x777368,heading)
    decor.obstacles.push({x:px,z:pz,w:1.6,d:1.68,heading})
  }
  b.level=null
  return true
}
