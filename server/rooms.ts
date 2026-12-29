import type {IncomingMessage,Server} from 'node:http'
import {randomBytes,randomInt} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {Relief,setRelief} from '../src/world/relief.ts'
import {WebSocket,WebSocketServer} from 'ws'
import {clamp,dist2,type Vec} from '../src/math.ts'
import {chainContacts,hitPair,hitTraffic,trafficFrame} from './impacts.ts'
import {Traffic,TRAFFIC_SNAPSHOT} from '../src/game/traffic.ts'
import {readDents} from '../src/game/car-damage.ts'
import {colors,vehicles} from '../src/game/save.ts'
import {paints} from '../src/models/cars/spec.ts'
import {Roads} from '../src/world/roads.ts'
import {findPlaces} from '../src/world/places.ts'
import {Router} from '../src/world/route.ts'
import {bitAway,bitFoot,bitMetro,bitTransit,cleanCode,cleanName,defaultPath,netKinds,parkingSpot,roomSize,seatDistance,seatRange,moving,version,
  courses,type Course,type Destination,type Message,type Pose,type Race,type TrafficFrame,type Update,type Weather} from '../src/net/protocol.ts'

type Peer={
  id:number;slot:number;name:string;token:string;socket?:WebSocket
  readyForImpact:number;bumpAt:number;previousDrive?:Pose
  pose:Pose;last:number;until:number;ready:boolean;gateAt:number;refresh:boolean;driver?:number
}
type Packet=Extract<Message,{type:'hello'}>
export type RoomOptions={file?:string;graceMs?:number;maxRooms?:number;maxClients?:number;origin?:string;invite?:string}
const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode=()=>Array.from({length:6},()=>chars[randomInt(chars.length)]).join('')
const send=(s:WebSocket|undefined,message:Update)=>{
  if(s && s.readyState===WebSocket.OPEN && s.bufferedAmount<128*1024)s.send(JSON.stringify(message))
}
const validPoint=(p:Vec)=>!!p && Number.isFinite(p.x) && Number.isFinite(p.z) &&
  p.x>=-32768 && p.x<=22528 && p.z>=-32768 && p.z<=28672
function validPose(p:Pose){
  // Под Якиманкой глубина измеряется от рельефа над поездом, не от входа.
  return validPoint(p) && Number.isFinite(p.y) && p.y>(p.f&bitMetro?-80:-42) && p.y<42 && Number.isFinite(p.h) && Math.abs(p.h)<7 &&
    Number.isFinite(p.vx) && Number.isFinite(p.vz) && Math.hypot(p.vx,p.vz)<96 &&
    netKinds.includes(p.k) && Number.isInteger(p.f) && p.f>=0 && p.f<128 &&
    (!(p.f&(bitMetro|bitTransit))||!!(p.f&bitFoot)) &&
    Number.isInteger(p.c) && p.c>=0 && p.c<=0xffffff
}
// Снимок для пересылки содержит только игровые поля. Ограничиваем палитру
// цветами гаража и улицы, иначе на каждом клиенте будут расти кеши моделей.
const palette=new Set([...colors,...paints,...Object.values(vehicles).map(v=>v.paint),
  0xf7b629,0xe8eced,0xf4eee1,0xedbd44,0xe9e9de,0xe6e9eb])
function pose({x,z,y,h,vx,vz,k,c,f,dents,lean}:Pose):Pose{
  return {x,z,y,h,vx,vz,k,c:palette.has(c)?c:vehicles[k].paint,f,dents:readDents(dents)||undefined,
    lean:k==='bike'&&Number.isFinite(lean)?clamp(lean!,-.55,.55):undefined}
}
function weather(w:Weather) {
  return {minutes:Number.isFinite(w?.minutes)?clamp(w.minutes,0,1439.999):1052,automatic:!!w?.automatic,rain:!!w?.rain}
}

type Layout={start:Vec;gates:Race['gates']}
const courseCache=new WeakMap<Roads,Partial<Record<Course,Layout>>>()

