import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch,BARE_BRICK,OFFICE} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {brickOffice,isBrickOffice} from '../src/render/novocheryomushkinskaya-brick.ts'
import {novoSite} from '../src/world/cheryomushki-south-03.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Кирпичный корпус у отстоя автобусов на Новочерёмушкинской по снимку 2010 года',async()=>{
  const world=city()
  await world.load({x:-3450,z:9080},200)
  const f=world.at(-3400,9077).find(t=>t.kind===HOUSE&&t.seed===4719)
  assert.ok(f&&isBrickOffice(f))
  assert.equal(f.height,22)
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(near.tile.includes(BARE_BRICK)&&near.tile.includes(OFFICE))
  // На снимке нет вывесок, случайный «Гастроном» сюда не возвращается.
  assert.equal(plates.length,0)
  assert.ok(near.index.length/3<4000&&far.index.length/3<120,`${near.index.length/3} ${far.index.length/3}`)

  // Чужой дом с тем же коротким ключом, дом с адресом и дом 58 не задеты.
  const other=new Batch()
  assert.equal(brickOffice(other,{...f,x:f.x+40}),false)
  assert.equal(brickOffice(other,{...f,p:f.p.slice(0,8)}),false)
  const corner=world.at(-3558,9091).find(t=>t.kind===HOUSE&&t.house?.no==='58')
  assert.ok(corner&&novoSite(corner)&&corner.height===20.8)
  assert.equal(brickOffice(other,corner),false)
  assert.equal(other.size,0)
})
