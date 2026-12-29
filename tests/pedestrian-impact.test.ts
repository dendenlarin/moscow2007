import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {pedestrianImpact,PedestrianImpact,type ImpactCar,type ImpactDriver} from '../src/game/pedestrian-impact'
import {makePerson,posePerson,poseWaitingPerson,poseImpactPerson} from '../src/models/street'
import {Residents} from '../src/render/residents'
import type {WalkerLine} from '../src/render/streets'
import type {Stage} from '../src/render/stage'

const car:ImpactCar={x:0,z:2.55,y:.09,heading:0,kind:'sedan',vx:0,vz:-12}
const traffic:ImpactDriver={x:0,z:2.55,y:.09,heading:0,kind:'sedan',active:true,stop:0,speed:12}
const contact=(c:ImpactCar|ImpactDriver)=>pedestrianImpact(0,0,.04,0,0,c,.05)
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`)
const at={x:0,z:0},shadows={add(){}}
const wait=(x:number):WalkerLine=>({a:{x,z:0},b:{x,z:-1},kind:'wait',style:4,phase:.68})
const stage=(walkers:WalkerLine[],lowDetail=false)=>({
  city:{walkers},scene:new T.Scene(),lowDetail,night:0,rain:0,playtime:true
}) as unknown as Stage

test('Бампер, задний ход, снос и скруглённый угол. Контакт между кадрами',()=>{
  const front=contact(car),back=contact({...car,z:-2.55,vz:12})
  const right=contact({...car,x:-2.55,z:0,heading:Math.PI/2,vx:12,vz:0})
  assert.ok(front&&back&&right)
  close(front.dz,-1);close(back.dz,1);close(right.dx,1)
  const side=contact({...car,x:-1.16,z:0,vx:6,vz:-4})
  assert.ok(side&&side.dx>.9&&side.dz<0)
  assert.equal(contact({...car,x:-1.132,z:2.53}),undefined)
  const corner=contact({...car,x:-1.132,z:2.39})
  assert.ok(corner&&corner.dx>0&&corner.dz<0)
  // За 84 мс хетчбэк успевает полностью проехать через исходную точку.
  const fast=pedestrianImpact(0,0,.04,0,0,{...car,kind:'hatch',z:-2.3,vz:-60},.084)
  assert.ok(fast&&fast.dz<0)
})

test('Стоянка, движение от человека, повторное перекрытие и разные уровни',()=>{
  assert.equal(contact({...car,vz:0}),undefined)
  assert.equal(contact({...car,vz:.1}),undefined)
  assert.equal(contact({...car,vz:12}),undefined)
  assert.equal(contact({...car,z:1.75}),undefined)
  assert.equal(contact({...car,y:4}),undefined)
  assert.equal(contact({...traffic,y:-3}),undefined)
  assert.equal(contact({...traffic,active:false}),undefined)
  assert.equal(contact({...traffic,stop:.3}),undefined)
  assert.equal(pedestrianImpact(0,0,.04,0,1.3,{...car,vz:0},.05),undefined)
  assert.equal(pedestrianImpact(0,0,.04,0,-1.3,{...car,vz:-1},.05),undefined)
  assert.ok(contact(traffic))
})

test('При касании один шаг. При ударе дуга с g=9,81, скольжение и плавный возврат на маршрут',()=>{
  const step=contact({...car,vz:-1})
  assert.ok(step&&!step.flight)
  step.advance(.2,0,0,0)
  assert.ok(step.step>0&&step.step<1&&step.z<0&&step.z>-.55)
  close(step.height,0)
  const hit=new PedestrianImpact(0,0,0,-1,14,0)
  assert.ok(hit.flight>new PedestrianImpact(0,0,0,-1,6,0).flight)
  hit.advance(hit.flight/2,0,0,0)
  close(hit.height,9.81*hit.flight**2/8)
  const half=hit.z
  hit.advance(hit.flight/2,0,0,0)
  close(hit.height,0);close(hit.z,2*half)
  hit.advance(.28,0,0,0)
  const stopped=hit.z
  assert.ok(stopped<2*half)
  hit.advance(.13,0,0,0)
  close(hit.z,stopped);close(hit.rise,0)
  let joined=false
  for(let i=1;i<=600;i++){
    const x=hit.x,z=hit.z,target=1.5*i/60
    const active=hit.advance(1/60,target,0,-Math.PI/2)
    assert.ok(Math.hypot(hit.x-x,hit.z-z)<=3.51/60)
    if(active)continue
    close(hit.x,target);close(hit.z,0);close(hit.height,0)
    close(Math.sin(hit.rotation),-1)
    joined=true
    break
  }
  assert.ok(joined)
})

test('Скелет каждого взрослого опирается на землю после падения. Пул сбрасывает позу',()=>{
  const point=new T.Vector3()
  for(let style=0;style<8;style++){
    const body=makePerson(style),fresh=makePerson(style)
    const mesh=body.children[0] as T.SkinnedMesh
    const bones=mesh.skeleton.bones
    const pose=(obj:T.Group)=>{
      obj.updateMatrixWorld(true)
      return (obj.children[0] as T.SkinnedMesh).skeleton.bones.map(b=>b.matrixWorld.toArray())
    }
    const hit=new PedestrianImpact(0,0,0,1,13,0)
    const advance=(dt:number)=>{
      hit.advance(dt,0,0,0)
      posePerson(body,1,1.4)
      poseImpactPerson(body,hit,style%2?1:-1)
      body.updateMatrixWorld(true)
      for(const b of bones)assert.ok(b.matrixWorld.elements.every(Number.isFinite))
    }
    advance(hit.flight/2)
    assert.ok(Math.abs(bones[9].rotation.z)>.4&&Math.abs(bones[10].rotation.z)>.4)
    assert.ok(bones[5].rotation.x<-.5&&bones[6].rotation.x<-.5)
    advance(hit.flight/2+.3)
    assert.ok(bones[0].rotation.x>1.4)
    let min=Infinity,max=-Infinity,bound=0
    const sphere=mesh.boundingSphere!
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      mesh.getVertexPosition(i,point)
      min=Math.min(min,point.y);max=Math.max(max,point.y)
      bound=Math.max(bound,point.distanceToSquared(sphere.center))
    }
    assert.ok(min>-.02&&min<.02&&max<.85,`Стиль ${style}, границы ${min}…${max}`)
    assert.ok(bound<=sphere.radius**2,'Границы видимости, стиль '+style)
    poseWaitingPerson(body,2.1,.68)
    poseWaitingPerson(fresh,2.1,.68)
    assert.deepEqual(pose(body),pose(fresh))
    advance(.88)
    assert.ok(bones[0].position.y>.37&&bones[0].position.y<.76)
    posePerson(body,3,1.2)
    posePerson(fresh,3,1.2)
    assert.deepEqual(pose(body),pose(fresh))
  }
})

test('Трафик задевает только одного из пары. Возврат на исходный движущийся маршрут',()=>{
  const pair:WalkerLine={a:{x:0,z:4},b:{x:0,z:-20},kind:'pair',style:2,phase:0}
  const actual=stage([pair]),baseline=stage([pair])
  const pool=new Residents(),reference=new Residents()
  let moved=false
  for(let i=0;i<=300;i++){
    const time=4/1.03+i*.04
    pool.update(actual,at,time,shadows,.04,undefined,i?[]:[{...traffic,x:-1,speed:14}])
    reference.update(baseline,at,time,shadows)
    const [a,b]=actual.scene.children,[c,d]=baseline.scene.children
    if(a.position.distanceTo(c.position)>1)moved=true
    assert.ok(b.position.equals(d.position))
    if(i===300)assert.ok(a.position.equals(c.position))
  }
  assert.ok(moved)
})

test('Реакция остаётся у своего маршрута при перестановке моделей. Машина остановилась',()=>{
  const lines=[wait(0),wait(6)],s=stage(lines),pool=new Residents()
  pool.update(s,at,0,shadows,.05,car)
  lines.reverse()
  const stopped={...car,vz:0}
  for(let i=1;i<=220;i++){
    pool.update(s,at,i*.05,shadows,.05,stopped)
    const [a,b]=s.scene.children
    close(a.position.x,6);close(a.position.z,0)
    if(i===20)assert.ok(b.position.z< -1)
    if(i>=190){close(b.position.z,0);close(b.position.y,.04)}
  }
  assert.equal(s.scene.children.length,2)
})

test('Отдельные лимиты реакций и игр. Маршрут сверх бюджета не читает координаты',()=>{
  for(const low of [true,false]){
    const count=low?17:31,limit=low?3:6,games=low?1:3
    const lines=Array.from({length:count},(_,i)=>wait((i-count/2)/25))
    const skipped={...wait(0),get a():never{throw Error('Лишняя геометрия')}}
    lines.push(skipped)
    for(let i=0;i<games;i++)lines.push({...wait(0),kind:'game',a:{x:-3,z:0},b:{x:3,z:0}})
    lines.push({...wait(0),get kind():never{throw Error('Оба лимита исчерпаны')}})
    const s=stage(lines,low),pool=new Residents()
    pool.update(s,at,0,shadows,.05,car)
    const active=s.scene.children.filter(c=>c.visible)
    assert.equal(active.length,count+games)
    assert.equal(active.filter(c=>c.name==='yard-ball'&&c.position.y===0).length,games)
    assert.equal(active.filter(c=>c.position.y>.04).length,limit)
  }
})

test('Ночью и в дождь пропускаются скрытые маршруты, нулевой шаг не создаёт контакт',()=>{
  const hidden={...wait(0),phase:.1,get a():never{throw Error('Скрытый маршрут')}}
  const game:WalkerLine={...wait(0),kind:'game',get a():never{throw Error('Скрытая игра')}}
  for(const [night,rain] of [[1,0],[0,1]]){
    const s=stage([hidden,game,{...wait(0),phase:.9}])
    Object.assign(s,{night,rain,playtime:false})
    new Residents().update(s,at,0,shadows,0,car,[traffic])
    assert.equal(s.scene.children.length,1)
    close(s.scene.children[0].position.y,.04)
  }
})

test('Удар машины друга. Приземление перед стеной, затем возврат к остановке',()=>{
  const s=stage([wait(0)]),pool=new Residents()
  let probes=0,furthest=0
  Object.assign(s.city,{world:{blocked(x:number,z:number,r:number){probes++;return z-r< -3}}})
  for(let i=0;i<200;i++){
    pool.update(s,at,i*.05,shadows,.05,undefined,[],i?[]:[car])
    const z=s.scene.children[0].position.z
    furthest=Math.max(furthest,-z)
    if(i===199)close(z,0)
  }
  assert.ok(furthest>.85&&furthest<1.6)
  assert.ok(probes>0&&probes<=12,'Стена проверяется только при начале реакции')
})
