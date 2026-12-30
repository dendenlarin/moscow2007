import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch} from '../src/render/batch'
import {clearOfRoads,roadSegment,type Decor} from '../src/render/streets'
import {city,places,roads as g} from './fixture'

test('Светофоры у острых перекрёстков стоят на тротуаре, а не на соседней дороге',async()=>{
  let count=0
  for(const id of ['belorus','vavilovaCourt','kosygina','viaduct','grand'] as const){
    const world=city(),p=places[id].target
    await world.load(p,200)
    const ids:number[]=[]
    g.nearby(p.x,p.z,180,i=>{ids.push(i)})
    for(const i of ids){
      const d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
      roadSegment(new Batch(),d,g,world,i)
      for(const o of d.props)if(o.kind==='signal'){
        count++
        assert.ok(clearOfRoads(g,o.x,o.z,.13,i),`${id} ${i}: ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`)
        assert.ok(!world.blocked(o.x,o.z,.13))
      }
    }
  }
  assert.ok(count>25,String(count))
})
