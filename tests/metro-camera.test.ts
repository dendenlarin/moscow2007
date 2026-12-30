import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from './fixture.ts'
import {Commute} from '../src/game/commute.ts'
import {metroPoint} from '../src/world/metro.ts'
import {overheadBlend,seesStreet,streetBlend} from '../src/render/metro-camera.ts'

const trip=new Commute(fixture().hero)

test('На внутренней лестнице Профсоюзной и Академической соседний вход не тянет камеру на дорогу',()=>{
  let samples=0
  for(const s of trip.metro.stations.filter(s=>s.id==='profsoyuznaya'||s.id==='akademicheskaya')){
    for(const run of s.rooms){
      if(run.zone!=='stairs'||run.a.y!==s.y)continue
      for(let z=run.a.z+Math.sign(run.a.z)*.125;Math.abs(z)<Math.abs(run.b.z);z+=Math.sign(z)*.25){
        const p=metroPoint(s,0,z),d=trip.paths.closest(p,24)
        if(!d)continue
        const floor=trip.metro.floor(p.x,p.z,s.y)!
        assert.equal(floor.zone,'stairs')
        assert.equal(seesStreet(d,p,floor.y),false,d.entry.id)
        assert.equal(streetBlend(d,p,floor.y,d.entry.outside),0,d.entry.id)
        samples++
      }
    }
  }
  assert.ok(samples>30)
})

test('У порога плавно совмещаем оба ракурса только с допустимым положением объектива',()=>{
  for(const d of trip.paths.doors){
    const at=(a:number,b=0)=>({x:d.x+a*d.ux+b*d.uz,z:d.z+a*d.uz-b*d.ux})
    const start=at(d.street),eye=at(d.street-3.4)
    for(const b of [0,d.half,-d.half])assert.ok(seesStreet(d,at(d.street,b),d.y),d.entry.id)
    assert.equal(streetBlend(d,start,d.y,eye),1)
    assert.equal(streetBlend(d,start,d.y,at(3)),0)
    assert.equal(streetBlend(d,start,d.y,at(-1,d.half+.01)),0)
    assert.equal(streetBlend(d,start,d.y-2,eye),0)
    let prev=1
    for(let i=1;i<=40;i++){
      const a=i/10+d.street,value=streetBlend(d,at(a),d.y-i*.04,at(a-3.4))
      assert.ok(value<=prev&&value>=0,d.entry.id)
      prev=value
    }
    assert.equal(prev,0)
  }
})

test('Обзор сверху успевает опуститься на тротуаре до проёма',()=>{
  for(const d of trip.paths.doors){
    let prev=1
    for(let i=50;i>=0;i--){
      const u=d.street-i/10
      const value=overheadBlend(d,{x:d.x+d.ux*u,z:d.z+d.uz*u})
      assert.ok(value<=prev&&prev-value<.031,d.entry.id)
      prev=value
    }
    assert.ok(prev<1e-8,d.entry.id)
  }
})
