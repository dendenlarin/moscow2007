import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import type {Server} from 'node:http'
import test,{type TestContext} from 'node:test'
import {WebSocket,WebSocketServer} from 'ws'
import {attachRooms,type RoomOptions} from '../server/rooms.ts'
import {Commute} from '../src/game/commute.ts'
import {metroInterval} from '../src/world/metro-time.ts'
import type {Player} from '../src/game/player.ts'
import type {Settings} from '../src/game/save.ts'
import {Traffic,type Driver,type Focus} from '../src/game/traffic.ts'
import {Online} from '../src/net/client.ts'
import {bitAway,bitFoot,bitMetro,bitTransit,cityNeighbors,cityRange,parkingKey,version,
  type Message,type Pose,type Update} from '../src/net/protocol.ts'
import type {Roads} from '../src/world/roads.ts'

const start:Pose={x:0,z:0,y:.09,h:0,vx:0,vz:0,k:'sedan',c:0xc9291b,f:0}
const weather={minutes:613,automatic:false,rain:true}
const hello=(pose=start,name='Лена'):Extract<Message,{type:'hello'}>=>
  ({type:'hello',common:true,version,code:'',name,pose,weather})
const privateHello=(code='',token?:string)=>({...hello(),common:undefined,code,token})

// Подменены только соединение, часы, дорога и движение NPC. От hello до
// выдачи кадров исполняются обработчики /play, без портов и файлов карты.
class Wire extends EventEmitter {
  readyState=1
  bufferedAmount=0
  status=''
  code=0
  sent:Update[]=[]
  deliver=(_data:string)=>{}
  send(data:string){this.sent.push(JSON.parse(data));this.deliver(data)}
  request(message:unknown){this.emit('message',Buffer.from(JSON.stringify(message)),false)}
  close(code:number){
    if(this.readyState===3)return
    this.readyState=3;this.code=code;this.emit('close',code)
  }
  terminate(){this.close(1006)}
  ping(){this.emit('pong')}
  destroy(){this.status='rejected'}
  end(status:string){this.status=status}
  last<K extends Update['type']>(type:K){
    const packet=this.sent.findLast(m=>m.type===type)
    assert.ok(packet,'Ожидался '+type)
    return packet as Extract<Update,{type:K}>
  }
}

function harness(t:TestContext,options:RoomOptions={}){
  t.mock.timers.enable({apis:['Date','setInterval','setTimeout'],now:100000})
  const http=new EventEmitter()
  const origin='https://city.test'
  const road={...start,y:0,id:0,t:.5,heading:0,distance:0}
  const graph={x:[0],attr:[0],stop:()=>road,place:()=>road,name:()=>''} as unknown as Roads
  const simulate=t.mock.method(Traffic.prototype,'simulate',function(this:Traffic,_centers:Focus[]){})
  const reset=t.mock.method(Traffic.prototype,'reset',()=>{})
  t.mock.method(WebSocketServer.prototype,'handleUpgrade',function(this:WebSocketServer,
    _req:unknown,wire:Wire,_head:unknown,done:(s:Wire)=>void){
    this.clients.add(wire as unknown as WebSocket)
    wire.on('close',()=>this.clients.delete(wire as unknown as WebSocket))
    done(wire)
  })
  const rooms=attachRooms(http as Server,{origin,...options},()=>graph)
  t.after(()=>rooms.stop())
  function open(source=origin){
    const wire=new Wire()
    http.emit('upgrade',{url:'/play',headers:{host:'city.test',origin:source},socket:{}},wire,Buffer.alloc(0))
    return wire
  }
  function join(packet=hello()){
    const wire=open()
    wire.request(packet)
    const welcome=wire.last('welcome')
    return Object.assign(wire,{welcome,id:welcome.id})
  }
  const tick=(ms=100)=>{
    for(let i=0;i<ms;i+=50)t.mock.timers.tick(Math.min(50,ms-i))
  }
  return {rooms,open,join,tick,simulate,reset}
}

