import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,places,roads} from './fixture.ts'
import {AddressBook,approach,splitAddress} from '../src/world/addresses.ts'
import {Router} from '../src/world/route.ts'
import {PATH} from '../src/world/tiles.ts'
import {ASPHALT,Batch} from '../src/render/batch.ts'
import {courtyardLane} from '../src/render/yards.ts'
import {distance,mix} from '../src/math.ts'

const center={x:-3410,z:7570}

test('Академический. Оба проезда видны в игре и на карте, находятся по оси и доступны с улицы',async()=>{
  const world=city(),map=world.forMap(),nav=new Router(roads)
  await Promise.all([world.load(center,520),map.load(center,520)])
  const links:[number,number[][]][]=[
    [35559808,[[-3182.5,7598.1],[-3108.7,7641.9]]],
    [55596252,[[-3639.4,7294.1],[-3653.9,7285.5]]],
    [55596252,[[-3639.4,7294.1],[-3629,7277],[-3619.5,7261.2],[-3612.4,7249.5],[-3606.7,7239.8],[-3595.6,7221.1],[-3584.8,7203.1]]]
  ]
  for(const [way,line] of links){
    const [x,z]=line[0],coords=line.flat()
    for(const w of [world,map]){
      const matches=w.at(x,z).filter(f=>f.kind===PATH&&f.style===2&&f.seed===(way&65535)&&
        f.p.length===coords.length&&f.p.every((p,i)=>Math.abs(p-coords[i])<.001))
      assert.equal(matches.length,1,String(way))
      const b=new Batch()
      b.level=null
      courtyardLane(b,matches[0])
      assert.ok(b.tile.includes(ASPHALT)&&b.pos.every(Number.isFinite))
    }
    for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],[u,v]=line[i],n=Math.ceil(Math.hypot(u-a,v-b))
      for(let j=0;j<=n;j++){
        const x=mix(a,u,j/n),z=mix(b,v,j/n)
        assert.ok(world.onPath(x,z,0,true)&&map.onPath(x,z,0,true))
        assert.ok(!world.blocked(x,z,1.14)&&roads.courts?.nearest({x,z},.05))
      }
    }
  }
  for(const [a,b,via,max] of [
    [{x:-3178.5,z:7591.3},roads.point(281133,.57),281103,111],
    [roads.point(280259,.48),{x:-3606.7,z:7239.8},280224,118],
    [roads.point(280213,.45),{x:-3595.6,z:7221.1},279561,33]
  ] as const){
    for(const [start,finish] of [[a,b],[b,a]]){
      const trip=nav.navigate(start,finish)!
      assert.ok(trip&&trip.left<max&&trip.points.some(p=>p.edge===via)&&trip.points.some(p=>p.court))
      assert.ok(distance(trip.points[0],start)<.1&&distance(trip.points.at(-1)!,finish)<.1)
    }
  }
  assert.ok(roads.courts!.entries.get(281103)?.some(e=>e.side===-1))
  for(const i of [281103,281104])assert.ok(roads.courts!.curbs.get(i)?.some(c=>c.side===-1))
})

test('Поиск читает полные номера из каталога и не подменяет соседний корпус',async()=>{
  const book=new AddressBook(json('map/addresses.bin')),world=city(),nav=new Router(roads)
  await world.load(center,550)
  for(const [q,no,x,z] of [
    ['Ивана Бабушкина, д. 15 корп. 1-2','15 к1-2',-3629,7238],
    ['Кржижановского 6 с3Б/Н','6 с3Б/Н',-3636,7596],
    ['Кржижановского 20/30 к6 стр. 1Б/Н','20/30 к6 с1Б/Н',-3077,7965],
    ['Кржижановского вл. 20/30 к7','вл20/30 к7',-3239,7905],
    ['Кржижановского 20/30 к7','20/30 к7',-3146,7973]
  ] as const){
    const h=book.exact(q,center)
    assert.ok(h,q)
    assert.deepEqual([h.no,h.x,h.z],[no,x,z])
    const target=approach(roads,h)!.target
    assert.ok(!world.blocked(target.x,target.z,1.14))
    assert.ok(nav.navigate(places.academy.target,target)&&nav.navigate(target,places.academy.target))
  }
  assert.equal(book.exact('Ивана Бабушкина 15 к1',center),undefined)
  assert.equal(splitAddress('Ивана Бабушкина 15 к').no,'15к')
  assert.equal(splitAddress('Тверская 6 стр. 1').no,'6с1')
  assert.equal(splitAddress('Новый Арбат 23/1').no,'23/1')
})
