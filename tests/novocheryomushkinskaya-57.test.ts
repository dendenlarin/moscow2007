import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch,BARE_BRICK,LOGGIA} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {isNovo57,novo57} from '../src/render/novocheryomushkinskaya-57.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Новочерёмушкинская, 57 по снимку 3 апреля 2010 года',async()=>{
  const world=city()
  await world.load({x:-3340,z:8990},300)
  const f=world.at(-3337,8970).find(t=>t.kind===HOUSE&&t.seed===4717)
  assert.ok(f&&isNovo57(f))
  // Контур, высота и этажность остались из данных карты.
  assert.equal(f.height,51.2)
  assert.equal(f.house?.levels,17)
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(near.tile.includes(BARE_BRICK)&&near.tile.includes(LOGGIA))
  assert.deepEqual(plates.map(p=>p.name),['Новочерёмушкинская улица|57'])
  const n=near.index.length/3,m=far.index.length/3
  assert.ok(n<2600&&m<200,`${n} ${m}`)

  // Соседний кирпичный корпус и чужие контуры не задеты.
  const other=new Batch(),next=world.at(-3400,9077).find(t=>t.kind===HOUSE&&t.seed===4719)
  assert.ok(next)
  assert.equal(novo57(other,next),false)
  assert.equal(novo57(other,{...f,x:f.x+40}),false)
  assert.equal(novo57(other,{...f,p:f.p.slice(0,8)}),false)
  assert.equal(other.size,0)
})
