import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads} from './fixture.ts'
import {AddressBook,approach,evidence} from '../src/world/addresses.ts'
import {HOUSE} from '../src/world/tiles.ts'
import {outlineYear,RESIDENTIAL} from '../src/world/houses.ts'
import {Batch} from '../src/render/batch.ts'
import {roadSegment,type Decor} from '../src/render/streets.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {facadeView,wallDistance} from '../src/render/facade-view.ts'
import type {Address} from '../src/render/plates.ts'

const street='1-я Дубровская улица',near={x:3018,z:2408}

test('Дубровская 2А. Номер дома отличается от 2А с2, контур марта 2010 без этажности',()=>{
  const book=new AddressBook(json('map/addresses.bin'))
  const home=book.exact(street+' 2А',near),annex=book.exact(street+' 2А стр. 2',near)
  assert.ok(home&&annex)
  assert.equal(annex.no,'2А с2')
  const partial=new AddressBook([[street,[['2А с2',3005,2441,0,0,0,0]]]])
  assert.equal(partial.exact(street+' 2А',near)?.no,'2А')
  assert.deepEqual([annex.x,annex.z],[3005,2441])
  assert.equal(book.search(street+' 2А',near).filter(r=>r.no==='2А').length,1)
  assert.deepEqual([home.x,home.z,home.levels,home.year,home.height],[3018,2408,0,0,0])
  assert.ok(home.flags&RESIDENTIAL)
  assert.equal(outlineYear(home.flags),2010)
  assert.equal(evidence(home).note,'Контур 2010 · Сверено по адресу')
  const target=approach(roads,home)?.target
  assert.ok(target&&roads.name(target.id)===street)
  assert.equal(book.exact(street+' 6Б',near)?.no,'6Б')
  assert.equal(book.exact(street+' 12',near)?.no,'12')
})

test('От Пролетарской. Поиск показывает фасад и оставляет машину на доступной дороге',async()=>{
  const book=new AddressBook(json('map/addresses.bin')),w=city()
  for(const q of ['1-я Дубровская 2А','1-я Дубровская 6Б','1-я Дубровская 12','Сосинская 43 с1']){
    const h=book.exact(q,near)
    assert.ok(h,q)
    const dest=approach(roads,h)
    assert.ok(dest,q)
    await w.load(h,220)
    assert.ok(!w.blocked(dest.target.x,dest.target.z,.8),q)
    const view=facadeView(w,dest.target,h)
    assert.ok(view,q)
    const {x,z,cx,cz,y}=view,len=Math.hypot(cx-x,cz-z)
    assert.ok(len>12&&!w.blocked(cx,cz,1),q)
    assert.ok(wallDistance(w,{x:cx,z:cz},y,(cx-x)/len,(cz-z)/len,len)>len-.15,q)
    assert.ok(w.at(x,z).some(f=>f.kind===HOUSE&&f.house?.street===h.street&&f.house.no===h.no&&
      x>=f.minX&&x<=f.maxX&&z>=f.minZ&&z<=f.maxZ),q)
  }
})

test('Дубровская 2А. 28 вершин, открытый двор и одинаковый силуэт на обоих расстояниях',async()=>{
  const world=city()
  for(const w of [world,world.forMap()]){
    await w.load(near,160)
    const homes=w.at(near.x,near.z).filter(f=>f.kind===HOUSE&&f.seed===(52480657&65535)&&f.house?.street===street)
    assert.equal(homes.length,1)
    const f=homes[0]
    assert.equal(f.house?.no,'2А')
    assert.ok(f.planOnly&&!f.entrances&&!f.estimatedDoors)
    assert.equal(f.p.length,56)
    assert.ok(Math.hypot(f.p[12]-2976.3,f.p[13]-2382.5)<.01)
    assert.ok(w.blocked(3018,2408)&&w.blocked(3005,2441))
    assert.ok(!w.blocked(3001.1,2415.6,.31))
    for(let i=0;i<=100;i++){
      const x=3007.7+8.2*i/100,z=2395.3+62.2*i/100
      assert.ok(w.onPath(x,z,0,true)&&!w.blocked(x,z,1.05))
    }
    if(w===world){
      const close=new Batch(),far=new Batch(),plates:Address[]=[]
      building(close,f,roads,plates,w)
      farBuilding(far,f,w)
      assert.ok(close.size>0&&close.pos.every(Number.isFinite))
      assert.deepEqual(close.pos,far.pos)
      assert.equal(plates.length,0)
    }
  }
})

