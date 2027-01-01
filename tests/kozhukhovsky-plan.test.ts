import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads} from './fixture.ts'
import {AddressBook,approach} from '../src/world/addresses.ts'
import {LATER,NURSERY,SCHOOL} from '../src/world/houses.ts'
import {decodeFeature,HOUSE} from '../src/world/tiles.ts'
import {kozhukhovskyPlan} from '../src/world/kozhukhovsky-plan.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {Batch} from '../src/render/batch.ts'

test('Южнее Велозаводской. Две школы и детский сад на плане июля 2009',async()=>{
  const w=city(),p={x:2700,z:4700}
  const book=new AddressBook(json('map/addresses.bin'))
  for(const world of [w,w.forMap()]){
    await world.load(p,300)
    for(const [seed,x,z,no,flags,height] of [
      [32372,2706.1,4727.5,'15',SCHOOL|LATER,28.1],
      [32379,2766.9,4672.65,'17',SCHOOL,28.1],
      [32383,2600.7,4692.6,'5',NURSERY,29]
    ] as const){
      const sites=world.at(x,z).filter(f=>f.kind===HOUSE&&f.seed===seed)
      assert.equal(sites.length,1)
      const f=sites[0],h=f.house
      assert.ok(h)
      assert.deepEqual([h.flags,h.no,h.levels,h.year],[flags,no,0,0])
      assert.equal(h.street,no!=='5'?'1-й Кожуховский проезд':'')
      assert.ok(Math.abs(f.height-height)<.01&&world.blocked(x,z,.31))
      if(world===w)for(const close of [true,false]){
        const b=new Batch()
        if(close)building(b,f,roads,[],w)
        else farBuilding(b,f,w)
        assert.ok(b.size>0&&b.pos.every(Number.isFinite)&&b.index.every(n=>n<b.size))
      }
    }
  }
  const a=book.exact('1-й Кожуховский проезд 15',p)
  assert.ok(a&&a.flags===(SCHOOL|LATER))
  const b=book.exact('1-й Кожуховский проезд 17',p)
  assert.ok(b&&b.flags===SCHOOL&&w.blocked(b.x,b.z))
  const target=approach(roads,a)?.target
  assert.ok(target&&target.id===118808&&!w.blocked(target.x,target.z,.85))
})

test('Одинаковые короткие ключи в другом месте не меняют назначение',()=>{
  const f=decodeFeature([HOUSE,2,281,32379,0,0,10,0,10,10,0,10,-10,0,-10,0,0,-10,0,-10],2048,4096)
  const archive=[]
  archive[68]=f
  kozhukhovskyPlan(archive)
  assert.equal(f.house,undefined)
})
