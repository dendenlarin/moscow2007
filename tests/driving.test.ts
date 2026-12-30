import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Box3,Mesh} from 'three'
import {Motion,idle,collideBox,collidePolygon} from '../src/game/physics'
import {Save,kinds} from '../src/game/save'
import {jobs,Journey} from '../src/game/journey'
import {Traffic} from '../src/game/traffic'
import {makeCar,CAR_SIZE} from '../src/models/cars'
import {sights} from '../src/models/sights'
import {bearing,distance} from '../src/math'
import {roads,fixture} from './fixture'

const gas={...idle,gas:1},dt=1/120
const street={parked:[],obstacles:[]}

test('Силовая установка, торможение и задняя передача',()=>{
  const m=new Motion()
  for(let i=0;i<480;i++)m.drive(gas,'sedan',dt,false,0)
  assert.ok(m.speed>24 && m.speed<35 && m.z < -55)
  assert.ok(m.gear>1)
  for(let i=0;i<520;i++)m.drive({...idle,gas:-1},'sedan',dt,false,0)
  assert.ok(m.speed<0 && m.gear<0)
  for(let i=0;i<350;i++)m.drive({...idle,handbrake:true},'sedan',dt,false,0)
  assert.equal(Math.abs(m.speed),0)
})
test('Ускорение расходуется, занос уводит заднюю ось',()=>{
  const m=new Motion()
  for(let i=0;i<360;i++)m.drive({...gas,boost:true},'sedan',dt,false,0)
  const before=m.speed
  assert.ok(m.boost<.1 && m.speed>35)
  for(let i=0;i<90;i++)m.drive({...idle,steer:1,handbrake:true},'sedan',dt,false,0)
  assert.ok(m.drift && m.heading>.25 && m.speed<before && Math.abs(m.slip)>4)
  assert.ok(m.x>0 && m.boost>.06)
})
test('Удар о повёрнутую машину и стену прерывает движение внутрь',()=>{
  const m=new Motion()
  m.vz=12
  const body={x:0,z:2,w:1.75,d:4.7,heading:Math.PI*.5}
  assert.ok(collideBox(m,0,.7,.8,body))
  assert.ok(m.vz<0 && m.z<0)
  m.snap({x:0,z:-.2,heading:0})
  m.vz=9
  collidePolygon(m,m.x,m.z,.7,[-3,0,3,0,3,4,-3,4])
  assert.ok(m.z<=-.699 && m.vz<0)
})
test('Оставленная машина остаётся доступной, герой может выйти, пройти и вернуться',async()=>{
  const {world,hero}=fixture()
  await world.load(hero.motion)
  const pos={x:hero.motion.x,z:hero.motion.z}
  hero.interact(street,[])
  assert.ok(hero.walking)
  for(let i=0;i<60;i++)hero.update(dt,gas,hero.motion.heading,0,street,[])
  assert.ok(distance(pos,hero.motion)>1.5)
  hero.interact(street,[])
  assert.ok(!hero.walking)
  assert.ok(distance(pos,hero.motion)<.05)
  assert.equal(hero.emptyCars.length,0)
})
test('Машины трафика движутся по доступным направлениям, плотность регулируется',()=>{
  const {hero}=fixture()
  const traffic=new Traffic(roads)
  traffic.reset(hero.motion)
  assert.ok(traffic.cars.length>6)
  for(let i=0;i<480;i++){
    traffic.update(hero.motion,1/60,i/60,0)
    for(const c of traffic.cars)if(c.active&&!c.patrol){
      assert.ok(roads.canGo(c.edge,c.from))
      assert.ok(Number.isFinite(c.x+c.z))
      assert.ok(c.speed>=0)
    }
  }
  traffic.density=0
  traffic.reset(hero.motion)
  assert.equal(traffic.cars.length,0)
})
test('Каждый заказ имеет путь, выплата однократная и покупка учитывает баланс',()=>{
  const {hero}=fixture()
  const task=new Journey(hero)
  for(const [id,job] of jobs.entries()){
    hero.teleport(task.places[job.stops[0]].target)
    const balance=hero.cash
    task.start(id)
    assert.ok(task.route,job.title)
    if(hero.road.court!==undefined){
      const first=task.route.points.find(p=>distance(hero.motion,p)>1)!
      assert.ok(Math.cos(hero.motion.heading-bearing(hero.motion,first))>.98,job.title)
    }
    hero.motion.vx=2
    task.update(.12)
    let visited=0
    while(task.job>=0 && visited<65){
      assert.ok(task.route,job.title)
      const p=task.target!
      hero.motion.stop()
      hero.motion.x=p.x;hero.motion.z=p.z;hero.motion.y=(p.y??0)+.09
      task.update(.15)
      visited++
    }
    assert.equal(task.job,-1)
    assert.ok(visited===(job.ring?Math.ceil(108632/2000):job.stops.length-1))
    task.update(.1)
    assert.equal(hero.cash,balance+job.pay)
    assert.ok(task.records[id]>0)
  }
  const save=new Save()
  const cash=hero.cash
  assert.ok(save.pick(hero,'suv',0x484848))
  assert.equal(hero.cash,cash-3500)
  assert.ok(save.pick(hero,'suv',0x484848))
  assert.equal(hero.cash,cash-3500)
  hero.cash=0
  assert.ok(!save.pick(hero,'bus',0xeeeeee))
  assert.ok(hero.car.kind==='suv')
})
test('Опоздание завершает заказ без выплаты, навигация вне задания остаётся доступной',()=>{
  const {hero}=fixture()
  const j=new Journey(hero)
  j.start(1)
  hero.motion.vx=1
  const balance=hero.cash
  j.update(700)
  assert.equal(j.job,-1)
  assert.equal(hero.cash,balance)
  j.mark(j.places.arbat.target,'Арбат')
  assert.ok(j.route && j.meters>1000)
  j.cancel()
  assert.equal(j.target,null)
})
test('Габариты всех подробных и упрощённых моделей в метрах',()=>{
  for(const kind of kinds)for(const detail of [false,true]){
    const car=makeCar(kind,0xa53825,detail)
    const s=new Box3().setFromObject(car).getSize(new Vector3())
    const size=CAR_SIZE[kind]
    assert.ok(Math.abs(s.x-size.width)<.34 && Math.abs(s.z-size.length)<.29,kind+' '+s.toArray())
    assert.ok(s.y>1.1 && s.y<4.2)
    assert.ok(car.children.length===1 && car.children[0] instanceof Mesh)
  }
  for(const sight of sights){
    const s=new Box3().setFromObject(sight.build()).getSize(new Vector3())
    assert.ok(Number.isFinite(s.y)&&s.y>5 && s.x>1,sight.name)
  }
})

