import assert from 'node:assert/strict'
import {test} from 'node:test'
import {city,json,roads} from './fixture.ts'
import {ground} from '../src/world/relief.ts'
import {decodeFeature,HOUSE} from '../src/world/tiles.ts'
import {Batch,WINDOWS} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {ulyanovaP3} from '../src/render/ulyanova-p3.ts'

test('Дмитрия Ульянова, 16 к2. Один корпус в архиве, восемь секций в обоих планах',async()=>{
  const world=city(),x=-3188.95,z=6895.5
  await world.load({x,z},130)
  const f=world.at(x,z).find(o=>o.kind===HOUSE&&Math.hypot(o.x-x,o.z-z)<.1)
  assert.ok(f&&f.house)
  assert.equal(ulyanovaP3(f),true)
  assert.equal(f.seed,decodeFeature(json('map/archive/-2_3.bin')[194],-4096,6144).seed)
  assert.deepEqual(f.p,decodeFeature(json('map/housing/-2_3.bin')[0][635],-4096,6144).p)
  const changed=f.p.slice()
  changed[10]+=.3
  for(const other of [{...f,seed:f.seed+1},{...f,x:x+2},{...f,p:changed},
    {...f,house:{...f.house,no:'16 к1'}},{...f,house:{...f.house,levels:17}}]){
    assert.equal(ulyanovaP3(other),false)
  }

  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  assert.deepEqual(plates,[])
  const peak=ground(x,z)+f.height+.9
  const crest=(b:Batch)=>b.pos.filter((_,k)=>b.pos[3*Math.floor(k/3)+1]>peak)
  assert.equal(crest(far).length,8*12*3)
  assert.deepEqual(crest(near),crest(far))
  for(const b of [near,far]){
    let pairs=0,halves=0
    for(let i=0;i<b.index.length;i+=3){
      const k=b.index[i],u=b.index[i+1],v=b.index[i+2]
      if(b.tile[k]!==WINDOWS||b.normal[k*3+2]>-.8||b.uv[v*2+1]-b.uv[k*2+1]!==16)continue
      const width=b.uv[u*2]-b.uv[k*2]
      if(b.uv[u*2+1]!==b.uv[k*2+1])continue
      if(width===2)pairs++
      if(width===.5)halves++
    }
    assert.equal(pairs,8)
    assert.equal(halves,14)
    assert.ok(b.pos.every(Number.isFinite)&&b.uv.every(Number.isFinite))
    assert.ok(b.index.length/3<=(b===near?2900:350))
    assert.equal(b.level,null)
  }
})