test('Одна Москва, соседние позы и стоянки, свой уровень метро и удаление уехавших',t=>{
  const {join,rooms,tick,simulate}=harness(t,{maxRooms:1})
  const a=join(hello({...start,f:bitFoot,y:-4}))
  const b=join(hello({...start,x:2,y:-4},'<Пётр>  1'))
  const far=join(hello({...start,x:1500},'Далеко'))
  const metro=join(hello({...start,f:bitFoot|bitMetro|bitTransit,y:-52},'Метро'))
  assert.equal(rooms.count(),1)
  assert.equal(a.welcome.common,true)
  assert.equal(a.welcome.code,'')
  assert.equal(a.welcome.token,'')
  const key=parkingKey(2,1)
  a.request({type:'parked',key:parkingKey(1500,0)})
  a.request({type:'parked',key})
  tick(50)
  assert.equal(simulate.mock.callCount(),1)
  assert.equal(simulate.mock.calls[0].arguments[0].length,3)
  const first=a.last('frame')
  assert.equal(first.online,4)
  assert.deepEqual(first.poses,[[b.id,{...start,x:2,y:-4}]])
  assert.deepEqual(first.members?.map(m=>m.name).sort(),['Лена','Пётр 1'])
  assert.deepEqual(b.last('frame').parked,[key])
  assert.deepEqual(far.last('frame').poses,[])
  assert.ok(!JSON.stringify(far.sent).includes(key))
  assert.deepEqual(metro.last('frame').poses,[])
  assert.equal(metro.last('frame').cars,undefined)
  assert.ok(!JSON.stringify(a.sent).includes('Далеко'))
  tick()
  assert.equal(a.last('frame').members,undefined,'не повторяем неизменный список')
  b.request({type:'move',warp:true,pose:{...start,x:cityRange+5}})
  far.request({type:'move',warp:true,pose:{...start,x:3}})
  tick()
  assert.deepEqual(a.last('frame').poses.map(([id])=>id),[far.id])
  assert.deepEqual(far.last('frame').parked,[key])
  assert.deepEqual(b.last('frame').parked,[])
  assert.equal(join(hello({...start,x:2000})).welcome.parked.length,0)
  assert.deepEqual(join().welcome.parked,[key])
})

test('Обзор города выдаётся по запросу, отдельно от ближних поз и от частных комнат',t=>{
  const {join,tick}=harness(t)
  const a=join(),b=join(hello({...start,x:5870.3,f:bitFoot|bitMetro,y:-35},'Пётр'))
  const far=join(hello({...start,z:4321.6},'Далеко'))
  const room=join(privateHello())
  tick(100)
  assert.ok(!a.sent.some(m=>m.type==='players'))
  for(let i=0;i<12;i++)a.request({type:'players'})
  assert.equal(a.sent.filter(m=>m.type==='players').length,1)
  assert.deepEqual(a.last('players').players.map(p=>p.id),[a.id,b.id,far.id])
  assert.deepEqual(a.last('players').players[1],{id:b.id,name:'Пётр',slot:1,x:5870,z:0,h:0,f:bitFoot|bitMetro,driver:0})
  assert.equal(a.last('players').players[2].z,4322)
  assert.ok(!b.sent.some(m=>m.type==='players'))
  room.request({type:'players'})
  assert.deepEqual(room.last('players').players.map(p=>p.id),[room.id])
  assert.deepEqual(a.last('frame').poses,[])
  b.terminate()
  far.request({type:'players'})
  assert.deepEqual(far.last('players').players.map(p=>p.id),[a.id,far.id],'состав обновлён сразу после выхода')
  tick(1000)
  a.request({type:'players'})
  assert.equal(a.sent.filter(m=>m.type==='players').length,2)
  assert.deepEqual(a.last('players').players.map(p=>p.id),[a.id,far.id])
})

test('На карте пассажир остаётся у водителя, даже когда сам не отправляет движение',t=>{
  const {join,tick}=harness(t)
  const driver=join(),rider=join(hello({...start,x:2,f:bitFoot}))
  const observer=join(hello({...start,z:2000}))
  rider.request({type:'seat',driver:driver.id})
  tick(3000)
  driver.request({type:'move',pose:{...start,x:32.1,z:-15.25}})
  observer.request({type:'players'})
  const [a,b]=observer.last('players').players
  assert.equal(b.driver,a.id)
  assert.deepEqual([a.x,a.z,b.x,b.z],[32,-15,32,-15])
  assert.equal(b.f&bitAway,0)
})

