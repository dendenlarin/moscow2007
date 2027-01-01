import assert from 'node:assert/strict'
import test from 'node:test'
import {city,json,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {garden} from '../src/render/yards.ts'
import {RESIDENTIAL,STUDY} from '../src/world/houses.ts'
import {AddressBook,approach} from '../src/world/addresses.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('1-я Дубровская. Условный номер не попадает на карту и в поиск',async()=>{
  const street='1-я Дубровская улица',near={x:3212,z:2913}
  const book=new AddressBook(json('map/addresses.bin'))
  assert.ok(book.exact(street+' 14',near))
  const twelve=book.exact(street+' 12',near),six=book.exact(street+' 6Б',near)
  assert.ok(twelve&&six)
  for(const a of [six,twelve]){
    assert.equal(a.flags,RESIDENTIAL|STUDY)
    assert.equal(book.search(street+' '+a.no,near).filter(r=>r.no===a.no).length,1)
  }
  assert.ok(!book.search(street,near,100).some(a=>a.x===3212&&a.z===2913&&a.no==='??'))
  const known=new AddressBook([[street,[['12',3212,2913,0,0,0,0]]]])
  assert.equal(known.exact(street+' 12',near)?.no,'12')
  const world=city()
  for(const w of [world,world.forMap()]){
    await w.load(near,100)
    const homes=w.at(near.x,near.z).filter(f=>f.kind===HOUSE&&f.seed===(31125941&65535)&&
      f.house?.street===street&&Math.hypot(f.x-3211.25,f.z-2911.7)<.05)
    assert.equal(homes.length,1)
    const f=homes[0]
    assert.equal(f.house!.no,'12')
    assert.equal(f.house?.flags,RESIDENTIAL|STUDY)
    assert.equal(f.height,29)
    assert.equal(f.p.length,16)
    assert.ok(w.blocked(3212,2913))
    assert.ok(!w.blocked(3276.9,2903.2))
    if(w===world){
      const close=new Batch(),far=new Batch(),plates:Address[]=[]
      building(close,f,roads,plates,w)
      farBuilding(far,f,w)
      assert.ok(plates.some(p=>p.name.includes('12')))
      assert.ok(!plates.some(p=>p.name.includes('??')))
      assert.ok([close,far].every(b=>b.size>0&&b.pos.every(Number.isFinite)))
    }
    await w.load(six,150)
    const home=w.at(six.x,six.z).find(b=>b.kind===HOUSE&&b.seed===(30144908&65535)&&b.house?.street===street)
    assert.ok(home&&home.house?.no==='6Б'&&home.house.flags===(RESIDENTIAL|STUDY))
    assert.ok(Math.abs(home.height-15.9)<.001&&w.blocked(six.x,six.z))
    if(w===world){
      const d={props:[],cars:[],obstacles:[],plants:[],walks:[]}
      garden(new Batch(),d,roads,w,home)
      assert.equal(d.plants.length,0,'Проход к 6Б остаётся свободен от случайных деревьев')
    }
    for(const a of [six,twelve]){
      await w.load(a,220)
      const target=approach(roads,a)?.target
      assert.ok(target&&!w.blocked(target.x,target.z,.85))
    }
  }
})

test('Мельникова, 17 с1. У way 30817446 остаются один адрес и один контур',async()=>{
  const street='улица Мельникова',near={x:3113,z:2802}
  const book=new AddressBook(json('map/addresses.bin'))
  const hit=book.exact(street+' 17 с1',near)
  assert.ok(hit)
  assert.deepEqual([hit.x,hit.z],[3114,2809])
  assert.equal(book.search(street+' 17 с1',near).length,1)
  const world=city()
  for(const w of [world,world.forMap()]){
    await w.load(near,100)
    const homes=w.at(near.x,near.z).filter(f=>f.kind===HOUSE&&f.seed===(30817446&65535)&&
      f.house?.street===street)
    assert.equal(homes.length,1)
    assert.ok(Math.abs(homes[0].height-3.4)<.001)
    assert.ok(w.blocked(3114,2809))
    assert.ok(!w.blocked(3113,2802))
  }
})
