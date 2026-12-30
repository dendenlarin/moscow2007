import {createMetro,type MetroId,type MetroEntrance,type MetroFloor,type MetroPose,type MetroRide} from '../world/metro.ts'
import {metroTime} from '../world/metro-time.ts'
import {tretyakovHint} from '../world/metro-tretyakov.ts'
import {northBelt} from '../world/metro-north.ts'
import {ground} from '../world/relief.ts'
import {MetroWalk} from './metro-walk.ts'
import type {StreetTransit} from './street-transit.ts'
import type {Player} from './player.ts'
import type {Control} from './physics.ts'
import {TransitRide,type TransitFrame} from './transit.ts'

/** Метро работает в абсолютных отметках. На улице и в сети y хранится над местным рельефом. */
export class Commute {
  readonly metro=createMetro()
  readonly paths=new MetroWalk(this.metro)
  readonly ride=new TransitRide()
  readonly time=metroTime(this.metro)
  now=0
  private synced=false
  private readonly service={
    board:this.metro.board,
    departure:(r:MetroRide)=>this.time.board(r.train,this.now)
  }
  street?:StreetTransit
  floor?:MetroFloor
  cab=false
  private destination?:MetroId
  look?:number
  constructor(readonly hero:Player){
    hero.onFootStep=(x,z,y)=>{
      if(this.ride.active||Math.abs(y)>.45)return false
      const m=hero.motion
      const result=this.paths.step({x,z},y+ground(x,z),m,false,this.street?.blocked)
      if(result===undefined)return false
      if(!result||!result.floor){
        m.x=x;m.z=z;m.stop()
        return true
      }
      hero.inMetro=true
      hero.invalidateCars()
      this.look=undefined
      this.floor=result.floor
      m.y=this.floor.y-ground(m.x,m.z)
      return true
    }
  }

  get station(){return this.metro.stations.find(s=>s.id===this.floor?.station)}
  get exit(){
    const m=this.hero.motion,e=this.hero.inMetro&&!this.ride.active?this.metro.exit(m.x,m.z):undefined
    if(e&&Math.abs(e.inside.y-this.y)<1.35)return e
    if(this.hero.inMetro&&!this.ride.active){
      const door=this.paths.closest(m,2.4)
      if(door&&Math.abs(door.y-this.y)<1.35)return door.entry
    }
  }
  get entrance(){
    const m=this.hero.motion
    if(!this.hero.inMetro&&this.hero.walking&&!this.ride.active&&Math.abs(m.y)<1.4)
      return this.metro.entrance(m.x,m.z)
  }
  get y(){
    const {x,y,z}=this.hero.motion
    return y+ground(x,z)
  }
  get title(){
    const {id,kind,metroRide:r}=this.ride
    if((kind==='bus'||kind==='van'||kind==='tram')&&typeof id==='number')return this.street?.stopName(id,kind==='tram')
    return r?r.train.from.name+' → '+r.name:this.floor?.name
  }
  private get onward(){
    const train=this.ride.metroRide?.train
    return train&&this.metro.trains.find(t=>t.from===train.to&&t.side===train.side)
  }
  /** Карта не переносит игрока между платформами и не разворачивает поезд. */
  stationChoice(id:MetroId){
    if(!this.hero.inMetro)return
    const {stations}=this.metro,ride=this.ride.metroRide
    const from=ride?.train.from??this.station
    if(!from)return
    const a=stations.indexOf(from),b=stations.findIndex(s=>s.id===id)
    if(a<0||b<0)return
    if(stations[b].line!==from.line)return {ok:false,facts:'Другая линия',note:'Выбери станцию на линии '+from.line+'.'}
    const via=stations[a+Math.sign(b-a)]
    if(!ride&&a===b)return {ok:false,facts:'Ты на этой станции',note:'Выбери другую станцию на линии.'}
    if(ride&&(a===b||via!==ride.train.to))return {
      ok:false,facts:'Поезд идёт в другую сторону',
      note:this.ride.elapsed<0?'Нажми E на стоянке и перейди на другой путь.':'Выйди на следующей станции и перейди на другой путь.'
    }
    const facts=ride?'Выйти на станции «'+stations[b].name+'»':'Сесть в сторону «'+via.name+'»'
    const note=(ride?'Оставайся в вагоне. ':'У двери нажми E. ')+
      (Math.abs(b-a)===1?'Выход на следующей станции.':'Промежуточных остановок до выхода — '+(Math.abs(b-a)-1)+'.')
    return {ok:true,facts,note}
  }
  chooseStation(id:MetroId){
    const plan=this.stationChoice(id)
    if(!plan?.ok)return false
    this.destination=id
    this.hero.events.message(plan.facts)
    return true
  }
  get alight(){
    const id=this.destination
    return id&&this.metro.stations.find(s=>s.id===id)
  }
  /** У мини-карты и подсказки у двери всегда одна и та же сторона. */
  get toward(){
    const end=this.alight
    if(!end)return
    const here=this.station
    if(!here||end===here)return
    const {stations}=this.metro,from=stations.indexOf(here)
    return stations[from+Math.sign(stations.indexOf(end)-from)]
  }
  private get otherPlatform(){
    const train=this.ride.boarding?.train
    if(!train)return
    const via=this.toward
    if(via&&via!==train.to)return 'Другой путь · в сторону «'+via.name+'»'
  }
  private get through(){
    return !!this.destination&&this.destination!==this.ride.metroRide?.to
  }
  get nextAction(){
    if(!this.ride.metroRide)return ''
    if(this.ride.elapsed<0)return 'Выйти здесь'
    if(!this.onward)return ''
    return this.through?'Выйти на следующей':'Ехать дальше'
  }
  toggleThrough(){
    if(this.ride.leavePlatform()){this.follow();return}
    const next=this.onward
    if(!next)return
    const line=this.metro.lines[next.from.line].stations
    this.destination=this.through?undefined:(next.side<0?line.at(-1)!:line[0]).id
  }
  get hint(){
    const {ride,hero}=this
    if(ride.metroRide){
      const seconds=Math.ceil(ride.metroRide.duration-ride.elapsed)
      const phase=ride.elapsed<0?'Отправление через '+Math.ceil(-ride.elapsed)+' с':seconds+' с'
      return 'C · '+(this.cab?'В салон':'В кабину')+'  ·  '+phase
    }
    const e=this.entrance
    if(e)return 'В метро · '+e.name+'  /  Иди через вход или нажми E'
    if(this.exit)return 'Выход в город  /  Иди к выходу или нажми E'
    if(hero.inMetro&&ride.boarding){
      const other=this.otherPlatform
      if(other)return other
      const {train}=ride.boarding,run=this.time.at(train.from,train.side,this.now)!
      if(!run.boarding)return 'Поезд до станции «'+train.to.name+'» через '+Math.ceil(run.wait)+' с'
      return 'E · Сесть до станции «'+(this.alight?.name??ride.boarding.name)+'»  ·  '+Math.ceil(run.delta)+' с'
    }
    if(ride.hint)return (ride.action?'E · '+ride.action+'  /  ':'')+ride.hint
    if(hero.inMetro&&this.floor){
      const station=this.station
      const hint=tretyakovHint(station,hero.motion,this.floor.zone)
      if(hint)return hint
      const deep=(station?.depth??0)>40
      if(deep&&this.floor.zone==='stairs')return 'Эскалатор  ·  Середина для прохода пешком'
      if(deep&&this.floor.zone==='platform')return 'К открытым дверям  ·  Выход через эскалатор'
      if(this.floor.zone==='platform')return station?.id==='novoyasenevskaya'?
        'К открытым дверям  ·  Выход со стороны Ясенева':'К открытым дверям  ·  Выходы в торцах'
      if(this.floor.zone==='passage')return 'К поездам через турникеты'
      if(this.floor.zone==='lobby')return 'Вниз к поездам  ·  Наверх в город'
      return 'Лестница  ·  Shift для бега'
    }
    return this.street?.hint??''
  }