test('Урон принадлежит автомобилю при выходе, перекраске, записи и ручном ремонте',()=>{
  const {hero}=fixture(),save=new Save()
  hero.damage=71
  hero.car.dents=0xc022eab3
  hero.interact(street,[])
  assert.equal(hero.emptyCars[0].dents,0xc022eab3)
  hero.interact(street,[])
  assert.equal(hero.car.dents,0xc022eab3)
  assert.equal(hero.damage,71)
  assert.ok(save.pick(hero,'sedan',0x1e6099))
  assert.equal(hero.car.dents,0xc022eab3)
  save.write(hero,new Journey(hero))
  hero.repair()
  assert.equal(hero.car.dents,0)
  assert.equal(hero.damage,0)
  save.restore(hero,new Journey(hero))
  assert.equal(hero.car.dents,0xc022eab3)
  hero.interact(street,[])
  hero.repair()
  hero.interact(street,[])
  assert.equal(hero.damage,0)
  assert.equal(hero.car.dents,0)
  assert.ok(save.pick(hero,'classic',0xf3ddad))
  assert.equal(hero.car.dents,0)
})

test('Мотоцикл доступен сразу, наклоняется внутрь поворота и оставляет пустое седло на стоянке',()=>{
  const {hero}=fixture(),save=new Save()
  const cash=hero.cash
  assert.ok(save.pick(hero,'bike',0xab2b24))
  assert.equal(hero.cash,cash)
  assert.equal(hero.motion.kind,'bike')
  const m=hero.motion
  for(let i=0;i<120;i++)m.drive(gas,'bike',dt,false,0)
  assert.ok(m.speed>10)
  for(let i=0;i<60;i++)m.drive({...gas,steer:1},'bike',dt,false,0)
  assert.ok(m.roll<-.28&&m.roll>=-.55)
  for(let i=0;i<180;i++)m.drive(idle,'bike',dt,false,0)
  assert.ok(Math.abs(m.roll)<.01)
  m.stop()
  hero.interact(street,[])
  assert.ok(hero.walking)
  assert.equal(hero.emptyCars[0].kind,'bike')
  hero.interact(street,[])
  assert.ok(!hero.walking)
  assert.equal(hero.vehicle.kind,'bike')
})
