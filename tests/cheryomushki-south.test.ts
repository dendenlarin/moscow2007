import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads} from './fixture.ts'
import {AddressBook} from '../src/world/addresses.ts'
import {cheryomushkiSouth,southSite} from '../src/world/cheryomushki-south.ts'
import {RETAIL} from '../src/world/houses.ts'
import {HOUSE,PATH,type CityData,type Feature} from '../src/world/tiles.ts'
import {Batch,FELT,LIT,PANEL,WINDOWS} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'
import {garden} from '../src/render/yards.ts'

const sites=[
  [29093467,'27 к1',-3895.65,8871.2],
  [29093469,'27 к2',-3768.4,8871.2],
  [29093471,'27 к3',-3828.5,8911.45],
  [29093472,'29 к1',-3776.25,8942],
  [77034914,'27 к4',-3885.45,8925.95]
] as const
const world=city(),map=world.forMap()
before(async()=>{
  for(const w of [world,map])await w.load({x:-3820,z:8924},153)
})
function house(w:CityData,x:number,z:number){
  const f=w.at(x,z).find(o=>o.kind===HOUSE&&Math.hypot(o.x-x,o.z-z)<.06)
  assert.ok(f?.house)
  return f
}

test('Гарибальди. Архивные пятиэтажки и торговое назначение 27 к4 без добавленных входов',()=>{
  const book=new AddressBook(json('map/addresses.bin'))
  for(const [way,no,x,z] of sites){
    const address=book.exact('Гарибальди '+no,{x,z}),shop=no==='27 к4'
    for(const w of [world,map]){
      const f=house(w,x,z)
      assert.equal(southSite(f)?.way,way)
      assert.equal(f.house!.no,no)
      assert.equal(f.house!.levels,address?.levels)
      assert.ok(Math.abs(f.height-(shop?3.8:16.2))<.001)
      assert.equal(!!(f.house!.flags&RETAIL),shop)
      assert.ok(!f.estimatedDoors&&!f.entrances&&!f.house!.entranceCount&&!f.arcade&&w.blocked(x,z))
      assert.ok(!w.at(x,z).some(o=>o.kind===PATH&&o.seed===f.seed))
    }
    const f=house(world,x,z),near=new Batch(),far=new Batch(),plates:Address[]=[]
    const d:Decor={props:[],plants:[],walks:[],cars:[],obstacles:[]}
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    garden(near,d,roads,world,f)
    assert.deepEqual(near.pos,far.pos)
    assert.ok(near.tile.includes(shop?PANEL:WINDOWS)&&near.tile.includes(FELT)&&!near.tile.includes(LIT))
    assert.ok(near.index.length>0&&near.index.length/3<=96&&near.pos.every(Number.isFinite))
    assert.ok(!plates.length&&!Object.values(d).flat().length)
  }
  assert.equal(southSite(house(world,-3942.25,8836.6)),undefined)
  assert.equal(southSite(house(world,-4011.6,8843.5)),undefined)
})

test('Одинаковый seed не заменяет проверку номера, положения, углов и новых дверей',()=>{
  const f={...house(world,-3895.65,8871.2),estimatedDoors:undefined},p=f.p.slice()
  p[7]+=.3
  for(const other of [{...f,x:f.x+1},{...f,p},{...f,seed:f.seed+1},
    {...f,house:{...f.house!,no:'27 к3'}},{...f,entrances:[2,89]}]){
    const archive:Feature[]=[],paths:Feature[]=[]
    archive[33]=other
    cheryomushkiSouth([archive,[],[],paths])
    assert.equal(southSite(other),undefined)
    assert.equal(other.estimatedDoors,undefined)
    assert.equal(paths.length,0)
  }
})
