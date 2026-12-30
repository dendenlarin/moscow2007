import assert from 'node:assert/strict'
import {test} from 'node:test'
import {city,json,roads} from './fixture.ts'
import {ground} from '../src/world/relief.ts'
import {AddressBook} from '../src/world/addresses.ts'
import {decodeFeature,HOUSE} from '../src/world/tiles.ts'
import {isMoskvaStore,moskvaStoreProfile} from '../src/world/moskva-store.ts'
import {Batch,CURTAIN,SHOPS} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {moskvaStore} from '../src/render/moskva-store.ts'
import type {Address} from '../src/render/plates.ts'

test('Ленинский, 54. Семь этажей универмага и два витража на одном контуре 2009 года',async()=>{
  const world=city(),x=-3743.2,z=5806.85
  const entry=new AddressBook(json('map/addresses.bin')).exact('Ленинский проспект 54',{x,z})!
  assert.deepEqual([entry.levels,entry.year,entry.height],[7,1963,0])
  const p=decodeFeature(json('map/archive/-2_2.bin')[24],-4096,4096).p
  for(const w of [world,world.forMap()]){
    await w.load({x,z},90)
    const f=w.at(x,z).find(o=>o.kind===HOUSE&&Math.hypot(o.x-x,o.z-z)<.1)
    assert.ok(f&&f.house&&isMoskvaStore(f))
    assert.deepEqual(f.p,p)
    assert.deepEqual([f.house.levels,f.house.year,f.height],[7,1963,27.5])
    const ring=f.p.slice(),empty=new Batch()
    ring[2]+=.2
    for(const other of [{...f,entrances:[3,100]},{...f,p:ring},{...f,x:x+2},{...f,seed:f.seed+1},
      {...f,house:{...f.house,no:'54 к1'}},{...f,house:{...f.house,street:'улица Губкина'}}]){
      assert.equal(moskvaStore(empty,other),false)
      const copy={...other,house:{...f.house,...other.house,year:0,levels:9}}
      moskvaStoreProfile(copy)
      assert.equal(copy.house.levels,9)
    }
    assert.equal(empty.size,0)
    if(w!==world)continue
    const near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,w)
    farBuilding(far,f,w)
    assert.equal(plates.filter(a=>a.name.includes('|УНИВЕРМАГ|')).length,2)
    assert.equal(plates.filter(a=>a.name.includes('|54|')).length,1)
    const heights:number[]=[]
    for(const b of [near,far]){
      assert.ok(b.pos.every(Number.isFinite)&&b.uv.every(Number.isFinite))
      assert.ok(!b.tile.includes(SHOPS))
      const panes:number[]=[]
      let clearance=Infinity
      for(let i=0;i<b.index.length;i+=3){
        const j=b.index[i],u=b.index[i+1],v=b.index[i+2]
        if(b.tile[j]===CURTAIN&&b.uv[u*2+1]===b.uv[j*2+1]&&b.uv[v*2+1]-b.uv[j*2+1]===4){
          panes.push(b.uv[u*2]-b.uv[j*2])
        }
        const [px,y,pz]=b.pos.slice(3*j,3*j+3)
        if(b.normal[j*3+1]<-.99&&y-ground(x,z)<4)clearance=Math.min(clearance,y-ground(px,pz))
      }
      assert.ok(clearance>2.25&&clearance<3.6)
      assert.deepEqual(panes,[40,72])
      assert.ok(b.index.length/3<=(b===near?1150:280))
      heights.push(Math.max(...b.pos.filter((_,k)=>k%3===1))-ground(x,z))
    }
    assert.ok(heights[0]>31&&Math.abs(heights[1]-heights[0])<.05)
  }
})
