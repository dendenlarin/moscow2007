import assert from 'node:assert/strict'
import test from 'node:test'
import {fixture,model,places,roads} from './fixture'
import {idle} from '../src/game/physics'
import type {Street} from '../src/game/player'
import {Batch} from '../src/render/batch'
import type {Address} from '../src/render/plates'
import {rioBasement} from '../src/render/rio-parking'
import {atFront,garage} from '../src/world/rio'
import {alongRio,downRio,garageTurn,garageBlocked,garageFloor,garageLevel,garageView,supports,wash} from '../src/world/rio-deck'
import {grade} from '../src/world/grade'
import {ground} from '../src/world/relief'

const {axis,half,start,end,back,left,right,roof}=garage
const lower=(u:number,v:number)=>{
  const p=atFront(u,v)
  return {...p,y:garageFloor(u,v)-ground(p.x,p.z)}
}
function hall(){
  const b=new Batch(),plates:Address[]=[],street:Street={parked:[],obstacles:[]}
  rioBasement(b,plates,street.parked)
  return {street,b,plates}
}

test('Въезд РИО совпадает с краем асфальта, плавно уходит под землю и не пробивает двор',()=>{
  for(const u of [axis-half,axis-2,axis,axis+2,axis+half]){
    assert.ok(Math.abs(lower(u,start).y-.058)<1e-5)
    let last=garageFloor(u,start)
    for(let i=1;i<=(end-start)*10;i++){
      const v=start+i/10,p=lower(u,v)
      const floor=garageFloor(u,v)
      assert.ok(Math.abs(floor-last)<.0145)
      assert.ok(Math.abs(garageLevel(p.x,p.z,p.y)!-p.y)<1e-5)
      last=floor
    }
  }
  const p=lower(axis,27),h=garageTurn-Math.PI
  assert.ok(grade(p.x,p.z,Math.sin(h),-Math.cos(h),4,roads,p.y)<-.11)
  assert.ok(model.cuts.blocked(p.x,p.z))
  for(let u=left;u<=right;u++)for(let v=end;v<=back;v++) {
    const {x,z,y}=lower(u,v)
    assert.ok(-y>roof+.3)
    assert.equal(garageLevel(x,z,.09),undefined)
    assert.ok(Math.abs(garageLevel(x,z,y)!-y)<1e-5)
  }
})

test('У мойки и колонн есть препятствия только в зале, подписи и отдельные машины',()=>{
  const {b,plates,street}=hall()
  assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
  assert.ok(plates.some(p=>p.name.includes('|АВТОМОЙКА|')))
  assert.ok(street.parked.length>=30)
  assert.equal(new Set(street.parked.map(p=>p.key)).size,street.parked.length)
  for(const p of street.parked){
    assert.ok(!garageBlocked(p.x,p.z,p.y,.9))
    assert.ok(Math.abs(garageLevel(p.x,p.z,p.y)!-p.y)<.001)
  }
  for(const p of [...supports,wash]){
    assert.equal(garageBlocked(p.x,p.z,-4,.32),true)
    assert.equal(garageBlocked(p.x,p.z,.09,.32),false)
  }
  const eye=atFront(3,53)
  assert.ok(garageView(eye.x,eye.z,Math.sin(garageTurn),-Math.cos(garageTurn),8)<4)
})

test('На машине со старта РИО можно спуститься, выйти на −1, сесть и вернуться наверх',async()=>{
  const {hero,world}=fixture(),{street}=hall(),m=hero.motion
  const p=places.rioParking.target
  await world.load(p,230)
  hero.teleport(p)
  m.heading=garageTurn-Math.PI
  const u=alongRio(m.x,m.z)
  const v=()=>downRio(m.x,m.z)
  function drive(gas:number){
    let before=ground(m.x,m.z)+m.y
    for(let frame=0;frame<1100;frame++){
      hero.update(1/60,{...idle,gas},m.heading,0,street,[])
      const y=ground(m.x,m.z)+m.y
      assert.ok(Math.abs(y-before)<.13,`перепад ${y-before} м при v=${v()}`)
      assert.equal(m.lastImpact,0)
      assert.ok(Math.abs(alongRio(m.x,m.z)-u)<.15)
      if(gas>0?v()>=65:v()<start-1)break
      before=y
    }
    m.stop()
  }
  drive(1)
  assert.ok(v()>=65&&m.y< -3)
  assert.match(hero.street,/Парковка −1/)
  hero.interact(street,[])
  assert.equal(hero.walking,true)
  hero.update(1/60,idle,m.heading,0,street,[])
  assert.ok(m.y< -3)
  hero.interact(street,[])
  assert.equal(hero.walking,false)
  drive(-1)
  assert.ok(v()<start&&m.y>0)
  assert.doesNotMatch(hero.street,/Парковка/)
})