// Граф один на процесс. Створы маршрута неизменны, а результаты и
// пройденные створы по-прежнему живут только в конкретной комнате.
function layout(g:Roads,course:Course):Layout{
  let cache=courseCache.get(g)
  if(!cache){cache={};courseCache.set(g,cache)}
  const saved=cache[course]
  if(saved)return saved
  const places=findPlaces(g),{from,to}=courses[course]
  const start=places[from].target
  const finish=places[to].target
  const route=new Router(g).navigate(start,finish)!
  const gates:Race['gates']=[]
  for(const p of route.points){
    if(p.left<42)continue
    const last=gates.at(-1),d=dist2(p,last??start)
    const point={x:p.x,z:p.z,y:p.y}
    if(d>93**2)gates.push(point)
    // Если створ попал на въезд, смещаем к пролёту. На нижнем
    // уровне или на путях проезд через этот створ не засчитается.
    else if(last&&d<38**2&&Math.abs(last.y)<4.5&&Math.abs(p.y)>4.5)gates[gates.length-1]=point
  }
  gates.push({x:finish.x,z:finish.z,y:finish.y})
  return cache[course]={start,gates}
}

class Room {
  readonly code:string
  readonly members=new Map<number,Peer>()
  readonly taken=new Set<string>()
  private traffic:Traffic
  private g:Roads
  private serial=0
  private race:Race|null=null
  private startSpot:Vec|null=null
  private raceLimit=0
  private lastRace=0
  private seconds=0
  private idleAt=0
  private syncAt=0
  private weatherAt=0
  pin:Destination|null=null
  host=0
  world:Weather
  constructor(code:string,g:Roads,w:Weather) {
    this.code=code
    this.g=g
    this.traffic=new Traffic(g)
    this.traffic.density=.79
    this.world=weather(w)
  }
  broadcast(msg:Update){
    for(const peer of this.members.values())send(peer.socket,msg)
  }
  private disembark(peer:Peer){
    peer.driver=undefined
    peer.pose={...peer.pose,f:bitFoot,vx:0,vz:0}
    peer.refresh=true
  }
  roster(){
    for(const rider of this.members.values())if(rider.driver&&(!rider.socket||!this.members.get(rider.driver)?.socket))
      this.disembark(rider)
    const members=[...this.members.values()].map(({id,slot,name,socket,driver})=>({id,slot,name,online:!!socket,driver}))
    if(!this.members.has(this.host))this.host=members.find(p=>p.online)?.id??members[0]?.id??0
    this.broadcast({type:'roster',host:this.host,members})
  }
  accept(socket:WebSocket,msg:Packet,now:number,invite?:string) {
    let peer=msg.token?[...this.members.values()].find(m=>m.token===msg.token):undefined
    const resumed=!!peer
    if(peer){
      peer.socket?.close(4002,'replaced')
      peer.socket=socket
      peer.pose=pose(msg.pose)
      peer.last=now;peer.until=Infinity;peer.refresh=true;peer.readyForImpact=now+800
    }else{
      if(msg.token)return 'Время возврата истекло. Введи код ещё раз'
      if(this.members.size>=roomSize)return 'В комнате уже четыре игрока'
      if(this.race && this.race.phase!=='result')return 'Сейчас идёт заезд. Дождись финиша'
      const id=++this.serial
      const slot=[0,1,2,3].find(k=>![...this.members.values()].some(p=>p.slot===k))!
      const name=cleanName(msg.name)||'Водитель '+(slot+1)
      peer={id,slot,name,token:randomBytes(24).toString('base64url'),socket,pose:pose(msg.pose),last:now,until:Infinity,
        ready:false,gateAt:0,refresh:true,readyForImpact:now+800,bumpAt:0}
      this.members.set(id,peer)
      if(!this.host){
        this.host=id
        this.traffic.reset(peer.pose)
      }
    }
    send(socket,{type:'welcome',invite,code:this.code,id:peer.id,token:peer.token,resumed,weather:this.world,
      pin:this.pin,parked:[...this.taken],race:this.race,time:now})
    this.roster()
    return peer
  }
  leave(id:number,now:number) {
    this.members.delete(id)
    if(this.race && this.race.phase!=='result'){
      this.race.participants=this.race.participants.filter(n=>n!==id)
      if(this.race.participants.length<2)this.race=null
      this.syncRace(now)
    }
    this.roster()
  }
  private syncRace(time:number){this.broadcast({type:'race',time,race:this.race})}

