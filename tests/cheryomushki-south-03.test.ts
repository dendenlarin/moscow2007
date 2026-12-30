import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import {bytes,city,json,roads} from './fixture.ts'
import {gridKey,inside} from '../src/math.ts'
import {AddressBook} from '../src/world/addresses.ts'
import {novoHeight,novoQuarter,novoSite} from '../src/world/cheryomushki-south-03.ts'
import {Panorama,X0,Z0} from '../src/world/panorama.ts'
import {NURSERY,SCHOOL,STUDY} from '../src/world/houses.ts'
import {HOUSE,PATH,type Feature} from '../src/world/tiles.ts'
import {Batch,FELT,LIT,PANE,PANEL,SASH} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'
import {garden} from '../src/render/yards.ts'

const sites=[
  [45739429,'58',-3558.35,9091.2,5,20.8],
  [45739430,'56 к2',-3529.25,8979,5,18.9],
  [82785034,'56 к3',-3668.2,8862,2,7.5],
  [48414264,'52 к1',-3531.1,8822.85,2,7]
] as const
const world=city(),map=world.forMap(),local:Feature[]=[]
test('Новочерёмушкинская. Силуэты школы, дирекции и углового здания на горизонте',()=>{
  const far=new Panorama(bytes('map/distant-ground.bin'),bytes('map/distant-archive.bin'),bytes('map/distant-infill.bin'))
  const changed=[]
  for(const i of [-8,-7])for(const rows of far.houses.get(gridKey(i,17))!){
    for(let k=0;k<rows.length;k+=8){
      const x=X0+rows[k]+256*rows[k+1],z=Z0+rows[k+2]+256*rows[k+3],h=rows[k+6]
      const next=novoHeight(x,z,rows[k+4],rows[k+5],h,rows[k+7])
      if(h!==next)changed.push([x,z,next])
    }
  }
  assert.deepEqual(changed.sort((a,b)=>a[0]-b[0]),[[-3669,8860,7.5],[-3557,9085,20.8],[-3529,8979,18.9]])
})
before(async()=>{
  for(const w of [world,map])await w.load({x:-3585,z:8970},192)
  for(let i=-30;i<=-27;i++)for(let j=68;j<=71;j++)local.push(...world.owned(gridKey(i,j)))
})

test('Новочерёмушкинская. Школа, сад, дирекция и два адреса одного углового здания',()=>{
  const rows=json('map/addresses.bin'),book=new AddressBook(rows)
  for(const [way,no,x,z,levels,height] of sites){
    const address=book.exact('Новочерёмушкинская '+no,{x,z})
    assert.ok(address&&address.flags&STUDY)
    assert.equal(address.levels,levels)
    assert.ok(Math.abs(address.height-height)<.001)
    for(const w of [world,map]){
      const f=w.at(x,z).find(o=>o.kind===HOUSE&&Math.hypot(x-o.x,z-o.z)<.06)
      assert.ok(f?.house)
      assert.equal(novoSite(f)?.way,way)
      assert.equal(f.house.no,no)
      assert.equal(f.height,height)
      assert.equal(f.house.levels,levels)
      assert.equal(f.house.flags,address.flags)
      assert.equal(f.house.flags&(SCHOOL|NURSERY),no==='52 к1'?NURSERY:no==='56 к2'?SCHOOL:0)
      assert.equal(f.estimatedDoors,undefined)
      if(no==='58'){
        const wing=book.exact('Новочерёмушкинская 58 к1',{x,z})
        assert.ok(wing&&inside(wing.x,wing.z,f.p)&&w.blocked(wing.x,wing.z))
        assert.equal(wing.x,address.x)
        assert.equal(wing.z,address.z)
        assert.equal(address.year,0)
      }
      if(w===map)continue
      const near=new Batch(),far=new Batch(),labels:Address[]=[]
      building(near,f,roads,labels,w)
      farBuilding(far,f,w)
      const roof=(b:Batch)=>b.tile.flatMap((t,i)=>t===FELT?b.pos.slice(3*i,3*i+3):[])
      assert.ok(near.pos.every(Number.isFinite)&&far.pos.every(Number.isFinite)&&roof(near).length>0)
      assert.deepEqual(roof(near),roof(far))
      assert.ok(near.index.length/3<=220&&far.index.length/3<=220)
      assert.ok(near.level===null&&far.level===null)
      assert.equal(labels.length,0)
      assert.ok(!near.tile.includes(LIT))
      assert.ok(near.tile.includes(no==='52 к1'?SASH:no==='56 к2'?PANE:PANEL))
      assert.ok(!f.entrances&&!f.house.entranceCount&&!f.arcade)
    }
  }
})

test('Новые сведения, другой корпус или несовпадающий угол защищают исходную запись',()=>{
  const f=local.find(o=>o.kind===HOUSE&&o.house?.no==='56 к2'&&novoSite(o))!
  const raw={...f,height:27.2,estimatedDoors:undefined,house:{...f.house!,year:0,levels:0,flags:16}}
  const p=f.p.slice()
  p[7]+=.3
  for(const other of [{...raw,p},{...raw,house:{...raw.house,no:'56 к3'}},{...raw,entrances:[3,221]}]){
    const archive:Feature[]=[],paths:Feature[]=[]
    archive[95]=other
    novoQuarter([archive,[],[],paths])
    assert.equal(novoSite(other),undefined)
    assert.equal(paths.length,0)
    assert.equal(other.height,27.2)
  }
})

test('Контур 45739431 не получает адреса, добавленных дорожек и дворового декора нет',()=>{
  const unknown=local.find(o=>o.kind===HOUSE&&o.seed===(45739431&65535)&&
    Math.hypot(o.x+3482.35,o.z-9022.55)<.06)
  assert.ok(unknown&&!novoSite(unknown)&&!unknown.house)
  assert.ok(!local.some(o=>o.kind===PATH&&sites.some(([way])=>o.seed===(way&65535))))
  const d:Decor={props:[],plants:[],walks:[],cars:[],obstacles:[]},b=new Batch()
  for(const f of local)if(novoSite(f))garden(b,d,roads,world,f)
  assert.deepEqual(Object.values(d).flat(),[])
  assert.equal(b.size,0)
})
