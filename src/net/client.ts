import {angleDiff,clamp,dist2,ease,mix,type Vec} from '../math.ts'
import {followDriverContact,predictDriverContact} from '../game/car-contact.ts'
import type {Player} from '../game/player.ts'
import type {Settings} from '../game/save.ts'
import type {Driver,Traffic} from '../game/traffic.ts'
import {bitAway,bitBoost,bitBrake,bitFoot,bitMetro,bitTransit,bitSiren,cleanName,cleanCode,defaultPath,netKinds,memberColor,patrolSignal,seatDistance,seatRange,moving,version,
  type CityPlayer,type Destination,type Member,type Message,type Pose,type Race,type TrafficFrame,type Update,type Weather} from './protocol.ts'

const rounded=(x:number)=>Math.round(x*100)/100
export function snapshot(hero:Player,idle:boolean):Pose {
  const m=hero.motion
  const p:Pose={x:rounded(m.x),z:rounded(m.z),y:rounded(m.y),vx:idle?0:rounded(m.vx),vz:idle?0:rounded(m.vz),
    h:Math.round(angleDiff(0,m.heading)*10000)*.0001,k:hero.car.kind,c:hero.car.color,
    f:(hero.inMetro?bitMetro:0)|(hero.riding?bitTransit:0)|(hero.walking?bitFoot:0)|(m.brake?bitBrake:0)|(m.boosting?bitBoost:0)|(idle?bitAway:0)|
      (hero.car.kind==='police'&&m.boosting?bitSiren:0)}
  if(hero.car.dents&&!hero.walking)p.dents=hero.car.dents
  if(hero.car.kind==='bike'&&!hero.walking)p.lean=rounded(m.roll)
  return p
}
type Sample={p:Pose;t:number}

export class Friend {
  id:number
  name:string
  color:string
  slot:number
  private samples:Sample[]=[]
  pose:Pose
  get x(){return this.pose.x}
  get z(){return this.pose.z}
  constructor(member:Member,pose:Pose){
    this.id=member.id;this.name=member.name;this.slot=member.slot
    this.color=memberColor(member.slot)
    this.pose={...pose}
  }
  add(p:Pose,t:number){
    const last=this.samples.at(-1)
    if(last && (dist2(last.p,p)>22**2 || t-last.t>700 || (last.p.f^p.f)&(bitFoot|bitMetro|bitTransit))){
      this.samples.length=0
      Object.assign(this.pose,p)
    }
    this.samples.push({p,t})
    if(this.samples.length>14)this.samples.shift()
  }
  sample(t:number){
    const a=this.samples
    if(!a.length)return
    while(a.length>1&&t>=a[1].t)a.shift()
    const first=a[0]
    const b=a[1]
    const from=first.p,r=this.pose
    Object.assign(r,from)
    r.dents=from.dents;r.lean=from.lean
    if(!b){
      if(from.f&bitAway)return
      const seconds=clamp((t-first.t)*.001,0,.18)
      r.x+=r.vx*seconds;r.z+=r.vz*seconds
      return
    }
    const u=clamp((t-first.t)/(b.t-first.t||1),0,1)
    r.x=mix(from.x,b.p.x,u);r.z=mix(from.z,b.p.z,u);r.y=mix(from.y,b.p.y,u)
    r.h=from.h+angleDiff(from.h,b.p.h)*u
    if(from.k==='bike')r.lean=mix(from.lean??0,b.p.lean??0,u)
    r.vx=mix(from.vx,b.p.vx,u);r.vz=mix(from.vz,b.p.vz,u)
  }
}

type GuestCar={driver:Driver;goal:TrafficFrame;vx:number;vz:number;predictedUntil:number}
function target(driver:Driver,frame:TrafficFrame,old?:GuestCar):GuestCar{
  const c=old??{driver,goal:frame,vx:0,vz:0,predictedUntil:0}
  const angle=frame[4]*.001,speed=frame[5]*.05
  c.goal=frame
  c.vx=frame[9]===undefined?Math.sin(angle)*speed:frame[9]*.05
  c.vz=frame[10]===undefined?-Math.cos(angle)*speed:frame[10]*.05
  if(frame[9]!==undefined)c.predictedUntil=0
  return c
}
/** Вкладка без кадров может вернуться раньше, чем браузер отдаст
 * накопившиеся пакеты. Сначала даём сокету ответить на контрольный ping. */
