import test from 'node:test'
import assert from 'node:assert/strict'
import {bytes,city,json,places,roads} from './fixture.ts'
import {sectorAt} from '../scripts/districts.ts'
import {area,gridKey} from '../src/math.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {AddressBook,approach} from '../src/world/addresses.ts'
import {HAS_HEIGHT,SKYBRIDGE} from '../src/world/houses.ts'
import {Panorama,X0,Z0} from '../src/world/panorama.ts'
import {ground} from '../src/world/relief.ts'
import {CELL} from '../src/world/roads.ts'
import {Router} from '../src/world/route.ts'
import {HOUSE} from '../src/world/tiles.ts'

const world=city(),map=world.forMap(),near={x:-2400,z:5600}
const ready=Promise.all([world.load(near,1460),map.load(near,1460)])
const book=new AddressBook(json('map/addresses.bin'))
function home(way:number,x:number,z:number,solid=true){
  const key=gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
  const hits=world.owned(key).filter(f=>f.kind===HOUSE&&f.seed===(way&65535)&&Math.hypot(f.x-x,f.z-z)<.1)
  assert.equal(hits.length,1,String(way))
  const f=hits[0]
  assert.equal(world.blocked(x,z,.9),solid)
  const copies=map.at(x,z).filter(g=>g.kind===HOUSE&&g.seed===f.seed&&Math.hypot(g.x-x,g.z-z)<.1)
  assert.equal(copies.length,Number(solid))
  if(solid){
    assert.deepEqual(copies[0].p,f.p)
    assert.equal(copies[0].height,f.height)
  }
  for(const close of [true,false]){
    const b=new Batch()
    if(close)building(b,f,roads,[],world)
    else farBuilding(b,f,world)
    assert.ok(b.index.length&&b.pos.every(Number.isFinite))
    if(!solid){
      const y=b.pos.filter((_,i)=>i%3===1).map(h=>h-ground(f.x,f.z))
      assert.ok(Math.abs(Math.min(...y)-9.4)<.01&&Math.abs(Math.max(...y)-14.1)<.01)
    }
  }
  return f
}

test('Академический, север. Восемь отдельных пятен плана 2012 года',async()=>{
  await ready
  for(const [way,x,z,m2,floors] of [
    [180058738,-2258.5,5103.5,65.07,1],[180058739,-2269.4,5108.95,36.91,1],
    [180058740,-2264.9,5114.95,44.03,1],[180058742,-2281.15,5120.35,113.52,1],
    [100612905,-2497.95,5960.35,300.71,0],[99234509,-2558.8,6033.1,127.51,0],
    [194309632,-2028.15,5398.1,672.69,0],[194309642,-2097.55,5371.9,739.55,0]]){
    const f=home(way,x,z)
    assert.ok(Math.abs(Math.abs(area(f.p))-m2)<.03)
    assert.equal(f.house!.levels,floors)
    assert.equal(f.house!.flags&HAS_HEIGHT,0)
    assert.ok(f.height<6.4&&!world.onPath(x,z,1)&&!world.onTrack(x,z,1))
  }
})

test('Вавилова, 11 с1. Свободный низ под третьим уровнем, обе опоры на месте',async()=>{
  await ready
  const f=home(90881939,-2241.3,5099.05,false)
  assert.ok(f.house!.flags&SKYBRIDGE)
  assert.equal(f.minLevel,2)
  for(let i=-5;i<=5;i++)assert.ok(!world.blocked(f.x+i,f.z+i,.92))
  for(const k of [-1,1])assert.ok(world.blocked(f.x+k*8,f.z-k*8))
})

test('Шверника. Пятиэтажка и стр. 1 по разные стороны общей стены',async()=>{
  await ready
  const a=home(194309634,-2384.3,6301.05),b=home(215630312,-2349.35,6322.55)
  assert.deepEqual([a.house!.no,a.house!.year,a.house!.levels,Math.round(a.height*10),b.house!.no,b.house!.levels],
    ['6 к2',1960,5,156,'6 с1',1])
  assert.equal(a.estimatedDoors,undefined)
  for(const f of [a,b]){
    const batch=new Batch(),plates:Parameters<typeof building>[3]=[]
    const box=batch.box.bind(batch)
    batch.box=(...args)=>{
      // Козырёк автоматической двери в 16% от середины произвольной стены.
      assert.notDeepEqual(args.slice(3,6),[2.56,.18,1.62])
      return box(...args)
    }
    building(batch,f,roads,plates,world)
    assert.deepEqual(plates,[])
  }
  assert.deepEqual([sectorAt(-2393.65,6291.05),sectorAt(a.x,a.z),sectorAt(b.x,b.z)],[1,3,3])
  assert.deepEqual([...a.p.slice(2,6)],[...b.p.slice(2,4),...b.p.slice(0,2)])
  assert.ok(world.blocked(-2365,6315)&&!world.blocked(-2378.4,6295.4,.9))
  const infill=bytes('map/distant-infill.bin'),saved=Buffer.from(infill)
  const pano=new Panorama(bytes('map/distant-ground.bin'),bytes('map/distant-archive.bin'),infill)
  const boxes=[]
  for(const row of pano.houses.get(gridKey(-5,12))!)for(let i=0;i<row.length;i+=8){
    const x=X0+row[i]+256*row[i+1],z=Z0+row[i+2]+256*row[i+3]
    if(Math.hypot(x-a.x,z-a.z)<24)boxes.push([x,z,...row.slice(i+4,i+8)])
  }
  assert.deepEqual(boxes,[[-2384,6301,67,14,16,51]])
  assert.deepEqual(infill,saved)
})

test('Адресные метки севера совпадают с домами и ведут к доступным точкам',async()=>{
  await ready
  const router=new Router(roads)
  for(const [name,x,z,levels] of [['Шверника 6 к2',-2384,6301,5],['Шверника 6 с1',-2349,6323,1],
    ['60-летия Октября 11Б с5',-2498,5960,0],['Вавилова 11 с1',-2241,5099,3]] as const){
    const a=book.exact(name,near)!
    assert.ok(a,name)
    assert.deepEqual([a.x,a.z,a.levels,a.height,a.flags&HAS_HEIGHT],[x,z,levels,0,0])
    const f=world.owned(gridKey(Math.floor(x/CELL),Math.floor(z/CELL))).find(
      q=>q.house?.street===a.street&&q.house.no===a.no&&Math.hypot(q.x-x,q.z-z)<1)
    assert.equal(f?.house?.flags,a.flags)
    const t=approach(roads,a)!.target
    assert.ok(Math.hypot(t.x-x,t.z-z)<33&&!world.blocked(t.x,t.z,1.03))
    assert.ok(router.navigate(places.academy.target,t)&&router.navigate(t,places.academy.target))
  }
})