  private prepareRace(now:number,course:Course) {
    const {start,gates}=layout(this.g,course)
    this.startSpot=start
    const race:Race={course,phase:'loading',start:0,finish:{},gate:{},gates,participants:[]}
    for(const peer of this.members.values())if(peer.socket){
      peer.ready=false
      race.gate[peer.id]=0
      race.participants.push(peer.id)
    }
    this.race=race
    this.raceLimit=now+34000
    this.pin=null
    this.broadcast({type:'pin',pin:null})
    this.syncRace(now)
  }
  private score(peer:Peer,now:number) {
    const r=this.race
    if(!r || r.phase!=='racing' || now<r.start || peer.pose.f&(bitAway|bitFoot) ||
       !r.participants.includes(peer.id)||r.finish[peer.id])return
    const index=r.gate[peer.id]
    const goal=r.gates[index]
    const previous=index?r.gates[index-1]:this.startSpot!
    if(!goal || dist2(peer.pose,goal)>18**2 || Math.abs(peer.pose.y-.09-goal.y)>2.8)return
    if((now-(index?peer.gateAt:r.start))*.085+30<Math.sqrt(dist2(previous,goal)))return
    peer.gateAt=now
    r.gate[peer.id]++
    if(r.gate[peer.id]===r.gates.length)r.finish[peer.id]=now-r.start
    if(r.participants.every(id=>r.finish[id]))r.phase='result'
    this.syncRace(now)
  }
  receive(peer:Peer,msg:Message,now:number){
    const fail=(text:string)=>send(peer.socket,{type:'error',text,fatal:false})
    if(msg.type==='ping'&&Number.isFinite(msg.t))return send(peer.socket,{type:'pong',t:msg.t,time:now})
    if(msg.type==='seat'){
      if(this.race&&this.race.phase!=='result')return fail('Сначала завершите заезд')
      if(msg.driver===0){
        if(!peer.driver)return
        const car=this.members.get(peer.driver)?.pose
        if(car&&moving(car))return fail('Подожди остановки')
        this.disembark(peer)
      }else{
        const car=this.members.get(msg.driver)
        if(!car?.socket||car===peer||car.driver||car.pose.f&bitFoot)return fail('Друга нет за рулём')
        if(peer.pose.f&(bitMetro|bitTransit))return fail('Сначала выйди на улицу')
        if(peer.driver||!(peer.pose.f&bitFoot))return fail('Сначала выйди из машины')
        if(moving(car.pose))return fail('Попроси водителя остановиться')
        if(seatDistance(peer.pose,car.pose)>seatRange+.7)return fail('Подойди ближе к машине друга')
        for(const rider of this.members.values())if(rider.driver===car.id)return fail('Место уже занято')
        peer.driver=car.id
        peer.pose=car.pose
      }
      this.roster()
      return
    }
    if(peer.driver&&(msg.type==='move'||msg.type==='take'||msg.type==='parked'))return
    if(msg.type==='bump'){
      if(peer.driver||this.race&&this.race.phase!=='result'||now<peer.readyForImpact||now-peer.bumpAt<105)return
      const car=this.traffic.cars.find(c=>c.id===msg.id)
      if(car&&hitTraffic(peer.pose,car,msg,now-peer.last)){
        peer.bumpAt=now
        this.syncAt=0
      }
      return
    }
    if(msg.type==='move'){
      if(!validPose(msg.pose))return
      // Резкий перенос допускается при смене района. Зачёт всегда требует
      // пройти створы по порядку и выждать минимальное время пути.
      const permitted=Math.max(.08,(now-peer.last)/1000)*94+5
      if(!msg.warp && dist2(msg.pose,peer.pose)>permitted**2)return
      // При выходе, переносе или смене машины оставляем пассажира в последней общей точке.
      if(msg.warp||msg.pose.f&bitFoot||peer.pose.k!==msg.pose.k){
        for(const rider of this.members.values())if(rider.driver===peer.id){
          this.disembark(rider)
          this.roster()
          break
        }
      }
      if(msg.warp||peer.pose.k!==msg.pose.k||(msg.pose.f^peer.pose.f)&bitFoot)peer.readyForImpact=now+800
      peer.pose=pose(msg.pose)
      if(msg.warp)peer.refresh=true
      peer.last=now
      this.score(peer,now)
    }
    if(msg.type==='pin'){
      if(this.race && this.race.phase!=='result')return fail('Сначала завершите заезд')
      if(msg.pin===null)this.pin=null
      else if(validPoint(msg.pin)){
        const level=msg.pin.y
        if(level!==undefined && (!Number.isFinite(level)||Math.abs(level)>42))return
        const road=this.g.stop(msg.pin,180,level)
        if(!road)return fail('Рядом с меткой нет дороги')
        this.pin={x:road.x,z:road.z,y:road.y,name:road.court!==undefined?'Дворовый проезд':this.g.name(road.id)||'Точка встречи'}
      }else return
      this.broadcast({type:'pin',pin:this.pin})
    }
    if(msg.type==='parked' && typeof msg.key==='string'){
      const point=parkingSpot(msg.key)
      // На клиенте можно сесть с расстояния до 4,8 м. Остальное —
      // запас на обмен позами, пока персонаж идёт к двери.
      if(!point||!validPoint(point)||dist2(point,peer.pose)>9**2||this.taken.has(msg.key))return
      if(this.taken.size>=512)this.taken.delete(this.taken.values().next().value!)
      this.taken.add(msg.key)
      this.broadcast({type:'parked',key:msg.key})
    }
    if(msg.type==='take'){
      const c=this.traffic.cars.find(c=>c.id===msg.id)
      if(c&&c.active && dist2(c,peer.pose)<10**2)c.active=false
    }
    if(msg.type==='ready'&&this.race?.phase==='loading'&&dist2(peer.pose,this.startSpot!)<30**2)peer.ready=true
    if(!['weather','race','cancel'].includes(msg.type))return
    if(this.host!==peer.id)return fail('Это может сделать создатель комнаты')
    if(msg.type==='weather'){
      this.world=weather(msg.weather)
      this.broadcast({type:'weather',weather:this.world})
    }else if(msg.type==='race'){
      if(this.race && this.race.phase!=='result')return
      for(const rider of this.members.values())if(rider.driver)return fail('Для спринта выйдите из пассажирского места')
      if(this.members.size<2 || [...this.members.values()].some(p=>!p.socket))return fail('Дождись подключения друзей')
      if(now-this.lastRace<3500)return fail('Подожди пару секунд перед следующим стартом')
      const course=msg.course??'centre'
      if(typeof course!=='string'||!Object.hasOwn(courses,course))return fail('Неизвестный маршрут')
      this.lastRace=now
      this.prepareRace(now,course)
    }else if(msg.type==='cancel'){
      this.race=null
      this.syncRace(now)
    }
  }