export class RoomPulse {
  private last=0
  private check=0
  private ping=0
  heard(now:number){this.last=now;this.check=0}
  tick(now:number,hidden:boolean){
    if(hidden||now-this.last<5000)this.check=0
    else if(!this.check){this.check=now;this.ping=0}
    else if(now-this.check>=3000)return 'close'
    if(!this.ping||now-this.ping>=3200){
      this.ping=now
      return 'ping'
    }
  }
}

export class Online {
  common=false
  online=0
  code=''
  id=0
  host=0
  members:Member[]=[]
  cityPlayers:readonly CityPlayer[]=[]
  private nextList=0
  friends=new Map<number,Friend>()
  driver=0
  passengerOf(id:number){return this.members.find(m=>m.driver===id)}
  nearSeat(){
    if(!this.connected||this.racing||!this.hero.walking||this.hero.inMetro||this.hero.riding)return
    let best=11,friend:Friend|undefined,reason=''
    for(const f of this.friends.values()){
      const distance=seatDistance(this.hero.motion,f.pose)
      if(distance>11)continue
      const why=distance>seatRange?'Подойди ещё на '+Math.ceil(distance-seatRange)+' м':
        this.passengerOf(f.id)?'Место занято':moving(f.pose)?'Подожди остановки':''
      // Из двух соседних машин предпочтение отдаём доступной.
      if(!friend || (reason&&!why) || (!!reason===!!why&&distance<best)){
        best=distance;friend=f;reason=why
      }
    }
    if(friend)return {friend,reason}
  }
  requestSeat(driver:number){
    if(driver)this.transmit()
    if(!this.connected||!this.send({type:'seat',driver})){
      this.onNotice('Нет связи · L')
      return
    }
    this.onNotice(driver?'Садимся в машину…':'Выходим…')
  }
  private setDriver(next=0){
    if(this.driver===next)return
    this.driver=next
    const driver=this.friends.get(next)
    if(driver){
      this.hero.ride(driver.pose,0)
      this.onNotice('За рулём · '+driver.name)
    }else{
      this.hero.leaveSeat()
      this.onNotice('Ты вышел из машины')
      this.prevPos=undefined
    }
  }
  nickname=''
  get hasNickname(){return this.savedName!==undefined}
  private savedName?:string
  private playName=''
  entry=''
  private inviteUrl=''
  private resumed=false
  error=''
  status:'off'|'connecting'|'online'|'reconnecting'='off'
  pin:Destination|null=null
  race:Race|null=null
  ping=0
  tick=0
  onChange=()=>{}
  onNotice=(_text:string)=>{}
  onRace=(_race:Race|null)=>{}
  onPin=(_pin:Destination|null)=>{}
  onJoin=(_resumed:boolean)=>{}
  onLeave=()=>{}
  private socket?:WebSocket
  private timeout=0
  private retry=0
  private disconnectAt=0
  private attempts=0
  private lastSend=0
  private pulse=new RoomPulse()
  private lastCars=0
  private offset=0
  private motionPing=0
  private token=''
  private targets=new Map<number,GuestCar>()
  private prevPos?:Vec
  private initial?:Vec
  private quiet=false
  private hero:Player
  private traffic:Traffic
  private settings:Settings
  private prior?:Weather
  private priorTaken=new Set<string>()
  private sessionReady=false
  constructor(hero:Player,traffic:Traffic,s:Settings){
    this.hero=hero;this.traffic=traffic;this.settings=s
    hero.onBump=msg=>{
      if(!this.connected||this.driver||this.racing)return
      const c=this.targets.get(msg.id)
      if(!c||this.time<c.predictedUntil)return
      if(this.send(msg))c.predictedUntil=this.time+clamp(this.motionPing+115,165,350)
    }
    try{
      // Старый ник комнаты предлагаем владельцу, но не публикуем без выбора.
      const name=localStorage.getItem('msk09.player')
      if(name!==null)this.savedName=cleanName(name)
      this.nickname=this.savedName??cleanName(localStorage.getItem('msk09.name')??'')
    }catch{}
    this.entry=cleanCode(new URLSearchParams(location.hash.slice(1)).get('room')??'')
  }
  get active(){return !!this.code||this.common&&this.connected}
  get connected(){return this.status==='online'}
  get owner(){return this.host===this.id && this.id!==0}
  get busy(){return this.status==='connecting'||this.status==='reconnecting'}
  get roomLink(){return (this.inviteUrl||location.origin+location.pathname)+'#room='+this.code}
  get time(){return performance.now()+this.offset}
  get racing(){return !!this.race && this.race.phase!=='result' && this.race.participants.includes(this.id)}
  get frozen(){return this.racing&&this.race!.phase!=='racing' || !this.common&&this.status==='reconnecting'}
  get gate(){return this.race?.gates[this.race.gate[this.id]]}
  get departure(){return this.race?Math.max(0,Math.ceil((this.race.start-this.time)*.001)):0}
  get localWeather(){return this.code?this.prior:undefined}
  get weather():Weather{
    const {minutes,rain,automatic}=this.settings
    return {minutes,rain,automatic}
  }
  send(msg:Message){
    const s=this.socket
    if(!s||s.readyState!==WebSocket.OPEN||s.bufferedAmount>=16384)return false
    s.send(JSON.stringify(msg))
    return true
  }
  requestPlayers(now:number){
    if(!this.connected||now<this.nextList)return
    if(now-this.nextList>1500)this.cityPlayers=[]
    this.nextList=now+(this.send({type:'players'})?1000:250)
  }
  start(atCenter=false){
    if(this.status!=='off'||this.entry||window.__cityFiles||!['http:','https:'].includes(location.protocol))return
    this.quiet=true // Ошибка фонового входа не вытесняет подсказку станции или адреса.
    const {x,z}=this.hero.motion
    if(atCenter)this.initial={x,z}
    this.connect(this.savedName??'','',true)
  }
  saveName(raw:string){
    const name=cleanName(raw)
    if(this.busy||this.connected&&name!==this.playName&&!this.send({type:'name',name}))return false
    this.playName=this.nickname=this.savedName=name // Пустая строка — осознанный выбор «Гостем».
    try{localStorage.setItem('msk09.player',name)}catch{}
    return true
  }
  private separateStart(){
    const start=this.initial
    this.initial=undefined
    const hero=this.hero,p=hero.motion
    if(!start||hero.walking||hero.riding||hero.inMetro||dist2(start,p)>.25||hero.speedKmh>1)return
    // Впервые открытые вкладки стоят на одной полосе Тверской. Уступает
    // прибывший позже, только пока он сам ещё не поехал.
    const cars=[...this.friends.values()].filter(f=>!(f.pose.f&bitFoot)&&Math.abs(f.pose.y-p.y)<1.8)
    const before=cars.filter(f=>f.id<this.id&&dist2(f,p)<7**2).length
    if(!before)return
    for(let i=before;i<before+4;i++){
      const d=(i%2?1:-1)*Math.ceil(i/2)*13
      const spot={x:p.x+d*Math.sin(p.heading),z:p.z-d*Math.cos(p.heading)}
      if(cars.some(f=>dist2(f,spot)<9**2)||this.traffic.cars.some(c=>dist2(c,spot)<9**2))continue
      const road=hero.roads.stop(spot,9,p.y-.09)
      if(!road||road.court!==undefined||Math.abs(road.y-p.y)>1||Math.cos(road.heading-p.heading)<.95)continue
      hero.teleport(road)
      this.transmit(true)
      return
    }
  }
  connect(name:string,code:string,common=false) {
    if(code&&cleanCode(code).length!==6){
      this.error='В коде комнаты 6 символов';this.onChange();return
    }
    if(location.protocol==='file:'||window.__cityFiles){
      this.error='Сетевая игра открывается по адресу сервера. Для одиночной поездки достаточно файла.'
      this.onChange();return
    }
    if(this.common&&!common)this.leave()
    if(this.status!=='off')return
    this.common=common
    this.error=''
    this.entry=common?'':cleanCode(code)
    if(common)this.playName=cleanName(name)
    else this.saveName(name)
    this.status='connecting'
    this.open()
  }
  private open(){
    this.onChange()
    const url=new URL(defaultPath,location.href)
    url.protocol=location.protocol==='https:'?'wss:':'ws:'
    let s:WebSocket
    try{s=this.socket=new WebSocket(url);this.pulse=new RoomPulse()}
    catch{this.fail('Браузер заблокировал подключение');return}
    const ev=()=>this.socket===s
    this.timeout=window.setTimeout(()=>{
      if(!ev())return
      if(this.common)this.interrupted()
      s.close()
    },8500)
    s.onopen=()=>{
      if(!ev())return
      const pose=snapshot(this.hero,false)
      const sent=this.send({type:'hello',version,name:this.playName,common:this.common||undefined,code:this.common?'':this.code||this.entry,
        token:this.token||undefined,pose,weather:this.weather})
      if(sent&&this.common)this.prevPos=pose
    }
    s.onmessage=e=>{
      if(!ev()||typeof e.data!=='string')return
      const now=performance.now()
      let u:Update
      try{u=JSON.parse(e.data)}catch{return}
      if(!u||typeof u.type!=='string')return
      this.pulse.heard(now)
      this.receive(u,now)
    }
    s.onclose=e=>{
      if(!ev())return
      clearTimeout(this.timeout)
      if(this.common){
        if(e.code===4001)this.fail('Слишком много запросов. Продолжай один · L')
        else this.interrupted()
        return
      }
      if(!this.code||e.code===4002){
        this.fail(e.code===4002?'Вход выполнен в другом окне':'Сервер не отвечает. Проверь адрес игры')
        return
      }
      if(this.status!=='reconnecting'){
        this.cityPlayers=[]
        this.nextList=0
        this.setDriver()
        this.clearTraffic()
        this.status='reconnecting';this.attempts=0
        this.disconnectAt=Date.now()
        this.onNotice('Связь прервалась. Возвращаемся в комнату')
      }
      if(Date.now()-this.disconnectAt>42000){
        this.fail('Комната отключена. Можно войти снова');return
      }
      this.onChange()
      this.retry=window.setTimeout(()=>this.open(),Math.min(4000,400*2**this.attempts++))
    }
  }
  private interrupted(){
    const active=this.active
    clearTimeout(this.timeout)
    this.socket=undefined
    this.offline()
    if(this.attempts>=4){
      this.fail('Нет связи с сервером. Играй один или подключись по L')
      return
    }
    this.status='reconnecting'
    this.error='Играешь один. Пробуем подключиться к общей Москве'
    if(!this.quiet&&(active||!this.attempts))this.onNotice('Пока без сети · подключение по L')
    // Вкладки за одним адресом не должны повторять вход одновременно.
    const delay=(2000+Math.random()*1500)*2**this.attempts++
    this.retry=window.setTimeout(()=>this.open(),delay)
    this.onChange()
  }
  private fail(text:string) {
    const quiet=this.quiet
    this.leave()
    this.error=text
    if(!quiet)this.onNotice(text)
    this.onChange()
  }
  leave() {
    clearTimeout(this.timeout);clearTimeout(this.retry)
    const socket=this.socket
    if(socket)socket.onclose=null
    if(this.connected)this.send({type:'leave'})
    this.socket=undefined
    socket?.close()
    this.offline()
    this.common=false
    this.quiet=false
    this.initial=undefined
    this.error=''
    this.attempts=0
    this.onChange()
  }
  private offline(){
    const active=this.active
    this.code=this.token=''
    this.setDriver()
    this.host=this.id=this.online=this.ping=this.motionPing=0
    this.prevPos=undefined
    this.members=[]
    this.cityPlayers=[]
    this.nextList=0
    this.friends.clear();this.targets.clear()
    this.status='off'
    this.sessionReady=false
    this.pin=this.race=null
    if(active) {
      this.hero.taken=this.priorTaken
      if(!this.common)Object.assign(this.settings,this.prior)
      if(this.hero.inMetro)this.clearTraffic()
      else this.traffic.reset(this.hero.motion)
      this.onLeave()
    }
  }