test('Совместная поездка в паркинге, один водитель и одна модель, высадка при обрыве',t=>{
  const {join,tick,simulate}=harness(t)
  const a=join(hello({...start,y:-4}))
  const b=join(hello({...start,x:2,f:bitFoot}))
  const c=join(hello({...start,x:2,y:-4,f:bitFoot}))
  const seat={type:'seat',driver:a.id}
  b.request(seat)
  assert.match(b.last('error').text,/ближе/)
  b.request({type:'move',warp:true,pose:{...start,f:bitFoot,x:2,y:-4}})
  b.request(seat)
  c.request(seat)
  assert.match(c.last('error').text,/занято/)
  tick(50)
  assert.equal(simulate.mock.calls[0].arguments[0].length,2)
  assert.equal(a.last('frame').members?.find(m=>m.id===b.id)?.driver,a.id)
  assert.ok(!c.last('frame').poses.some(([id])=>id===b.id))
  b.request({type:'move',warp:true,pose:{...start,x:5000}})
  a.request({type:'move',pose:{...start,z:3,y:-3.9,vz:7}})
  tick()
  assert.equal(b.last('frame').poses.find(([id])=>id===a.id)?.[1].y,-3.9)
  b.request({type:'seat',driver:0})
  assert.match(b.last('error').text,/остановки/)
  a.terminate()
  tick()
  const out=c.last('frame')
  assert.ok(out.members?.every(m=>m.id!==a.id&&!m.driver))
  assert.deepEqual(out.poses.find(([id])=>id===b.id)?.[1],{...start,z:3,y:-3.9,f:bitFoot})
})

test('Ближайшие водители совпадают с полной сортировкой, включая равные расстояния и два уровня',t=>{
  const {join,tick}=harness(t,{maxClients:64})
  const players=Array.from({length:64},(_,i)=>{
    const x=(i%8-4)*16,z=(Math.floor(i/8)-4)*16,metro=i%5===1
    const wire=join(hello({...start,x,z,f:metro?bitFoot|bitMetro:0}))
    return {wire,id:wire.id,x,z,metro}
  })
  tick(50)
  for(const p of players){
    const distance=(q:typeof p)=>(p.x-q.x)**2+(p.z-q.z)**2
    const ids=players.filter(q=>q!==p&&q.metro===p.metro&&distance(q)<=cityRange**2)
      .sort((a,b)=>distance(a)-distance(b)||a.id-b.id)
      .slice(0,cityNeighbors).map(q=>q.id).sort((a,b)=>a-b)
    assert.deepEqual(p.wire.last('frame').poses.map(([id])=>id),ids)
  }
})

test('В плотной группе приоритет у своего водителя. Снимки ограничены, очередь не растёт',t=>{
  const {join,tick,simulate}=harness(t)
  const passenger=join(hello({...start,f:bitFoot}))
  for(let i=0;i<cityNeighbors+1;i++)join()
  const driver=join()
  passenger.request({type:'seat',driver:driver.id})
  tick(50)
  const world=simulate.mock.calls[0].this as Traffic
  assert.equal(world.carBudget,384)
  world.cars=Array.from({length:28},(_,id)=>({id,x:id,z:0,y:0,active:true,heading:0,speed:5,
    kind:'sedan',color:0xc9291b,brake:false}) as Driver).reverse()
  const f=passenger.last('frame')
  assert.equal(f.poses.length,cityNeighbors)
  assert.ok(f.poses.some(([id])=>id===driver.id))
  assert.ok(f.members?.every(m=>!('token' in m)))
  tick(500)
  const cars=passenger.last('frame').cars!
  assert.equal(cars.length,24)
  assert.ok(cars.every(row=>row[0]<24))
  const frames=passenger.sent.filter(m=>m.type==='frame')
  assert.equal(frames.length,6)
  const bytes=frames.map(m=>Buffer.byteLength(JSON.stringify(m)))
  assert.ok(bytes.reduce((sum,n)=>sum+n,0)<=16384+500*32)
  t.diagnostic('JSON, '+cityNeighbors+' поз и 24 NPC, без изменения состава — '+bytes.at(-1)+' байт за кадр')
  passenger.bufferedAmount=16384
  driver.request({type:'move',warp:true,pose:{...start,x:9000}})
  tick(250)
  assert.equal(passenger.last('frame'),frames.at(-1))
  passenger.bufferedAmount=0
  tick()
  assert.ok(passenger.last('frame').members?.every(m=>m.id!==driver.id&&!m.driver))
})

test('Спринт, метка и погода остаются у частной группы. Работает прежний вход и возврат',t=>{
  const {join,tick,rooms}=harness(t)
  const city=join()
  const host=join(privateHello())
  const code=host.welcome.code
  assert.match(code,/^[A-Z2-9]{6}$/)
  const guest=join(privateHello(code.toLowerCase()))
  assert.equal(rooms.count(),2)
  city.request({type:'weather',weather})
  city.request({type:'pin',pin:start})
  city.request({type:'race'})
  assert.equal(city.sent.filter(m=>m.type==='error'&&!m.fatal).length,3)
  host.request({type:'pin',pin:start})
  assert.ok(guest.last('pin').pin)
  host.request({type:'race',course:'academy'})
  assert.equal(guest.last('race').race?.phase,'loading')
  host.request({type:'ready'})
  guest.request({type:'ready'})
  tick(50)
  assert.equal(guest.last('race').race?.phase,'countdown')
  assert.equal(city.last('frame').online,1)
  assert.deepEqual(city.last('frame').poses,[])
  assert.ok(!city.sent.some(m=>['race','pin','weather','roster'].includes(m.type)))
  host.request({type:'cancel'})
  guest.terminate()
  const back=join(privateHello(code,guest.welcome.token))
  assert.ok(back.welcome.resumed)
  assert.equal(back.id,guest.id)
  assert.equal(back.last('roster').host,host.id)
})

