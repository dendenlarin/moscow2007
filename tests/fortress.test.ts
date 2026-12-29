import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3} from 'three'
import {fixture,roads,city} from './fixture'
import {idle} from '../src/game/physics'
import {bastions,bridgeHead,byTower,spanAxis,wallLength,wallSeed,curtain,riverGates,resurrection} from '../src/world/fortress'
import {ground,gardenDeck} from '../src/world/relief'
import {drivable} from '../src/world/roads'
import {HOUSE,WALL} from '../src/world/tiles'
import {fortress} from '../src/models/sights/fortress'
import {sights} from '../src/models/sights'
import {distance} from '../src/math'
import {TOWER} from '../src/world/houses'
import plans from '../src/models/sights/cathedral-plans.json'

const centre={x:-120,z:-210}

test('Прясла Кремля следуют архивной оси. Три угловые башни, пять звёзд и 20 башен без дублей',async()=>{
  assert.equal(new Set(sights.map(s=>s.id)).size,sights.length)
  assert.ok(wallLength>2235&&wallLength<2236)
  assert.equal(bastions.length,20)
  assert.deepEqual(bastions.filter(v=>v.star).map(v=>v.id),['water','pine','trinity','nikolskaya','spasskaya'])
  const w=city()
  await w.load(centre)
  for(const v of bastions){
    const s=fortress.find(s=>s.id===v.id)!
    const box=new Box3().setFromObject(s.build())
    assert.ok(Math.abs(box.max.y-v.height-(v.id==='royal'?10.63:0))<.24,v.id+' '+box.max.y)
    assert.ok(!w.at(v.x,v.z).find(f=>f.seed===wallSeed&&f.kind===WALL))
    if(!v.arch)assert.ok(w.has(v.x,v.z,HOUSE),v.id)
  }
  for(const segment of curtain){
    assert.ok(w.blocked(segment.x,segment.z))
    for(const p of segment.points)assert.ok(!roads.nearest(p,5,drivable))
  }
})

test('Через ворота и Троицкий мост можно пройти и проехать без удара и скачков высоты',async()=>{
  const {world,hero}=fixture()
  await world.load(centre)
  const p=hero.motion
  for(const gate of [byTower.trinity,byTower.spasskaya,byTower.nikolskaya,riverGates,resurrection]){
    const len=gate===byTower.trinity?135:gate===resurrection?15:gate===riverGates?13:24
    for(const off of gate===resurrection?[-6,6]:[0]){
      const h=gate.rotation,u=Math.sin(h),v=Math.cos(h),x=gate.x+v*off,z=gate.z-u*off
      for(const walk of [true,false]){
        hero.walking=walk
        p.snap({x:x+u*len,z:z+v*len,heading:-h})
        let d=0,peak=p.y
        for(let i=0;i<5550&&d<Math.min(len,18);i++){
          const prev=p.y
          hero.update(1/120,{...idle,gas:1},-h,0,{parked:[],obstacles:[]},[])
          assert.ok(Math.abs(prev-p.y)<.13)
          assert.equal(p.lastImpact,0,JSON.stringify([gate,walk,d]))
          d=-(p.x-x)*u-(p.z-z)*v
          peak=Math.max(peak,p.y)
        }
        assert.ok(d>=Math.min(len,18))
        if(gate===byTower.trinity)assert.ok(peak>4.7&&peak<5.4)
      }
    }
  }
})

test('Нижняя аллея не переносит на мост. Устои задерживают машину, а под сводом есть просвет',async()=>{
  const {world,hero}=fixture()
  await world.load(centre)
  const p=hero.motion,u=spanAxis.x,v=spanAxis.z
  for(const s of [57,51]){
    const x=bridgeHead.x+u*s,z=bridgeHead.z+v*s
    assert.ok(gardenDeck(s)-ground(x,z)>4.4)
    const heading=Math.atan2(v,u)
    p.snap({x:x-v*11,z:z+u*11,heading})
    let impact=false
    for(let i=0;i<450&&distance(p,{x,z})<14;i++){
      hero.update(1/120,{...idle,gas:1},heading,0,{parked:[],obstacles:[]},[])
      assert.equal(p.y,.09)
      if(p.lastImpact>2){impact=true;break}
    }
    assert.equal(impact,s===51)
    if(!impact)assert.ok((p.x-x)*v-(p.z-z)*u>10)
  }
})

test('Вместо совмещённых домов работают отдельные контуры, включая два двора 14-го корпуса',async()=>{
  const w=city()
  await w.load(centre)
  assert.equal(plans.fourteen.holes.length,2)
  assert.equal(plans.senate.holes.length,3)
  for(const [id,plan] of Object.entries(plans)){
    const [x,z]=plan.p[0]
    const b=w.at(x,z).find(f=>f.kind===HOUSE&&f.seed===Math.abs(plan.ref)%65536)
    assert.ok(b?.house&&b.house.flags&TOWER,id)
    assert.equal(b.p.length,plan.p.length*2)
    assert.equal(b.holes?.length??0,plan.holes.length)
    assert.equal(b.height,plan.height)
  }
})