  private receive(u:Update,now:number) {
    if(u.type==='error') {
      if(u.fatal)this.fail(u.text)
      else {this.error=u.text;this.onNotice(u.text);this.onChange()}
      return
    }
    if(u.type==='welcome'){
      clearTimeout(this.timeout)
      if(!!u.common!==this.common||this.common&&u.code!=='')return this.fail('Обнови страницу игры')
      if(!this.active){
        this.prior=this.weather
        this.priorTaken=this.hero.taken
      }
      this.code=u.code;this.token=u.token;this.id=u.id
      this.resumed=u.resumed||this.common&&!this.quiet&&this.attempts>0
      this.inviteUrl=u.invite??''
      this.offset=u.time-now
      this.pin=u.pin
      this.race=u.race
      this.hero.taken=new Set(u.parked)
      this.hero.invalidateCars()
      this.status='online'
      this.error=''
      this.sessionReady=false
      this.clearTraffic()
      if(!this.common)Object.assign(this.settings,u.weather)
      return
    }
    if(!this.active)return
    if(u.type==='players'){
      // Таблица и карта обновляются по замене массива. Пока все стоят,
      // оставляем неизменными и строки, и отрисованный холст города.
      if(u.players.length!==this.cityPlayers.length||u.players.some((p,i)=>{
        const q=this.cityPlayers[i]
        return p.id!==q.id||p.slot!==q.slot||p.name!==q.name||p.x!==q.x||p.z!==q.z||
          p.h!==q.h||p.f!==q.f||p.driver!==q.driver
      }))this.cityPlayers=u.players
      return
    }
    if(u.type==='impact'){
      if(!this.driver&&!this.racing)this.hero.roomImpact(u)
      return
    }
    if(u.type==='roster'||u.type==='frame'&&u.members){
      const members=u.members!
      if(!this.common&&this.sessionReady)for(const m of members){
        const prev=this.members.find(c=>c.id===m.id)
        if(m.id!==this.id&&m.online && !prev?.online)this.onNotice(m.name+' в комнате')
        if(!m.online&&prev?.online)this.onNotice(m.name+' переподключается')
      }
      if(!this.common)for(const m of this.members)if(!members.some(c=>c.id===m.id))this.onNotice(m.name+' вышел из комнаты')
      const rider=this.passengerOf(this.id),wasPassenger=!!this.driver
      this.host=u.type==='roster'?u.host:0;this.members=members
      for(const m of members){
        const f=this.friends.get(m.id)
        if(f)f.name=m.name
      }
      this.setDriver(this.members.find(m=>m.id===this.id)?.driver)
      if(wasPassenger&&!this.driver)this.transmit()
      const current=this.passengerOf(this.id)
      if(current?.id!==rider?.id)this.onNotice(current?'Пассажир · '+current.name:rider!.name+' больше не в машине')
      for(const id of this.friends.keys())if(!this.members.some(m=>m.id===id&&m.online&&!m.driver))this.friends.delete(id)
      if(u.type==='roster'){this.onChange();return}
    }
    if(u.type==='frame'){
      this.tick=u.tick
      this.online=u.online??this.members.length
      if(u.parked){
        this.hero.taken=new Set(u.parked)
        this.hero.invalidateCars()
      }
      for(const [id,p] of u.poses) {
        if(id===this.id)continue
        const m=this.members.find(m=>m.id===id)
        if(!m)continue
        let friend=this.friends.get(id)
        if(!friend){
          friend=new Friend(m,p);this.friends.set(id,friend)
        }
        friend.add(p,u.time)
      }
      if(u.cars){
        this.cars(u.cars,u.time)
        this.traffic.trams.receive(u.trams??[])
        this.traffic.buses.receive(u.buses??[])
      }
      if(!this.sessionReady){
        this.sessionReady=true
        this.quiet=false
        const resumed=this.resumed
        this.attempts=0
        if(this.common)this.separateStart()
        this.onJoin(resumed)
        if(this.race)this.onRace(this.race)
      }else if(u.members)this.onChange()
    }else if(u.type==='pong'){
      const rtt=now-u.t
      if(!Number.isFinite(rtt)||rtt<0||!Number.isFinite(u.time))return
      const previous=this.ping
      this.ping=Math.round(rtt)
      // Задержанный кадром pong виден в меню. Для движения ждём второго
      // замера при скачке больше такта сервера, на старте даём целый снимок.
      if(this.common&&(rtt>1000||rtt>Math.max(100,previous+50)))return
      this.motionPing=this.ping
      this.offset=mix(this.offset,u.time+rtt*.5-now,.55)
    }else if(u.type==='weather')Object.assign(this.settings,u.weather)
    else if(u.type==='pin'){
      this.pin=u.pin
      this.onPin(u.pin)
      this.onChange()
    }else if(u.type==='race'){
      this.race=u.race
      if(this.racing)this.clearTraffic()
      this.onRace(u.race)
      this.onChange()
    }else if(u.type==='parked'){
      this.hero.taken.add(u.key)
      this.hero.invalidateCars()
    }
  }
  private clearTraffic(){
    this.targets.clear()
    this.traffic.cars.length=0
    this.traffic.trams.reset()
    this.traffic.buses.reset()
    this.lastCars=0
  }
  private cars(cars:TrafficFrame[],time:number) {
    this.lastCars=time
    const entries=this.targets,keep=new Set<number>()
    for(const frame of cars){
      const [id,x,z,y,h,s,k,color,brake]=frame
      keep.add(id)
      const prev=entries.get(id)
      if(prev){target(prev.driver,frame,prev);continue}
      const driver:Driver={id,x:x*.05,z:z*.05,y:y*.01,heading:h*.001,speed:s*.05,kind:netKinds[k],color,brake:!!(brake&1),dents:(brake/2)>>>0,
        active:true,edge:0,from:0,done:0,lane:0,cruise:1,steer:0,stop:0,phase:0,patrol:brake>=patrolSignal}
      entries.set(id,target(driver,frame))
    }
    this.traffic.cars.length=0
    for(const [id,body] of entries) {
      if(!keep.has(id))entries.delete(id)
      else this.traffic.cars.push(body.driver)
    }
  }
  transmit(warp=false,idle=false) {
    if(!this.connected||this.driver)return
    const pose=snapshot(this.hero,idle)
    const jump=!this.prevPos || dist2(this.prevPos,pose)>12**2
    // Смена места внутри рейса тоже помечается warp для друзей.
    // Убирать свой автобус или трамвай при этом нельзя.
    if((warp||this.prevPos&&jump)&&(!this.hero.riding||this.hero.inMetro))this.clearTraffic()
    const wanted=this.common&&this.hero.wanted>0?true:undefined
    if(this.send({type:'move',pose,warp:warp||jump||undefined,wanted}))this.prevPos=pose
  }
  update(now:number,dt:number,idle:boolean){
    if(!this.connected)return
    const t=this.time-clamp((this.common?115:94)+this.motionPing*.23,95,210)
    for(const f of this.friends.values())f.sample(t)
    const car=this.friends.get(this.driver)
    if(car)this.hero.ride(car.pose,dt)
    const interval=this.common?(idle&&!this.hero.riding?800:65):(idle?260:46)
    if(now-this.lastSend>=interval){
      this.transmit(false,idle)
      this.lastSend=now
    }
    const pulse=this.pulse.tick(now,document.hidden)
    if(pulse==='ping')this.send({type:'ping',t:performance.now()})
    if(pulse==='close'){
      const socket=this.socket
      if(this.common)this.interrupted()
      socket?.close(4008,'no response')
      return
    }
    const age=this.time-this.lastCars
    if(this.lastCars&&age>1000){
      // Когда все открыли меню, сервер приостанавливает движение и
      // снимки. Сохраняем место до следующего пакета или отключения.
      if(this.hero.riding&&!this.hero.inMetro)return
      this.clearTraffic()
    }
    const seconds=clamp(age*.001,0,.15)
    this.traffic.trams.interpolate(dt,seconds)
    this.traffic.buses.interpolate(dt,seconds)
    const alpha=ease(27,dt)
    const time=this.time
    for(const {driver:v,goal:f,vx:x,vz:z,predictedUntil} of this.targets.values()){
      if(time<predictedUntil&&predictDriverContact(v,dt))continue
      const spin=(f[11]??0)*.001,a=f[4]*.001+spin*seconds,speed=f[5]*.05
      v.x=mix(v.x+x*dt,f[1]*.05+x*seconds,alpha)
      v.z=mix(v.z+z*dt,f[2]*.05+z*seconds,alpha)
      v.y=mix(v.y,f[3]*.01,alpha)
      v.heading+=angleDiff(v.heading,a)*alpha
      v.speed=speed;v.brake=!!(f[8]&1);v.dents=(f[8]/2)>>>0;v.patrol=f[8]>=patrolSignal
      if(f[9]!==undefined)followDriverContact(v,x,z,spin)
    }
  }
}
