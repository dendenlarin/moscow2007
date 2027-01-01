import test from 'node:test'
import assert from 'node:assert/strict'
import {roads as g,city} from './fixture.ts'
import {Traffic,signalRed,type Driver} from '../src/game/traffic.ts'
import {drivingOffset} from '../src/world/route.ts'
import {CAR_SIZE} from '../src/models/cars/spec.ts'
import {Batch} from '../src/render/batch.ts'
import {roadSegment} from '../src/render/streets.ts'
import {ground} from '../src/world/relief.ts'

test('Крестьянская Застава — две зебры вне соседней дороги, торможение до полос',async()=>{
  const world=city()
  await world.load({x:3095.8,z:2018.3},190)
  for(const [edge,other] of [[184228,192824],[192824,184228]]){
    const len=g.len[edge],a=g.a[edge],n=g.b[edge],b=new Batch()
    b.level=null
    roadSegment(b,{props:[],cars:[],obstacles:[],plants:[],walks:[]},g,world,edge)
    const u=(g.x[n]-g.x[a])/len,v=(g.z[n]-g.z[a])/len
    const m=g.a[other],du=(g.x[n]-g.x[m])/g.len[other],dv=(g.z[n]-g.z[m])/g.len[other]
    let stripes=0
    for(let i=0;i<b.size;i++){
      const [x,y,z]=b.pos.slice(3*i,3*i+3)
      if(Math.abs(y-ground(x,z)-.081)>.0005)continue
      const dx=x-g.x[n],dz=z-g.z[n],back=-dx*u-dz*v
      if(back<19)assert.ok(Math.abs(dx*dv-dz*du)>g.width[other]/2,'разметка на соседней дороге')
      if(Math.abs(back-15.5)<1.66)stripes++
    }
    assert.ok(stripes>=14*4)
    for(let d=-8.65;d<=8.65;d+=.25){
      const p=g.point(edge,1-15.5/len,d)
      assert.ok(!world.blocked(p.x,p.z,.31))
    }
    const traffic=new Traffic(g),p=g.point(edge,0,drivingOffset(g,edge,0,0))
    const car:Driver={...p,id:1,edge,from:a,done:0,lane:0,kind:'sedan',speed:10,color:0,
      cruise:1,steer:0,stop:0,phase:0,brake:false,active:true,patrol:false}
    traffic.density=0
    traffic.cars.push(car)
    const focus=[{x:3095,z:2018,y:30,heading:0,speed:0}]
    const red=signalRed(p.heading,0)?0:11
    for(let i=0;i<160;i++)traffic.simulate(focus,.05,red+i*.05)
    const front=len-car.done-CAR_SIZE.sedan.length/2
    assert.ok(car.active&&car.speed<.1&&front>18.1&&front<19.5)
    for(let i=0;i<30;i++)traffic.simulate(focus,.05,red+11+i*.05)
    assert.ok(car.speed>1)
  }
})
