import test from 'node:test'
import assert from 'node:assert/strict'
import {CAR_SIZE} from '../src/models/cars/spec.ts'
import {streetObstacles} from './helpers/street-fixtures.ts'
import {distance} from '../src/math.ts'
import {fixture,roads} from './fixture.ts'
import {BusService} from '../src/game/buses.ts'
import {Commute} from '../src/game/commute.ts'
import {StreetTransit} from '../src/game/street-transit.ts'
import {Traffic} from '../src/game/traffic.ts'
import {TransitRide,waitingPoint} from '../src/game/transit.ts'
import {busLines} from '../src/world/bus-lines.ts'
import {collideBox} from '../src/game/physics.ts'
import {clearOfRoads} from '../src/render/streets.ts'

const lines=busLines(roads)

test('Оба игровых кольца открывают двери точно напротив остановок и замыкаются',()=>{
  const service=new BusService(roads)
  for(const line of lines){
    service.reset()
    const first=service.first(line.kind)!
    const origin=line.stops.findIndex(s=>s.name.includes('Академическая'))
    const expected=line.stops.slice(origin).concat(line.stops.slice(0,origin+1))
    let open=false,count=0
    for(let i=0;i<8000&&count<expected.length;i++){
      service.simulate([{...first,riding:true,y:.12}],[],[],.1,i*.1)
      if(first.doors>0)assert.equal(first.speed,0)
      if(first.doors>=.85&&!open){
        const stop=expected[count++]
        assert.ok(distance(first,line.at(stop.s))<.001)
        assert.equal(service.stopName(first.id),stop.name)
      }
      open=first.doors>=.85
    }
    assert.equal(count,expected.length)
  }
})

test('У всех 20 остановок маршрутный транспорт принимает с тротуара и высаживает на свободное место',async()=>{
  const {world,hero}=fixture(),traffic=new Traffic(roads)
  const obstacles:{x:number;z:number;w:number;d:number;heading:number}[]=[]
  const street=new StreetTransit(hero,world,{parked:[],obstacles},traffic)
  let count=0
  for(const line of lines)for(const stop of line.stops){
    const v={...line.at(stop.s),kind:line.kind,id:1,route:line.route,doors:1,speed:0}
    await world.load(v,42)
    obstacles.length=0
    obstacles.push(...streetObstacles(world,v))
    const p=waitingPoint(v,street.sidewalk)
    assert.ok(p,line.route+' '+stop.name)
    street.faceDoor(p,v.heading)
    for(const b of obstacles)for(let d=.28;d<6.65;d+=.14){
      assert.ok(!collideBox({push(){}},p.x-Math.sin(p.heading)*d,p.z+Math.cos(p.heading)*d,.17,b),stop.name)
    }
    const trip=new TransitRide()
    const args={...street.frame({...p,walking:true}),vehicles:[v]}
    assert.ok(trip.interact(args)&&trip.active,stop.name)
    assert.ok(trip.interact(args)&&!trip.active,stop.name)
    assert.ok(clearOfRoads(roads,trip.pose!.x,trip.pose!.z,.39),stop.name)
    count++
  }
  assert.equal(count,20)
})

test('Прямая ссылка, посадка, заказ выхода на ходу и следующая остановка у Академической',async()=>{
  for(const line of lines){
    const {hero,world}=fixture(),trip=new Commute(hero),traffic=new Traffic(roads)
    const service=trip.street=new StreetTransit(hero,world,{parked:[],obstacles:[]},traffic)
    const v=traffic.buses.first(line.kind)!,m=hero.motion
    const origin=line.stops.findIndex(s=>s.name.includes('Академическая'))
    const next=line.stops[origin+1]
    await world.load(v,80)
    await world.load(line.at(next.s),120)
    hero.teleport(roads.stop(v,80,0)!)
    traffic.density=0;traffic.transitOnly=true
    assert.ok(service.start(line.kind))
    traffic.reset(m)
    trip.update(0)
    assert.equal(trip.ride.action,'Сесть')
    assert.ok(trip.interact()&&hero.riding)
    assert.ok(trip.hint.includes(line.route))
    let elapsed=0
    const step=()=>{
      elapsed+=.05
      traffic.update(m,.05,elapsed,0,undefined,hero.riding)
      trip.update(.05)
    }
    while(elapsed<17)step()
    assert.ok(v.speed>0&&hero.riding)
    assert.equal(trip.title,'→ '+next.name)
    assert.ok(trip.interact()&&trip.ride.exitRequested)
    while(hero.riding&&elapsed<140)step()
    assert.ok(hero.walking&&!hero.riding)
    assert.ok(distance(m,line.at(next.s))<12)
    assert.ok(clearOfRoads(roads,m.x,m.z,.39))
    assert.equal(traffic.cars.length,0)
  }
})

