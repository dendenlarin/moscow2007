import test from 'node:test'
import assert from 'node:assert/strict'
import {carMass,collideBox,collidePolygon,idle,Motion,SurfaceContacts} from '../src/game/physics'
import {collideCar,contactMotion,laneBlend,stepDriverContact,stepParkedContact} from '../src/game/car-contact'
import {hitPair,hitTraffic,trafficFrame,chainContacts} from '../server/impacts'
import {bitAway,bitFoot,type Bump,type Pose} from '../src/net/protocol'
import {Player,type Street} from '../src/game/player'
import {Traffic,type Driver} from '../src/game/traffic'
import {shapes,type CarKind} from '../src/models/cars/spec'
import {Roads} from '../src/world/roads'
import {CHUNK,CityData} from '../src/world/tiles'

const dt=1/120
const close=(actual:number,expected:number,epsilon=1e-6)=>
  assert.ok(Math.abs(actual-expected)<epsilon,`получено ${actual}, ожидалось ${expected} ± ${epsilon}`)
const parked=(x=0,z=-4.62,kind:CarKind='sedan')=>({x,z,heading:0,kind,y:.09,color:0,key:'p'+x+'_'+z})
const driver=(speed:number):Driver=>({
  ...parked(),id:1,edge:0,from:1,done:25-4.62,lane:0,speed,heading:Math.PI,
  cruise:1,steer:0,stop:0,phase:0,brake:false,active:true,patrol:false
})

// Единственное прямое звено от (0,25) до (0,-25). Город без построек,
// светофоров и загрузки карты. Для проверки путепровода поднимаем оба конца.
function road(level=0){
  const bounds=[-500,-500,500,500]
  const header=new TextEncoder().encode(JSON.stringify({version:1,nodes:2,edges:1,ways:1,names:['Тест'],bounds,km:{}}))
  const offset=4+Math.ceil(header.length/4)*4
  const bytes=new Uint8Array(offset+20+12)
  new DataView(bytes.buffer).setUint32(0,offset-4,true)
  bytes.fill(32,4,offset);bytes.set(header,4)
  new Int32Array(bytes.buffer,offset,4).set([0,250,0,-250])
  new Uint32Array(bytes.buffer,offset+20,3).set([0,1,(16+4)<<16])
  const g=new Roads(bytes)
  g.y.fill(level)
  const world=new CityData({version:1,chunk:CHUNK,layers:{},bounds})
  return {g,hero:new Player(g,world,g.point(0,.5))}
}

test('Прямой удар двух седанов сохраняет импульс и даёт короткий накат без второго толчка',()=>{
  const a=new Motion(),b=parked()
  a.vz=-20
  close(collideCar(a,b),20)
  const v=contactMotion(b)!
  close(a.vz,-8.5);close(v.vz,-11.5)
  close(a.speed,8.5);close(a.yaw,0);close(v.yaw,0)
  close(a.z,.05,.001);close(b.z,-4.67,.001)
  assert.ok(a.vz*a.vz+v.vz*v.vz<400)
  a.lastImpact=0
  for(let i=0;i<20;i++)close(collideCar(a,b),0)
  close(a.lastImpact,0);close(a.vz,-8.5);close(v.vz,-11.5)
  for(let i=0;i<30;i++)stepParkedContact(b,dt)
  assert.ok(b.z< -6.5&&b.z> -7.6)
  for(let i=0;i<300;i++)stepParkedContact(b,dt)
  const stop=b.z
  assert.ok(stop< -8&&stop> -12)
  assert.equal(contactMotion(b),undefined)
  stepParkedContact(b,1)
  close(b.z,stop)
})

