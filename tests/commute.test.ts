import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from './fixture.ts'
import {Commute} from '../src/game/commute.ts'
import {idle} from '../src/game/physics.ts'
import {metroPoint} from '../src/world/metro.ts'
import {metroDwell,metroInterval} from '../src/world/metro-time.ts'
import {distance,type Vec} from '../src/math.ts'
import {snapshot} from '../src/net/client.ts'
import {bitFoot,bitMetro,bitTransit} from '../src/net/protocol.ts'
import {route} from './helpers/metro-deep.ts'
import {kitayPath} from './helpers/metro-kitay.ts'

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
    const top=trip.paths.inside(e)
    const x=(top.x-s.x)*s.tz-(top.z-s.z)*s.tx
    const z=(top.x-s.x)*s.tx+(top.z-s.z)*s.tz
    if(s.plan){
      const gate=s.plan.entrances[e.seed-1]
      for(const out of [false,true]){
        for(const q of route(gate,out))walk(trip,metroPoint(s,q.x,q.z))
        if(!out)assert.equal(trip.floor?.zone,'platform')
      }
      assert.equal(trip.exit,e)
      trip.leave(e)
      assert.equal(distance(m,e.outside),0)
      continue
    }
    if(s.id==='kitaygorod'){
      const path=kitayPath(s,e)
      for(const to of path.slice(1))walk(trip,to)
      assert.equal(trip.floor?.zone,'platform')
      for(const to of path.reverse().slice(1))walk(trip,to)
      assert.equal(trip.exit,e)
      trip.leave(e)
      assert.equal(distance(m,e.outside),0)
      continue
    }
    // Улица на Третьяковской выходит в поперечный коридор. Идём
    // через турникеты к южному залу, в центре между залами нет пола.
    if(s.id==='tretyakovskaya'){
      const path=[[35.4,z],[35.4,142],[0,142],[0,130],[10.3,130],[10.3,0]]
        .map(([u,v])=>metroPoint(s,u,v))
      for(const to of path)walk(trip,to)
      assert.equal(trip.floor?.zone,'platform')
      for(const to of [...path.reverse().slice(1),e.inside])walk(trip,to)
      assert.equal(trip.exit,e)
      trip.leave(e)
      assert.equal(distance(m,e.outside),0)
      continue
    }
    const hall=s.rooms.filter(r=>r.half>3&&r.zone==='passage'&&r.a.z*z>0)
      .reduce((a,b)=>Math.abs(a.a.z-z)<Math.abs(b.a.z-z)?a:b)
    const cross=(hall.a.z+hall.b.z)/2
    const foot=s.id==='novoyasenevskaya'?s.rooms.find(r=>r.zone==='stairs'&&distance(r.a,{x,z})<.01)?.b:undefined
    const path=foot?[metroPoint(s,foot.x,foot.z),metroPoint(s,foot.x,cross)]:[metroPoint(s,x,cross)]
    path.push(metroPoint(s,0,cross))
    if(s.id==='bibirevo'&&z>0)path.splice(0,path.length,metroPoint(s,37,z),metroPoint(s,37,97),metroPoint(s,0,97))
    if(s.id==='altufyevo'||s.id==='otradnoe'){
      const v=Math.sign(z)*78
      path.push(metroPoint(s,0,v),metroPoint(s,1.55,v),metroPoint(s,1.55,0))
    }
    for(const to of [...path,s])walk(trip,to)
    assert.equal(trip.floor?.zone,'platform')
    assert.ok(Math.abs(trip.y-s.y)<.01)
    assert.equal(trip.exit,undefined)
    for(const to of [...path.reverse(),top])walk(trip,to)
    assert.equal(trip.exit,e)
    trip.leave(e)
    assert.equal(m.y,0)
    assert.equal(distance(m,e.outside),0)
    assert.equal(hero.inMetro,false)
  }
})

test('Пропустивший рейс ждёт следующий. Последний пассажир не задерживает отправление',()=>{
  const trip=new Commute(fixture().hero)
  for(const t of trip.metro.trains){
    trip.start(t.from.id,t.to.id,0)
    const period=metroInterval(t.from.line)
    assert.equal(trip.ride.action,'Сесть')
    trip.update(metroDwell)
    assert.equal(trip.ride.action,'')
    assert.match(trip.hint,/через \d+ с/)
    assert.ok(trip.interact()&&!trip.hero.riding)
    trip.update(period-.25)
    assert.equal(trip.ride.action,'Сесть')
    trip.interact()
    assert.ok(Math.abs(trip.ride.elapsed+.25)<1e-8)
    trip.update(.35)
    assert.ok(Math.abs(trip.ride.elapsed-.1)<1e-8)
    trip.update(t.duration)
    assert.equal(trip.station,t.to)
  }
})

