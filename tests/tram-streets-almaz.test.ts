import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture'
import {gridKey} from '../src/math'
import {ground} from '../src/world/relief'
import {Batch} from '../src/render/batch'
import {clearOfRoads,type Decor} from '../src/render/streets'
import {tramAlmaz} from '../src/render/tram-streets-almaz'

test('Серпуховский Вал у «Алмаза». Знак и фрагмент ограды до перехода, без второго навеса',async()=>{
  const world=city(),b=new Batch(),key=gridKey(-7,33)
  await world.load({x:-825,z:4274},90)
  const d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  b.level=3
  tramAlmaz(b,gridKey(-7,32),d,roads,world)
  assert.equal(b.size,0)
  tramAlmaz(b,key,d,roads,world)
  const count=b.size
  assert.ok(count>0&&b.index.length<1800)
  assert.equal(b.level,3)
  assert.equal(d.obstacles.length,2)
  assert.deepEqual(d.props,[])
  assert.deepEqual(d.walks,[])
  assert.deepEqual(d.plants,[])
  assert.equal(d.obstacles[0].x,-825.6)
  assert.equal(d.obstacles[0].z,4274.9)
  assert.ok(Math.abs(d.obstacles[1].w-5)<.05)
  for(let i=0;i<b.pos.length;i+=3){
    const x=b.pos[i],z=b.pos[i+2],h=b.pos[i+1]-ground(x,z)
    assert.ok(x< -823.6&&z>4273&&z<4275.5)
    assert.ok(h>-.19&&h<3.19)
    assert.ok(clearOfRoads(roads,x,z,4)&&!world.onTrack(x,z,3)&&!world.onPath(x,z,.3))
  }
  tramAlmaz(b,key,d,roads,world)
  assert.equal(b.size,count)
  assert.equal(d.obstacles.length,2)
})
