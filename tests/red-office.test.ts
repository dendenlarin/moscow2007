import assert from 'node:assert/strict'
import test from 'node:test'
import {gridKey} from '../src/math'
import {Batch} from '../src/render/batch'
import {redOffice,redOfficeTrees} from '../src/render/red-office'
import type {Decor} from '../src/render/streets'
import {CELL} from '../src/world/roads'
import {isRedOffice,redHeight} from '../src/world/red-office'
import {HOUSE,type Feature} from '../src/world/tiles'
import {city} from './fixture'

test('Красный корпус на Большой Черёмушкинской, 13 с1 собран по снимку 2009 года',async()=>{
  const w=city(),c={x:-1607.1,z:7079.1}
  await w.load(c,80)
  const f=[...w.at(c.x,c.z)].find(f=>f.kind===HOUSE&&isRedOffice(f))!
  assert.ok(f)
  assert.equal(f.height,redHeight)
  assert.equal(f.house!.levels,5)
  const near=new Batch(),far=new Batch(),plates:never[]=[]
  assert.ok(redOffice(near,f,plates)&&redOffice(far,f))
  assert.ok(!redOffice(new Batch(),{...f,seed:1} as Feature))
  assert.ok(far.size<near.size*.25,far.size+' '+near.size)
  for(const b of [near,far]){
    assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    for(let i=0;i<b.pos.length;i+=3)
      assert.ok(b.pos[i]>f.minX-2&&b.pos[i]<f.maxX+2&&b.pos[i+2]>f.minZ-2&&b.pos[i+2]<f.maxZ+2)
  }
})

test('У красного корпуса убраны деревья только там, где снимок показывает пустое место',()=>{
  const keep=(x:number,z:number)=>{
    const decor={plants:[{x,z,r:2,seed:1}]} as unknown as Decor
    redOfficeTrees(gridKey(Math.floor(x/CELL),Math.floor(z/CELL)),decor)
    return decor.plants.length===1
  }
  const at=(u:number,v:number)=>[-1639.7+.8524*u+.5229*v,7114.1+.5229*u-.8524*v] as const
  assert.ok(!keep(...at(-7,40)))
  assert.ok(!keep(...at(10,-6)))
  assert.ok(!keep(...at(-18,-14)))
  // Восточный двор и другая сторона улицы остаются как были.
  assert.ok(keep(...at(30,40)))
  assert.ok(keep(...at(-30,40)))
})
