import test from 'node:test'
import assert from 'node:assert/strict'
import {city,model,roads} from './fixture.ts'
import {dir,distance,mix,project} from '../src/math.ts'
import {replacesMarker} from '../src/metro/gates.ts'
import {stairsHalf,stairsRun} from '../src/metro/layout.ts'
import {byStairs} from '../src/metro/street.ts'
import {clearOfRoads} from '../src/render/streets.ts'
import {createMetro,metroCars,metroPoint} from '../src/world/metro.ts'
import {metroDwell,metroTime} from '../src/world/metro-time.ts'
import {HOUSE} from '../src/world/tiles.ts'
import {route} from './helpers/metro-deep.ts'

const metro=createMetro(),time=metroTime(metro)
const s=metro.lines[9].stations.find(s=>s.id==='mendeleevskaya')!,l=s.plan!
const link=metro.tunnels.find(t=>t.north.id==='savel'&&t.south===s)!
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)

test('Новослободская. Три лестницы между фасадами и дорогой, метка соседней станции сохранена',async()=>{
  const world=city(),anchors=[project(55.781428,37.598744),project(55.781706,37.598551),project(55.781957,37.599039)]
  assert.ok(replacesMarker({seed:56914,x:-1343.2,z:-3507.5}))
  assert.ok(replacesMarker({seed:56915,x:-1295.7,z:-3526.7}))
  assert.ok(!replacesMarker({seed:22190,x:-1178.6,z:-3282.8}))
  assert.ok(!replacesMarker({seed:56915,x:-1343.2,z:-3507.5}))
  assert.deepEqual(s.entrances.map(e=>e.seed),[1,2,3])
  assert.equal(s.blocks.filter(b=>b.kind==='ticket').length,1)
  close(model.ground(s.x,s.z)-s.y,48.5)
  for(const [i,e] of s.entrances.entries()){
    await world.load(e,45)
    const u=dir(e.inside.heading)
    assert.ok(distance(e,anchors[i])<5,e.id)
    assert.ok(byStairs(e.x,e.z))
    for(const k of [-1,1])for(let j=0;j<=32;j++){
      const t=mix(-.36,stairsRun+.36,j/32),q=k*(stairsHalf+.35)
      const x=e.x+u.x*t+u.z*q,z=e.z+u.z*t-u.x*q
      assert.ok(!world.has(x,z,HOUSE,.1)&&clearOfRoads(roads,x,z,.1),e.id)
    }
  }
})

test('Через один северный вестибюль можно пройти к каждой двери поезда и вернуться с высадки',()=>{
  const trains=metro.trains.filter(t=>t.tunnel===link)
  assert.equal(trains.length,2)
  assert.equal(l.entrances.length,3)
  for(const g of l.entrances)for(const out of [false,true]){
    const path=route(g,out)
    let h=out?s.y:s.y+l.height(path[0].x,path[0].z)
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],n=Math.ceil(distance(a,b)/.19)
      for(let j=1;j<=n;j++){
        const p=metroPoint(s,mix(a.x,b.x,j/n),mix(a.z,b.z,j/n))
        const f=metro.floor(p.x,p.z,h)
        assert.ok(f&&f.station===s.id&&Math.abs(f.y-h)<.14,g.label)
        h=f.y
      }
    }
    const e=s.entrances.find(e=>e.seed===g.number)!
    close(h,out?e.inside.y:s.y)
  }
  for(const train of trains){
    const doors=metro.platformDoors(train.from.id).filter(r=>r.train===train)
    assert.equal(doors.length,32)
    const x=train.side*(s.halfWidth-.87),z=route(l.entrances[0]).at(-1)!.z
    for(let i=0;i<=40;i++)assert.ok(l.canWalk(x*i/40,z))
    for(const r of doors){
      const p=train.from===s?r.departure:r.arrival
      const end=(p.x-s.x)*s.tx+(p.z-s.z)*s.tz
      close(distance(metroPoint(s,x,end),p),0)
      for(let j=0;j<=140;j++)assert.ok(l.canWalk(x,mix(z,end,j/140)),r.id)
      assert.equal(metro.board(r.departure.x,r.departure.z),r)
      assert.equal(metro.floor(r.arrival.x,r.arrival.z)?.station,r.to)
    }
  }
})

test('Два пути через Савёловскую. Состав сохраняет сторону и положение всех восьми вагонов',()=>{
  assert.ok(link.length>1525&&link.length<1560)
  const south=metro.trains.find(t=>t.tunnel===link&&t.side===-1)!
  const north=metro.trains.find(t=>t.tunnel===link&&t.side===1)!
  for(const q of link.sections){
    const a=south.at(q.distance),b=north.at(link.length-q.distance)
    close(distance(a,b),q.offset*2)
    close(a.y,q.y);close(b.y,q.y)
    close((a.x-q.x)*q.tz-(a.z-q.z)*q.tx,-q.offset)
  }
  for(const first of [metro.trains.find(t=>t.from.id==='dmit'&&t.to===link.north)!,north]){
    const now=time.start(first)+metroDwell+first.duration
    const next=time.at(link.north,first.side,now)!
    assert.ok(next.boarding)
    assert.equal(next.train.to.id,first===north?'dmit':s.id)
    for(const car of metroCars){
      const a=first.at(first.tunnel.length+car),b=next.train.at(next.distance+car)
      close(distance(a,b),0);close(a.y,b.y);close(a.heading,b.heading)
    }
  }
  const arrival=time.at(s,-1,time.start(south)+metroDwell+south.duration)!
  assert.ok(arrival.arrivalOnly&&!arrival.boarding)
  assert.ok(metro.platformDoors(s.id).every(r=>r.train===north))
})