test('Граница окрестности включена. Через перекрытие метро уличная машина не видна',t=>{
  const {join,tick}=harness(t)
  const a=join(),b=join(hello({...start,x:-cityRange}))
  tick(50)
  assert.equal(a.last('frame').poses[0][0],b.id)
  b.request({type:'move',pose:{...start,x:-cityRange-.01}})
  tick()
  assert.deepEqual(a.last('frame').poses,[])
  b.request({type:'move',warp:true,pose:{...start,f:bitFoot|bitMetro,y:-50}})
  tick()
  assert.deepEqual(b.last('frame').poses,[])
  a.request({type:'move',warp:true,pose:{...start,f:bitFoot|bitMetro,y:-51}})
  tick()
  assert.equal(b.last('frame').poses[0][1].y,-51)
  assert.equal(b.last('frame').cars,undefined)
})

test('Пределы соединений и комнат, таймаут входа и повторное использование слота',t=>{
  const {open,join,rooms,tick}=harness(t,{maxClients:2,maxRooms:1})
  assert.equal(open('https://else.test').status,'rejected')
  const waiting=open(),a=join()
  assert.match(open().status,/^HTTP\/1.1 503/)
  t.mock.timers.tick(9000)
  assert.equal(waiting.readyState,3)
  const refused=open()
  refused.request(privateHello())
  assert.equal(refused.last('error').fatal,true)
  assert.equal(rooms.count(),1)
  const b=join()
  assert.notEqual(a.id,b.id)
  a.terminate()
  const c=join()
  tick()
  assert.deepEqual(c.last('frame').members?.map(m=>m.id).sort(),[b.id,c.id])
  b.terminate();c.terminate()
  tick()
  assert.equal(rooms.count(),0)
})

test('Плохой ввод не создаёт мир. Бинарные пакеты, повторы hello и частые переносы закрывают сокет',t=>{
  const {open,join,rooms,tick}=harness(t)
  for(const payload of [null,[],{...hello(),version:0},{...hello(),common:'yes'},
    {...hello(),code:'ABCDEF'},{...hello(),token:'чужой'},{...privateHello(),code:'!!!'},
    {...hello(),name:'я'.repeat(65)},...[
      {x:1e6},{x:null},{k:'constructor'},{f:{toString:0}},{f:bitMetro},{f:128},{vx:97},{y:-70}
    ].map(fields=>({...hello(),pose:{...start,...fields}}))]){
    const wire=open()
    wire.request(payload)
    assert.ok(wire.last('error').fatal)
    assert.equal(wire.readyState,3)
  }
  assert.equal(rooms.count(),0)
  const invalid=open()
  invalid.emit('message',Buffer.from('{'),false)
  assert.ok(invalid.last('error').fatal)
  for(const [length,binary] of [[1,true],[2049,false]] as const){
    const wire=open()
    wire.emit('message',Buffer.alloc(length),binary)
    assert.equal(wire.code,4001)
  }
  const a=join(),b=join()
  b.request(hello())
  assert.ok(b.last('error').fatal)
  const bad=join()
  bad.request({type:'move',warp:'yes',pose:{...start,x:20}})
  bad.request({type:'move',warp:true,pose:{...start,y:999}})
  bad.request({type:'move',pose:{...start,x:12}})
  bad.request({type:'move',pose:{...start,x:24}})
  tick(50)
  assert.equal(a.last('frame').poses[0][1].x,12)
  for(let i=0;i<9;i++)bad.request({type:'move',warp:true,pose:start})
  assert.equal(bad.code,4001)
  const oversized=join()
  for(let i=0;i<14;i++)oversized.request({type:'move',pose:start,unused:'x'.repeat(1600)})
  assert.equal(oversized.code,4001,'учитывается и размер каждого сообщения')
  assert.equal(a.readyState,1)
})

