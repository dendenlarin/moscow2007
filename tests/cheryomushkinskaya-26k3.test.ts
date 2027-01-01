import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {isTower26,tower26} from '../src/render/cheryomushkinskaya-26k3.ts'
import type {Address} from '../src/render/plates.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Большая Черёмушкинская, 26 к3. Башня в облицовке 2010 года',async()=>{
  const world=city()
  await world.load({x:-2157,z:7699},120)
  const found=world.at(-2157,7699).filter(f=>f.kind===HOUSE&&isTower26(f))
  assert.equal(found.length,1)
  const f=found[0],near=new Batch(),far=new Batch(),plates:Address[]=[]
  assert.equal(f.house?.levels,14)
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(near.index.length/3<2500,`ближняя модель ${near.index.length/3}`)
  assert.ok(far.index.length/3<250,`дальняя модель ${far.index.length/3}`)
  // Номер остаётся у двери со стороны улицы.
  assert.ok(plates.some(p=>p.name.endsWith('|26 к3')))

  // Лоджии и края торцов выступают к 26 к1 не больше чем на метр.
  const [ax,az,bx,bz]=f.p,l=Math.hypot(bx-ax,bz-az)
  let most=0
  for(let i=0;i<far.pos.length;i+=3)
    most=Math.max(most,((far.pos[i]-ax)*(az-bz)+(far.pos[i+2]-az)*(bx-ax))/l)
  assert.ok(most>.7&&most<1,`выступ ${most}`)

  // Другой корпус и другое место с тем же seed остаются обычными.
  const other=new Batch()
  assert.equal(tower26(other,{...f,house:{...f.house!,no:'26 к4'}}),false)
  assert.equal(tower26(other,{...f,x:f.x+40}),false)
  assert.equal(other.size,0)
})