  update(now:number,dt:number){
    for(const peer of this.members.values())if(peer.until<now)this.leave(peer.id,now)
    const peers=[...this.members.values()].filter(p=>p.socket)
    if(!peers.length)return
    const race=this.race
    if(race){
      if(race.phase==='loading'){
        if(race.participants.every(id=>this.members.get(id)?.ready)){
          race.phase='countdown'
          race.start=now+3500
          this.raceLimit=now+303500
          this.syncRace(now)
        }else if(now>this.raceLimit){
          this.race=null
          this.syncRace(now)
          this.broadcast({type:'error',text:'Кто-то не успел загрузить старт',fatal:false})
        }
      }else if(race.phase!=='result' && now>=this.raceLimit){
        race.phase='result'
        this.syncRace(now)
      }else if(race.phase==='countdown'&&now>=race.start){
        race.phase='racing'
        this.syncRace(now)
      }
    }
    this.seconds+=dt
    if(this.world.automatic)this.world.minutes=(this.world.minutes+dt*.11)%1440
    if(now-this.weatherAt>10000){
      this.broadcast({type:'weather',weather:this.world})
      this.weatherAt=now
    }
    const driving=!race || race.phase==='result'
    // Во всех окнах открыто меню или вкладки свёрнуты. Не гоняем
    // транспорт с частотой 20 Гц, но оставляем связь и время комнаты.
    // У машины одна поза и одна область симуляции даже с пассажиром.
    const movers=peers.filter(p=>!p.driver)
    for(const peer of peers)if(peer.driver)peer.pose=this.members.get(peer.driver)!.pose
    const idle=driving&&movers.every(p=>(p.pose.f&bitAway)!==0||now-p.last>2500)
    if(idle){
      if(now-this.idleAt<1000)return
      this.idleAt=now
    }else if(this.idleAt){
      this.idleAt=this.syncAt=0
    }
    if(driving&&!idle){
      const centers=movers.filter(p=>!(p.pose.f&bitMetro)).map(({pose:p})=>({x:p.x,z:p.z,y:p.y,speed:p.vx*Math.sin(p.h)-p.vz*Math.cos(p.h),heading:p.h,kind:p.f&bitFoot?undefined:p.k,riding:!!(p.f&bitTransit)}))
      if(centers.length){
        this.traffic.simulate(centers,dt,this.seconds)
        chainContacts(this.traffic.cars)
      }
      for(let i=0;i<movers.length;i++)for(let j=i+1;j<movers.length;j++){
        const a=movers[i],b=movers[j]
        if(now<a.readyForImpact||now<b.readyForImpact||now-a.last>420||now-b.last>420)continue
        const hits=hitPair(a.pose,b.pose,a.previousDrive,b.previousDrive)
        if(!hits)continue
        send(a.socket,hits[0]);send(b.socket,hits[1])
        a.readyForImpact=b.readyForImpact=now+225
      }
      for(const driver of movers)driver.previousDrive=driver.pose
    }
    const poses=movers.map((peer):[number,Pose]=>{
      const p=peer.pose
      // Задержка кадра замораживает положение. Для табло и проверки выхода
      // сохраняем одну и ту же скорость до фактической остановки водителя.
      return [peer.id,now-peer.last<600?p:{...p,f:p.f|bitAway}]
    })
    // Снимок для комнаты на одном такте. После переноса в другой
    // район первый пакет приходит сразу, не смещая остальные.
    const sync=now-this.syncAt>90
    if(sync)this.syncAt=now
    for(const peer of peers){
      const cars:TrafficFrame[]=[]
      const withCars=!(peer.pose.f&bitMetro)&&!idle&&(sync||peer.refresh)
      if(withCars){
        peer.refresh=false
        if(driving)for(const car of this.traffic.cars) {
          if(!car.active||dist2(peer.pose,car)>TRAFFIC_SNAPSHOT**2)continue
          cars.push(trafficFrame(car))
        }
      }
      const trams=withCars&&driving?this.traffic.trams.snapshot(peer.pose):undefined
      const buses=withCars&&driving?this.traffic.buses.snapshot(peer.pose):undefined
      send(peer.socket,{type:'frame',time:now,tick:this.seconds,poses,cars:withCars?cars:undefined,
        trams:trams?.length?trams:undefined,buses:buses?.length?buses:undefined})
    }
  }
}