test('Пауза останавливает симуляцию, активный район получает кадры независимо от спящего',t=>{
  const {join,simulate,tick}=harness(t)
  const sleep=join(hello({...start,f:bitAway}))
  tick(1050)
  assert.equal(simulate.mock.callCount(),0)
  const d=join(hello({...start,x:5000}))
  tick(500)
  assert.equal(simulate.mock.calls.at(-1)?.arguments[0].length,1)
  assert.equal(d.sent.filter(m=>m.type==='frame').length,5)
  assert.equal(sleep.sent.filter(m=>m.type==='frame').length,2)
  assert.equal(sleep.last('frame').cars,undefined)
})

test('Бюджет NPC делится по отдельным районам, не по пассажирам на одной улице',t=>{
  const traffic=new Traffic({} as Roads)
  traffic.carBudget=12
  const seed=t.mock.method(traffic,'seed',()=>{})
  const focus={x:0,z:0,y:0,speed:0,heading:0}
  traffic['replenish']([focus,{...focus,x:30},{...focus,x:3000}],0)
  assert.deepEqual(seed.mock.calls.map(c=>c.arguments[4]),[6,6])
  traffic.carBudget=Infinity
  traffic['replenish']([focus],0)
  assert.equal(seed.mock.calls.at(-1)?.arguments[4],36)
})

// Два экземпляра клиента используют тот же обработчик доставки, что и
// прямые проверки протокола. Порядок открытия, обрыв и часы задаёт тест.
function clients(t:TestContext,options:RoomOptions={}){
  const server=harness(t,options)
  const sockets:BrowserSocket[]=[]
  const location=new URL('https://city.test/')
  class BrowserSocket {
    static OPEN=1
    wire=server.open()
    onopen?:()=>void
    onclose?:({code}:{code:number})=>void
    onmessage?:({data}:{data:string})=>void
    get readyState(){return this.wire.readyState}
    get bufferedAmount(){return this.wire.bufferedAmount}
    constructor(url:URL){
      assert.equal(url.href,'wss://city.test/play')
      sockets.push(this)
      this.wire.deliver=data=>this.onmessage?.({data})
      this.wire.on('close',code=>this.onclose?.({code}))
    }
    send(data:string){this.wire.emit('message',Buffer.from(data),false)}
    close(){this.wire.close(1000)}
  }
  const win={setTimeout:globalThis.setTimeout,__cityFiles:undefined as unknown}
  const saved=new Map<string,string>()
  const stubs={window:win,location,WebSocket:BrowserSocket,document:{hidden:false},
    performance:{now:()=>Date.now()-96000},
    localStorage:{getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>saved.set(k,v)}}
  for(const [name,value] of Object.entries(stubs)){
    const original=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>{
      if(original)Object.defineProperty(globalThis,name,original)
      else Reflect.deleteProperty(globalThis,name)
    })
  }
  function player(x=0){
    const motion={x,z:0,y:.09,vx:0,vz:0,heading:0,roll:0,snap(p:Pose){Object.assign(this,p)},stop(){}}
    const roads={stop:(p:Pose)=>({...p,y:0,heading:0}),byStop:(p:Pose)=>p} as unknown as Roads
    const hero={
      motion,roads,walking:false,inMetro:false,riding:false,car:{kind:'sedan',color:start.c},taken:new Set(['solo']),speedKmh:0,wanted:0,
      invalidateCars(){},
      teleport(p:Pose){motion.x=p.x;motion.z=p.z},
      ride(p:Pose){this.walking=false;motion.x=p.x;motion.z=p.z;motion.y=p.y},
      leaveSeat(){this.walking=true}
    }
    const settings={...weather} as Settings
    const traffic=new Traffic(roads)
    const net=new Online(hero as unknown as Player,traffic,settings)
    return {hero,net,settings,motion,traffic}
  }
  const accept=()=>sockets.at(-1)!.onopen!()
  return {...server,win,location,player,sockets,accept,saved}
}