  private place(p:MetroPose){
    const hero=this.hero
    this.paths.reset()
    hero.motion.snap({...p,y:p.y-ground(p.x,p.z)})
    this.floor=hero.inMetro?this.metro.floor(p.x,p.z,p.y):undefined
    this.look=p.heading
    hero.invalidateCars()
  }

  /** Ссылки для проверки всегда указывают на существующий вход или дверь поезда. */
  start(from:string,to:string|null,door:number){
    const station=this.metro.stations.find(s=>s.id===from)
    if(!station)return false
    const e=station.entrances.find(e=>e.seed===door)??station.entrances[0]
    const line=this.metro.lines[station.line].stations
    const index=line.indexOf(station),end=line.findIndex(s=>s.id===to)
    const next=end>=0&&end!==index?line[index+Math.sign(end-index)]:undefined
    const r=next&&this.metro.platformDoors(station.id).filter(r=>r.to===next.id)[12]
    const hero=this.hero
    const road=hero.roads.byStop(e.outside,true)
    if(!road)return false
    this.reset()
    hero.teleport(road)
    if(r&&next!==line[end])this.destination=line[end].id
    hero.walking=true
    hero.inMetro=!!r
    this.place(r?.departure??this.paths.start(e))
    if(r){
      // Прямая ссылка открывает начало стоянки. Обычный спуск не меняет расписание.
      this.now=this.time.start(r.train)
      // Со старта видны своя дверь и следующая по ходу, где садятся пассажиры.
      // В одном зале «Третьяковской» платформа с другой стороны поезда.
      const direction=r.train.at(0).heading-r.departure.heading
      this.look=r.departure.heading+Math.sign(Math.sin(direction))*.97
    }
    this.update(0)
    return true
  }
  enter(e:MetroEntrance){
    this.hero.inMetro=true
    this.place(this.paths.inside(e))
    this.update(0)
  }
  leave(e:MetroEntrance){
    this.reset()
    this.place(e.outside)
    this.hero.road=this.hero.roads.byStop(e.outside,true)??this.hero.road
  }
  reset(){
    this.hero.inMetro=this.hero.riding=this.cab=false
    this.floor=this.look=this.destination=undefined
    this.paths.reset()
    this.ride.reset()
  }
  camera(){
    if(!this.ride.metroRide)return
    this.cab=!this.cab
    this.look=this.cab?0:-.12
  }

