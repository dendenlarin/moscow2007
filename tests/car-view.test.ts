import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {CarView,ParkedGrades,carVisibility,detailedNeighbor} from '../src/render/car-view'
import {TRAFFIC_SNAPSHOT,TRAFFIC_VIEW} from '../src/game/traffic'
import type {Roads} from '../src/world/roads'

test('За камерой не собираем поток, но у краёв кадра оставляем тени и свет фар',()=>{
  const view=new CarView(),camera=new PerspectiveCamera(60,1,.1,250)
  camera.position.set(0,1,0)
  camera.updateMatrixWorld()
  view.update(camera)
  assert.ok(view.visible(0,0,-45,false))
  assert.ok(!view.visible(0,0,45,true))
  assert.ok(view.visible(0,0,14,true))
  assert.ok(!view.visible(0,0,14,false))
  assert.ok(view.visible(34,0,-45,false))
  assert.ok(!view.visible(70,0,-45,true))
  camera.rotation.y=Math.PI
  camera.updateMatrixWorld()
  view.update(camera)
  assert.ok(view.visible(0,0,45,true))
  assert.ok(!view.visible(0,0,-45,true))
  camera.position.set(0,72,0)
  camera.rotation.set(-Math.PI/2,0,0)
  camera.updateMatrixWorld()
  view.update(camera)
  assert.ok(view.visible(8,-4,6,false))
})

test('Детальная машина соседа сохраняется на границе смены модели',()=>{
  for(const low of [true,false]){
    const r=low?42:70
    assert.ok(detailedNeighbor(r*r,low))
    assert.ok(!detailedNeighbor((r+2)**2,low))
    assert.ok(detailedNeighbor((r+2)**2,low,true))
    assert.ok(!detailedNeighbor((r+9)**2,low,true))
  }
})

test('Кузов и огни неизменны вблизи и плавно исчезают до края сетевого снимка',()=>{
  assert.ok(TRAFFIC_SNAPSHOT>TRAFFIC_VIEW)
  for(const radius of [98,118,138,TRAFFIC_VIEW]){
    assert.equal(carVisibility(55**2,radius),1)
    assert.equal(carVisibility((radius-18)**2,radius),.5)
    let before=1
    for(let d=radius-36;d<=radius+.1;d+=.1){
      const f=carVisibility(d*d,radius)
      assert.ok(f<=before&&before-f<.005)
      before=f
    }
    assert.equal(carVisibility(radius*radius,radius),0)
  }
})
test('Уклон парковки пересчитывается только после сдвига, разворота или смены уровня',()=>{
  const grades=new ParkedGrades()
  const car={x:212,y:.09,z:-114,heading:-.1,kind:'classic' as const,color:1}
  let checks=0
  const roads={atApproach:()=>{checks++;return false}} as unknown as Roads
  const tilt=grades.get(car,roads)
  for(let n=0;n<100;n++)assert.equal(grades.get(car,roads),tilt)
  assert.equal(checks,2)
  car.z+=.42
  const moved=grades.get(car,roads)
  assert.notEqual(moved,tilt)
  car.heading+=.08
  const turned=grades.get(car,roads)
  assert.notEqual(turned,moved)
  car.y=.06
  assert.notEqual(turned,grades.get(car,roads))
  assert.equal(checks,8)
})
