import type {IncomingMessage,Server} from 'node:http'
import {randomBytes,randomInt} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {Relief,setRelief} from '../src/world/relief.ts'
import {WebSocket,WebSocketServer} from 'ws'
import {clamp,dist2,type Vec} from '../src/math.ts'
import {chainContacts,hitPair,hitTraffic,trafficFrame} from './impacts.ts'
import {Traffic,TRAFFIC_SNAPSHOT,type Driver} from '../src/game/traffic.ts'
import {readDents} from '../src/game/car-damage.ts'
import {colors,vehicles} from '../src/game/save.ts'
import {paints} from '../src/models/cars/spec.ts'
import {Roads} from '../src/world/roads.ts'
import {findPlaces} from '../src/world/places.ts'
import {Router} from '../src/world/route.ts'
import {bitAway,bitFoot,bitMetro,bitTransit,cityNeighbors,cityRange,cleanName,defaultPath,netKinds,parkingSpot,roomSize,seatDistance,seatRange,moving,version,
  courses,type Course,type Destination,type Member,type Message,type Pose,type Race,type TrafficFrame,type Update,type Weather} from '../src/net/protocol.ts'

type Peer={
  id:number;slot:number;name:string;token:string;socket?:WebSocket
  readyForImpact:number;bumpAt:number;previousDrive?:Pose
  pose:Pose;last:number;until:number;ready:boolean;gateAt:number;refresh:boolean;driver?:number
  sentAt:number;credit:number;view?:string;visible?:number[];parkingAt?:Vec;travel:number;wanted?:boolean;listAt?:number
}
type Packet=Extract<Message,{type:'hello'}>
export type RoomOptions={file?:string;graceMs?:number;maxRooms?:number;maxClients?:number;origin?:string;invite?:string}
const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode=()=>Array.from({length:6},()=>chars[randomInt(chars.length)]).join('')
const writable=(s?:WebSocket)=>s?.readyState===WebSocket.OPEN&&s.bufferedAmount<16*1024
const send=(s:WebSocket|undefined,message:Update)=>{
  if(s&&writable(s))s.send(JSON.stringify(message))
}
const member=({id,slot,name,socket,driver}:Peer):Member=>({id,slot,name,online:!!socket,driver})
const resting=(p:Peer,now:number)=>!!(p.pose.f&bitAway)||now-p.last>2500
const visiblePose=(peer:Peer,now:number):[number,Pose]=>[peer.id,now-peer.last<600?peer.pose:{...peer.pose,f:peer.pose.f|bitAway}]

// movers идёт в порядке выдачи id. Равный по дальности кандидат остаётся
// за тем, кто вошёл раньше. Для каждого игрока храним не более десяти мест.
function closest(peer:Peer,movers:Peer[],scores:number[]){
  const near:Peer[]=[],p=peer.pose
  for(const q of movers){
    if(q===peer||((p.f^q.pose.f)&bitMetro))continue
    const d=dist2(p,q.pose)
    if(d>cityRange**2)continue
    const key=q.id===peer.driver?-1:d
    if(near.length===cityNeighbors&&key>=scores[cityNeighbors-1])continue
    let j=Math.min(near.length,cityNeighbors-1)
    while(j>0&&scores[j-1]>key){
      scores[j]=scores[j-1]
      near[j]=near[j-1]
      j--
    }
    scores[j]=key
    near[j]=q
  }
  // Перестановка по расстоянию не меняет состав и не требует повторно слать имена.
  if(near.length>1)near.sort((a,b)=>a.id-b.id)
  return near
}

const occupied='Сервер занят. Попробуй позже'
const validPoint=(p:Vec)=>!!p && Number.isFinite(p.x) && Number.isFinite(p.z) &&
  p.x>=-32768 && p.x<=22528 && p.z>=-32768 && p.z<=28672
