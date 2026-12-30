import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads} from './fixture.ts'
import {inside} from '../src/math.ts'
import {AddressBook,approach} from '../src/world/addresses.ts'
import {HOUSE,PATH} from '../src/world/tiles.ts'
import {SCHOOL} from '../src/world/houses.ts'
import {Batch,SHOPS} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'

test('1-я Дубровская, 16. Узел школы 335113556 в контуре 30370826, без торговых витрин',async()=>{
  const world=city(),near={x:3246.5,z:2963.8}
  const book=new AddressBook(json('map/addresses.bin'))
  const home=book.exact('1-я Дубровская 16',near)
  assert.ok(home&&home.flags&SCHOOL)
  const dest=approach(roads,home)
  assert.ok(dest)
  for(const w of [world,world.forMap()]){
    await w.load(near,210)
    const homes=w.at(near.x,near.z).filter(f=>f.kind===HOUSE&&inside(near.x,near.z,f.p))
    assert.equal(homes.length,1)
    const f=homes[0]
    assert.equal(f.seed,30370826&65535)
    assert.ok(f.house)
    assert.equal(f.house.street,home.street)
    assert.equal(f.house?.no,'16')
    assert.ok(f.house.flags&SCHOOL)
    assert.equal(f.house.levels,0)
    assert.equal(f.height,22)
    assert.ok(!f.entrances&&!f.estimatedDoors)
    assert.ok(w.blocked(near.x,near.z)&&!w.blocked(dest.target.x,dest.target.z,.8))
    // Проверка места для прохода. Координаты не задают новую дорожку или дверь.
    for(let i=0;i<=100;i++){
      const t=i/100
      assert.ok(!w.blocked(3290.15-30.892*t,2957.425+13.956*t,.4))
    }
    if(w===world){
      const b=new Batch(),far=new Batch(),plates:Address[]=[]
      building(b,f,roads,plates,w)
      farBuilding(far,f,w)
      assert.ok(!plates.length)
      for(const mesh of [b,far]){
        assert.ok(mesh.size>0&&mesh.pos.every(Number.isFinite)&&mesh.normal.every(Number.isFinite))
        assert.ok(!mesh.tile.includes(SHOPS))
      }
    }
  }
})

test('1-я Дубровская. Свободный проход 30451739 к узлу 332613965',async()=>{
  const w=city()
  await w.load({x:3210,z:2814},90)
  const path=w.at(3210,2814).find(f=>f.kind===PATH&&f.style===1&&f.seed===(30451739&65535))
  assert.ok(path)
  assert.deepEqual(Array.from(path.p,v=>Math.round(10*v)),[32267,28110,31889,28169])
  for(let i=0;i<=160;i++){
    const t=i/160,x=3226.7-37.8*t,z=2811+5.9*t
    assert.ok(w.onPath(x,z)&&!w.blocked(x,z,.4))
  }
})