test('Поздний кадр и задержанный pong не сдвигают часы города и позы соседей',t=>{
  const {player,accept,tick,sockets,join}=clients(t)
  const {net}=player()
  net.start();accept()
  const other=join(hello({...start,x:25}))
  tick(50)
  const sample=t.mock.method(net.friends.get(other.id)!,'sample')
  const socket=sockets[0],wire=socket.wire
  const send=socket.send.bind(socket),deliver=wire.deliver
  let ping=''
  socket.send=data=>{if(JSON.parse(data).type==='ping')ping=data;else send(data)}
  wire.deliver=data=>{if(JSON.parse(data).type!=='pong')deliver(data)}
  function exchange(up:number,down:number,late=0){
    const sent=performance.now()
    net.update(sent-late,.016,false)
    tick(up);send(ping)
    const pong=wire.last('pong')
    assert.equal(pong.t,sent,'метка совпадает с моментом отправки')
    tick(down);deliver(JSON.stringify(pong))
    assert.equal(net.ping,up+down,'в меню видна вся задержка')
    assert.equal(net.time,Date.now(),'часы трафика не сдвинулись')
    net.update(performance.now(),0,false)
    const lag=Math.round(Date.now()-sample.mock.calls.at(-1)!.arguments[0])
    tick(3200)
    return lag
  }
  const normal=exchange(20,20,80)
  assert.equal(exchange(20,220),normal,'200 мс очереди на клиенте')
  assert.equal(exchange(20,20),normal)
  assert.equal(exchange(120,120),normal)
  assert.ok(exchange(120,120)>normal,'устойчиво выросший RTT учитывается')
  net.leave()
})

test('Два новых клиента видят друг друга на старте, без кода и наложения машин',t=>{
  const {player,accept,tick,rooms}=clients(t)
  const a=player(),b=player()
  a.net.nickname='Имя для друзей'
  a.net.start(true);accept()
  b.net.start(true);accept()
  tick(150)
  assert.equal(rooms.count(),1)
  assert.equal(a.net.nickname,'Имя для друзей')
  assert.equal(b.net.friends.get(a.net.id)?.name,'Водитель 1')
  for(const [self,other] of [[a,b],[b,a]]){
    assert.ok(self.net.active&&self.net.connected&&self.net.common&&!self.net.owner)
    assert.equal(self.net.code,'')
    assert.equal(self.net.online,2)
    assert.equal(self.net.friends.size,1)
    const friend=self.net.friends.get(other.net.id)!
    friend.sample(Date.now())
    assert.equal(friend.z,other.motion.z)
    assert.ok(friend.color)
    assert.deepEqual(self.settings,weather)
  }
  assert.equal(a.motion.z,0)
  assert.ok(Math.abs(b.motion.z)>8)
  b.motion.x=900
  b.net.transmit(true)
  tick()
  assert.equal(a.net.friends.size,0)
  assert.equal(b.net.friends.size,0)
  assert.equal(a.net.members.length,1)
  a.net.leave();b.net.leave()
  assert.equal(rooms.count(),0)
})

test('Старое имя комнаты остаётся подсказкой до выбора. Один раз можно выбрать и гостя',t=>{
  const {player,accept,tick,saved}=clients(t)
  saved.set('msk09.name','Прежнее')
  const a=player().net
  assert.equal(a.nickname,'Прежнее')
  assert.equal(a.hasNickname,false)
  a.start();accept();tick()
  assert.equal(a.members[0].name,'Водитель 1')
  a.saveName('  Дима   07! ')
  a.leave()
  const b=player().net
  assert.ok(b.hasNickname)
  assert.equal(b.nickname,'Дима 07')
  b.start();accept();tick()
  assert.equal(b.members[0].name,'Дима 07')
  b.saveName('')
  tick()
  assert.equal(b.members[0].name,'Водитель 1')
  const c=player().net
  assert.ok(c.hasNickname)
  assert.equal(c.nickname,'')
})

test('Смена ника в городе сохраняет сокет и пару, обновляет ближние подписи, карту и Tab',t=>{
  const {player,accept,tick,sockets}=clients(t)
  const a=player(),b=player(2),c=player(8),d=player(1500)
  b.hero.walking=true
  for(const p of [a,b,c,d]){p.net.start();accept()}
  tick()
  b.net.requestSeat(a.net.id)
  tick()
  const {id}=a.net,driver=c.net.friends.get(id)
  assert.ok(driver)
  d.net.requestPlayers(performance.now())
  assert.ok(a.net.saveName('Водила'))
  assert.ok(b.net.saveName('Попутчик'))
  tick(150)
  assert.equal(c.net.friends.get(id),driver)
  assert.equal(driver.name,'Водила')
  assert.equal(b.net.driver,id)
  for(const p of [a,b,c])assert.equal(p.net.passengerOf(id)?.name,'Попутчик')
  assert.equal(sockets.length,4)
  assert.equal(d.net.friends.size,0)
  tick(900)
  d.net.requestPlayers(performance.now())
  assert.deepEqual(d.net.cityPlayers.slice(0,2).map(p=>p.name),['Водила','Попутчик'])
})

