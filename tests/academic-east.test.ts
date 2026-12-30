import test from 'node:test'
import assert from 'node:assert/strict'
import {bytes,city,json,roads} from './fixture'
import {area,gridKey} from '../src/math'
import {Panorama,X0,Z0} from '../src/world/panorama'
import {academicEastHorizon} from '../src/world/academic-east'
import {AddressBook,approach} from '../src/world/addresses'
import {EDUCATION,HAS_HEIGHT,RETAIL,SCHOOL,STUDY} from '../src/world/houses'
import {HOUSE,PATH,type CityData,type Feature} from '../src/world/tiles'
import {Batch,WINDOWS} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import type {Address} from '../src/render/plates'

function draw(f:Feature,world:CityData){
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.index.length&&b.pos.every(Number.isFinite))
  if(f.planOnly)for(const b of [near,far]){
    assert.ok(b.tile.includes(WINDOWS))
    assert.ok(b.index.length<200)
  }
  return plates.map(p=>p.name)
}

test('Восток Академического, магазин у трамвая и три корпуса рынка в игре и на карте',async()=>{
  const world=city(),map=world.forMap(),p={x:-1390,z:6630}
  await world.load(p,350)
  await map.load(p,350)
  for(const [way,x,z,metres] of [
    [34863507,-1491.3,6774,180.265],[124793963,-1291,6563,150.54],
    [124793969,-1233,6496,418.25],[124793975,-1303.8,6543.25,314.89]
  ]){
    const find=(w:CityData)=>w.at(x,z).filter(f=>f.kind===HOUSE&&f.seed===(way&65535))
    const [f]=find(world)
    assert.equal(find(world).length,1)
    assert.equal(find(map).length,1)
    assert.deepEqual(find(map)[0].p,f.p)
    assert.ok(Math.abs(Math.abs(area(f.p))-metres)<.04)
    assert.ok(world.blocked(x,z)&&map.blocked(x,z))
    const h=f.house!
    assert.equal(h.flags&HAS_HEIGHT,0)
    assert.equal(h.levels,0)
    assert.equal(h.no,'')
    assert.equal(Math.round(f.height*10),way===124793969||way===124793975?36:38)
    if(way===34863507)assert.ok(h.flags&RETAIL)
    assert.ok(f.planOnly&&!f.entrances&&!f.estimatedDoors)
    assert.deepEqual(draw(f,world),[])
  }
  // Выемка Г-образного здания и подход с обеих сторон к трамвайной платформе.
  assert.ok(!world.blocked(-1487,6782,.4))
  const paths=world.at(-1479,6774.4).filter(f=>f.kind===PATH&&f.style===4&&
    (f.seed===19890||f.seed===62898)&&f.p.some((x,i)=>i%2===0&&Math.abs(x+1479)<.02))
  assert.equal(paths.length,2)
  for(const line of [...paths.map(f=>f.p),[-1473.6,6774.9,-1479.5,6784.4]]){
    for(let i=2;i<line.length;i+=2){
      const x=line[i-2],z=line[i-1],dx=line[i]-x,dz=line[i+1]-z,len=Math.hypot(dx,dz)
      for(let j=0;j<=100;j++)for(const d of [-.54,0,.54]){
        const u=x+dx*j/100+d*dz/len,v=z+dz*j/100-d*dx/len
        assert.ok(!world.blocked(u,v,.4)&&!map.blocked(u,v,.4))
      }
    }
  }
})

test('Гримау и Винокурова, учебные корпуса и литерные номера 2009 года',async()=>{
  const world=city(),near={x:-2430,z:6750},book=new AddressBook(json('map/addresses.bin'))
  await world.load(near,510)
  for(const [query,id] of [['Гримау 6А',52879920],['Гримау 11А с2',123089672],['Винокурова 4 к2',35680167]] as const){
    const a=book.exact(query,near)!
    const f=world.at(a.x,a.z).find(f=>f.kind===HOUSE&&f.seed===(id&65535)&&f.house?.street===a.street&&f.house.no===a.no)!
    assert.equal(f.house!.flags,a.flags)
    assert.equal(a.flags&(EDUCATION|STUDY),SCHOOL|STUDY)
    assert.equal(a.levels,f.house!.levels)
    const labels=draw(f,world)
    assert.ok(!labels.some(s=>s.includes('ДЕТСКИЙ САД')))
    const target=approach(roads,a)!.target
    assert.ok(!world.blocked(target.x,target.z,.4))
  }
  for(const [old,no] of [['4А','4 к2'],['4Б','4 к3']]){
    const a=book.exact('Винокурова '+no,near)!
    assert.equal(a.no,no)
    assert.deepEqual(book.exact('ул. Винокурова, д. '+old,near),a)
    assert.deepEqual(book.search('Винокурова '+old,near),[a])
  }
  assert.equal(book.exact('Винокурова 4 к3',near)!.flags&EDUCATION,0)
  assert.equal(book.exact('Винокурова 4В',near),undefined)
  const other=new AddressBook([['улица Винокурова',[['4 к2',-2344,6839,0,2,32770,0]]]])
  assert.equal(other.exact('Винокурова 4А',near),undefined)
  assert.equal(other.exact('Винокурова 4 к2',near)!.flags,32770)
})

test('У Гримау, 11А до 2013 года два строения. На месте третьего была площадка',async()=>{
  const world=city(),map=world.forMap(),p={x:-2400,z:6890}
  const book=new AddressBook(json('map/addresses.bin'))
  assert.equal(book.exact('Гримау 11А с3',p),undefined)
  for(const w of [world,map]){
    await w.load(p,230)
    assert.ok(!w.blocked(p.x,p.z,.4))
    assert.ok(!w.at(p.x,p.z).some(f=>f.kind===HOUSE&&f.seed===6177))
    for(const no of ['11А с1','11А с2']){
      const a=book.exact('Гримау '+no,p)!
      assert.ok(w.at(a.x,a.z).some(f=>f.kind===HOUSE&&f.house?.street===a.street&&f.house.no===no))
    }
  }
  const input=bytes('map/distant-infill.bin'),before=new Uint8Array(input)
  const pano=new Panorama(bytes('map/distant-ground.bin'),bytes('map/distant-archive.bin'),input)
  assert.ok(input.every((v,i)=>v===before[i]))
  const group=pano.houses.get(gridKey(-5,13))!,points:number[][]=[]
  for(const b of group)for(let i=0;i<b.length;i+=8)
    points.push([X0+b[i]+256*b[i+1],Z0+b[i+2]+256*b[i+3]])
  assert.ok(!points.some(([x,z])=>x===-2416&&z===6916))
  assert.ok(points.some(([x,z])=>x===-2454&&z===6973))
  const other=Uint8Array.of(144,118,4,155,75,65,16,45)
  assert.equal(academicEastHorizon(other),other)
})
