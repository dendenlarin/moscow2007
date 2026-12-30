import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch,SHOPS} from '../src/render/batch'
import {building} from '../src/render/buildings'
import {HOUSE,type Feature} from '../src/world/tiles'
import {ground} from '../src/world/relief'
import {city,places,roads} from './fixture'

test('Витрины на склоне стоят у тротуара, а не на высоком цоколе',async()=>{
  let count=0
  for(const id of ['gum','teatr','tverskaya'] as const){
    const world=city(),p=places[id].target,houses=new Set<Feature>()
    await world.load(p,200)
    for(let x=-150;x<=150;x+=25)for(let z=-150;z<=150;z+=25)
      for(const f of world.at(p.x+x,p.z+z))if(f.kind===HOUSE)houses.add(f)
    for(const f of houses){
      const b=new Batch()
      building(b,f,roads,[],world)
      for(let i=0;i+3<b.size;i++){
        if(b.tile[i]!==SHOPS||b.tile[i+3]!==SHOPS)continue
        for(const j of [i,i+1]){
          const gap=b.pos[3*j+1]-ground(b.pos[3*j],b.pos[3*j+2])
          assert.ok(Math.abs(gap)<2,`${id} ${f.seed}: ${gap.toFixed(1)} м`)
        }
        count++
        i+=3
      }
    }
  }
  assert.ok(count>100,String(count))
})
