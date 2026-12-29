import test from 'node:test'
import assert from 'node:assert/strict'
import {city,model,roads} from './fixture.ts'
import {createMetro} from '../src/world/metro.ts'
import {registerMouths} from '../src/world/metro-south.ts'
import {Batch} from '../src/render/batch.ts'
import {roadSegment,type Decor} from '../src/render/streets.ts'
import {metroTrees} from '../src/render/metro-trees.ts'
import {dir,segmentDistance2} from '../src/math.ts'

test('Профсоюзная 18073. Убираем только дерево между камерой и входом',async()=>{
  const metro=createMetro(),world=city()
  const blocked=metroTrees(metro.entrances,registerMouths(model,metro.stations))
  const e=metro.entrances.find(e=>e.id==='profsoyuznaya-18073')!
  const {x,z}=e.outside,{x:u,z:v}=dir(e.inside.heading)
  await world.load(e.outside,160)
  const d:Decor={plants:[],props:[],cars:[],obstacles:[],walks:[]}
  roadSegment(new Batch(),d,roads,world,81779)
  const p=d.plants.find(p=>p.seed===1390559)!
  assert.ok(segmentDistance2(p.x,p.z,x,z,x-3.7*u-.3*v,z-3.7*v+.3*u)<.33**2)
  for(const detail of [true,false]){
    assert.deepEqual(d.plants.filter(p=>blocked(p,detail)).map(p=>p.seed),[1390559])
    assert.equal(blocked({...p,x:x+20,z:z+20},detail),false)
  }
  // На Тёплом Стане ствол вне лестницы, листва пересекает М. В Конькове крона позади камеры.
  assert.ok(blocked({x:-7043.63169,z:14769.64862,r:3.13191,seed:4068339},true))
  assert.ok(!blocked({x:-6294.91443,z:12829.90311,r:3.08814,seed:1077418},true))
  assert.ok(metro.entrances.length>=74)
  for(const entry of metro.entrances){
    const o=entry.outside,a=dir(entry.inside.heading)
    assert.ok(blocked({...p,...o,type:8,r:.8},true),entry.id)
    assert.ok(blocked({...p,x:o.x-3.7*a.x-.3*a.z,z:o.z-3.7*a.z+.3*a.x},true),entry.id)
  }
})