test('Сервер принимает строку только за отправителя и сохраняет владельца частной комнаты',t=>{
  const {join}=harness(t)
  const owner=join(privateHello())
  const guest=join(privateHello(owner.welcome.code))
  guest.request({type:'name',id:owner.id,name:'Миша<> \u0000 77'})
  guest.request({type:'name',name:123})
  guest.request({type:'name',name:'А'.repeat(65)})
  const update=owner.last('roster')
  assert.equal(update.host,owner.id)
  assert.deepEqual(update.members.map(p=>p.name),['Лена','Миша 77'])
  assert.equal(guest.last('roster').host,owner.id)
})

test('Tab и карта делят запрос, а при смене режима сведения об игроках очищаются',t=>{
  const {player,accept,tick,sockets}=clients(t)
  const {net}=player()
  net.start();accept()
  const b=player(1600)
  b.net.start();accept()
  tick()
  assert.equal(net.friends.size,0)
  assert.equal(net.cityPlayers.length,0)
  net.requestPlayers(performance.now())
  assert.equal(net.cityPlayers.length,2)
  const first=net.cityPlayers
  for(let i=0;i<90;i++)net.requestPlayers(performance.now()+i*10)
  assert.equal(net.cityPlayers,first)
  tick(1000)
  net.requestPlayers(performance.now())
  assert.equal(net.cityPlayers,first,'карта не перерисовывается, когда никто не движется')
  assert.equal(sockets[0].wire.sent.filter(m=>m.type==='players').length,2)
  b.motion.x+=45
  b.net.transmit(true)
  tick(1000)
  net.requestPlayers(performance.now())
  assert.notEqual(net.cityPlayers,first)
  assert.equal(net.cityPlayers[1].x,1645)
  assert.equal(net.friends.size,0)
  b.net.leave()
  net.connect('Лена','');accept();tick()
  assert.equal(net.cityPlayers.length,0)
  net.requestPlayers(performance.now())
  assert.deepEqual(net.cityPlayers.map(p=>p.name),['Лена'])
  sockets.at(-1)!.close()
  assert.equal(net.cityPlayers.length,0)
  net.leave()
})

test('После потери связи пассажир сразу управляет собой. Повторный вход сохраняет новое место и погоду',t=>{
  const {player,accept,tick,sockets,reset}=clients(t)
  const a=player(),b=player(2)
  a.motion.y=b.motion.y=-4
  b.hero.walking=true
  a.net.start();accept()
  b.net.start();accept()
  tick(50)
  assert.equal(b.net.nearSeat()?.friend.id,a.net.id)
  b.net.requestSeat(a.net.id)
  a.net.transmit()
  tick()
  assert.equal(b.net.driver,a.net.id)
  assert.equal(a.net.passengerOf(a.net.id)?.id,b.net.id)
  assert.ok(!b.hero.walking)
  const old=sockets[1]
  old.wire.terminate()
  assert.equal(b.net.driver,0)
  assert.ok(b.hero.walking&&!b.net.active&&!b.net.frozen&&b.net.busy)
  assert.equal(b.net.friends.size,0)
  assert.ok(b.hero.taken.has('solo'))
  assert.equal(reset.mock.callCount(),1)
  b.motion.x=3000
  b.settings.rain=false
  t.mock.timers.tick(1900)
  assert.equal(sockets.length,2)
  t.mock.timers.tick(1650)
  assert.equal(sockets.length,3)
  accept()
  tick()
  assert.ok(b.net.active&&b.net.common&&b.net.connected)
  assert.equal(b.motion.x,3000)
  assert.equal(b.settings.rain,false)
  assert.equal(b.net.friends.size,0)
  old.onclose?.({code:1006})
  assert.ok(b.net.connected)
  b.net.leave();a.net.leave()
  t.mock.timers.tick(5000)
  assert.equal(sockets.length,3)
})

test('Нет ответа при входе, отмена, ручной повтор, закрытая комната и автономная копия',t=>{
  const {player,accept,tick,sockets,location,win}=clients(t,{maxRooms:1})
  const {net}=player(1000)
  net.start()
  t.mock.timers.tick(8500)
  assert.ok(!net.active&&!net.frozen&&net.busy)
  net.leave()
  t.mock.timers.tick(5000)
  assert.equal(sockets.length,1)
  net.start();accept()
  tick(50)
  assert.ok(net.common&&net.connected)
  net.connect('Саша','')
  accept();tick(50)
  assert.ok(!net.common&&net.owner)
  assert.match(net.code,/^[A-Z2-9]{6}$/)
  location.hash='#room='+net.code
  const invited=player()
  invited.net.start()
  assert.equal(invited.net.entry,net.code)
  assert.equal(sockets.length,3)
  location.hash=''
  win.__cityFiles={}
  player().net.start()
  assert.equal(sockets.length,3)
  net.leave()
})

