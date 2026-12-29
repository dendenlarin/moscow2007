import test from 'node:test'
import assert from 'node:assert/strict'
import {model,roads} from './fixture'
import {BRIDGE} from '../src/world/roads'
import {distance} from '../src/math'
import {waterline,shipAt,period,interval,fairway} from '../src/world/shipping'
import {ground,DATUM} from '../src/world/relief'
import {waterfront} from '../src/models/sights/waterfront'
import {crossingGeometry} from '../src/render/crossings'
import {mainSpans} from '../src/world/river-crossings'
import {facadeView} from '../src/render/facade-view'
import {city,places} from './fixture'
import {ports,waterViews} from '../src/world/landmarks'

import {passengerShip} from '../src/models/ship'

test('Двухпалубный теплоход вписывается в габарит и использует общую геометрию',()=>{
  const boat=passengerShip()
  assert.equal(boat.children.length,1)
  const g=boat.children[0].geometry
  assert.ok(g.getAttribute('position').array.every(Number.isFinite))
  const {min,max}=g.boundingBox
  assert.ok(max.x-min.x>=38.12&&max.x-min.x<38.4)
  assert.ok(max.z-min.z>=6.49&&max.z-min.z<6.7)
  assert.ok(max.y>5.5&&max.y<5.91)
  assert.ok(g.index.count<22000)
  g.dispose()
})

test('Оба направления и развороты остаются в русле без столкновений с мостами и следующими судами',()=>{
  let traveled=0,under=Infinity
  const crossings=new Set<string>()
  let last=shipAt(0)
  for(let t=0;t<period;t+=.42){
    const p=shipAt(t),u=Math.cos(p.rotation),v=-Math.sin(p.rotation)
    const delta=distance(p,last)
    assert.ok(delta<2.96,JSON.stringify([t,delta]))
    traveled+=delta
    for(let i=1;i<=10;i++){
      const other=shipAt(t+i*interval)
      if(distance(p,other)>52)continue
      // Корпуса встречных судов расходятся бортами. Проверяем
      // проекции обоих габаритов на продольную и поперечную оси.
      const dx=other.x-p.x,dz=other.z-p.z,angle=p.rotation-other.rotation
      const a=Math.abs(Math.sin(angle)),b=Math.abs(Math.cos(angle))
      assert.ok(Math.abs(dx*u+dz*v)>20*(1+b)+4*a ||
        Math.abs(dz*u-dx*v)>4*(1+b)+20*a,JSON.stringify([t,p,other]))
    }
    for(const a of [-19.1,0,19.1])for(const b of [-3.35,3.35]){
      const x=p.x+u*a-v*b,z=p.z+v*a+u*b,y=model.water(x,z)
      if(!y||Math.abs(y-waterline)>.01)assert.fail(JSON.stringify([t,p,x,z,y]))
    }
    const bridge=roads.nearest(p,21,(_,f)=>!!(f&BRIDGE))
    if(bridge&&bridge.distance<roads.width[bridge.id]*.5+1.7){
      const clearance=ground(bridge.x,bridge.z)+DATUM+bridge.y-waterline-1.42
      under=Math.min(under,clearance)
      crossings.add(roads.name(bridge.id))
      assert.ok(fairway(p.x,p.z))
    }
    last=p
  }
  assert.ok(traveled>29000&&traveled<30000,traveled+' м')
  assert.ok(distance(last,shipAt(0))<3)
  assert.ok(under>6.04,'Осталось '+under+' м')
  assert.ok(crossings.size>=8,[...crossings].join(', '))
})

test('Мосты собраны в отдельных буферах и привязаны к руслу, у всех причалов вид с воды',()=>{
  const w=city()
  for(const p of mainSpans){
    const geometry=crossingGeometry(p,roads)
    assert.ok(geometry.getAttribute('position').array.every(Number.isFinite),p.name)
    assert.ok(geometry.index.count>900&&geometry.index.count<240000,p.name)
    geometry.computeBoundingBox()
    const {min,max}=geometry.boundingBox
    assert.ok(min.y<waterline-DATUM&&max.y>waterline-DATUM+10,p.name)
    geometry.dispose()
  }
  for(const item of waterfront){
    const model=item.build([3.9])
    const g=model.children[0].geometry
    assert.ok(g.getAttribute('position').array.every(Number.isFinite))
    assert.ok(g.index.count>600&&g.index.count<150000)
    assert.equal(item.elevation,waterline)
    g.dispose()
  }
  for(const [key,mark] of Object.entries({...ports,...waterViews})){
    const site=places[key]
    assert.equal(site.view,mark)
    const shot=facadeView(w,site.target,mark)
    assert.ok(shot&&shot.y>waterline-DATUM+5.9,site.title)
    if(key in ports)assert.ok(model.water(shot.cx,shot.cz),site.title)
  }
})
