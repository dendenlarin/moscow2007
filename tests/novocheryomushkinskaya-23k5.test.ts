import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {serviceCentre} from '../src/render/novocheryomushkinskaya-23k5.ts'
import type {Address} from '../src/render/plates.ts'
import {AddressBook} from '../src/world/addresses.ts'
import {centreHeight} from '../src/world/novocheryomushkinskaya-23k5.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Новочерёмушкинская, 23 к5. Скруглённый фасад 2011 года обращён к улице',async()=>{
  const world=city()
  await world.load({x:-2510,z:7714},120)
  const f=world.at(-2510,7714).find(t=>t.kind===HOUSE&&t.seed===40541)
  assert.ok(f)
  // Высота со снимка одинакова в модели, на карте и в карточке адреса.
  assert.equal(f.height,centreHeight)
  const info=new AddressBook(json('map/addresses.bin')).exact('Новочерёмушкинская улица 23 к5',{x:-2510,z:7714})
  assert.deepEqual([info?.height,info?.levels],[centreHeight,5])

  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(far.index.length*4<near.index.length)
  assert.ok(near.index.length/3<4000)

  // Вывеска и табличка висят на западной стороне, к точке съёмки.
  assert.equal(plates.length,4)
  for(const p of plates)assert.ok((p.x-f.x)*-.854+(p.z-f.z)*-.52>11)
  assert.ok(plates.some(p=>p.name.includes('МНОГОФУНКЦИОНАЛЬНЫЙ ЦЕНТР')))
  assert.ok(plates.some(p=>p.name==='Новочерёмушкинская улица|23 к5'))

  // Козырьки выходят за контур не больше чем на 2,6 м, верх не выше аттика.
  for(let i=0;i<near.pos.length;i+=3){
    const x=near.pos[i]-f.x,z=near.pos[i+2]-f.z
    assert.ok(Math.abs(-.52*x+.854*z)<17&&Math.abs(-.854*x-.52*z)<16.5)
  }

  // Соседний корпус и дом с другим контуром не меняются.
  for(const other of [{...f,house:{...f.house!,no:'23 к4'}},{...f,p:f.p.slice(2)}]){
    const b=new Batch()
    assert.equal(serviceCentre(b,other),false)
    assert.equal(b.size,0)
  }
})