test('Два клиента комнаты садятся в разное время и проходят одни и те же перегоны после паузы',()=>{
  for(const [a,b] of [['akademicheskaya','belyaevo'],['petro','savel'],
    ['dmit','mendeleevskaya'],['mendeleevskaya','dmit']]){
    const first=new Commute(fixture().hero),last=new Commute(fixture().hero)
    assert.ok(first.start(a,b,0)&&last.start(a,b,0))
    const t=first.ride.boarding!.train
    const start=first.now+metroInterval(t.from.line)*1234
    first.update(0,start)
    first.interact()
    first.update(.02,start+5.9)
    last.update(.03,start+5.9)
    last.interact()
    assert.ok(first.hero.riding&&last.hero.riding)
    assert.ok(Math.abs(first.ride.elapsed-last.ride.elapsed)<1e-7)
    const now=start+metroDwell+t.duration+metroDwell+7.13
    first.update(.01,now)
    last.update(.08,start+11)
    last.update(.02,now)
    assert.equal(first.ride.metroRide?.from,t.to.id)
    assert.equal(first.ride.metroRide?.id,last.ride.metroRide?.id)
    assert.ok(Math.abs(first.ride.elapsed-7.13)<1e-7)
    assert.ok(distance(first.hero.motion,last.hero.motion)<.001)
    first.update(.08,now+600)
    assert.ok(!first.hero.riding&&first.station?.id===b)
  }
})