test('При той же скорости хэтчбек отлетает дальше автобуса, тяжёлая машина меньше смещается',()=>{
  function strike(kind:CarKind){
    const z=.1-(shapes.sedan.length+shapes[kind].length)*.5
    const a=new Motion(),b=parked(0,z,kind)
    a.vz=-20
    close(collideCar(a,b),20)
    const v=contactMotion(b)!
    close(carMass.sedan*a.vz+carMass[kind]*v.vz,-20*carMass.sedan)
    return {speed:-v.vz,shift:z-b.z,remaining:-a.vz}
  }
  const light=strike('hatch'),heavy=strike('bus')
  assert.ok(light.speed>12&&heavy.speed<3&&heavy.speed>2)
  assert.ok(light.shift>heavy.shift*4&&light.remaining>9&&heavy.remaining<1)
})

test('Касание бортом гасит сближение, сохраняет ход вдоль борта и передаёт поперечную скорость',()=>{
  const a=new Motion(),b=parked(1.76,0)
  a.vx=2;a.vz=-24
  close(collideCar(a,b),2)
  const v=contactMotion(b)!
  assert.ok(a.vz< -23.5&&v.vx>1&&v.vx<1.2&&a.vx<v.vx)
  close(a.vx+v.vx,2);close(a.vz+v.vz,-24)
  assert.ok(a.x<0&&b.x>1.76)
})

test('Удар краем бампера поворачивает оба кузова, направление меняется зеркально',()=>{
  for(const sign of [-1,1]){
    const a=new Motion(),b=parked(sign*1.1,-4.65)
    a.vz=-14
    close(collideCar(a,b),14)
    const v=contactMotion(b)!
    assert.ok(a.yaw*sign>.2&&v.yaw*sign>.2)
    assert.ok(Math.max(Math.abs(a.yaw),Math.abs(v.yaw))<=3.6)
    for(let i=0;i<30;i++){
      a.drive(idle,'sedan',dt,false,0)
      stepParkedContact(b,dt)
    }
    assert.ok(a.heading*sign>.03&&b.heading*sign>.03)
    a.stop();a.drive(idle,'sedan',dt,false,0)
    close(a.yaw,0)
  }
})

test('Поперечную машину разворачивает от удара за центром борта',()=>{
  const a=new Motion(),b=parked(1.35,-3.19)
  b.heading=Math.PI/2
  a.vz=-14
  close(collideCar(a,b),14)
  const v=contactMotion(b)!
  assert.ok(v.yaw>1.5&&v.yaw<=3.6&&v.vz< -4)
  close(a.vz+v.vz,-14);close(a.vx+v.vx,0)
  stepParkedContact(b,.1)
  assert.ok(b.heading>Math.PI/2+.1&&b.z< -3.5)
})

test('Встречная машина откатывается против своего курса и продолжает путь с новой точки',()=>{
  const {g}=road(),a=new Motion(),b=driver(16)
  a.vz=-16
  close(collideCar(a,b),32)
  close(a.vz,2.4);close(contactMotion(b)!.vz,-2.4)
  assert.ok(b.stop>0&&b.brake&&b.speed>=0)
  const initial=b.z
  for(let i=0;i<150;i++){
    const before=b.z
    stepDriverContact(b,dt,g)
    assert.ok(b.z<=before+1e-7&&before-b.z<.021&&b.speed>=0)
  }
  assert.ok(b.z<initial-.5)
  close(b.done,25+b.z)
  assert.equal(contactMotion(b),undefined)
  b.speed=4
  const target={x:5,z:b.z-3}
  const alpha=laneBlend(b,target,.7,dt)
  assert.ok(alpha>0&&alpha*Math.hypot(5,3+b.speed*dt)<=b.speed*dt)
})

test('Traffic продолжает накат попутной машины при stop и возвращает управление без скачка назад',()=>{
  const {g,hero}=road(),traffic=new Traffic(g)
  const car={...driver(7),from:0,heading:0,done:25+4.62}
  traffic.cars.push(car)
  hero.motion.vz=-18
  close(collideCar(hero.motion,car),11)
  close(car.speed,13.325)
  hero.motion.stop()
  const start=car.z
  for(let i=0;i<60;i++){
    const z=car.z
    traffic.update(hero.motion,1/60,i/60,0)
    assert.ok(car.z<z&&z-car.z<.25&&car.speed>=0)
  }
  assert.ok(car.z<start-6&&car.active)
  assert.equal(contactMotion(car),undefined)
  close(car.done,25-car.z,.01)
})

