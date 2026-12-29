import assert from 'node:assert/strict'
import test from 'node:test'
import {fixture,places,roads} from './fixture.ts'
import {Commute} from '../src/game/commute.ts'
import {StreetTransit} from '../src/game/street-transit.ts'
import {Traffic} from '../src/game/traffic.ts'
import {waitingPoint,TransitRide} from '../src/game/transit.ts'
import {TramService} from '../src/game/trams.ts'
import {startTram,trainCount,tramSchedule,tramInterval,tramWait} from '../src/game/tram-time.ts'
import {carriage,loopLength,platforms,wrapTrack} from '../src/world/tram-route.ts'
import {ground} from '../src/world/relief.ts'
import {clearOfRoads} from '../src/render/streets.ts'
import {transitMap} from '../src/world/transit-map.ts'
import {Online} from '../src/net/client.ts'
import type {Settings} from '../src/game/save.ts'

const station=platforms.findIndex(s=>s.seed===35920)

test('Расписание № 26 замыкается без пропуска остановок, составы идут с интервалом',()=>{
  const {headway,period,rows}=tramSchedule()
  assert.equal(rows.length,51)
  assert.equal(period,trainCount*headway)
  assert.ok(headway>=160&&headway<200)
  assert.equal(rows.reduce((a,_,i)=>a+tramInterval(i),0),period)
  const trains=Array.from({length:trainCount},(_,i)=>startTram(i))
  for(const [i,t] of trains.entries()){
    const s=trains[(i+1)%trainCount].s
    assert.ok(wrapTrack(s-t.s)>130)
    assert.ok(t.due>0)
  }
  assert.equal(tramWait(41804),24)
  const service=new TramService(),view={...carriage(platforms[station].s),riding:true,speed:0}
  const stamps:number[]=[]
  let opened=false
  for(let i=0;i<4400;i++){
    service.simulate([view],[],.1)
    const here=service.visible.find(t=>t.s===platforms[station].s&&t.dwell>0)
    if(!here&&opened)stamps.push(i*.1)
    opened=!!here
    if(i===210){
      const point=service.visible[0].s
      service.reset(true)
      service.simulate([view],[],0)
      assert.equal(service.visible[0].s,point)
    }
  }
  assert.equal(stamps.length,3)
  for(let i=1;i<stamps.length;i++)assert.ok(Math.abs(stamps[i]-stamps[i-1]-headway)<4,JSON.stringify(stamps))
  assert.ok(loopLength>20900)
})

test('Посадка с тротуара на Кржижановского, движение без самоблокировки и безопасная высадка',async()=>{
  const {hero,world}=fixture(),trip=new Commute(hero),traffic=new Traffic(roads)
  const street={obstacles:[] as {x:number;z:number;w:number;d:number;heading:number}[],parked:[]}
  const service=trip.street=new StreetTransit(hero,world,street,traffic)
  hero.teleport(places.tram.target)
  const m=hero.motion
  await world.load(m,220)
  assert.ok(service.start())
  assert.ok(clearOfRoads(roads,m.x,m.z,.39))
  const start={x:m.x,z:m.z}
  const end=carriage(platforms[station+1].s)
  await world.load(end,160)
  traffic.reset(m)
  const step=()=>{
    traffic.trams.simulate([{x:m.x,z:m.z,y:m.y,heading:m.heading,riding:hero.riding,speed:0}],[],.1)
    trip.update(.1)
  }
  assert.ok(!trip.interact())
  for(let i=0;i<130&&!trip.ride.action;i++)step()
  assert.ok(trip.hint.includes('Сесть'),trip.hint)
  m.y+=3
  assert.ok(!trip.interact())
  m.y-=3
  street.obstacles.push({...m,w:1,d:1})
  assert.ok(!trip.interact())
  street.obstacles.length=0
  assert.ok(trip.interact())
  assert.equal(trip.ride.kind,'tram')
  assert.ok(hero.riding)
  for(let i=0;i<200;i++)step()
  assert.ok(trip.interact()&&trip.ride.exitRequested)
  for(let i=0;i<1000&&hero.riding;i++)step()
  assert.ok(!hero.riding&&hero.walking)
  assert.ok(Math.hypot(m.x-start.x,m.z-start.z)>400)
  assert.ok(Math.hypot(m.x-end.x,m.z-end.z)<18)
  assert.equal(service.sidewalk(m.x,m.z,trip.y),ground(m.x,m.z)+.09)
  assert.ok(!world.blocked(m.x,m.z,.4))
})

test('У каждого из двух вагонов есть место на тротуаре для посадки и высадки на 51 остановке',async()=>{
  const {world,hero}=fixture(),traffic=new Traffic(roads)
  const street=new StreetTransit(hero,world,{parked:[],obstacles:[]},traffic)
  for(const stop of platforms){
    await world.load(carriage(stop.s),42)
    for(const tail of [false,true]){
      const v={...carriage(stop.s-Number(tail)*16.4),trainId:1,tail,doors:1,speed:0}
      const where=stop.seed+' '+(tail?'второй':'первый')
      const p=waitingPoint(v,street.sidewalk)
      assert.ok(p,where)
      const ride=new TransitRide()
      const args={...street.frame({...p,walking:true}),trams:[v]}
      assert.ok(ride.interact(args)&&ride.active,where)
      assert.ok(ride.interact(args)&&!ride.active,where)
      assert.ok(clearOfRoads(roads,ride.pose!.x,ride.pose!.z,.39),where)
    }
  }
})

