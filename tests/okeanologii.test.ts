import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {oceanInstitute} from '../src/render/okeanologii.ts'
import type {Address} from '../src/render/plates.ts'
import {isOcean,isOceanSlab,oceanHeight,raiseOcean} from '../src/world/okeanologii.ts'
import {HOUSE} from '../src/world/tiles.ts'

const top=(b:Batch)=>{
  let y=-Infinity
  for(let i=1;i<b.pos.length;i+=3)y=Math.max(y,b.pos[i])
  return y
}

test('Институт океанологии: белый корпус с двором и пластина 36 к1',async()=>{
  const world=city()
  await world.load({x:-3200,z:8110},120)
  const home=(x:number,z:number,no:string)=>world.at(x,z).find(f=>f.kind===HOUSE&&f.house?.no===no)
  const main=home(-3213,8139,'36'),tower=home(-3156,8077,'36 к1')
  assert.ok(main&&isOcean(main)&&tower&&isOceanSlab(tower))
  assert.equal(main.height,oceanHeight)
  assert.ok(Math.abs(tower.height-52.4)<.01)
  assert.equal(main.holes?.length,1)

  for(const f of [main,tower]){
    const near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
    assert.ok(far.index.length*5<near.index.length)
    assert.ok(near.index.length/3<12000)
    assert.equal(plates.length,1)
    // Верх ближней и дальней модели совпадает.
    assert.ok(Math.abs(top(near)-top(far))<.5)
    // Модель не выходит за контур дальше балконного пояса.
    for(let i=0;i<near.pos.length;i+=3)
      assert.ok(near.pos[i]>f.minX-1.6&&near.pos[i]<f.maxX+1.6&&near.pos[i+2]>f.minZ-1.6&&near.pos[i+2]<f.maxZ+1.6)
  }

  // Другой корпус и чужой дом с тем же ключом остаются обычными.
  for(const f of [{...main,house:{...main.house!,no:'38'}},{...main,x:main.x+40},{...tower,seed:1}]){
    const other=new Batch()
    assert.equal(oceanInstitute(other,f),false)
    assert.equal(other.size,0)
  }
  const wrong={...main,height:21.6,house:{...main.house!,no:'38'}}
  raiseOcean(wrong)
  assert.equal(wrong.height,21.6)
})
