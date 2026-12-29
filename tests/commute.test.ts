import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from './fixture.ts'
import {Commute} from '../src/game/commute.ts'
import {idle} from '../src/game/physics.ts'
import {metroPoint} from '../src/world/metro.ts'
import {distance,type Vec} from '../src/math.ts'
import {snapshot} from '../src/net/client.ts'
import {bitFoot,bitMetro,bitTransit} from '../src/net/protocol.ts'

function walk(trip:Commute,to:Vec){
  const m=trip.hero.motion
  for(let i=0;i<5000;i++){
    const d=distance(m,to)
    if(d<.07){m.stop();return}
    const h=Math.atan2(to.x-m.x,m.z-to.z)
    trip.walk({...idle,gas:Math.min(1,d*3),boost:d>1},h,1/60)
  }
  assert.fail('Остановка '+[m.x,m.z]+' по пути к '+[to.x,to.z])
}

test('Вход с улицы. Обычным шагом через все переходы и турникеты, обратно на свой тротуар',()=>{
  const {hero}=fixture(),trip=new Commute(hero),m=hero.motion
  for(const s of trip.metro.stations)for(const e of s.entrances){
    assert.ok(trip.start(s.id,null,e.seed),e.id)
    assert.equal(trip.entrance,e)
    assert.equal(snapshot(hero,false).f,bitFoot)
    assert.equal(trip.interact(),true)
    assert.equal(snapshot(hero,false).f,bitFoot|bitMetro)
    assert.equal(trip.station,s)
    const x=(e.inside.x-s.x)*s.tz-(e.inside.z-s.z)*s.tx
    const z=(e.inside.x-s.x)*s.tx+(e.inside.z-s.z)*s.tz
    const hall=s.rooms.filter(r=>r.half>3&&r.zone==='passage'&&r.a.z*z>0)
      .reduce((a,b)=>Math.abs(a.a.z-z)<Math.abs(b.a.z-z)?a:b)
    const cross=(hall.a.z+hall.b.z)/2
    const a=metroPoint(s,x,cross),b=metroPoint(s,0,cross)
    for(const to of [a,b,s])walk(trip,to)
    assert.equal(trip.floor?.zone,'platform')
    assert.ok(Math.abs(trip.y-s.y)<.01)
    assert.equal(trip.exit,undefined)
    for(const to of [b,a,e.inside])walk(trip,to)
    assert.equal(trip.exit,e)
    trip.leave(e)
    assert.equal(m.y,0)
    assert.equal(distance(m,e.outside),0)
    assert.equal(hero.inMetro,false)
  }
})

test('Поездки из ссылки по всем перегонам в обе стороны. Камера, ограничения платформы, высота сетевого игрока и прибытие',()=>{
  const {hero}=fixture(),trip=new Commute(hero),m=hero.motion
  assert.ok(!trip.start('левый-адрес',null,0))
  for(const t of trip.metro.trains){
    assert.ok(trip.start(t.from.id,t.to.id,0))
    assert.ok(trip.hint.includes(t.to.name))
    for(let i=0;i<30;i++)trip.walk({...idle,gas:1},m.heading,1/60)
    assert.equal(trip.floor?.zone,'platform')
    assert.ok(trip.interact())
    const r=trip.ride.metroRide!
    assert.equal(r.to,t.to.id)
    assert.equal(snapshot(hero,false).f,bitFoot|bitMetro|bitTransit)
    trip.camera()
    assert.equal(trip.cab,true)
    for(let i=0;i<700;i++){
      trip.update(t.duration/701)
      const pose=snapshot(hero,false)
      assert.ok(pose.y> -80&&pose.y<42,t.from.name+' '+pose.y)
      assert.ok(distance(m,r.pose(trip.ride.elapsed))<.001)
      if(i===350){
        assert.ok(trip.interact())
        trip.walk({...idle,gas:1},0,.04)
        assert.ok(distance(m,r.pose(trip.ride.elapsed))<.001)
      }
    }
    trip.update(.1)
    assert.equal(hero.riding,false)
    assert.equal(trip.cab,false)
    assert.equal(trip.station,t.to)
    assert.equal(trip.floor?.zone,'platform')
    assert.ok(distance(m,r.arrival)<.001)
    assert.equal(snapshot(hero,false).f,bitFoot|bitMetro)
    trip.update(.01)
    trip.reset()
    assert.equal(hero.inMetro,false)
    assert.equal(trip.ride.active,false)
  }
})
