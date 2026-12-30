import {test} from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {ground} from '../src/world/relief.ts'
import {HOUSE,PATH,laneWidth} from '../src/world/tiles.ts'
import {BARE_BRICK,BRICK_WINDOWS,Batch,FELT,GRAIN,LIT,LOGGIA,OFFICE,PLAIN} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {garibaldi36} from '../src/render/cheryomushki-south-05.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'
import {garden} from '../src/render/yards.ts'

test('Гарибальди 36. Архивное пятно, восемь ярусов, кирпичный фасад и свободный проезд',async()=>{
  const world=city(),center={x:-3785.2,z:9061.5}
  for(const w of [world,world.forMap()]){
    await w.load(center,256)
    const f=w.at(center.x,center.z).find(o=>o.kind===HOUSE&&Math.hypot(o.x-center.x,o.z-center.z)<.06)
    assert.ok(f?.house&&f.volumes&&garibaldi36(f))
    assert.equal(f.house.no,'36')
    assert.deepEqual(f.volumes.map(v=>Math.round(v.top*10)),[237,296,326,355,326,414,414,444])
    const lane=w.at(-3798.5,9055.5).find(o=>o.kind===PATH&&o.seed===50384&&o.style===2)
    assert.ok(lane)
    const [x0,z0,x1,z1]=lane.p
    for(let i=0;i<=40;i++){
      const x=x0+(x1-x0)*i/40,z=z0+(z1-z0)*i/40
      assert.ok(w.onPath(x,z,0,true)&&!w.blocked(x,z,laneWidth(lane)/2))
    }
    const p=f.p.slice()
    p[6]+=.2
    for(const other of [{...f,p},{...f,seed:f.seed+1},{...f,x:f.x+1},
      {...f,volumes:f.volumes.slice(1)},{...f,entrances:[2,12]},
      {...f,house:{...f.house,no:'36А'}},{...f,house:{...f.house,street:'Профсоюзная улица'}}])
      assert.ok(!garibaldi36(other))
    if(w!==world)continue
    const plates:Address[]=[],near=new Batch(),far=new Batch()
    const d:Decor={props:[],plants:[],walks:[],cars:[],obstacles:[]}
    building(near,f,roads,plates,w)
    farBuilding(far,f,w)
    garden(near,d,roads,w,f)
    assert.ok(!plates.length&&!Object.values(d).flat().length&&!f.estimatedDoors&&!f.entrances)
    const roof=(b:Batch)=>b.tile.flatMap((t,i)=>t===FELT?b.pos.slice(3*i,3*i+3):[])
    assert.deepEqual(roof(near),roof(far))
    const y=ground(f.x,f.z)
    assert.equal(roof(near).length,3*f.volumes.reduce((n,v)=>n+v.p.length/2,0))
    for(const b of [near,far]){
      assert.equal(b.level,null)
      assert.ok(b.tile.includes(BRICK_WINDOWS)&&b.pos.every(Number.isFinite))
      assert.ok(!b.tile.includes(LIT)&&b.tile.every(t=>[FELT,GRAIN,BARE_BRICK,BRICK_WINDOWS,LOGGIA,OFFICE,PLAIN].includes(t)))
      const stacks=b.tile.flatMap((t,i)=>t===LOGGIA&&b.tile[i-1]!==LOGGIA?[i]:[])
      assert.deepEqual(stacks.map(i=>b.uv[2*i+5]-b.uv[2*i+1]).sort((a,b)=>a-b),[6,6,6,6,6,9,10,12,13])
      assert.equal(b.tile.filter(t=>t===OFFICE).length,b===near?16:0)
      for(let i=0;i<b.tile.length;i++)if(b.tile[i]===BRICK_WINDOWS)
        assert.ok(b.pos[3*i+1]>ground(b.pos[3*i],b.pos[3*i+2]))
      assert.ok(Math.abs(Math.max(...b.pos.filter((_,k)=>k%3===1))-y-44.4)<.001)
    }
    assert.ok(far.index.length<near.index.length&&near.index.length/3<=1280&&far.index.length/3<=500)
  }
})
