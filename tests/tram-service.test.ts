import test from 'node:test'
import assert from 'node:assert/strict'
import {places,roads} from './fixture'
import {ground} from '../src/world/relief'
import {tramHeight} from '../src/world/railway'
import {carriage,loopLength,onRails,platforms,tramLimit,wrapTrack} from '../src/world/tram-route'
import {Traffic} from '../src/game/traffic'
import {TramService} from '../src/game/trams'
import {tramCar} from '../src/models/tram'
import {Batch} from '../src/render/batch'

const station=platforms.find(p=>p.seed===35920)!
const focus=(s:number)=>({...onRails(s),heading:carriage(s).heading,y:.09,speed:0})

test('Обе модели 71-619А в габарите, по шесть вращающихся створок, вдали упрощённые кузова',()=>{
  for(const n of [1146,1145] as const)for(const detail of [true,false]){
    const b=new Batch(),leaves=tramCar(b,n,detail)
    assert.equal(leaves.length,detail?6:0)
    const g=b.geometry()
    g.computeBoundingBox()
    const {min,max}=g.boundingBox!
    assert.ok(max.x-min.x<16&&max.x-min.x>15.8)
    assert.equal(max.z-min.z,2.5)
    assert.equal(min.y,0)
    assert.ok(Math.abs(max.y-(n===1146?5.75:3.85))<.001)
    assert.ok(b.index.length/3<=(detail?2750:300))
    assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    for(const door of leaves){
      for(let i=door.start;i<door.end;i++){
        assert.ok(Math.abs(b.pos[3*i]-door.x)<.36)
        assert.ok(b.pos[3*i+2]>1.1)
      }
    }
    g.dispose()
  }
})

test('Оба кузова проходят крутые повороты без наложений и держатся на головках рельсов по всему пути',()=>{
  assert.ok(loopLength>20900&&loopLength<20930)
  assert.equal(platforms.length,51)
  assert.equal(platforms.filter(({s})=>s>1300&&s<5500||s>15100&&s<19300).length,18)
  assert.ok(Math.abs(wrapTrack(-loopLength*3-1)-loopLength+1)<.00001)
  let rise=0,maxError=0
  for(let s=0;s<loopLength;s+=.5){
    const c=carriage(s),rear=carriage(s-16.4),dx=c.x-rear.x,dz=c.z-rear.z
    const along=c.ux*rear.ux+c.uz*rear.uz,across=c.ux*rear.uz-c.uz*rear.ux
    const distance=Math.max(dx*c.ux+dz*c.uz,dx*rear.ux+dz*rear.uz)
    // На высоте маски в плане торец сужается до двух метров.
    assert.ok(distance-7.65*(1+along)-1.02*Math.abs(across)>.18,String(s))
    assert.ok(tramLimit(s)>=3.69&&tramLimit(s)<=12.5)
    for(const d of [-4.645,-2.705,2.705,4.645]){
      const x=c.x+c.ux*d,z=c.z+c.uz*d,h=tramHeight(x,z)
      const error=Math.abs(c.y+Math.tan(c.pitch)*d-ground(x,z)-h-.1)
      maxError=Math.max(error,maxError);rise=Math.max(rise,h)
    }
  }
  assert.ok(rise>8&&maxError<.09,String(maxError))
})

test('За полный круг 51 посадка, двери открываются только на платформе, движение непрерывное',()=>{
  const service=new TramService(),view=focus(station.s)
  service.simulate([view],[],0)
  const train=service.visible.find(t=>t.id===0)!
  const stops=new Set<number>()
  let length=0
  // Точка наблюдения над рельсами не препятствует движению.
  view.y=35
  for(let i=0;i<36000&&length<loopLength;i++){
    const old=train.s
    Object.assign(view,{x:service.cars[0].x,z:service.cars[0].z})
    service.simulate([view],[],.1)
    const d=wrapTrack(train.s-old)
    assert.ok(d<1.251)
    length+=d
    const [head,rear]=service.cars
    assert.equal(head.doors,rear.doors)
    if(head.doors>0){
      assert.equal(head.speed,0)
      assert.ok(platforms.some(p=>p.s===train.s))
      if(head.doors===1){
        assert.equal(service.stopName(0),platforms.find(p=>p.s===train.s)?.name)
        stops.add(train.s)
      }
    }
  }
  assert.ok(length>=loopLength)
  assert.equal(stops.size,platforms.length)
})

test('Стоящую машину на рельсах трамвай пропускает, на другом уровне идёт свободно',()=>{
  const p=focus(station.s-4)
  for(const hz of [15,30,60,120]){
    const t=new TramService()
    p.y=.09
    for(let i=0;i<10*hz;i++)t.simulate([p],[],1/hz)
    assert.equal(t.cars[0].speed,0)
    assert.equal(t.cars[0].doors,0)
    assert.ok(Math.hypot(p.x-t.cars[0].x,p.z-t.cars[0].z)>10.25)
    p.y=-6
    for(let i=0;i<10*hz;i++)t.simulate([p],[],1/hz)
    assert.equal(t.cars[0].doors,1)
    assert.equal(t.visible[0].s,station.s)
  }
})

test('Комната передаёт координату одной парой вагонов, после переноса и отключения трафика составов нет',()=>{
  const local=new Traffic(roads),remote=new TramService(),p=focus(station.s+50)
  local.reset(places.tram.target)
  for(let frame=0;frame<220;frame++){
    local.simulate([p],.1,.1*frame)
    const data=local.trams.snapshot(p)
    assert.ok(data.length)
    remote.receive(data)
    for(let i=0;i<6;i++)remote.interpolate(1/60,i/60)
    const a=local.trams.cars[0],b=remote.cars[0]
    assert.equal(remote.cars.length,data.length*2)
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1.3)
    assert.ok(a.speed===0||b.doors===0)
    if(a.doors>.9&&b.doors>.9)assert.equal(remote.stopName(b.trainId),local.trams.stopName(a.trainId))
  }
  remote.receive(local.trams.snapshot({x:0,z:0}))
  remote.interpolate(1/60,0)
  assert.equal(remote.cars.length,0)
  local.density=0;local.reset(p);local.simulate([p],.1,0)
  assert.equal(local.trams.cars.length,0)
  assert.equal(local.cars.length,0)
})
