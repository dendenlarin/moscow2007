import test from 'node:test'
import assert from 'node:assert/strict'
import {places,roads,city} from './fixture.ts'
import {distance,segmentDistance2} from '../src/math.ts'
import {createMetro} from '../src/world/metro.ts'
import {transitMap} from '../src/world/transit-map.ts'
import {platforms} from '../src/world/tram-route.ts'
import {Router} from '../src/world/route.ts'
import {Traffic} from '../src/game/traffic.ts'

const metro=createMetro(),traffic=new Traffic(roads)
const [tube,tram,bus,van]=transitMap(roads,metro,traffic.buses.lines)
test('На схеме метро доступны все действующие входы и одна общая метка на каждую станцию',()=>{
  assert.equal(tube.stops.length,metro.entrances.length)
  assert.equal(tube.stops.filter(s=>!s.entrance).length,metro.stations.length)
  for(const entry of metro.entrances)assert.ok(tube.stops.some(s=>distance(entry,s)<.01&&s.label===entry.name&&s.station===entry.station))
  for(const s of metro.stations)assert.ok(tube.path.some(p=>distance(p,s)<.01))
})

test('Посадки наземных линий идут в порядке движения и не запускают трафик',()=>{
  assert.deepEqual([tram,bus,van].map(l=>[l.number,l.stops.length]),[['26',51],['196',12],['329м',8]])
  for(const line of [tram,bus,van]){
    const source=line===tram?platforms:traffic.buses.lines.find(b=>b.route===line.number)!.stops
    for(const [i,p] of line.stops.entries()){
      assert.equal(p.label,source[i].name)
      assert.ok(p.note.includes('Дальше')&&!p.note.includes('undefined'))
      assert.ok(line.path.some((q,j,a)=>j>0&&segmentDistance2(p.x,p.z,q.x,q.z,a[j-1].x,a[j-1].z)<5**2),p.title)
    }
  }
  assert.equal(traffic.trams.cars.length+traffic.buses.cars.length,0)
})

test('Маршруты к остановкам ведут на доступный уличный уровень',async()=>{
  const g=new Router(roads),world=city()
  const failed:string[]=[]
  for(const line of [tube,tram,bus,van])for(const p of line.stops){
    const t=p.target
    await world.load(t,30)
    if(distance(t,p)>125||Math.abs(t.y)>1.5||world.blocked(t.x,t.z,1)||!g.navigate(places.academy.target,t))
      failed.push([p.title,t.id,Math.round(distance(t,p)),t.y,world.blocked(t.x,t.z,1)].join(' '))
  }
  assert.deepEqual(failed,[])
})