export function attachRooms(server:Server,options:RoomOptions={}){
  const rooms=new Map<string,Room>()
  let graph:Roads|undefined
  const wss=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false})
  const alive=new WeakSet<WebSocket>()
  server.on('upgrade',(req,socket,head)=>{
    if(req.url!==defaultPath)return
    const origin=req.headers.origin
    let allowed=false
    try {
      allowed=!!origin&&(options.origin?origin===options.origin:new URL(origin).host===req.headers.host)
    }catch{allowed=false}
    if(!allowed||wss.clients.size>=(options.maxClients??512)){socket.destroy();return}
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req))
  })
  wss.on('connection',(socket,req:IncomingMessage)=>{
    const local=req.socket.remoteAddress==='127.0.0.1' && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host??'')
    let room:Room|undefined,peer:Peer|undefined
    let budget=65,stamp=Date.now()
    const timeout=setTimeout(()=>{if(!peer)socket.close(4003,'timeout')},9000)
    const reject=(text:string)=>{
      send(socket,{type:'error',text,fatal:true})
      socket.close(4000,'entry')
    }
    alive.add(socket)
    socket.on('error',()=>socket.terminate())
    socket.on('pong',()=>alive.add(socket))
    socket.on('close',()=>{
      clearTimeout(timeout)
      if(peer?.socket===socket){
        peer.socket=undefined
        peer.until=Date.now()+(options.graceMs??45000)
        room?.roster()
      }
    })
    socket.on('message',(data,binary)=>{
      if(socket.readyState!==WebSocket.OPEN)return
      const now=Date.now()
      budget=Math.min(65,budget+(now-stamp)*.04)-1
      stamp=now
      if(budget<0||binary)return socket.close(4001,'rate')
      let msg:Message
      try{msg=JSON.parse(data.toString())}
      catch{return reject('Неверный формат')}
      if(!msg||typeof msg!=='object')return reject('Неизвестный запрос')
      if(!room || !peer){
        if(msg.type!=='hello'||msg.version!==version)return reject('Обнови страницу игры')
        if(!validPose(msg.pose)||typeof msg.code!=='string'||typeof msg.name!=='string')return reject('Проверь данные игрока')
        if(msg.code){
          room=rooms.get(cleanCode(msg.code))
          if(!room)return reject('Комната не найдена. Проверь код')
        }else{
          if(msg.token || rooms.size>=(options.maxRooms??128))return reject('Сервер занят. Попробуй позже')
          let code=newCode()
          while(rooms.has(code))code=newCode()
          try{
            if(!graph){
              const file=options.file??'public/map/roads.bin'
              const access=JSON.parse(gunzipSync(readFileSync(join(dirname(file),'access.bin'))).toString())
              const g=new Roads(gunzipSync(readFileSync(file)),access)
              const relief=new Relief(gunzipSync(readFileSync(join(dirname(file),'relief.bin'))))
              g.applyRelief(relief)
              setRelief(relief)
              graph=g
            }
          }
          catch{return reject('Карта на сервере недоступна')}
          room=new Room(code,graph,msg.weather)
          rooms.set(code,room)
        }
        const result=room.accept(socket,msg,now,local?options.invite:undefined)
        if(typeof result==='string')return reject(result)
        peer=result
        clearTimeout(timeout)
      }else if(peer.socket===socket) {
        if(msg.type==='leave'){
          room.leave(peer.id,now)
          peer=undefined
          socket.close(1000)
        }else room.receive(peer,msg,now)
      }
    })
  })
  let last=Date.now()
  const timer=setInterval(()=>{
    const now=Date.now(),dt=clamp((now-last)*.001,.001,.12)
    last=now
    for(const room of rooms.values()){
      room.update(now,dt)
      if(!room.members.size)rooms.delete(room.code)
    }
  },50)
  const heartbeat=setInterval(()=>{
    for(const socket of wss.clients){
      if(!alive.has(socket))socket.terminate()
      else {alive.delete(socket);socket.ping()}
    }
  },15000)
  timer.unref()
  heartbeat.unref()
  let stopped=false
  function stop(){
    if(stopped)return
    stopped=true
    clearInterval(timer);clearInterval(heartbeat)
    for(const socket of wss.clients)socket.terminate()
    wss.close()
    rooms.clear()
  }
  server.once('close',stop)
  return {count:()=>rooms.size,stop}
}