  private frame():TransitFrame {
    const {hero}=this,m=hero.motion
    const p:TransitFrame={x:m.x,y:this.y,z:m.z,heading:m.heading,walking:hero.walking}
    if(hero.inMetro){
      p.metro=this.service
      p.through=this.through
    }
    else this.street?.frame(p)
    return p
  }
  interact(){
    const entrance=this.entrance
    if(entrance){this.enter(entrance);return true}
    if(this.otherPlatform)return true
    if(!this.ride.interact(this.frame()))return this.hero.inMetro
    this.follow()
    return true
  }
  update(dt:number,roomTime?:number){
    // В комнате у всех один график. Не переставляем пассажира в другой
    // поезд, если он создал комнату прямо в пути или потерял связь.
    const ride=this.ride
    if(!ride.metroRide)this.synced=roomTime!==undefined
    if(this.synced&&roomTime!==undefined){
      if(ride.metroRide)dt=Math.max(0,roomTime-this.now)
      this.now=ride.metroRide?this.now+dt:roomTime
    }else{
      this.synced=false
      this.now+=dt
    }
    if(!this.hero.walking&&!this.ride.active)return
    // В фоне браузер может пропустить несколько станций. На каждой
    // заново проверяем выбранную высадку и сохраняем остаток времени.
    while(ride.metroRide&&dt>ride.metroRide.duration-ride.elapsed){
      const left=ride.metroRide.duration-ride.elapsed
      ride.update(left,this.frame())
      this.follow()
      if(!ride.metroRide)return
      dt-=left
    }
    ride.update(dt,this.frame())
    this.follow()
  }
  private follow(){
    const {ride,hero}=this,m=hero.motion,p=ride.pose
    if(!p)return
    if(!ride.active){
      if(hero.riding&&!hero.inMetro)this.street?.faceDoor(p,m.heading)
      this.destination=undefined
      hero.riding=this.cab=false
      this.place(p)
      hero.road=hero.roads.stop(m,200,0)??hero.road
      hero.events.message(ride.hint)
      return
    }
    if(!hero.riding){
      if(ride.metroRide&&this.destination){
        const {from,to}=ride.metroRide.train
        // При переходе пешком на другой край не сохраняем прежнее направление.
        const index=this.metro.stations.indexOf(from),goal=this.metro.stations.findIndex(s=>s.id===this.destination)
        if((goal-index)*(this.metro.stations.indexOf(to)-index)<=0)this.destination=undefined
      }
      this.look=ride.metroRide?-.12:p.heading
      this.floor=undefined
      hero.riding=true
      m.stop()
    }
    m.x=p.x;m.z=p.z;m.heading=p.heading
    m.y=p.y-ground(p.x,p.z)
  }

  /** Вызывается с фиксированным шагом физики. У стены пробуем скользить
   * вдоль осей станции, в том числе в узком проходе между турникетами. */
  walk(input:Control,yaw:number,dt:number){
    const s=this.station
    if(!s||this.ride.active)return
    const m=this.hero.motion,n=Math.max(1,Math.ceil(dt*7.55/.18))
    for(let i=0;i<n;i++){
      const {x,z}=m,y=this.y
      m.walk(input,yaw,dt/n)
      if(this.floor?.zone==='stairs'){
        const shift=northBelt(s,m)*dt/n
        m.x+=s.tx*shift;m.z+=s.tz*shift
      }
      if(m.x===x&&m.z===z)continue
      const dx=m.x-x,dz=m.z-z
      const result=this.paths.step({x,z},y,m,true,this.street?.doorBlocked)
      if(result===false){m.x=x;m.z=z;m.stop();continue}
      if(result){
        if(!result.floor){
          const hero=this.hero
          this.reset()
          hero.invalidateCars()
          hero.road=hero.roads.byStop(result.door.entry.outside,true)??hero.road
          m.y=.09
          return
        }
        m.y=result.floor.y-ground(m.x,m.z)
        this.floor=result.floor
        continue
      }
      if(this.step(m.x,m.z,y))continue
      const along=dx*s.tx+dz*s.tz,across=dx*s.tz-dz*s.tx
      const ax=along*s.tx,az=along*s.tz,bx=across*s.tz,bz=-across*s.tx
      if(Math.abs(along)>Math.abs(across)){
        if(this.step(x+ax,z+az,y)||this.step(x+bx,z+bz,y))continue
      }else if(this.step(x+bx,z+bz,y)||this.step(x+ax,z+az,y))continue
      m.x=x;m.z=z;m.stop()
    }
  }
  private step(x:number,z:number,y:number){
    const floor=this.metro.floor(x,z,y)
    if(!floor||Math.abs(floor.y-y)>.35)return false
    const m=this.hero.motion
    m.x=x;m.z=z;m.y=floor.y-ground(x,z)
    this.floor=floor
    return true
  }
}
