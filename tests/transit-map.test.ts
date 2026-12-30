import test from 'node:test'
import assert from 'node:assert/strict'
import {places,roads,city} from './fixture.ts'
import {distance,segmentDistance2} from '../src/math.ts'
import {createMetro} from '../src/world/metro.ts'
import {transitMap} from '../src/world/transit-map.ts'
import {platforms,carriage} from '../src/world/tram-route.ts'
import {Router} from '../src/world/route.ts'
import {Traffic} from '../src/game/traffic.ts'
import {TransitRide,waitingPoint} from '../src/game/transit.ts'

const metro=createMetro(),traffic=new Traffic(roads)
const [tube,grey,tram,bus,van]=transitMap(roads,metro,traffic.buses.lines)
test('На схеме метро доступны все действующие входы и одна общая метка на каждую станцию',()=>{
  for(const [n,line] of [[6,tube],[9,grey]] as const){
    const {stations}=metro.lines[n]
    const entries=stations.flatMap(s=>s.entrances)
    assert.equal(line.number,'М'+n)
    assert.equal(line.stops.length,entries.length)
    assert.equal(line.stops.filter(s=>!s.entrance).length,stations.length)
    for(const entry of entries)assert.ok(line.stops.some(s=>distance(entry.outside,s)<.01&&s.label===entry.name&&s.station===entry.station))
    for(const s of metro.stations)assert.equal(line.path.some(p=>distance(p,s)<.01),s.line===n)
  }
})

test('Посадки наземных линий идут в порядке движения и не запускают трафик',()=>{
  assert.deepEqual([tram,bus,van].map(l=>[l.number,l.stops.length]),[['26',51],['196',12],['329м',8]])
  for(const line of [tram,bus,van]){
    const source=line===tram?platforms:traffic.buses.lines.find(b=>b.route===line.number)!.stops
    for(const [i,p] of line.stops.entries()){
      assert.equal(p.label.replace(/ · (до|после) разворота$/,''),source[i].name)
      assert.ok(p.note.includes('Дальше')&&!p.note.includes('undefined'))
      assert.ok(line.path.some((q,j,a)=>j>0&&segmentDistance2(p.x,p.z,q.x,q.z,a[j-1].x,a[j-1].z)<5**2),p.title)
    }
  }
  assert.equal(traffic.trams.cars.length+traffic.buses.cars.length,0)
})

test('Маршруты к остановкам ведут на доступный уличный уровень',async()=>{
  const g=new Router(roads),world=city()
  const failed:string[]=[]
  for(const line of [tube,grey,tram,bus,van])for(const p of line.stops){
    const t=p.target
    await world.load(t,30)
    if(distance(t,p)>125||Math.abs(t.y)>1.5||world.blocked(t.x,t.z,1)||!g.navigate(places.academy.target,t))
      failed.push([p.title,t.id,Math.round(distance(t,p)),t.y,world.blocked(t.x,t.z,1)].join(' '))
  }
  assert.deepEqual(failed,[])
})

test('У всех 71 остановок выход по выбранной на карте стороне, в том числе из заднего вагона',()=>{
  const sidewalk=(_x:number,_z:number,y:number)=>y
  let checked=0
  for(const line of [tram,bus,van]){
    const road=traffic.buses.lines.find(b=>b.route===line.number)
    const stops=road?.stops??platforms
    for(const [i,pin] of line.stops.entries()){
      const at=stops[i].s,other=stops[(i+1)%stops.length].s
      for(const tail of road?[false]:[false,true]){
        const v=road?{...road.at(at),kind:road.kind,route:road.route,id:0,doors:1,speed:0}:
          {...carriage(at-(tail?16.4:0)),trainId:0,tail,doors:1,speed:0}
        const p=waitingPoint(v,sidewalk)!
        assert.ok(p,pin.title)
        const frame=(s:number,doors=1,speed=0)=>({...p,walking:true,sidewalk,
          vehicles:road?[{...road.at(s),kind:road.kind,route:road.route,id:0,doors,speed}]:[],
          trams:road?[]:[true,false].map(t=>({...carriage(s-(t?16.4:0)),trainId:0,tail:t,doors,speed}))})
        const r=new TransitRide()
        assert.ok(r.interact(frame(at))&&r.active)
        assert.equal(r.route,line.number)
        if(!road)assert.equal(r.tail,tail)
        assert.ok(!r.chooseStop(tube.stops[0]))
        assert.ok(!r.chooseStop((line===bus?van:bus).stops[0]))
        assert.ok(r.chooseStop(line.stops[(i+1)%stops.length]))
        assert.ok(r.chooseStop(pin))
        r.update(.1,frame(other))
        assert.ok(r.active&&r.stop===pin,pin.title)
        r.update(.1,frame(at,.6))
        r.update(.1,frame(at,1,1))
        assert.ok(r.active)
        r.update(.1,frame(at))
        assert.ok(!r.active&&r.pose&&distance(r.pose,v)<12,pin.title)
        assert.equal(r.stop,undefined)
        checked++
      }
    }
  }
  assert.equal(checked,122)
})

test('Одинаковые названия по обе стороны улицы, ранний выход, препятствие на тротуаре',()=>{
  const road=traffic.buses.lines.find(b=>b.kind==='bus')!
  const pair=bus.stops.filter(s=>s.label.includes('Академическая'))
  assert.ok(pair.length>=2)
  const [a,b]=pair
  const sidewalk=(_x:number,_z:number,y:number)=>y
  const car=(pin:typeof a)=>({...road.at(road.stops[bus.stops.indexOf(pin)].s),kind:road.kind,id:1,route:road.route,doors:1,speed:0})
  const p={...waitingPoint(car(a),sidewalk)!,walking:true,sidewalk,vehicles:[car(a)]}
  const r=new TransitRide()
  assert.ok(r.interact(p)&&r.chooseStop(b))
  r.update(.1,p)
  assert.ok(r.active)
  r.update(.1,{...p,vehicles:[car(b)],sidewalk:()=>undefined})
  assert.ok(r.active&&r.exitRequested)
  r.update(.5,{...p,vehicles:[car(b)]})
  assert.ok(!r.active)
  r.update(0,p)
  assert.ok(r.interact(p)&&r.chooseStop(b))
  r.interact({...p,vehicles:[{...car(a),doors:0,speed:5}]})
  assert.ok(r.exitRequested&&!r.stop)
  assert.ok(r.chooseStop(b)&&!r.exitRequested)
  assert.ok(r.interact(p)&&!r.active&&!r.stop)
})

test('У разворотов в списке разные стороны, за первой точкой следует вторая',()=>{
  const ends:string[]=[]
  for(const line of [tram,bus,van])for(const [i,p] of line.stops.entries()){
    if(!p.label.endsWith(' · до разворота'))continue
    const next=line.stops[(i+1)%line.stops.length]
    const name=p.label.split(' · ')[0]
    assert.equal(next.label,name+' · после разворота')
    assert.equal(p.berth!.after,next.label)
    assert.notEqual(p.title,next.title)
    assert.ok(distance(p,next)>20)
    ends.push(line.number+' '+name)
  }
  assert.deepEqual(ends,['26 Калужская пл.','196 Метро «Профсоюзная»','196 Улица Ферсмана','329м Улица Ивана Бабушкина'])
})