test('Поездки из ссылки по всем перегонам в обе стороны. Камера, ограничения платформы, высота сетевого игрока и прибытие',()=>{
  const {hero}=fixture(),trip=new Commute(hero),m=hero.motion
  assert.ok(!trip.start('левый-адрес',null,0))
  for(const t of trip.metro.trains){
    assert.ok(trip.start(t.from.id,t.to.id,0))
    assert.ok(trip.hint.includes(t.to.name))
    const doors=trip.metro.platformDoors(t.from.id).filter(r=>r.to===t.to.id)
    const nextDoor=doors[13].departure
    const ahead=(nextDoor.x-m.x)*Math.sin(trip.look!)-(nextDoor.z-m.z)*Math.cos(trip.look!)
    assert.ok(ahead>3,t.from.name+' · пассажиры у соседней двери должны быть впереди')
    for(let i=0;i<30;i++)trip.walk({...idle,gas:1},m.heading,1/60)
    assert.equal(trip.floor?.zone,'platform')
    assert.ok(trip.interact())
    const r=trip.ride.metroRide!
    assert.equal(r.to,t.to.id)
    trip.update(-trip.ride.elapsed)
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

test('Одна посадка на весь участок. Место и вид из кабины сохраняются у каждой платформы',()=>{
  for(const line of [6,9] as const)for(const direction of [1,-1]){
    const {hero}=fixture(),trip=new Commute(hero),m=hero.motion
    const order=[...trip.metro.lines[line].stations]
    if(direction<0)order.reverse()
    assert.ok(trip.start(order[0].id,order.at(-1)!.id,0))
    assert.ok(trip.hint.includes(order.at(-1)!.name))
    trip.interact()
    trip.camera()
    for(const next of order.slice(1)){
      const r=trip.ride.metroRide!,end=r.pose(r.duration)
      assert.equal(r.to,next.id)
      assert.equal(trip.cab,true)
      trip.update(r.duration-trip.ride.elapsed+.001)
      if(next!==order.at(-1)){
        assert.ok(hero.riding)
        assert.ok(distance(m,end)<.01)
        assert.ok(Math.abs(trip.y-end.y)<.01)
        assert.equal(trip.nextAction,'Выйти здесь')
        trip.update(1)
        assert.ok(distance(m,end)<.01)
        assert.ok(trip.cab)
      }
    }
    assert.ok(!hero.riding&&!trip.cab)
    assert.equal(trip.station,order.at(-1))
  }
})

test('По умолчанию один перегон. Можно остаться в вагоне и выйти на стоянке либо на следующей',()=>{
  for(const now of [true,false]){
    const {hero}=fixture(),trip=new Commute(hero)
    assert.ok(trip.start('akademicheskaya','profsoyuznaya',0))
    trip.interact()
    trip.update(-trip.ride.elapsed)
    assert.equal(trip.nextAction,'Ехать дальше')
    trip.toggleThrough()
    assert.equal(trip.nextAction,'Выйти на следующей')
    trip.update(trip.ride.metroRide!.duration)
    assert.equal(trip.ride.metroRide?.to,'cheryomushki')
    if(!now)trip.update(1-trip.ride.elapsed)
    trip.toggleThrough()
    if(!now)trip.update(trip.ride.metroRide!.duration)
    assert.equal(trip.alight,undefined)
    assert.ok(hero.walking&&!hero.riding)
    assert.equal(trip.station?.id,now?'profsoyuznaya':'cheryomushki')
    assert.equal(trip.floor?.zone,'platform')
  }
})

test('Из карты выбираем любую станцию и едем в обе стороны без переноса между залами',()=>{
  const {hero}=fixture(),trip=new Commute(hero),all=trip.metro.stations
  assert.equal(trip.stationChoice('teplystan'),undefined)
  for(const [a,from] of all.entries())for(const [b,to] of all.entries()){
    if(a===b)continue
    if(from.line!==to.line){
      assert.ok(trip.start(from.id,to.id,0))
      assert.ok(!hero.inMetro)
      trip.interact()
      assert.equal(trip.stationChoice(to.id)?.ok,false)
      assert.equal(trip.chooseStation(to.id),false)
      continue
    }
    const direction=Math.sign(b-a)
    assert.ok(trip.start(from.id,all[a+direction].id,0))
    assert.ok(!trip.chooseStation(from.id))
    const p=snapshot(hero,false)
    assert.ok(trip.chooseStation(to.id))
    assert.deepEqual(snapshot(hero,false),p)
    assert.ok(trip.hint.includes(to.name))
    assert.equal(trip.alight,to)
    assert.equal(trip.toward,all[a+direction])
    const doors=trip.metro.platformDoors(from.id)
    assert.equal(doors.filter(r=>r.train.to===trip.toward).length,32)
    assert.ok(doors.includes(trip.ride.boarding!))
    trip.interact()
    for(let i=a;i!==b;i+=direction){
      const r=trip.ride.metroRide!
      assert.equal(trip.alight,to)
      assert.equal(trip.toward,undefined)
      assert.equal(r.from,all[i].id)
      assert.equal(r.to,all[i+direction].id)
      assert.ok(!trip.chooseStation(from.id))
      if(trip.ride.elapsed<0)trip.update(-trip.ride.elapsed)
      trip.update(r.duration)
    }
    assert.equal(trip.station?.id,to.id)
    assert.equal(trip.alight,undefined)
    assert.ok(hero.walking&&!hero.riding)
  }
})

test('У другого пути подсказка, а в пути можно сменить цель и выйти на ближайшей',()=>{
  const {hero}=fixture(),trip=new Commute(hero)
  trip.start('akademicheskaya','profsoyuznaya',0)
  assert.ok(trip.chooseStation('shabolovskaya'))
  assert.match(trip.hint,/Другой путь.*Ленинский проспект/)
  assert.equal(trip.toward?.id,'leninsky')
  assert.notEqual(trip.toward,trip.ride.boarding?.train.to)
  assert.ok(trip.interact()&&!trip.ride.active)
  assert.ok(trip.chooseStation('konkovo'))
  trip.interact()
  trip.update(-trip.ride.elapsed)
  assert.ok(!trip.chooseStation('shabolovskaya'))
  assert.equal(trip.nextAction,'Выйти на следующей')
  assert.ok(trip.chooseStation('profsoyuznaya'))
  assert.equal(trip.nextAction,'Ехать дальше')
  trip.toggleThrough()
  trip.update(trip.ride.metroRide!.duration)
  assert.equal(trip.nextAction,'Выйти здесь')
  assert.ok(trip.chooseStation('cheryomushki'))
  trip.update(trip.ride.metroRide!.duration-trip.ride.elapsed)
  assert.equal(trip.station?.id,'cheryomushki')
  assert.ok(!trip.ride.active)
})