test('У прямой ссылки двери уже открыты при первом кадре, обычный старт сохраняет подъезд',async()=>{
  for(const density of [0,.52,1,1.3]){
    const {hero,world}=fixture(),trip=new Commute(hero),traffic=new Traffic(roads)
    hero.teleport(places.tram.target)
    await world.load(hero.motion,160)
    trip.street=new StreetTransit(hero,world,{parked:[],obstacles:[]},traffic)
    traffic.density=density;traffic.transitOnly=!density
    assert.ok(trip.street.start())
    traffic.trams.start(true)
    traffic.reset(hero.motion)
    trip.update(0)
    assert.equal(trip.ride.action,'Сесть')
    assert.ok(trip.interact()&&hero.riding)
    assert.ok(trip.interact()&&!hero.riding)
    assert.ok(clearOfRoads(roads,hero.motion.x,hero.motion.z,.39))
    if(!density)assert.equal(traffic.cars.length,0)
  }
})

test('Трамвай до Черёмушек проходит Кржижановского при двух рядах машин, сворачивающих налево',async()=>{
  const {world,hero}=fixture(),trip=new Commute(hero),traffic=new Traffic(roads),m=hero.motion
  const stop=transitMap(roads,trip.metro,traffic.buses.lines).find(l=>l.number==='26')!.stops[station+3]
  hero.teleport(places.tram.target)
  await world.load(m,170)
  await world.load(stop.berth!,120)
  const street=trip.street=new StreetTransit(hero,world,{parked:[],obstacles:[]},traffic)
  traffic.density=1.3
  traffic.trams.start(true)
  assert.ok(street.start())
  traffic.reset(m)
  trip.update(0)
  assert.ok(trip.interact()&&trip.ride.chooseStop(stop))
  let count=0,open=true
  for(let i=1;i<=6400&&hero.riding;i++){
    traffic.update(m,.05,i*.05,0,undefined,true)
    const car=traffic.trams.cars.find(c=>c.trainId===trip.ride.id&&!c.tail)!
    if(car.doors>=.85&&!open)count++
    open=car.doors>=.85
    trip.update(.05)
  }
  assert.equal(count,3)
  assert.ok(!hero.riding&&!trip.ride.stop)
  assert.ok(Math.hypot(m.x-stop.x,m.z-stop.z)<18)
  assert.ok(clearOfRoads(roads,m.x,m.z,.39)&&!world.blocked(m.x,m.z,.4))
})

test('Сетевой трамвай сохраняется при посадке, паузе всей комнаты и движении с открытой картой',async t=>{
  for(const [key,value] of [['location',{hash:''}],['document',{hidden:false}]] as const){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original)
      else Reflect.deleteProperty(globalThis,key)})
  }
  const {world,hero}=fixture(),trip=new Commute(hero),traffic=new Traffic(roads)
  hero.teleport(places.tram.target)
  await world.load(hero.motion,170)
  const street=trip.street=new StreetTransit(hero,world,{parked:[],obstacles:[]},traffic)
  assert.ok(street.start())
  const net=new Online(hero,traffic,{} as Settings)
  net.code='ABCDEF'
  net.status='online'
  net.send=()=>true
  let now=1000
  Object.defineProperty(net,'time',{get:()=>now})
  const receive=(s:number,doors:number)=>{
    net['receive']({type:'frame',tick:1,time:now,poses:[],cars:[],trams:[[0,Math.round(s*100),0,doors]]},now)
    net.update(now,.05,true)
    trip.update(.05)
  }
  const first=platforms[station].s
  receive(first,100)
  assert.ok(trip.interact()&&hero.riding)
  net.transmit(true)
  trip.update(.05)
  assert.ok(hero.riding)
  now+=2000
  net.update(now,.05,true)
  const stop=transitMap(roads,trip.metro,traffic.buses.lines).find(l=>l.number==='26')!.stops[station+3]
  assert.ok(trip.ride.chooseStop(stop))
  trip.update(.05)
  assert.ok(hero.riding)
  now+=100
  receive(first+25,0)
  net.transmit()
  trip.update(.05)
  assert.ok(hero.riding&&trip.ride.stop===stop)
  assert.ok(Math.hypot(hero.motion.x-stop.x,hero.motion.z-stop.z)>100)
  const next=platforms[station+1].s
  await world.load(carriage(next),70)
  now+=100
  receive(next,100)
  // После обновления пакета створки всё ещё открываются плавно.
  assert.ok(traffic.trams.cars[0].doors<.85)
  assert.ok(trip.interact()&&hero.riding&&trip.ride.exitRequested)
  now+=50
  net.update(now,.05,false)
  trip.update(.05)
  assert.ok(!hero.riding&&!trip.ride.stop)
  net.transmit(true)
  assert.equal(traffic.trams.cars.length,0)
})