test('Отказ при заполнении оставляет игрока за рулём, повтор ограничен и отменяем',t=>{
  const {player,sockets,join,accept,tick,reset}=clients(t,{maxClients:1})
  const busy=join()
  const {net}=player()
  const notices:string[]=[]
  net.onNotice=text=>notices.push(text)
  t.mock.method(Math,'random',()=>0)
  net.start()
  for(let i=0;i<5;i++){
    const s=sockets.at(-1)!
    assert.match(s.wire.status,/503/)
    s.wire.terminate()
    assert.ok(!net.active&&!net.frozen)
    if(i<4)t.mock.timers.tick(2000*2**i)
  }
  assert.equal(net.status,'off')
  assert.equal(reset.mock.callCount(),0,'локальный трафик продолжает работу во время отказа')
  assert.deepEqual(notices,[],'ошибки автостарта не закрывают игровую подсказку')
  assert.equal(sockets.length,5)
  busy.terminate()
  net.start();accept();tick(50)
  assert.ok(net.active&&net.connected)
  net.leave()
})

test('Прямая ссылка Академическая → Профсоюзная сохраняет дверь, сеть и время ожидания',t=>{
  const {player,accept,tick,location,sockets}=clients(t)
  location.search='?metro=akademicheskaya&to=profsoyuznaya'
  const {net,hero,motion}=player()
  const trip=new Commute(hero as unknown as Player)
  const q=location.searchParams
  assert.ok(trip.start(q.get('metro')!,q.get('to'),0))
  assert.ok(hero.inMetro&&hero.walking)
  assert.match(trip.hint,/Сесть до станции «Профсоюзная»/)
  const {x,y,z}=motion
  const {train}=trip.ride.boarding!
  const period=metroInterval(train.from.line)
  const departure=trip.time.start(train)+period*5
  t.mock.timers.setTime(Math.round((departure+9.5)*1000))
  net.start();accept();tick(50)
  trip.update(.05,net.time*.001)
  assert.ok(net.common&&net.connected)
  assert.deepEqual([motion.x,motion.y,motion.z],[x,y,z])
  assert.match(trip.hint,/«Профсоюзная» через 22 с/)
  assert.equal(sockets[0].wire.last('frame').cars,undefined)
  trip.update(.05,departure+period+1)
  assert.match(trip.hint,/Сесть до станции «Профсоюзная»/)
  assert.ok(trip.interact()&&hero.riding)
  net.transmit(true)
  sockets[0].wire.terminate()
  trip.update(.05)
  assert.ok(hero.inMetro&&hero.riding&&!net.frozen)
  net.leave()
})

test('Патруль активируется в нужном районе, повреждения и тормоз доходят вместе с ним',t=>{
  const {player,accept,tick,simulate}=clients(t)
  const {net,hero,traffic}=player()
  net.start();accept()
  hero.wanted=16
  net.transmit()
  tick(50)
  const call=simulate.mock.calls[0],world=call.this as Traffic
  const focus=call.arguments[0][0]
  assert.equal(focus.wanted,true)
  t.mock.method(world,'seed',()=>{})
  world.cars=[5000,10].map((x,id)=>({id,x,z:0,y:0,active:true,heading:0,speed:5,
    kind:'police',color:0xe8eced,brake:true,dents:0xffffffff,patrol:false}) as Driver)
  world['replenish']([{...focus,x:5000,wanted:false},focus],0)
  assert.deepEqual(world.cars.map(c=>c.patrol),[false,true])
  tick()
  assert.equal(traffic.cars.length,1)
  assert.equal(traffic.cars[0].dents,0xffffffff)
  assert.ok(traffic.cars[0].brake&&traffic.cars[0].patrol)
  net.leave()
})

test('Столкновение только после взаимной видимости, с одним импульсом каждому',t=>{
  const {join,tick}=harness(t)
  const side={...start,x:-3.1,h:Math.PI/2,vx:11}
  const a=join(hello(side)),b=join()
  a.bufferedAmount=16384
  tick(850)
  a.request({type:'move',pose:side})
  b.request({type:'move',pose:start})
  tick(50)
  assert.ok(!b.sent.some(m=>m.type==='impact'))
  a.bufferedAmount=0
  tick(150)
  assert.equal(a.sent.filter(m=>m.type==='impact').length,1)
  assert.equal(b.sent.filter(m=>m.type==='impact').length,1)
  assert.ok(Math.abs(a.last('impact').dvx+b.last('impact').dvx)<.001)
})
