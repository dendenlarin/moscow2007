import test from 'node:test'
import assert from 'node:assert/strict'
import {facadeView} from '../src/render/facade-view.ts'
import {city,places,roads} from './fixture.ts'
import {distance,gridKey,inside,segmentDistance2,type Vec} from '../src/math.ts'
import {shapes} from '../src/models/cars/spec.ts'
import {Batch,CURTAIN,SHOPS,SLABS} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {profSquare} from '../src/render/prof-square.ts'
import {busLines} from '../src/world/bus-lines.ts'
import {createMetro,metroPoint} from '../src/world/metro.ts'
import {isInion,profSquareBases} from '../src/world/prof-square.ts'
import {ground} from '../src/world/relief.ts'
import {CELL} from '../src/world/roads.ts'
import {HOUSE,STOP} from '../src/world/tiles.ts'

const center={x:-3534.05,z:8223.05}

test('ИНИОН, 51/21. Обе детализации используют архивный корпус и единственную боковую дверь',async()=>{
  const world=city()
  await world.load(center,200)
  const spot=places.inion,shot=facadeView(world,spot.target,spot.view!)
  assert.ok(shot&&!world.blocked(shot.cx,shot.cz,.45))
  assert.ok(shot.y-ground(shot.cx,shot.cz)>2&&Math.hypot(shot.x-shot.cx,shot.z-shot.cz)<75)
  const f=world.at(center.x,center.z).find(f=>f.kind===HOUSE&&isInion(f))
  assert.ok(f?.house)
  assert.equal(f.house.year,1974)
  assert.deepEqual(f.entrances,[1,518])
  const wrong=new Batch()
  for(const other of [{...f,seed:63798},{...f,x:f.x+5},{...f,house:{...f.house,no:'49'}},
    {...f,house:{...f.house,street:'Профсоюзная улица'}}])assert.equal(profSquare(wrong,other,[]),false)
  assert.equal(wrong.size,0)
  const near=new Batch(),far=new Batch(),labels:Address[]=[]
  building(near,f,roads,labels,world)
  farBuilding(far,f,world)
  for(const b of [near,far]){
    assert.equal(b.level,null)
    assert.ok(b.tile.includes(CURTAIN)&&!b.tile.includes(SHOPS))
    assert.ok(b.pos.every(Number.isFinite)&&b.uv.every(Number.isFinite))
    assert.ok(b.index.every(i=>i>=0&&i<b.size))
    const top=Math.max(...b.pos.filter((_,i)=>i%3===1))-ground(f.x,f.z)
    assert.ok(top>15&&top<17)
  }
  assert.ok(near.index.length/3<8800&&far.index.length/3<230)
  assert.ok(far.index.length*25<near.index.length)
  assert.equal(labels.filter(p=>p.name.includes('АКАДЕМИЯ НАУК')).length,1)
  const doors=labels.filter(p=>p.name.includes('ИНИОН РАН'))
  assert.equal(doors.length,1)
  const [door]=doors
  assert.ok(distance(door,{x:-3575.11,z:8209.94})<.45)
  assert.ok(Math.abs(door.y-ground(door.x,door.z)-2.94)<.15)
  assert.equal(labels.filter(p=>p.name.endsWith('|51/21')).length,1)
})

// Проверяем именно новые контуры, включая отрезки между углами чаши.
function clearance({x,z}:Vec){
  let d=Infinity
  for(const {p} of profSquareBases){
    if(inside(x,z,p))return 0
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)
      d=Math.min(d,segmentDistance2(x,z,p[j],p[j+1],p[i],p[i+1]))
  }
  return Math.sqrt(d)
}

test('Мост закрыт, два подхода к читательской двери свободны. Выходы и марши метро не задеты',async()=>{
  const w=city()
  await w.load(center,410)
  assert.ok(w.blocked(-3530,8175)) // верхняя площадка моста
  assert.ok(w.blocked(-3494.6,8155.9)) // чаша
  const b=new Batch(),paving:number[][]=[]
  const home=w.at(center.x,center.z).find(isInion)!
  building(b,home,roads,[],w)
  // Отделяем мощение на земле от настила моста и ступеней.
  for(let i=0;i<b.index.length;i+=3){
    if(b.tile[b.index[i]]!==SLABS)continue
    const tri=b.index.slice(i,i+3).map(k=>b.pos.slice(3*k,3*k+3))
    if(tri.every(([x,y,z])=>Math.abs(y-ground(x,z))<.035))paving.push(tri.flatMap(([x,,z])=>[x,z]))
  }
  const station=createMetro().stations.find(s=>s.id==='profsoyuznaya')!
  assert.deepEqual(station.entrances.map(e=>e.seed).sort((a,b)=>a-b),[17105,17147,18073,18216,55206,55218])
  for(const e of station.entrances){
    assert.ok(clearance(e)>60&&clearance(e.outside)>60)
    assert.equal(w.blocked(e.outside.x,e.outside.z,.42),false)
  }
  for(const {a,b,half,zone} of station.rooms){
    if(zone!=='stairs')continue
    for(const p of [a,b])for(const x of [-half,half])assert.ok(clearance(metroPoint(station,p.x+x,p.z))>55)
  }
  const exit=station.entrances.find(e=>e.seed===18073)!.outside
  const fork={x:-3588,z:8202.2},door={x:-3576,z:8209.4}
  const routes=[[exit,{x:-3631.64,z:8132.27},fork,door],
    [{x:-3547.8,z:8089},{x:-3587.9,z:8155.9},fork,door]]
  for(const path of routes)for(let k=1;k<path.length;k++){
    const a=path[k-1],b=path[k],n=Math.ceil(distance(a,b)*2)
    for(let i=0;i<=n;i++){
      const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n
      assert.ok(!w.blocked(x,z,.5)&&clearance({x,z})>10)
      if(a!==exit&&i>0&&i<n)assert.ok(paving.some(p=>inside(x,z,p)),`Разрыв мощения ${x}, ${z}`)
    }
  }
})

test('Ближайшие навесы, обе остановки 196-го и все три двери остаются свободны',async()=>{
  const w=city()
  await w.load(center,410)
  const stops=new Set<number>()
  for(const [seed,x,z] of [[2621,-3513.5,7845],[54950,-3475.3,7876.4],[2622,-3526.1,8099.3],[36768,-3485.1,8123.2]]){
    const cell=gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
    const stop=w.owned(cell).find(f=>f.kind===STOP&&f.seed===seed&&distance(f,{x,z})<.2)
    assert.ok(stop&&clearance(stop)>14&&!w.blocked(stop.x,stop.z,.42))
    stops.add(stop.seed)
  }
  assert.equal(stops.size,4)
  const line=busLines(roads).find(l=>l.route==='196')!
  const platforms=line.stops.filter(s=>s.name==='Метро «Профсоюзная»')
  assert.equal(platforms.length,2)
  for(const {s} of platforms){
    const p=line.at(s),sn=Math.sin(p.heading),cs=Math.cos(p.heading)
    for(const d of [4.551,.332,-4.449]){
      const along=d*Math.cos(p.pitch),side=shapes.bus.body/2+1
      const x=p.x+along*sn+side*cs,z=p.z-along*cs+side*sn
      assert.ok(clearance({x,z})>230&&!w.blocked(x,z,.42))
    }
  }
})
