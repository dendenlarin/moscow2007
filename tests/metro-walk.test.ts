import assert from 'node:assert/strict'
import test from 'node:test'
import {fixture,model,roads} from './fixture.ts'
import {Commute} from '../src/game/commute.ts'
import {alongDoor} from '../src/game/metro-walk.ts'
import {idle} from '../src/game/physics.ts'
import {StreetTransit} from '../src/game/street-transit.ts'
import {Traffic} from '../src/game/traffic.ts'
import {distance} from '../src/math.ts'
import {Batch} from '../src/render/batch.ts'
import {southMouth} from '../src/render/metro-south.ts'
import type {Decor} from '../src/render/streets.ts'
import {registerDeepMouths} from '../src/world/metro-deep-doors.ts'
import {registerMouths} from '../src/world/metro-south.ts'
import {snapshot} from '../src/net/client.ts'
import {bitFoot,bitMetro} from '../src/net/protocol.ts'

function setup(){
  const {world,hero}=fixture(),trip=new Commute(hero),traffic=new Traffic(roads),m=hero.motion
  const scene:Pick<Decor,'props'|'obstacles'> & {parked:[]}={parked:[],props:[],obstacles:[]}
  const street=trip.street=new StreetTransit(hero,world,scene,traffic)
  const mouths=registerMouths(model,trip.metro.stations)
  registerDeepMouths(model,trip.metro.stations)
  for(const p of mouths.values())if(p.e.station!=='akademicheskaya')southMouth(new Batch(),p,scene)
  function step(heading:number,gas=1,boost=false){
    const input={...idle,gas,boost},dt=1/60
    if(hero.inMetro)trip.walk(input,heading,dt)
    else hero.update(dt,input,heading,0,scene,[])
  }
  return {world,hero,trip,m,street,step,scene}
}

test('С тротуара через каждый порог и обратно без E, без скачков шага и угла',async()=>{
  const {world,hero,trip,m,step}=setup(),errors:string[]=[]
  for(const d of trip.paths.doors){
    const e=d.entry
    await world.load(d,65)
    assert.ok(trip.start(e.station,null,e.seed))
    const h=m.heading
    assert.ok(alongDoor(d,m)<d.street,e.id)
    let crossed=0,dy=0,ds=0
    for(const forward of [true,false]){
      for(let n=0;n<125;n++){
        const {x,z,heading}=m,y=trip.y,inside=hero.inMetro
        step(h,forward?1:-1)
        if(inside!==hero.inMetro){
          crossed++
          assert.ok(Math.cos(m.heading-heading)>.94,e.id)
          assert.ok(m.speed>1,e.id)
          assert.equal(snapshot(hero,false).f,bitFoot|(hero.inMetro?bitMetro:0))
        }
        dy=Math.max(dy,Math.abs(trip.y-y))
        ds=Math.max(ds,distance(m,{x,z}))
        if(forward?hero.inMetro&&alongDoor(d,m)>d.hall+.7:!hero.inMetro&&alongDoor(d,m)<d.street-.3)break
      }
      if(forward&&trip.floor?.station!==e.station)errors.push('вход '+e.id)
      m.stop()
    }
    if(crossed!==2||hero.inMetro||dy>.2||ds>.065)errors.push([e.id,crossed,hero.inMetro,dy,ds].join(' '))
  }
  assert.deepEqual(errors,[])
})

test('Остановка на пороге, шаг назад и повторный вход у Академической. Выезд перекрыт препятствием',async()=>{
  const {world,hero,trip,m,step,scene}=setup()
  trip.start('akademicheskaya',null,18820)
  await world.load(m,65)
  const d=trip.paths.closest(m)!,h=m.heading
  for(let n=0;n<120&&!hero.inMetro;n++)step(h)
  assert.ok(hero.inMetro&&alongDoor(d,m)<d.hall)
  m.stop()
  const at={x:m.x,z:m.z,y:trip.y}
  for(let n=0;n<30;n++)step(h,0)
  assert.deepEqual({x:m.x,z:m.z,y:trip.y},at)
  for(let n=0;n<16;n++)step(h,-1)
  assert.ok(!hero.inMetro)
  for(let n=0;n<46;n++)step(h)
  assert.ok(hero.inMetro&&trip.y<d.y)
  scene.obstacles.push({x:d.x-d.ux,z:d.z-d.uz,heading:h,w:4,d:1})
  for(let n=0;n<60;n++)step(h,-1)
  assert.ok(hero.inMetro)
  scene.obstacles.length=0
  for(let n=0;n<35;n++)step(h,-1)
  assert.ok(!hero.inMetro)
})
