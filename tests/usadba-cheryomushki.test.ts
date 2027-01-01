import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {project} from '../src/math.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {isManor,manor,manorFront} from '../src/render/usadba-cheryomushki.ts'
import {inFeature} from '../src/world/houses.ts'
import {ground} from '../src/world/relief.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Главный дом усадьбы Черёмушки-Знаменское, Большая Черёмушкинская, 25',async()=>{
  const world=city()
  await world.load({x:-2100,z:8080},150)
  const houses=(x:number,z:number)=>world.at(x,z).filter(f=>f.kind===HOUSE&&inFeature(f,x,z))
  // Точка памятника «Главный дом», строение 1, из реестра.
  const pin=project(55.6776612,37.58689489)
  const f=houses(pin.x,pin.z).find(isManor)
  assert.ok(f)

  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(far.index.length*5<near.index.length)
  assert.ok(near.index.length/3<4000)
  assert.equal(plates.length,0)

  // Четыре колонны стоят внутри выступа контура, а не на траве.
  const front=manorFront(new Batch())
  for(const x of [-5.3,-1.77,1.77,5.3]){
    const [u,,v]=front.pt(x,0,3.2)
    assert.ok(inFeature(f,u,v),`колонна ${x}`)
    const [s,,t]=front.pt(x,0,8)
    assert.equal(world.blocked(s,t,.5),false)
  }
  // Стены не выходят за контур больше чем на карниз, верх около 18 м.
  let top=-Infinity
  for(let i=0;i<near.pos.length;i+=3){
    const x=near.pos[i],z=near.pos[i+2]
    assert.ok(x>f.minX-1.2&&x<f.maxX+1.2&&z>f.minZ-1.2&&z<f.maxZ+1.2)
    top=Math.max(top,near.pos[i+1]-ground(x,z))
  }
  assert.ok(top>16.5&&top<19.5)

  // Соседние строения усадьбы модель не получают.
  for(const [x,z,seed] of [[-2177,8144,50791],[-2136,8034,1778],[-2102,8105,59280]]){
    const g=houses(x,z).find(g=>g.seed===seed)
    assert.ok(g,String(seed))
    assert.equal(manor(new Batch(),g),false)
  }
  assert.equal(manor(new Batch(),{...f,house:{...f.house!,no:'25 с2'}}),false)
})