test('Сетевые метры, скорость и двери привязаны к номеру машины при смене района и сбросе',()=>{
  const local=new BusService(roads),remote=new BusService(roads)
  const v=local.first('bus')!
  const emit=()=>{
    const frames=local.snapshot(v)
    assert.ok(frames.every(row=>row.length===4&&row.every(Number.isInteger)))
    remote.receive(frames.reverse())
    remote.interpolate(.05,0)
    const copy=remote.cars.find(c=>c.id===v.id)!
    assert.equal(copy.route,'196')
    assert.equal(remote.stopName(copy.id),local.stopName(v.id))
    assert.ok(distance(copy,v)<.02)
    assert.ok(Math.abs(copy.speed-v.speed)<.01)
    assert.equal(copy.doors,v.doors)
  }
  const run=()=>local.simulate([{...v,y:0,riding:true}],[],[],.05,0)
  run();emit()
  assert.equal(v.doors,1)
  assert.deepEqual(local.snapshot({x:0,z:0}),[])
  remote.receive([]);remote.interpolate(.05,0)
  assert.equal(remote.cars.length,0)
  for(let i=0;i<360;i++)run()
  assert.ok(v.speed>0)
  emit()
  local.reset(true)
  assert.equal(local.first('bus'),v)
  remote.reset()
  assert.equal(remote.cars.length,0)
})

test('В плотном потоке № 196 возвращается к метро, включая оба разворота без пересечения кузовов',async()=>{
  const {world,hero}=fixture(),traffic=new Traffic(roads),trip=new Commute(hero)
  trip.street=new StreetTransit(hero,world,{parked:[],obstacles:[]},traffic)
  const bus=traffic.buses.first('bus')!,m=hero.motion
  hero.teleport(roads.stop(bus,50,0)!)
  await world.load(m,100)
  traffic.density=1.3
  assert.ok(trip.street.start('bus'))
  traffic.reset(m)
  trip.update(0)
  assert.ok(trip.interact()&&hero.riding)
  const start={x:bus.x,z:bus.z}
  let stops=0,open=true
  for(let i=1;i<=16000;i++){
    traffic.update(m,.05,i*.05,0,undefined,true)
    trip.update(.05)
    assert.ok(hero.riding)
    for(const c of traffic.cars){
      if(!c.active||distance(bus,c)>15)continue
      const {width:w,length:l}=CAR_SIZE[c.kind]
      const x=c.x-bus.x,z=c.z-bus.z,u=Math.sin(c.heading),v=-Math.cos(c.heading)
      const co=Math.abs(Math.cos(c.heading-bus.heading)),si=Math.abs(Math.sin(c.heading-bus.heading))
      const outside=2*Math.abs(x*u+z*v)>=l+bus.d*co+bus.w*si||
        2*Math.abs(x*v-z*u)>=w+bus.w*co+bus.d*si||
        2*Math.abs(x*bus.ux+z*bus.uz)>=bus.d+l*co+w*si||
        2*Math.abs(x*bus.uz-z*bus.ux)>=bus.w+w*co+l*si
      assert.ok(outside,'Контакт с '+c.kind+' на шаге '+i)
    }
    if(!open&&bus.doors>.85&&++stops===12)break
    open=bus.doors>.85
  }
  assert.equal(stops,12)
  assert.ok(distance(start,bus)<.01)
})

test('Разворот 196 у Ферсмана. Поперечный ряд освобождает путь стоящему автобусу',()=>{
  const service=new BusService(roads)
  // 12,46 м по дуге. Впереди автомобиль на встречном полотне проспекта.
  service.receive([[1,1246,0,0]])
  service.interpolate(0,0)
  const bus=service.cars[0]
  assert.equal(bus.route,'196')
  const car={id:1,x:-2670.966,z:5860.975,y:.09,heading:-2.921,edge:279308,from:264485,lane:2,
    done:11.026,speed:0,cruise:1,kind:'police' as const,color:1,phase:0,stop:0,steer:0,brake:true,active:true,patrol:false}
  const u=Math.sin(car.heading),v=-Math.cos(car.heading)
  service.simulate([{...car,riding:true}],[car],[],.05,0)
  assert.equal(bus.speed,0)
  assert.ok(service.limit(car,u,v,10)>0)
  // В соседнем ряду траектория пересекает нос стоящего автобуса.
  const inside={...car,x:car.x+2.6,z:car.z-1.7}
  assert.equal(service.limit(inside,u,v,10),0)
})
