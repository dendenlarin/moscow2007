import {test} from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads} from './fixture.ts'
import {gridKey} from '../src/math.ts'
import {AddressBook} from '../src/world/addresses.ts'
import {southSite} from '../src/world/cheryomushki-south.ts'
import {RETAIL} from '../src/world/houses.ts'
import {HOUSE,PATH,PITCH,type Feature} from '../src/world/tiles.ts'
import {Batch,BRICK,FELT,GLASS,LIT,WINDOWS} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'
import {garden,playground} from '../src/render/yards.ts'

const sites=[
  [29093470,'29 к2',-3649.2,8943.8,16.2],
  [29093473,'29 к3',-3708.65,8981.75,16.2],
  [29093474,'31 к1',-3654.65,9013.75,16.2],
  [29093475,'31 к2',-3589.55,9055.65,16.2],
  [48416112,'29 к4',-3762.55,8995.15,3.9],
  [76830533,'31 с1',-3638.35,9065.15,7.6]
] as const

test('Гарибальди. Два этажа 31 с1 по БТИ. Нет витринных машин, вывесок и новых троп',async()=>{
  const book=new AddressBook(json('map/addresses.bin')),world=city(),map=world.forMap()
  const local:Feature[]=[],d:Decor={props:[],plants:[],walks:[],cars:[],obstacles:[]}
  for(const w of [world,map])await w.load({x:-3730,z:8990},222)
  for(let i=-31;i<=-28;i++)for(let j=68;j<=71;j++)local.push(...world.owned(gridKey(i,j)))
  assert.ok(!local.some(o=>o.kind===PATH&&sites.some(([way])=>o.seed===(way&65535))))
  for(const [way,no,x,z,height] of sites){
    const addr=book.exact('Гарибальди '+no,{x,z})
    for(const w of [world,map]){
      const f=w.at(x,z).find(o=>o.kind===HOUSE&&Math.hypot(x-o.x,z-o.z)<.06)
      assert.ok(f?.house&&w.blocked(x,z))
      assert.equal(southSite(f)?.way,way)
      assert.equal(f.house.no,no)
      assert.equal(f.house.levels,addr?.levels)
      if(no==='31 с1')assert.equal(f.house.levels,2)
      assert.ok(Math.abs(f.height-height)<.001)
      assert.equal(!!(f.house.flags&RETAIL),height<10)
      assert.ok(!f.estimatedDoors&&!f.entrances&&!f.house.entranceCount&&!f.arcade)
      if(w===map)continue
      const near=new Batch(),far=new Batch(),labels:Address[]=[]
      building(near,f,roads,labels,w)
      farBuilding(far,f,w)
      garden(near,d,roads,w,f)
      assert.deepEqual(near.pos,far.pos)
      assert.ok(near.index.length>0&&near.index.length/3<=96&&near.pos.every(Number.isFinite))
      assert.ok(near.tile.includes(no==='31 с1'?GLASS:no==='29 к4'?BRICK:WINDOWS))
      assert.ok(near.tile.includes(FELT)&&!near.tile.includes(LIT)&&!labels.length)
      if(no==='31 с1'){
        const ys=new Set(near.tile.flatMap((t,i)=>t===GLASS?[near.pos[3*i+1].toFixed(2)]:[]))
        assert.equal(ys.size,4)
      }
    }
  }
  for(const f of local)if(f.kind===PITCH&&[27752,27753].includes(f.seed))
    playground(new Batch(),d,roads,world,f)
  assert.deepEqual(Object.values(d).flat(),[])
})
