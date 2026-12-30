import test from 'node:test'
import assert from 'node:assert/strict'
import {bytes,city,json,roads} from './fixture'
import {gridKey} from '../src/math'
import {AddressBook,approach} from '../src/world/addresses'
import {southeastHorizon,southeastHouses} from '../src/world/academic-southeast'
import {HAS_HEIGHT,inFeature} from '../src/world/houses'
import {decodeFeature,HOUSE} from '../src/world/tiles'
import {Panorama,X0,Z0} from '../src/world/panorama'
import {Batch,BRICK_WINDOWS} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import {distantMesh} from '../src/render/panorama'

const k='улица Кржижановского',b='Большая Черёмушкинская улица'
const near={x:-2480,z:7880}

test('Академический. Три пятиэтажки и дом 26 у трамвайного кольца на карте и в игре',async()=>{
  const w=city(),book=new AddressBook(json('map/addresses.bin'))
  for(const world of [w,w.forMap()]){
    await world.load(near,650)
    for(const [street,no,x,z,seed,levels,height] of [
      [k,'23 к2',-2614,7999,40736,5,16.2],
      [b,'40 к2',-2455,7994,38663,5,18.5],
      [b,'40 к3',-2501,7981,38813,5,18.5],
      [b,'26',-2090,7744,52043,2,6.8]
    ] as const){
      const sites=world.at(x,z).filter(f=>f.kind===HOUSE&&inFeature(f,x,z))
      assert.equal(sites.length,1,no)
      const f=sites[0],h=f.house,a=book.exact(street+' '+no,near)
      assert.ok(h&&a)
      assert.deepEqual([f.seed,h.street,h.no,h.levels],[seed,street,no,levels])
      assert.ok(Math.abs(f.height-height)<.01)
      assert.deepEqual([a.x,a.z,a.levels,a.flags,a.height],[x,z,levels,h.flags,0])
      assert.equal(h.flags&HAS_HEIGHT,0)
      if(no==='26')assert.deepEqual([h.year,a.year,h.material,f.planOnly],[0,0,1,true])
      const target=approach(roads,a)?.target
      assert.ok(target&&!world.blocked(target.x,target.z,.9))
      assert.ok(world.blocked(x,z,.1))
      if(world===w)for(const close of [true,false]){
        const batch=new Batch()
        if(close)building(batch,f,roads,[],world)
        else farBuilding(batch,f,world)
        assert.ok(batch.size>0&&batch.pos.every(Number.isFinite)&&batch.index.every(i=>i<batch.size))
        if(no==='26')assert.ok(batch.tile.includes(BRICK_WINDOWS)&&batch.size<120)
      }
    }
    for(const [x,z] of [[-2845,8037],[-2804,8044],[-2824,8044],[-2822,8022],[-2800,8024],[-2459,7840]]){
      assert.ok(!world.has(x,z,HOUSE)&&!world.blocked(x,z,.1))
    }
  }
  for(const [street,no] of [[k,'22B c1'],[k,'22B c2'],[k,'22 c3'],[b,'36А']])
    assert.equal(book.exact(street+' '+no,near),undefined)
  for(const [street,no,year] of [[k,'22 с1',1986],[k,'22 с2',1979],[b,'26 к1',1963]] as const)
    assert.equal(book.exact(street+' '+no,near)?.year,year)
  assert.equal(roads.courts?.address({x:-2458,z:7841}),null)
})

test('Академический. Силуэты в двух квадратах, без старых копий и изменения входного буфера',()=>{
  const infill=bytes('map/distant-infill.bin'),original=Uint8Array.from(infill)
  const p=new Panorama(bytes('map/distant-ground.bin'),bytes('map/distant-archive.bin'),infill)
  assert.ok(infill.equals(original))
  const rows:number[][]=[]
  let count=0
  for(const bins of p.houses.values())for(const bin of bins)count+=bin.length/8
  assert.equal(count,p.count)
  for(const key of [gridKey(-6,15),gridKey(-5,15)]){
    for(const a of p.houses.get(key)!)for(let i=0;i<a.length;i+=8)
      rows.push([X0+a[i]+256*a[i+1],Z0+a[i+2]+256*a[i+3],a[i+6]])
    const mesh=distantMesh(p,key)
    assert.ok(mesh.getAttribute('position').array.every(Number.isFinite))
    mesh.dispose()
  }
  for(const [x,z,h] of [[-2614,7999,16],[-2455,7994,19],[-2502,7982,19],[-2090,7744,7],
    [-2845,8037,0],[-2804,8042,0],[-2462,7841,0]])
    assert.deepEqual(rows.filter(([u,v])=>x===u&&z===v).map(r=>r[2]),h?[h]:[])
  const chunk=p.houses.get(gridKey(-5,15))!.at(-1)!
  assert.deepEqual(southeastHorizon(chunk),Uint8Array.from(chunk))
})

test('Академический. Номер записи и совпадение seed не восстанавливают чужую постройку',()=>{
  const row=json('map/infill/-2_3.bin')[284]
  const f=decodeFeature(row,-4096,6144)
  f.kind=-1
  f.p[0]+=1
  const layer=[]
  layer[284]=f
  southeastHouses([[],layer,[]])
  assert.equal(f.kind,-1)
  const existing=decodeFeature(row,-4096,6144)
  existing.house={street:b,no:'26',year:0,levels:2,flags:1,material:1,roof:0,walls:0,cover:0}
  f.p[0]-=1
  southeastHouses([[],layer,[existing]])
  assert.equal(f.kind,-1)
})