function validPose(p:Pose){
  // Под Якиманкой глубина измеряется от рельефа над поездом, не от входа.
  return validPoint(p) && Number.isInteger(p.f) && p.f>=0 && p.f<128 &&
    Number.isFinite(p.y) && p.y>(p.f&bitMetro?-80:-42) && p.y<42 && Number.isFinite(p.h) && Math.abs(p.h)<7 &&
    Number.isFinite(p.vx) && Number.isFinite(p.vz) && Math.hypot(p.vx,p.vz)<96 &&
    netKinds.includes(p.k) &&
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
  readonly taken=new Map<string,Vec>()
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
  private list?:{until:number;data:string}
  pin:Destination|null=null
  host=0
  world:Weather
  get common(){return this.code===''}
  constructor(code:string,g:Roads,w:Weather) {
    this.code=code
    this.g=g
    this.traffic=new Traffic(g)
    this.traffic.density=.79
    if(this.common)this.traffic.carBudget=384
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
    this.list=undefined
    for(const rider of this.members.values())if(rider.driver&&(!rider.socket||!this.members.get(rider.driver)?.socket))
      this.disembark(rider)
    if(this.common)return // Состав окрестности идёт вместе с позами на следующем такте.
    const members=[...this.members.values()].map(member)
    if(!this.members.has(this.host))this.host=members.find(p=>p.online)?.id??members[0]?.id??0
    this.broadcast({type:'roster',host:this.host,members})
  }
  accept(socket:WebSocket,msg:Packet,now:number,invite?:string) {
    let peer=msg.token?[...this.members.values()].find(m=>m.token===msg.token):undefined
    const resumed=!!peer
    if(peer){
      peer.socket?.close(4002,'replaced')
      peer.socket=socket
      peer.name=cleanName(msg.name)||'Водитель '+(peer.slot+1)
      peer.pose=pose(msg.pose)
      peer.last=now;peer.until=Infinity;peer.refresh=true;peer.readyForImpact=now+800
    }else{
      if(msg.token)return 'Время возврата истекло. Введи код ещё раз'
      if(!this.common&&this.members.size>=roomSize)return 'В комнате уже четыре игрока'
      if(this.race && this.race.phase!=='result')return 'Сейчас идёт заезд. Дождись финиша'
      const id=++this.serial
      const used=new Set([...this.members.values()].map(p=>p.slot))
      let slot=0
      while(used.has(slot))slot++
      const name=cleanName(msg.name)||'Водитель '+(slot+1)
      peer={id,slot,name,token:this.common?'':randomBytes(24).toString('base64url'),socket,pose:pose(msg.pose),last:now,until:Infinity,
        sentAt:0,credit:16384,travel:16,
        ready:false,gateAt:0,refresh:true,readyForImpact:now+800,bumpAt:0}
      this.members.set(id,peer)
      if(!this.common&&!this.host){
        this.host=id
        this.traffic.reset(peer.pose)
      }
    }
    send(socket,{type:'welcome',common:this.common||undefined,invite,code:this.code,id:peer.id,token:peer.token,resumed,weather:this.world,
      pin:this.pin,parked:this.common?this.localParking(peer):[...this.taken.keys()],race:this.race,time:now})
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

  private localParking(peer:Peer){
    if(peer.pose.f&bitMetro){peer.parkingAt=undefined;return []}
    peer.parkingAt=peer.pose
    const keys:string[]=[]
    for(const [key,p] of this.taken)if(dist2(p,peer.pose)<=cityRange**2)keys.push(key)
    if(keys.length>96)keys.sort((a,b)=>dist2(this.taken.get(a)!,peer.pose)-dist2(this.taken.get(b)!,peer.pose))
    return keys.slice(0,96)
  }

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
    if(msg.type==='name'){
      if(typeof msg.name!=='string'||msg.name.length>64)return
      const name=cleanName(msg.name)||'Водитель '+(peer.slot+1)
      if(name===peer.name)return
      peer.name=name
      // Пассажир входит в список своего водителя. Обновим состав только у
      // тех, кто уже видит эту машину. Дальние игроки узнают имя на M и Tab.
      if(this.common){
        const car=peer.driver||peer.id
        for(const q of this.members.values())
          if(q.id===car||q.driver===car||q.visible?.includes(car))q.view=undefined
      }
      this.roster()
      return
    }
    // Только по запросу карты или Tab. Не меняем набор игроков для физики
    // и обычных кадров. Даже в частной комнате не выдаём отключившихся.
    if(msg.type==='players'){
      const socket=peer.socket
      if(now<(peer.listAt??0)||!socket||!writable(socket))return
      peer.listAt=now+900
      if(this.list&&now<this.list.until)return socket.send(this.list.data)
      const players=[]
      for(const q of this.members.values()){
        if(!q.socket)continue
        const source=q.driver?this.members.get(q.driver)??q:q
        const p=source.pose
        const f=resting(source,now)?p.f|bitAway:p.f
        players.push({id:q.id,slot:q.slot,name:q.name,x:Math.round(p.x),z:Math.round(p.z),
          h:Math.round(p.h*100)/100,f,driver:q.driver??0})
      }
      const data=JSON.stringify({type:'players',players} satisfies Update)
      this.list={until:now+100,data}
      return socket.send(data)
    }
    // У общей Москвы нет организатора. Чужая метка или спринт не должны
    // вмешиваться в заказы, маршруты и время суток остальных водителей.
    if(this.common&&['pin','race','ready','cancel','weather'].includes(msg.type))
      return fail('Это действие доступно в частной комнате')
    if(msg.type==='seat'){
      if(!Number.isSafeInteger(msg.driver)||msg.driver<0)return
      if(this.race&&this.race.phase!=='result')return fail('Сначала завершите заезд')
      if(msg.driver===0){
        if(!peer.driver)return
        const car=this.members.get(peer.driver)?.pose
        if(car&&moving(car))return fail('Подожди остановки')
        if(car)peer.pose=car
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
        if(!this.common)this.syncAt=0
      }
      return
    }
    if(msg.type==='move'){
      if(!validPose(msg.pose)||msg.warp!==undefined&&typeof msg.warp!=='boolean'||
         msg.wanted!==undefined&&msg.wanted!==true)return
      // Резкий перенос допускается при смене района. Зачёт всегда требует
      // пройти створы по порядку и выждать минимальное время пути.
      const elapsed=Math.max(0,now-peer.last)*.001
      const distance=Math.sqrt(dist2(msg.pose,peer.pose))
      if(this.common){
        // Запас на джиттер расходуется на весь поток, не на каждый пакет.
        const available=Math.min(16,peer.travel)+elapsed*96
        if(!msg.warp&&distance>available)return
        peer.travel=msg.warp?16:Math.min(16,available-distance)
      }else if(!msg.warp&&distance>Math.max(.08,elapsed)*94+5)return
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
      peer.wanted=this.common&&msg.wanted===true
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
    if(this.common&&(msg.type==='parked'||msg.type==='take')&&
       (!(peer.pose.f&bitFoot)||peer.pose.f&(bitMetro|bitTransit)))return
    if(msg.type==='parked' && typeof msg.key==='string'){
      const point=parkingSpot(msg.key)
      // На клиенте можно сесть с расстояния до 4,8 м. Остальное —
      // запас на обмен позами, пока персонаж идёт к двери.
      if(!point||!validPoint(point)||dist2(point,peer.pose)>9**2||this.taken.has(msg.key))return
      let removed:Vec|undefined
      if(this.taken.size>=512){
        const first=this.taken.keys().next().value!
        removed=this.taken.get(first)
        this.taken.delete(first)
      }
      this.taken.set(msg.key,point)
      if(this.common){
        for(const p of this.members.values())if(dist2(point,p.pose)<=cityRange**2||removed&&dist2(removed,p.pose)<=cityRange**2)
          p.parkingAt=undefined
      }else this.broadcast({type:'parked',key:msg.key})
    }
    if(msg.type==='take'){
      const c=this.traffic.cars.find(c=>c.id===msg.id)
      if(c&&c.active&&dist2(c,peer.pose)<10**2&&(!this.common||Math.abs(c.y-peer.pose.y)<2.5&&c.speed<7))c.active=false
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

  private neighborhood(peers:Peer[],movers:Peer[],now:number,idle:boolean){
    if(!peers.some(q=>now-q.sentAt>=90))return
    const riders=new Map<number,Peer>()
    for(const rider of peers)if(rider.driver)riders.set(rider.driver,rider)
    const cars=new Map<Driver,TrafficFrame>()
    const scores:number[]=[]
    for(const peer of peers){
      const {socket,pose:p}=peer
      const slow=idle||!peer.driver&&resting(peer,now)&&!(p.f&bitTransit)
      const elapsed=now-peer.sentAt
      if(!socket||!writable(socket)||elapsed<(slow?950:90))continue
      const near=closest(peer,movers,scores)
      const poses=near.map(q=>visiblePose(q,now))
      if(!peer.driver)near.push(peer)
      const view=near.map(q=>q.id+'_'+(riders.get(q.id)?.id??0)).join(',')
      const frame:Extract<Update,{type:'frame'}>={type:'frame',time:now,tick:this.seconds,poses,online:peers.length}
      if(view!==peer.view){
        frame.members=[]
        for(const q of near){
          frame.members.push(member(q))
          const passenger=riders.get(q.id)
          if(passenger)frame.members.push(member(passenger))
        }
      }
      if(p.f&bitMetro)peer.parkingAt=undefined
      else if(!peer.parkingAt||dist2(peer.parkingAt,p)>40**2)frame.parked=this.localParking(peer)
      if(!slow&&!(p.f&bitMetro)){
        const local=this.traffic.cars.filter(c=>c.active&&dist2(p,c)<=TRAFFIC_SNAPSHOT**2)
        if(local.length>24){
          local.sort((a,b)=>dist2(p,a)-dist2(p,b))
          local.length=24
        }
        frame.cars=local.map(c=>{
          let row=cars.get(c)
          if(!row){row=trafficFrame(c);cars.set(c,row)}
          return row
        })
        const trams=this.traffic.trams.snapshot(p),buses=this.traffic.buses.snapshot(p)
        if(trams.length)frame.trams=trams
        if(buses.length)frame.buses=buses
      }
      // 32 000 байт/с JSON на получателя. Пропущенный снимок не ставим
      // в очередь. Изменения состава и стоянок повторим со свежими позами.
      const data=JSON.stringify(frame),size=Buffer.byteLength(data)
      const credit=Math.min(16384,peer.credit+elapsed*32)
      if(size>credit){
        if(frame.parked)peer.parkingAt=undefined
        continue
      }
      socket.send(data)
      if(frame.members)peer.visible=poses.map(([id])=>id)
      peer.credit=credit-size
      peer.view=view
      peer.sentAt=now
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
    if(!this.common&&now-this.weatherAt>10000){
      this.broadcast({type:'weather',weather:this.world})
      this.weatherAt=now
    }
    const driving=!race || race.phase==='result'
    // Во всех окнах открыто меню или вкладки свёрнуты. Не гоняем
    // транспорт с частотой 20 Гц, но оставляем связь и время комнаты.
    // У машины одна поза и одна область симуляции даже с пассажиром.
    const movers=peers.filter(p=>!p.driver)
    for(const peer of peers)if(peer.driver)peer.pose=this.members.get(peer.driver)!.pose
    const idle=driving&&movers.every(p=>resting(p,now))
    if(idle){
      if(now-this.idleAt<1000)return
      this.idleAt=now
    }else if(this.idleAt){
      this.idleAt=this.syncAt=0
    }
    if(driving&&!idle){
      const centers=movers.filter(p=>!(p.pose.f&bitMetro)&&(!this.common||!resting(p,now)||p.pose.f&bitTransit))
        .map(({pose:p,wanted})=>({x:p.x,z:p.z,y:p.y,speed:p.vx*Math.sin(p.h)-p.vz*Math.cos(p.h),heading:p.h,kind:p.f&bitFoot?undefined:p.k,riding:!!(p.f&bitTransit),wanted}))
      if(centers.length){
        this.traffic.simulate(centers,dt,this.seconds)
        chainContacts(this.traffic.cars)
      }
      for(let i=0;i<movers.length;i++)for(let j=i+1;j<movers.length;j++){
        const a=movers[i],b=movers[j]
        if(now<a.readyForImpact||now<b.readyForImpact||now-a.last>420||now-b.last>420)continue
        // За пределами взаимной видимости не должно быть невидимых ударов.
        if(this.common&&(dist2(a.pose,b.pose)>cityRange**2||!(a.pose.vx||a.pose.vz||b.pose.vx||b.pose.vz)||
           !a.visible?.includes(b.id)||!b.visible?.includes(a.id)))continue
        const hits=hitPair(a.pose,b.pose,a.previousDrive,b.previousDrive)
        if(!hits)continue
        send(a.socket,hits[0]);send(b.socket,hits[1])
        a.readyForImpact=b.readyForImpact=now+225
      }
      for(const driver of movers)driver.previousDrive=driver.pose
    }
    if(this.common)return this.neighborhood(peers,movers,now,idle)
    // Задержка кадра замораживает положение. Скорость до остановки сохраняем.
    const poses=movers.map(peer=>visiblePose(peer,now))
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

function loadGraph(file:string){
  const access=JSON.parse(gunzipSync(readFileSync(join(dirname(file),'access.bin'))).toString())
  const graph=new Roads(gunzipSync(readFileSync(file)),access)
  const relief=new Relief(gunzipSync(readFileSync(join(dirname(file),'relief.bin'))))
  graph.applyRelief(relief)
  setRelief(relief)
  return graph
}

export function attachRooms(server:Server,options:RoomOptions={},load=loadGraph){
  const rooms=new Map<string,Room>()
  let graph:Roads|undefined
  const wss=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false})
  const alive=new WeakSet<WebSocket>()
  const waiting=new Map<WebSocket,number>()
  let stopped=false
  server.on('upgrade',(req,socket,head)=>{
    if(req.url!==defaultPath)return
    const origin=req.headers.origin
    const allowed=!!origin&&(options.origin?origin===options.origin:
      !!req.headers.host&&(origin==='http://'+req.headers.host||origin==='https://'+req.headers.host))
    if(stopped||!allowed){socket.destroy();return}
    if(wss.clients.size>=(options.maxClients??64)){
      socket.end('HTTP/1.1 503 Service Unavailable\r\nRetry-After: 15\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
      return
    }
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req))
  })
  wss.on('connection',(socket,req:IncomingMessage)=>{
    const local=req.socket.remoteAddress==='127.0.0.1' && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host??'')
    let room:Room|undefined,peer:Peer|undefined
    let budget=65,stamp=Date.now(),actions=8
    waiting.set(socket,stamp+9000)
    const reject=(text:string)=>{
      send(socket,{type:'error',text,fatal:true})
      socket.close(4000,'entry')
    }
    alive.add(socket)
    socket.on('error',()=>socket.terminate())
    socket.on('pong',()=>alive.add(socket))
    socket.on('close',()=>{
      waiting.delete(socket)
      if(peer?.socket===socket){
        peer.socket=undefined
        if(room?.common){
          room.leave(peer.id,Date.now())
          if(!room.members.size)rooms.delete(room.code)
          return
        }
        peer.until=Date.now()+(options.graceMs??45000)
        room?.roster()
      }
    })
    socket.on('message',(data,binary)=>{
      if(socket.readyState!==WebSocket.OPEN)return
      const now=Date.now()
      const elapsed=Math.max(0,now-stamp)
      const bytes=Buffer.isBuffer(data)?data.length:Infinity
      budget=Math.min(65,budget+elapsed*.04)-Math.ceil(bytes/384)
      actions=Math.min(8,actions+elapsed*.002)
      stamp=now
      if(budget<0||binary||bytes>2048)return socket.close(4001,'rate')
      let msg:Message
      try{msg=JSON.parse(data.toString())}
      catch{return reject('Неверный формат')}
      if(!msg||typeof msg!=='object'||typeof msg.type!=='string')return reject('Неизвестный запрос')
      if(!room || !peer){
        if(msg.type!=='hello'||msg.version!==version)return reject('Обнови страницу игры')
        if(!validPose(msg.pose)||typeof msg.code!=='string'||typeof msg.name!=='string'||msg.name.length>64||
           msg.common!==undefined&&msg.common!==true||msg.common&&msg.code!=='')return reject('Проверь данные игрока')
        if(msg.token!==undefined&&(!msg.code||typeof msg.token!=='string'||!/^[\w-]{32}$/.test(msg.token)))
          return reject('Время возврата истекло. Введи код ещё раз')
        if(msg.code){
          if(!/^[a-zA-Z0-9]{6}$/.test(msg.code))return reject('Проверь код комнаты')
          room=rooms.get(msg.code.toUpperCase())
          if(!room)return reject('Комната не найдена. Проверь код')
        }else if(msg.common)room=rooms.get('')
        if(!room){
          if(rooms.size>=(options.maxRooms??128))return reject(occupied)
          let code=''
          if(!msg.common){
            do{code=newCode()}while(rooms.has(code))
          }
          try{graph??=load(options.file??'public/map/roads.bin')}
          catch{return reject('Карта на сервере недоступна')}
          room=new Room(code,graph,msg.common?{minutes:1052,automatic:true,rain:false}:msg.weather)
          rooms.set(code,room)
        }
        const result=room.accept(socket,msg,now,local?options.invite:undefined)
        if(typeof result==='string')return reject(result)
        peer=result
        waiting.delete(socket)
      }else if(peer.socket===socket) {
        if(msg.type==='hello')return reject('Повторный вход')
        // Перенос в другой район и смена места не могут идти с частотой поз.
        if((msg.type==='name'||room.common&&msg.type!=='leave'&&msg.type!=='bump'&&msg.type!=='players'&&
           (msg.type!=='move'||msg.warp))&&--actions<0)return socket.close(4001,'rate')
        if(msg.type==='leave'){
          room.leave(peer.id,now)
          if(!room.members.size)rooms.delete(room.code)
          peer=undefined
          socket.close(1000)
        }else room.receive(peer,msg,now)
      }
    })
  })
  let last=Date.now(),heartbeat=last+15000
  const timer=setInterval(()=>{
    const now=Date.now(),dt=clamp((now-last)*.001,.001,.12)
    last=now
    for(const [socket,until] of waiting)if(now>=until){
      waiting.delete(socket)
      socket.terminate()
    }
    if(now>=heartbeat){
      heartbeat=now+15000
      for(const socket of wss.clients){
        if(!alive.has(socket)||socket.bufferedAmount>=128*1024)socket.terminate()
        else if(socket.readyState===WebSocket.OPEN){alive.delete(socket);socket.ping()}
      }
    }
    for(const room of rooms.values()){
      room.update(now,dt)
      if(!room.members.size)rooms.delete(room.code)
    }
  },50)
  timer.unref()
  function stop(){
    if(stopped)return
    stopped=true
    clearInterval(timer)
    waiting.clear()
    for(const socket of wss.clients)socket.terminate()
    wss.close()
    rooms.clear()
  }
  server.once('close',stop)
  return {count:()=>rooms.size,stop}
}