test('При внешней смене координат остаток импульса не возвращает машину на старое место',()=>{
  const a=new Motion(),b=parked()
  a.vz=-12
  close(collideCar(a,b),12)
  b.x=15;b.z=30
  stepParkedContact(b,dt)
  close(b.x,15);close(b.z,30)
  assert.equal(contactMotion(b),undefined)
})

test('Расхождение, отключённый NPC и разные уровни не порождают импульс или остановку',()=>{
  const a=new Motion(),b=driver(12)
  b.heading=0;a.vz=-8
  close(collideCar(a,b),0)
  close(b.speed,12);close(b.stop,0);close(a.vz,-8)
  assert.equal(contactMotion(b),undefined)
  a.vz=-25
  for(const [active,y] of [[false,.09],[true,5.09],[true,-4.91]] as const){
    const c={...driver(15),active,y}
    const pos=a.z
    close(collideCar(a,c),0)
    close(a.z,pos);close(c.z,-4.62);close(c.speed,15);close(c.stop,0)
    assert.equal(contactMotion(c),undefined)
  }
  close(a.lastImpact,0)
})

test('Одна стена под тремя кругами даёт одну отдачу. Наискосок машина сохраняет скольжение',()=>{
  const wall=[0,-6,0,6,-3,6,-3,-6]
  const a=new Motion(),hits=new SurfaceContacts()
  a.x=.65;a.vx=-12
  for(const z of [-1.4,0,1.4])collidePolygon(hits,a.x,z,.8,wall)
  hits.resolve(a)
  close(a.x,.8);close(a.vx,2.52);close(a.lastImpact,12);close(a.yaw,0)
  a.snap({x:0,z:0,heading:0})
  a.vx=-6;a.vz=-18
  collidePolygon(a,0,0,.8,wall)
  close(a.x,.8);close(a.vx,1.26);close(a.lastImpact,6)
  assert.ok(a.vz< -17&&a.vz> -18)
})

test('Удар передним углом о столб разворачивает машину и уводит точку касания наружу',()=>{
  const a=new Motion()
  a.vx=8
  assert.ok(collideBox(a,0,-1.45,.8,{x:.82,z:-1.45,w:.16,d:.16,heading:0}))
  close(a.x,-.06)
  assert.ok(a.yaw< -1&&a.yaw>=-3.6&&a.vx+1.45*a.yaw<0)
})

test('Газ в тонкую стену не копит урон, задний ход сразу освобождает машину',()=>{
  const {hero}=road(),m=hero.motion
  const street={parked:[],obstacles:[{x:0,z:-2.46,w:12,d:.12,heading:0}]}
  let hits=0
  hero.events.hit=()=>{hits++}
  m.vz=-15
  const gas={...idle,gas:1}
  hero.update(dt,gas,0,0,street,[])
  const damage=hero.damage
  assert.ok(damage>10&&m.vz>2)
  for(let i=0;i<240;i++){
    hero.update(dt,gas,0,0,street,[])
    assert.ok(m.z>=-.041)
  }
  close(hero.damage,damage);close(hits,1)
  assert.ok(Math.abs(m.vz)<.1)
  for(let i=0;i<120;i++)hero.update(dt,{...idle,gas:-1},0,0,street,[])
  assert.ok(m.z>2&&m.speed< -4&&m.gear===-1)
  close(hits,1)
})

test('На малой скорости можно подвинуть припаркованный автомобиль и сдать назад без урона',()=>{
  const {hero}=road(),m=hero.motion,car=parked(0,-4.72)
  const street={parked:[car],obstacles:[]}
  m.vz=-2.2
  for(let i=0;i<120;i++)hero.update(dt,{...idle,gas:1},0,0,street,[])
  const before=m.z,parkedZ=car.z
  assert.ok(parkedZ< -5.3&&before-parkedZ>=4.719)
  for(let i=0;i<150;i++)hero.update(dt,{...idle,gas:-1},0,0,street,[])
  assert.ok(m.z>before+1.5&&m.speed< -4&&car.z<=parkedZ)
  close(hero.damage,0)
})

