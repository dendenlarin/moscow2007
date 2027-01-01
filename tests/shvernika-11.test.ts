import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {area} from '../src/math.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {terrace} from '../src/render/shvernika-11.ts'
import {ground} from '../src/world/relief.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Шверника, 11 к3: ступени 17, 12 и 10 этажей и ровный торец',async()=>{
  const world=city()
  await world.load({x:-2020,z:6370},120)
  const f=world.at(-1990,6350).find(t=>t.kind===HOUSE&&t.house?.no==='11 к3')
  assert.ok(f)
  assert.equal(f.p.length,48)
  assert.ok(Math.abs(area(f.p))>2000)
  // Угол, где в контуре был вырез, теперь занят домом и в физике.
  assert.ok(world.blocked(-2014.9,6321.4,.3))

  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(far.index.length*6<near.index.length)

  // Самая высокая точка рядом с серединой каждой части.
  const base=ground(f.x,f.z)
  const top=(b:Batch,x:number,z:number,r:number)=>{
    let y=0
    for(let i=0;i<b.pos.length;i+=3)
      if(Math.hypot(b.pos[i]-x,b.pos[i+2]-z)<r)y=Math.max(y,b.pos[i+1]-base)
    return y
  }
  for(const b of [near,far]){
    const [a,c,d]=[top(b,-1990,6331,16),top(b,-1989,6386,9),top(b,-2008,6413,9)]
    assert.ok(a>51&&a<54,`17 этажей: ${a}`)
    assert.ok(c>36&&c<40,`12 этажей: ${c}`)
    assert.ok(d>31&&d<34.5,`10 этажей: ${d}`)
  }
  const other=new Batch()
  assert.equal(terrace(other,{...f,house:{...f.house!,no:'11 к1'}}),false)
  assert.equal(other.size,0)
})
