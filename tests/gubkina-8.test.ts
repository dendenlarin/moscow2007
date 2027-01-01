import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {steklovInstitute} from '../src/render/gubkina-8.ts'
import {steklovHeight} from '../src/world/gubkina-8.ts'
import {clearOfRoads} from '../src/render/streets.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Губкина, 8: высота, фасад 2006 года и дальний вид',async()=>{
  const world=city()
  await world.load({x:-3493,z:6154},120)
  const f=world.at(-3493,6154).find(t=>t.kind===HOUSE&&t.house?.no==='8')
  assert.ok(f)
  assert.equal(f.height,steklovHeight)
  assert.equal(f.house!.levels,9)
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(near.index.length/3<9000)
  assert.ok(far.index.length*8<near.index.length)
  assert.equal(plates.length,1)

  // Чужой дом с тем же коротким ключом и другой контур не меняются.
  for(const other of [{...f,house:{...f.house!,no:'6'}},{...f,p:f.p.slice(0,6)}]){
    const b=new Batch()
    assert.equal(steklovInstitute(b,other),false)
    assert.equal(b.size,0)
  }

  // Цветники и скамьи у снятой стены не заходят на дорогу, дорожку и дома.
  for(let t=4;t<65;t+=2)for(const d of [.5,2.9,4.95]){
    const x=-3455.1-.7066*t+.7077*d,z=6127.9+.7077*t+.7066*d
    assert.ok(clearOfRoads(roads,x,z,.3)&&!world.onPath(x,z,.2)&&!world.blocked(x,z,.1),`${t} ${d}`)
  }
})