test('Задетая машина двигает соседа, стена удерживает оба кузова, ключи парковки сохраняются',()=>{
  const {hero}=road(),a=parked(0,-4.7),b=parked(0,-9.85)
  const street:Street={parked:[a,b],obstacles:[{x:0,z:-13.65,w:12,d:.2,heading:0}]}
  const key=b.key
  hero.motion.vz=-22
  for(let i=0;i<240;i++){
    hero.update(dt,i?idle:{...idle,gas:1},0,0,street,[])
    assert.ok(b.z> -11.25)
  }
  assert.ok(a.z< -5.2&&b.z< -10.15)
  assert.equal(b.key,key)
  assert.equal(hero.taken.size,0)
})

test('Под мостом остаются препятствия нижней улицы, пассажир не управляет чужой машиной',()=>{
  const {hero}=road(5),m=hero.motion,b=parked()
  const street={parked:[b],obstacles:[{x:0,z:-2.46,w:12,d:.12,heading:0}]}
  m.vz=-20
  hero.update(dt,idle,0,0,street,[])
  close(m.y,5.09);close(m.lastImpact,0);close(b.z,-4.62)
  assert.ok(m.vz< -19.9)
  const own=hero.car
  hero.ride({x:0,z:0,h:0,y:.09,k:'taxi',c:0,vx:0,vz:-10,f:0},dt)
  hero.update(dt,{...idle,gas:1},0,0,street,[])
  hero.interact(street,[])
  close(m.z,0);close(hero.speedKmh,36);close(b.z,-4.62)
  assert.equal(hero.vehicle.kind,'taxi')
  hero.leaveSeat()
  assert.ok(hero.walking&&hero.vehicle===own&&!hero.emptyCars.length)
})

test('Предельное повреждение не разворачивает, не переносит машину и не списывает деньги',()=>{
  const {hero}=road(),m=hero.motion
  const street={parked:[],obstacles:[{x:8,z:0,w:.12,d:10,heading:0}]}
  const notices:string[]=[]
  hero.events.message=text=>notices.push(text)
  hero.damage=97
  const cash=hero.cash
  for(let n=0;n<3;n++){
    m.snap({x:5.54,z:0,heading:Math.PI/2})
    m.vx=18
    hero.impactTime=0
    hero.update(dt,idle,0,0,street,[])
    close(hero.damage,100)
    close(m.heading,Math.PI/2)
    assert.ok(m.x>5.4&&m.vx< -2)
    close(hero.cash,cash)
  }
  assert.deepEqual(notices,[])
})

test('Удар в середину двери сдвигает вторую машину вбок, в том числе на ходу',()=>{
  for(const speed of [0,7])for(const hz of [20,60,120]){
    const {hero,g}=road()
    const m=hero.motion,traffic=new Traffic(g)
    traffic.density=0
    const car=driver(speed)
    car.x=0;car.z=0;car.done=25
    const standing=parked(0,0)
    const target=speed?car:standing
    const street={parked:speed?[]:[standing],obstacles:[]}
    if(speed)traffic.cars.push(car)
    m.snap({x:-3.265,z:0,heading:Math.PI/2})
    m.vx=11
    for(let i=0;i<hz;i++){
      traffic.update(m,1/hz,i/hz,0)
      for(let j=0;j<120/hz;j++)hero.update(dt,idle,0,0,street,traffic.cars)
      if(i+1===hz/10)assert.ok(target.x>.2)
      if(i+1===hz/2)assert.ok(target.x>2,'Сдвиг за полсекунды '+target.x)
    }
    assert.ok(target.x>3.1,'Сдвиг за секунду '+target.x)
  }
})

