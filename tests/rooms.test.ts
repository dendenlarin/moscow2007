import test,{type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {attachRooms,type RoomOptions} from '../server/rooms.ts'
import {snapshot,Friend} from '../src/net/client.ts'
import {bitAway,bitFoot,bitMetro,bitTransit,parkingKey,parkingSpot,seatDistance,seatRange,moving,version,type Update,type Message} from '../src/net/protocol.ts'
import {distance} from '../src/math.ts'
import {fixture,places,roads} from './fixture.ts'
import {BusService} from '../src/game/buses.ts'

const start=snapshot(fixture().hero,false)
const weather={rain:true,automatic:false,minutes:1200}
function hello(code='',name='Москвич',token?:string):Message{
  return {type:'hello',code,version,name,token,pose:start,weather}
}
async function harness(t:TestContext,graceMs=350,options:RoomOptions={}){
  const server=createServer()
  const rooms=attachRooms(server,{graceMs,...options})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const addr=server.address()
  assert.ok(addr&&typeof addr!=='string')
  const url='127.0.0.1:'+addr.port
  const all:WebSocket[]=[]
  t.after(async ()=>{
    for(const s of all)s.terminate()
    rooms.stop()
    await new Promise<void>(done=>server.close(()=>done()))
  })
  async function connect(origin=options.origin??'http://'+url){
    const socket=new WebSocket('ws://'+url+'/play',{origin})
    all.push(socket)
    const received:Update[]=[]
    socket.on('message',raw=>received.push(JSON.parse(raw.toString())))
    await once(socket,'open')
    function send(m:Message){socket.send(JSON.stringify(m))}
    async function read<K extends Update['type']>(type:K,select?:(m:Extract<Update,{type:K}>)=>boolean){
      const end=Date.now()+4000
      while(Date.now()<end){
        const index=received.findIndex(m=>m.type===type&&(!select||select(m as Extract<Update,{type:K}>)))
        if(index!==-1)return received.splice(index,1)[0] as Extract<Update,{type:K}>
        await delay(8)
      }
      throw Error('Нет ответа сервера '+type)
    }
    return {read,send,socket,received}
  }
  async function join(code='',name='Москвич',token?:string){
    const c=await connect()
    c.send(hello(code,name,token))
    return {...c,...await c.read('welcome')}
  }
  return {connect,join,rooms,url}
}

test('Вход по коду, четыре участника, передача прав и изоляция комнат',async t=>{
  const {connect,join,rooms}=await harness(t)
  const host=await join()
  assert.match(host.code,/^[A-Z2-9]{6}$/)
  const guest=await join(host.code.toLowerCase(),'<Паша> &  45')
  assert.notEqual(guest.id,host.id)
  assert.notEqual(guest.token,host.token)
  const whose=await guest.read('roster')
  assert.deepEqual(whose.members.map(m=>m.name),['Москвич','Паша 45'])
  assert.equal(whose.host,host.id)
  assert.ok(!JSON.stringify(whose).includes(host.token))
  const other=await join()
  assert.notEqual(other.code,host.code)
  assert.equal(rooms.count(),2)
  const third=await join(host.code)
  const fourth=await join(host.code)
  const extra=await connect()
  extra.send(hello(host.code))
  assert.match((await extra.read('error')).text,/четыре/)
  const invalid=await connect()
  invalid.send(hello('IIIIII'))
  assert.match((await invalid.read('error')).text,/не найдена/)
  const roster=await host.read('roster',m=>m.members.length===4)
  assert.equal(new Set(roster.members.map(m=>m.slot)).size,4)
  assert.equal((await other.read('frame')).poses.length,1)
  host.send({type:'leave'})
  await guest.read('roster',m=>m.host===guest.id)
  for(const p of [guest,third,fourth,other])p.send({type:'leave'})
  await delay(200)
  assert.equal(rooms.count(),0)
})

test('Один трафик, управление временем, общая встреча, пеший режим',async t=>{
  const {join}=await harness(t)
  const a=await join(),b=await join(a.code)
  b.send({type:'weather',weather:{...weather,rain:false}})
  assert.equal((await b.read('error')).fatal,false)
  a.send({type:'weather',weather:{...weather,rain:false}})
  await b.read('weather',m=>!m.weather.rain)
  b.send({type:'pin',pin:places.kotel.target})
  const pin=(await a.read('pin')).pin
  assert.ok(pin && distance(pin,places.kotel.target)<25 && pin.name)
  for(const id of [209346,73035,192285,places.salut.target.id]){
    const target=roads.point(id,.5)
    b.send({type:'pin',pin:target})
    const dest=(await a.read('pin')).pin
    assert.ok(dest && Math.abs(dest.y-target.y)<.2 && distance(dest,target)<1)
  }
  for(const {target} of [places.fountain,places.basin,places.rink]){
    b.send({type:'pin',pin:target})
    const dest=(await a.read('pin')).pin
    assert.ok(dest&&distance(dest,target)<.1&&dest.name==='Дворовый проезд')
    assert.equal(roads.stop(dest,3,dest.y)?.court,target.court)
  }
  const pose={...start,x:start.x+1,f:bitFoot}
  b.send({type:'move',pose})
  const frame=await a.read('frame',m=>!!m.cars?.length&&m.poses.some(([id,p])=>id===b.id&&p.f===bitFoot))
  const atB=await b.read('frame',m=>!!m.cars?.length)
  assert.ok(frame.cars!.some(c=>atB.cars!.some(v=>c[0]===v[0])))
  assert.deepEqual(frame.poses.find(([id])=>id===b.id)?.[1],pose)
  b.send({type:'move',pose:{...pose,x:NaN},warp:true})
  b.send({type:'move',pose:{...pose,x:5000}})
  const later=await a.read('frame',m=>m.time>frame.time+50)
  assert.equal(later.poses.find(([id])=>id===b.id)?.[1].x,pose.x)
})

test('Машина у вокзала исчезает у друзей и при входе в комнату, дальняя стоянка не меняется',async t=>{
  const {join}=await harness(t)
  const host=await join(),guest=await join(host.code)
  const p=places.savel.target
  const pose={...start,x:p.x,z:p.z,f:bitFoot}
  const key=parkingKey(p.x-3,p.z+1)
  const spot=parkingSpot(key)!
  assert.ok(distance(spot,p)<3.3&&spot.x<0&&spot.z<0)
  assert.equal(parkingSpot('p0001_-1'),undefined)
  host.send({type:'parked',key})
  host.send({type:'parked',key:'mine-1'})
  host.send({type:'move',pose,warp:true})
  host.send({type:'parked',key})
  host.send({type:'parked',key})
  host.send({type:'ping',t:918})
  await host.read('pong',m=>m.t===918)
  assert.equal((await guest.read('parked')).key,key)
  assert.deepEqual((await join(host.code)).parked,[key])
  assert.deepEqual((await join()).parked,[])
  assert.equal(guest.received.filter(m=>m.type==='parked').length,0)
})

test('Разрыв и возврат по личному ключу, освобождение места',async t=>{
  const {join,connect}=await harness(t,630)
  const a=await join(),b=await join(a.code)
  b.socket.terminate()
  await a.read('roster',m=>m.members.some(p=>!p.online))
  const outsider=await connect()
  outsider.send(hello(a.code,'Водитель','broken'))
  assert.equal((await outsider.read('error')).fatal,true)
  const c=await join(a.code,'Другое имя',b.token)
  assert.ok(c.resumed)
  assert.equal(c.id,b.id)
  assert.equal((await c.read('roster')).members.length,2)
  // Первый список из одного игрока пришёл сразу после создания комнаты.
  a.received.length=0
  c.socket.terminate()
  await a.read('roster',m=>m.members.length===1 && m.members[0].id===a.id)
  const expired=await connect()
  expired.send(hello(a.code,'Водитель',b.token))
  assert.match((await expired.read('error')).text,/истекло/)
})

test('Заезд ждёт обоих, сервер контролирует старт, вход и отмену',async t=>{
  const {join,connect}=await harness(t)
  const a=await join(),b=await join(a.code)
  b.send({type:'race'})
  assert.equal((await b.read('error')).fatal,false)
  a.send({type:'race'})
  const start=(await a.read('race',m=>m.race?.phase==='loading')).race!
  assert.equal(start.course,'centre')
  assert.ok(start.gates.length>=8)
  a.send({type:'ready'})
  const late=await connect()
  late.send(hello(a.code))
  assert.match((await late.read('error')).text,/заезд/)
  b.send({type:'ready'})
  const msg=await b.read('race',m=>m.race?.phase==='countdown')
  assert.equal(msg.race!.start-msg.time,3500)
  assert.deepEqual(msg.race!.gate,{'1':0,'2':0})
  assert.deepEqual((await b.read('frame',m=>m.time>msg.time&&!!m.cars)).cars,[])
  a.send({type:'cancel'})
  await b.read('race',m=>m.race===null)
  await b.read('frame',m=>m.time>msg.time&&!!m.cars?.length)
})

test('Сервер отклоняет несовместимые пакеты и чужой источник',async t=>{
  const {connect,rooms,url}=await harness(t)
  const s=new WebSocket('ws://'+url+'/play',{origin:'https://example.invalid'})
  await assert.rejects(once(s,'open'))
  for(const body of ['[]','null','{',JSON.stringify({...hello(),version:0}),JSON.stringify({...hello(),pose:{}})]){
    const bad=await connect()
    bad.socket.send(body)
    assert.equal((await bad.read('error')).fatal,true)
  }
  const big=await connect()
  big.socket.send('x'.repeat(2500))
  assert.equal((await once(big.socket,'close'))[0],1009)
  assert.equal(rooms.count(),0)
})

test('Интерполяция поворота через север карты и резкий переезд',()=>{
  const friend=new Friend({id:1,name:'Антон',slot:0,online:true},start)
  friend.add({...start,h:Math.PI-.09},100)
  friend.add({...start,x:start.x+2,h:-Math.PI+.09},200)
  friend.sample(150)
  assert.ok(Math.abs(friend.pose.h-Math.PI)<.001)
  assert.equal(friend.x,start.x+1)
  friend.add({...start,x:120,z:111,vx:10},300)
  friend.sample(250)
  assert.equal(friend.x,120)
  friend.sample(1200)
  assert.ok(friend.x<122)
})

test('Сетевой заезд от метро до Загородного начинается у Академической и использует уровень путепровода',async t=>{
  const {join}=await harness(t)
  const a=await join(),b=await join(a.code)
  a.send({type:'race',course:'academy'})
  const race=(await a.read('race',m=>m.race?.phase==='loading')).race!
  assert.equal(race.course,'academy')
  assert.ok(race.gates.length>=19)
  assert.ok(distance(race.gates[0],places.academy.target)<152)
  assert.ok(distance(race.gates.at(-1)!,places.zagorod.target)<.1)
  assert.ok(race.gates.some(g=>g.y>4.5))
  for(const driver of [a,b]){
    const {x,z,y}=places.academy.target
    driver.send({type:'move',warp:true,pose:{...start,x,z,y:y+.09}})
    driver.send({type:'ready'})
  }
  const msg=await b.read('race',m=>m.race?.phase==='countdown')
  assert.deepEqual(msg.race?.gates,race.gates)
  assert.equal(msg.race?.course,'academy')
  a.send({type:'cancel'})
  await b.read('race',m=>m.race===null)
})

test('Публичный хост проверяет полный Origin и предел комнат и сокетов',async t=>{
  const {connect,join,rooms,url}=await harness(t,350,{maxRooms:1,maxClients:2,origin:'https://game.example'})
  await assert.rejects(connect('http://'+url))
  const a=await join()
  const b=await connect()
  await assert.rejects(connect())
  b.send(hello())
  assert.match((await b.read('error')).text,/занят/)
  assert.equal(rooms.count(),1)
  a.send({type:'leave'})
})

test('В пустующем окне общий трафик засыпает и возобновляется по движению',async t=>{
  const {join}=await harness(t)
  const a=await join()
  await a.read('frame',m=>!!m.cars?.length)
  a.send({type:'move',pose:{...start,f:start.f|bitAway}})
  await a.read('frame',m=>m.poses.some(([,p])=>p.f&bitAway))
  a.received.length=0
  await delay(310)
  assert.ok(!a.received.some(m=>m.type==='frame'&&m.cars))
  a.send({type:'move',pose:{...start,f:0}})
  await a.read('frame',m=>!!m.cars?.length)
})

test('Одна машина на двоих. Сервер отдаёт место только пешему у двери, управление у водителя',async t=>{
  const {join}=await harness(t)
  const a=await join(),b=await join(a.code,'Лена'),c=await join(a.code,'Саша')
  const ride:Message={type:'seat',driver:a.id}
  const walk={...start,x:start.x+1.6*Math.cos(start.h),z:start.z+1.6*Math.sin(start.h),f:bitFoot}
  b.send(ride)
  assert.match((await b.read('error')).text,/выйди из машины/)
  for(const p of [{...walk,y:walk.y+5},{...walk,x:walk.x+10}]){
    b.send({type:'move',pose:p,warp:true})
    b.send(ride)
    assert.match((await b.read('error')).text,/ближе к машине/)
  }
  b.send({type:'move',pose:walk,warp:true})
  b.send(ride)
  const aboard=await a.read('roster',r=>r.members.some(m=>m.id===b.id&&m.driver===a.id))
  assert.equal(aboard.members.length,3)
  c.send({type:'move',pose:walk})
  c.send(ride)
  assert.match((await c.read('error')).text,/занято/)
  a.send({type:'race'})
  assert.match((await a.read('error')).text,/пассажир/)
  a.send({type:'move',pose:{...start,x:start.x+2,vx:8}})
  const frame=await b.read('frame',f=>f.poses.some(([id,p])=>id===a.id&&p.vx===8))
  assert.equal(frame.poses.length,2,'пассажир не создаёт вторую машину')
  // При долгом кадре окно водителя ещё не отправило новую позицию.
  // Сервер запрещает выход даже после того, как перестал передвигать модель.
  const stale=await b.read('frame',f=>f.poses.some(([id,p])=>id===a.id&&p.x===start.x+2&&!!(p.f&bitAway)))
  const paused=stale.poses.find(([id])=>id===a.id)![1]
  assert.equal(paused.vx,8,'задержка кадра не означает торможение')
  const driver=new Friend({id:a.id,name:'Миша',slot:0,online:true},paused)
  driver.add(paused,stale.time)
  driver.sample(stale.time+550)
  assert.equal(driver.x,paused.x,'на задержанном кадре не едем вперёд без водителя')
  assert.ok(moving(driver.pose))
  b.send({type:'move',pose:{...start,x:1000},warp:true})
  b.send({type:'seat',driver:0})
  assert.match((await b.read('error')).text,/остановки/)
  a.send({type:'move',pose:{...start,x:start.x+2}})
  await b.read('frame',f=>f.poses.some(([id,p])=>id===a.id&&p.x===start.x+2&&!p.vx))
  b.send({type:'seat',driver:0})
  await b.read('frame',f=>f.poses.some(([id,p])=>id===b.id&&!!(p.f&bitFoot)&&p.x===start.x+2))
  c.send(ride)
  await c.read('roster',r=>r.members.some(m=>m.id===c.id&&m.driver===a.id))
  a.socket.terminate()
  await c.read('roster',r=>r.members.some(m=>m.id===a.id&&!m.online)&&r.members.every(m=>!m.driver))
  await c.read('frame',f=>f.poses.some(([id,p])=>id===c.id&&!!(p.f&bitFoot)))
})

test('Высадка перед переносом водителя и при его выходе. Пассажир не телепортируется за ним',async t=>{
  const {join}=await harness(t)
  const a=await join(),b=await join(a.code)
  const foot={...start,f:bitFoot}
  for(const exit of [{type:'move',pose:foot},{type:'move',pose:{...start,x:start.x+1200},warp:true}] as Message[]){
    a.send({type:'move',pose:start,warp:true})
    await b.read('frame',f=>f.poses.some(([id,p])=>id===a.id&&p.x===start.x&&!(p.f&bitFoot)))
    b.send({type:'move',pose:foot})
    b.send({type:'seat',driver:a.id})
    await b.read('roster',r=>r.members.some(m=>m.driver===a.id))
    a.send(exit)
    await b.read('roster',r=>r.members.every(m=>!m.driver))
    await b.read('frame',f=>f.poses.some(([id,p])=>id===b.id&&p.x===start.x&&!!(p.f&bitFoot)))
  }
})

test('Пассажир видит скорость и модель друга, после высадки остаётся пешком со своим гаражом',()=>{
  const {hero}=fixture()
  const own=hero.car
  hero.walking=true
  const p={...start,k:'taxi' as const,vx:8,vz:-6,c:0xffaa11}
  hero.ride(p,.02)
  assert.equal(hero.speedKmh,36)
  assert.equal(hero.vehicle.kind,'taxi')
  assert.equal(hero.walking,false)
  assert.equal(hero.car,own)
  hero.leaveSeat()
  assert.equal(hero.vehicle,own)
  assert.equal(hero.speedKmh,0)
  assert.ok(hero.walking&&distance(hero.motion,p)>1)
  assert.equal(hero.emptyCars.length,0,'дубликат автомобиля друга не создаётся')
})

test('Подойти к машине друга можно со стороны любого борта, багажника или капота',()=>{
  for(const k of ['sedan','bus'] as const)for(const h of [0,.9,2.4,-2.05]){
    const body={...start,x:15,z:12,h,k}
    const at=(side:number,forward:number)=>({x:15+side*Math.cos(h)+forward*Math.sin(h),
      z:12+side*Math.sin(h)-forward*Math.cos(h),y:body.y})
    const end=k==='bus'?6.5:3.3
    for(const p of [at(2.5,0),at(-2.5,0),at(0,end),at(0,-end)])
      assert.ok(seatDistance(p,body)<seatRange,k+' угол '+h)
    assert.ok(seatDistance(at(6,0),body)>seatRange)
    assert.equal(seatDistance({...at(1,0),y:body.y+3},body),Infinity)
  }
})

test('Стоящая машина остаётся доступна, когда вкладка водителя в фоне',async t=>{
  const {join}=await harness(t)
  const host=await join(),guest=await join(host.code)
  await delay(2580)
  guest.send({type:'move',pose:{...start,x:start.x-4*Math.sin(start.h),z:start.z+4*Math.cos(start.h),f:bitFoot}})
  guest.send({type:'seat',driver:host.id})
  await guest.read('roster',r=>r.members.some(m=>m.id===guest.id&&m.driver===host.id))
})

test('Два водителя получают один общий боковой удар после выхода из зоны переноса',async t=>{
  const {join}=await harness(t)
  const a=await join(),b=await join(a.code)
  const car={...start,k:'sedan' as const,vx:0,vz:0,h:0}
  const side={...car,x:car.x-3.1,h:Math.PI/2,vx:11}
  a.send({type:'move',pose:side,warp:true})
  b.send({type:'move',pose:car,warp:true})
  await delay(910)
  assert.equal(a.received.some(r=>r.type==='impact'),false)
  a.send({type:'move',pose:side})
  b.send({type:'move',pose:car})
  const [front,door]=await Promise.all([a.read('impact'),b.read('impact')])
  assert.ok(Math.abs(front.dvx+door.dvx)<.001&&door.dvx>5)
  assert.ok(door.contact.x< -.7)
  a.send({type:'move',pose:{...side,vx:side.vx+front.dvx}})
  b.send({type:'move',pose:{...car,x:car.x+2,vx:door.dvx}})
  await a.read('frame',f=>f.poses.some(([id,p])=>id===b.id&&p.x>car.x+1))
  assert.equal(b.received.filter(m=>m.type==='impact').length,0)
})

test('Пассажир и наблюдатель видят повреждённую машину, ремонт и неповреждённую свою',async t=>{
  const {join}=await harness(t)
  const a=await join(),b=await join(a.code)
  a.send({type:'move',pose:{...start,dents:0xf1108124}})
  const damaged=await b.read('frame',f=>f.poses.some(([id,p])=>id===a.id&&p.dents===0xf1108124))
  const p=damaged.poses.find(([id])=>id===a.id)![1]
  const {hero}=fixture()
  const friend=new Friend({id:a.id,name:'Миша',slot:0,online:true},p)
  friend.add(p,damaged.time)
  hero.ride(p,.02)
  assert.equal(hero.vehicle.dents,p.dents)
  a.send({type:'move',pose:{...start,dents:-1}})
  const clean=await b.read('frame',f=>f.time>damaged.time&&f.poses.some(([id,p])=>id===a.id&&!p.dents))
  friend.add(clean.poses.find(([id])=>id===a.id)![1],clean.time)
  friend.sample(clean.time)
  assert.ok(!friend.pose.dents)
  hero.ride(friend.pose,.02)
  assert.equal(hero.vehicle.dents,0)
  hero.leaveSeat()
  assert.ok(!hero.car.dents)
})

test('Мотоцикл в комнате сохраняет наклон и допускает второго седока',async t=>{
  const {join}=await harness(t),a=await join(),b=await join(a.code)
  a.send({type:'move',pose:{...start,k:'bike',lean:-.43}})
  const frame=await b.read('frame',f=>f.poses.some(([id,p])=>id===a.id&&p.k==='bike'))
  const p=frame.poses.find(([id])=>id===a.id)![1]
  assert.equal(p.lean,-.43)
  b.send({type:'move',pose:{...start,f:bitFoot}})
  b.send({type:'seat',driver:a.id})
  await a.read('roster',r=>r.members.some(m=>m.id===b.id&&m.driver===a.id))
  const {hero}=fixture()
  hero.ride(p,.02)
  assert.equal(hero.vehicle.kind,'bike')
  assert.equal(hero.motion.roll,-.43)
  hero.leaveSeat()
  assert.equal(hero.vehicle.kind,'sedan')
})

test('Игрок из метро виден комнате без уличных машин и не может сесть сквозь перекрытие',async t=>{
  const {join}=await harness(t)
  const a=await join(),b=await join(a.code)
  for(const f of [bitFoot|bitMetro,bitFoot|bitMetro|bitTransit]){
    const depth=(f&bitTransit)?-53.81:-50.25
    b.send({type:'move',pose:{...start,f,y:depth},warp:true})
    const frame=await b.read('frame',m=>m.poses.some(([id,p])=>id===b.id&&p.f===f&&p.y===depth))
    assert.equal(frame.cars,undefined)
    assert.equal(frame.trams,undefined)
    assert.equal(frame.buses,undefined)
    b.send({type:'seat',driver:a.id})
    assert.match((await b.read('error')).text,/выйди на улицу/)
  }
  b.send({type:'move',pose:{...start,f:bitFoot},warp:true})
  const frame=await b.read('frame',m=>!!m.cars?.length&&m.poses.some(([id,p])=>id===b.id&&p.f===bitFoot))
  assert.ok(frame.cars?.length)
})

test('Два игрока у Академической получают одни и те же рейсы с открытыми дверями',async t=>{
  const {join}=await harness(t)
  const a=await join(),b=await join(a.code)
  const routes=new BusService(roads)
  for(const kind of ['bus','van'] as const){
    const v=routes.first(kind)!
    const pose={...start,x:v.x,z:v.z,y:.61,h:v.heading,f:bitFoot|bitTransit}
    for(const peer of [a,b])peer.send({type:'move',pose,warp:true})
    const frames=await Promise.all([a,b].map(peer=>peer.read('frame',f=>
      f.poses.length===2&&f.poses.every(([,p])=>p.f===pose.f&&p.x===pose.x)&&
      !!f.buses?.some(row=>row[0]===v.id))))
    const rows=frames.map(f=>f.buses!.find(row=>row[0]===v.id)!)
    assert.deepEqual(rows[0],rows[1])
    assert.equal(rows[0][3],100)
    routes.receive([rows[0]])
    routes.interpolate(.05,0)
    assert.equal(routes.cars[0].kind,kind)
    assert.ok(distance(pose,routes.cars[0])<.01)
  }
})
