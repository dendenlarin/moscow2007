import {gridKey,type Vec} from '../../src/math.ts'
import {PROP_SIZE} from '../../src/models/street.ts'
import {Batch} from '../../src/render/batch.ts'
import {streetFixtures} from '../../src/render/street-fixtures.ts'
import type {Decor} from '../../src/render/streets.ts'
import {CELL} from '../../src/world/roads.ts'
import type {CityData} from '../../src/world/tiles.ts'
import {roads} from '../fixture.ts'

/** Среди реальных препятствий на остановке может не быть навеса. */
export function streetObstacles(world:CityData,at:Vec){
  const cell=(n:number)=>Math.floor(n/CELL),b=new Batch()
  const d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  for(let i=cell(at.x-16);i<=cell(at.x+16);i++)for(let j=cell(at.z-16);j<=cell(at.z+16);j++){
    streetFixtures(b,gridKey(i,j),d,roads,world,[])
  }
  for(const p of d.props){
    if(p.kind==='stop'||p.kind==='kiosk')d.obstacles.push({...p,w:PROP_SIZE[p.kind].width,d:PROP_SIZE[p.kind].depth})
  }
  return d.obstacles
}