test('Комната повторяет измеренный удар на сервере и передаёт поперечную скорость только при скольжении',()=>{
  const {hero,g}=road()
  const b={...driver(0),x:0,z:0,done:25}, c={...b}
  const msg:Bump[]=[]
  hero.onBump=hit=>msg.push(hit)
  const p:Pose={x:-3.265,z:0,vx:11,vz:0,h:Math.PI/2,k:'sedan',f:0,c:0,y:.09}
  hero.motion.snap({...p,heading:p.h})
  hero.motion.vx=p.vx
  for(let i=0;i<5;i++)hero.update(dt,idle,0,0,{parked:[],obstacles:[]},[b])
  assert.equal(msg.length,1)
  const request=msg[0]
  assert.equal(trafficFrame(c).length,9)
  for(const other of [{...p,x:-40},{...p,y:5.09},{...p,f:bitFoot},{...p,f:bitAway},{...p,vx:-10}]){
    assert.equal(hitTraffic(other,c,request,42),false)
    close(c.x,0)
  }
  for(const bad of [{yaw:10},{dx:NaN},{id:900},{vx:Infinity},{dz:56},{vx:41},{h:3.1}])
    assert.equal(hitTraffic(p,c,{...request,...bad},42),false)
  assert.equal(hitTraffic(p,c,request,510),false)
  assert.ok(hitTraffic(p,c,request,42))
  close(contactMotion(b)!.vx,contactMotion(c)!.vx,.001)
  const frame=trafficFrame(c)
  assert.equal(frame.length,12)
  assert.ok(frame[9]!>120)
  for(let i=1;i<=20;i++){
    stepDriverContact(c,.05,g)
    if(i===2)assert.ok(c.x>.5)
    if(i===10)assert.ok(c.x>2)
  }
  assert.ok(c.x>3.1)
  for(let i=0;i<40;i++)stepDriverContact(c,.05,g)
  assert.equal(trafficFrame(c).length,9)
})

test('Удар друзей учитывает уровень, смещает второй кузов и не меняет курс ведущего при центральном контакте',()=>{
  const a:Pose={x:-3.1,z:0,y:.09,h:Math.PI/2,k:'sedan',vx:11,vz:0,c:1,f:0}
  const b:Pose={...a,h:0,vx:0,x:0}
  for(const other of [{...b,f:bitFoot},{...b,f:bitAway},{...b,x:5},{...b,y:5}])
    assert.equal(hitPair(a,other),undefined)
  const [first,second]=hitPair(a,b)!
  close(first.dvx+second.dvx,0)
  close(first.yaw,0)
  assert.ok(first.contact.z< -2&&second.contact.x< -.7)
  const {hero}=road()
  hero.motion.snap({x:0,z:0,heading:0})
  hero.roomImpact(second)
  assert.ok(hero.damage>5)
  for(let n=0;n<120;n++){
    hero.update(dt,idle,0,0,{parked:[],obstacles:[]},[])
    if(n===11)assert.ok(hero.motion.x>.45)
    if(n===59)assert.ok(hero.motion.x>1.8,String(hero.motion.x))
  }
  assert.ok(hero.motion.x>1.9)
  hero.motion.snap({x:35,z:0,heading:0})
  hero.roomImpact(second)
  close(hero.motion.vx,0)
})

test('Комната не теряет вторичный удар от первой машины к следующей',()=>{
  const a=new Motion(),b={...driver(0),heading:0},c={...b,id:2,z:-9.37}
  a.vz=-20
  collideCar(a,b)
  stepDriverContact(b,.02,road().g)
  chainContacts([b,c])
  assert.ok(contactMotion(c)!.vz< -5)
})

test('Две встречные машины не проскакивают между сетевыми кадрами',()=>{
  const a:Pose={x:0,z:0,y:.09,h:0,vx:0,vz:-67,f:0,c:1,k:'sedan'}
  const b={...a,h:Math.PI,vz:64,z:.5}
  assert.equal(hitPair(a,b),undefined)
  const pair=hitPair(a,b,{...a,z:3.35},{...b,z:-2.7})
  assert.ok(pair&&pair[0].dvz>67&&pair[1].dvz< -64)
  assert.ok(pair[0].dz>1&&pair[1].dz< -1)
})
