import assert from 'node:assert/strict'
import test from 'node:test'
import {gridKey} from '../src/math'
import {Batch} from '../src/render/batch'
import {atRailHome,isRailHome,kanatchikovoHome,railHome,railHomeYard} from '../src/render/kanatchikovo-homes'
import type {Address} from '../src/render/plates'
import {clearOfRoads,type Decor} from '../src/render/streets'
import {ground} from '../src/world/relief'
import {CELL} from '../src/world/roads'
import {HOUSE,type Feature} from '../src/world/tiles'
import {city,roads} from './fixture'

test('Дом 7 при станции Канатчиково стоит в контуре карты',async()=>{
  const w=city(),found=new Set<Feature>()
  await w.load(railHome,100)
  for(let x=-6;x<=6;x+=2)for(const f of w.at(railHome.x+x,railHome.z))if(f.kind===HOUSE&&isRailHome(f))found.add(f)
  assert.equal(found.size,1)
  const f=[...found][0],near=new Batch(),far=new Batch(),plates:Address[]=[],door=atRailHome(5,8),base=ground(door.x,door.z)
  assert.equal(f.house?.no,'7')
  assert.ok(kanatchikovoHome(near,f,plates)&&kanatchikovoHome(far,f))
  assert.ok(!kanatchikovoHome(new Batch(),{...f,x:f.x+300}))
  for(const b of [near,far]){
    assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    let top=-Infinity
    for(let i=0;i<b.pos.length;i+=3){
      top=Math.max(top,b.pos[i+1]-base)
      assert.ok(b.pos[i]>f.minX-1.3&&b.pos[i]<f.maxX+1.3&&b.pos[i+2]>f.minZ-1.3&&b.pos[i+2]<f.maxZ+1.3)
    }
    // Самая высокая точка — шатёр башни.
    assert.ok(top>12.4&&top<13,String(top))
  }
  assert.ok(far.size<near.size*.6,far.size+' '+near.size)
  const no=plates.find(p=>p.name.includes('|7|'))!
  const side=(no.x-railHome.x)*Math.sin(railHome.turn)+(no.z-railHome.z)*Math.cos(railHome.turn)
  assert.ok(side>7)
})
test('Ограда дома 7 не выходит на проезд и не делится на стыке ячеек дважды',async()=>{
  await city().load(railHome,100)
  const cells=new Set<number>(),all:Decor['obstacles']=[]
  for(let x=-40;x<=30;x+=4)for(let d=-20;d<=30;d+=4){const p=atRailHome(x,d);cells.add(gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL)))}
  for(const key of cells){
    const decor={plants:[],obstacles:[]} as unknown as Decor,b=new Batch()
    railHomeYard(b,key,{decor,roads})
    assert.ok(b.pos.every(Number.isFinite))
    all.push(...decor.obstacles)
  }
  // 16 секций, две створки, столб и глухие ворота.
  assert.equal(all.length,20)
  assert.equal(new Set(all.map(o=>o.x+','+o.z)).size,20)
  for(const o of all)assert.ok(clearOfRoads(roads,o.x,o.z,.3))
})
