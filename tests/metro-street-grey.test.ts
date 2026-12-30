import test from 'node:test'
import assert from 'node:assert/strict'
import {city,model,roads} from './fixture.ts'
import {gridKey,dir,distance} from '../src/math.ts'
import {collideBox} from '../src/game/physics.ts'
import {Batch} from '../src/render/batch.ts'
import {greyEntrances} from '../src/render/metro-street-grey.ts'
import {clearOfRoads} from '../src/render/streets.ts'
import type {Address} from '../src/render/plates.ts'
import {CELL} from '../src/world/roads.ts'
import {createMetro} from '../src/world/metro.ts'
import {registerMouths} from '../src/world/metro-south.ts'

test('Север М9. Все 24 марша и дверных проёма видны с тротуара, навесы не мешают проходу',async()=>{
  const metro=createMetro(),world=city(),sites=metro.lines[9].stations.filter(s=>!s.plan)
  const mouths=registerMouths(model,metro.stations),entries=sites.flatMap(s=>s.entrances)
  const keys=new Set(entries.map(e=>gridKey(Math.floor(e.x/CELL),Math.floor(e.z/CELL))))
  const b=new Batch(),plates:Address[]=[],d:Parameters<typeof greyEntrances>[2]={props:[],obstacles:[]}
  b.level=null
  for(const key of keys)greyEntrances(b,key,d,plates)
  assert.equal(plates.length,16)
  assert.equal(d.props.length,8)
  assert.ok(b.pos.every(Number.isFinite)&&b.level===null)
  for(const e of entries){
    await world.load(e,65)
    const u=dir(e.inside.heading),label=e.id
    for(const k of [-1.4,0,1.4])for(let t=-1.85;t<=-.31;t+=.1){
      const x=e.x+t*u.x+k*u.z,z=e.z+t*u.z-k*u.x
      assert.ok(!world.blocked(x,z,.31)&&clearOfRoads(roads,x,z,.31),label)
      assert.ok(!d.obstacles.some(v=>collideBox({push(){}},x,z,.31,v)),label)
    }
    const p=mouths.get(e.seed)
    if(!p){assert.equal(e.station,'vladykino');continue}
    assert.equal(p.e,e)
    assert.ok(distance(e,p.top)<.001)
    assert.ok(distance(e,p.bottom)<14)
    assert.ok(model.cuts.blocked(e.x+u.x,e.z+u.z),label)
    assert.ok(clearOfRoads(roads,p.bottom.x,p.bottom.z,.1),label)
    const floor=metro.floor(p.bottom.x,p.bottom.z,p.bottom.y)
    assert.ok(floor&&Math.abs(floor.y-p.bottom.y)<.01,label)
  }
})