test('Сосинская, 43 с1 и соседнее 43 с3. Улица документирована только у первого корпуса',async()=>{
  const near={x:3673,z:2598},book=new AddressBook(json('map/addresses.bin'))
  const hit=book.exact('Сосинская 43 стр 1',near)
  assert.ok(hit&&hit.x===near.x&&hit.z===near.z)
  assert.equal(outlineYear(hit.flags),2010)
  assert.equal(book.exact('Сосинская 43 стр 3',near),undefined)
  const w=city()
  for(const world of [w,w.forMap()]){
    await world.load(near,240)
    for(const [way,x,z,no,n] of [[52502880,3673,2598,'43 с1',14],[52505157,3730,2673,'43 с3',4]] as const){
      const sites=world.at(x,z).filter(f=>f.kind===HOUSE&&f.seed===(way&65535)&&f.house?.no===no)
      assert.equal(sites.length,1)
      const f=sites[0]
      assert.equal(f.house?.street,n===14?'Сосинская улица':'')
      assert.equal(f.house?.levels,0)
      assert.equal(f.p.length,2*n)
      assert.ok(world.blocked(x,z)&&f.planOnly&&!f.entrances&&!f.estimatedDoors)
      const close=new Batch(),far=new Batch(),plates:Address[]=[]
      building(close,f,roads,plates,world)
      farBuilding(far,f,world)
      assert.ok(close.size&&close.pos.every(Number.isFinite))
      assert.deepEqual(close.pos,far.pos)
      assert.equal(plates.length,0)
    }
  }
})

test('Оси марта 2010. Проезжаем оба направления и проходим у углов 2А и 43 с1',async()=>{
  const w=city()
  for(const [first,last,width,foot] of [[146847,146850,4.8,2.7],[146009,146015,7.04,3.94]]){
    await w.load(roads.point(first,.5),350)
    for(let edge=first;edge<=last;edge++){
      const len=roads.len[edge]
      assert.ok(len>0&&len<=54)
      if(first===146847||edge>=146011){
        const d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
        roadSegment(new Batch(),d,roads,w,edge)
        assert.equal(d.cars.length,0,'Проход у узкой кромки свободен от случайной стоянки')
      }
      assert.ok(Math.abs(roads.width[edge]-width)<.01)
      assert.equal(roads.nearest(roads.point(edge,.5),.1)?.id,edge)
      if(edge>first)assert.equal(roads.b[edge-1],roads.a[edge])
      for(const side of [-1,1])for(let j=0;j<=Math.ceil(len*5);j++){
        const t=j/Math.ceil(len*5)
        for(const [offset,pad] of [[width/4,.96],[foot,.31]]){
          const p=roads.point(edge,t,side*offset)
          assert.ok(!w.blocked(p.x,p.z,pad),`Ребро ${edge}, ${j}, отступ ${side*offset}`)
        }
      }
    }
  }
  const end=roads.point(146015,1)
  assert.ok(!w.blocked(end.x,end.z,4.2))
  assert.equal(roads.degree(roads.b[146015]),1)
  assert.equal(roads.a[146853],roads.b[146009])
  assert.ok(Math.abs(roads.point(146848,1).z-2383.1)<.01)
  assert.ok(Math.abs(roads.point(146012,1).x-3723.5)<.01)
})
