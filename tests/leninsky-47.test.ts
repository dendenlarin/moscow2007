import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {zelinsky} from '../src/render/leninsky-47.ts'
import type {Address} from '../src/render/plates.ts'
import {zelinskyHeight} from '../src/world/leninsky-47.ts'

test('Ленинский проспект, 47: портик и высота института',async()=>{
  const world=city()
  await world.load({x:-3022,z:5337},160)
  const f=world.at(-3022,5345).find(t=>t.seed===21789)
  assert.ok(f)
  assert.equal(f.height,zelinskyHeight)
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(near.index.length/3<9000)
  assert.ok(far.index.length*8<near.index.length)
  // Конёк стоит на оси грани, обращённой к проспекту, грань 26,5 м.
  const [x,z,u,v]=f.p.slice(16,20)
  assert.ok(Math.abs(Math.hypot(u-x,v-z)-26.5)<.1)
  let top=0
  for(let i=3;i<far.pos.length;i+=3)if(far.pos[i+1]>far.pos[top+1])top=i
  const dx=(u-x)/26.52,dz=(v-z)/26.52
  assert.ok(Math.abs((far.pos[top]-(x+u)/2)*dx+(far.pos[top+2]-(z+v)/2)*dz)<.1)
  // Второй корпус с тем же адресом остаётся прежним.
  const other=world.at(-3008,5406).find(t=>t.seed===42112)
  assert.ok(other&&Math.abs(other.height-15.6)<.01)
  assert.equal(zelinsky(new Batch(),other),false)
})
