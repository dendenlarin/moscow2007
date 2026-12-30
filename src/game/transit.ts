import type {MetroRide} from '../world/metro.ts'
import {metroDwell} from '../world/metro-time.ts'
import type {StopPin} from '../world/transit-map.ts'

/** Абсолютная высота ног или основания кузова. Оси и heading совпадают с Motion. */
export type TransitPose={x:number;y:number;z:number;heading:number}
type Body=TransitPose & {pitch?:number;roll?:number;speed:number;doors:number}
export type TransitCoach=Body & {trainId:number;tail:boolean}
export type TransitVehicle=Body & {
  id:number|string;kind:'bus'|'van';route?:string|number;active?:boolean
}
export type TransitFrame=TransitPose & {
  walking:boolean
  trams?:readonly TransitCoach[]
  /** На остановках посреди улицы к вагону можно пройти с правого тротуара. */
  curbBoarding?:boolean
  through?:boolean
  vehicles?:readonly TransitVehicle[]
  metro?:{
    board(x:number,z:number):MetroRide|undefined
    departure(ride:MetroRide):number|undefined
  }
  /** Вернуть абсолютный Y только для свободной пешеходной поверхности этого уровня. */
  sidewalk?:(x:number,z:number,nearY:number)=>number|undefined
}

type Car=TransitCoach|TransitVehicle
type Door={at:number;half:number;seat:number}
// Вперёд по ходу движения у 71-619А направлен +X, у машин −Z.
// at и half задают проём. seat находится под соседним окном, вне тамбура.
const cabins={
  tram:{side:1.225,floor:.84,doors:[
    {at:-6.74,half:.35,seat:-5.5},{at:-1.46,half:.7,seat:-2.9},
    {at:1.46,half:.7,seat:2.9},{at:5.55,half:.35,seat:4.2}
  ]},
  bus:{side:1.25,floor:.58,doors:[
    {at:4.551,half:.714,seat:3.1},{at:.332,half:.706,seat:-1.2},
    {at:-4.449,half:.696,seat:-2.9}
  ]},
  van:{side:1.0175,floor:.48,doors:[{at:.133,half:.5335,seat:-.92}]}
}
const kindOf=(v:Car):keyof typeof cabins=>'trainId' in v?'tram':v.kind
const open=(v:Car)=>Math.abs(v.speed)<=.2&&v.doors>=.85
const label=(v:Car)=>'trainId' in v?'Трамвай № 26':
  v.kind==='bus'?'Автобус № '+(v.route??144):'Маршрутка № '+(v.route??475)
const levelTolerance=.8
const tramCurb=13.5
const valid=(p:TransitPose)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&
  Number.isFinite(p.z)&&Number.isFinite(p.heading)
const present=(v:Car)=>!('active' in v&&v.active===false)&&valid(v)&&
  Number.isFinite(v.pitch??0)&&Number.isFinite(v.roll??0)&&Number.isFinite(v.speed)&&Number.isFinite(v.doors)

function offset(v:Car,along:number,side:number,up=0):TransitPose{
  // Тот же порядок поворотов, что у кузова в actors.ts. У трамвая крен нулевой.
  const sn=Math.sin(v.heading),cs=Math.cos(v.heading),pitch=v.pitch??0,roll=v.roll??0
  const right=side*Math.cos(roll)-up*Math.sin(roll),height=side*Math.sin(roll)+up*Math.cos(roll)
  const rise=Math.sin(pitch),run=Math.cos(pitch),forward=along*run-height*rise
  return {x:v.x+sn*forward+cs*right,z:v.z-cs*forward+sn*right,
    y:v.y+along*rise+height*run,heading:v.heading}
}

function seat(v:Car,door:Door){
  const c=cabins[kindOf(v)]
  return offset(v,door.seat,c.side-.55,c.floor)
}

function nearDoor(p:TransitFrame){
  let best:{car:Car;door:Door;distance:number}|undefined
  for(const list of [p.trams,p.vehicles]){
    if(!list)continue
    for(const v of list){
      const dx=p.x-v.x,dz=p.z-v.z
      const fromCurb=p.curbBoarding&&v.doors>0&&Math.abs(v.speed)<=.2
      if(dx*dx+dz*dz>(fromCurb?17*17:81)||!present(v))continue
      const c=cabins[kindOf(v)],sn=Math.sin(v.heading),cs=Math.cos(v.heading)
      const sill=offset(v,0,c.side)
      const gap=(p.x-sill.x)*cs+(p.z-sill.z)*sn
      const curb='trainId' in v?tramCurb:9
      if(gap<-.05||gap>(fromCurb?curb+1.25:1.65))continue
      const along=(p.x-sill.x)*sn-(p.z-sill.z)*cs,run=Math.cos(v.pitch??0),rise=Math.sin(v.pitch??0)
      for(const door of c.doors){
        const delta=Math.abs(along-door.at*run)
        const dy=p.y-(sill.y+door.at*rise)
        if(delta>door.half*run+(fromCurb?1.32:.35)||Math.abs(dy)>levelTolerance)continue
        // Удалённая посадка только с ближайшего тротуара напротив открывшейся двери.
        if(gap>1.65){
          if(p.sidewalk?.(p.x,p.z,p.y)===undefined)continue
          let across=false
          for(let d=1;d<gap-2;d+=.75){
            if(p.sidewalk(p.x-(gap-d)*cs,p.z-(gap-d)*sn,p.y)!==undefined){across=true;break}
          }
          if(across)continue
        }
        const distance=gap*gap+delta*delta+dy*dy
        // Открытая дверь имеет приоритет над закрытой даже у двух соседних машин.
        if(!best||(open(v)!==open(best.car)?open(v):distance<best.distance))
          best={car:v,door,distance}
      }
    }
  }
  return best
}

function landing(v:Car,door:Door,sidewalk:TransitFrame['sidewalk']){
  if(!sidewalk)return
  const c=cabins[kindOf(v)],sn=Math.sin(v.heading),cs=Math.cos(v.heading)
  const doors=[door,...c.doors.filter(d=>d!==door)].map(d=>offset(v,d.at,c.side))
  // Запас под открытую створку, зеркало и радиус пешехода. Сначала ближний
  // тротуар у любой из дверей этого кузова, затем более дальний у путей.
  const maxGap='trainId' in v?tramCurb:9
  for(let gap=1;gap<=maxGap;gap+=.5)for(const d of doors){
    const x=d.x+cs*gap,z=d.z+sn*gap,y=sidewalk(x,z,d.y)
    if(y!==undefined&&Number.isFinite(y)&&Math.abs(y-d.y)<=levelTolerance)
      return {x,y,z,heading:v.heading+Math.PI/2}
  }
}

/** Точка ожидания на том же участке тротуара, где разрешена высадка. */
export function waitingPoint(v:Car,sidewalk:TransitFrame['sidewalk']){
  const doors=cabins[kindOf(v)].doors
  const p=landing(v,doors[Math.floor(doors.length/2)],sidewalk)
  if(p)p.heading=v.heading-Math.PI/2-.23
  return p
}

type StreetRide={
  kind:keyof typeof cabins;id:string|number;tail?:boolean;door:Door
  start:TransitPose;lastStop:Car;wasOpen:boolean;goal?:StopPin
}

/** Один пассажир. Не владеет игроком, транспортом или часами симуляции. */
export class TransitRide{
  private street?:StreetRide
  private retry=0
  metroRide?:MetroRide
  boarding?:MetroRide
  elapsed=0
  exitRequested=false
  pose?:TransitPose
  hint=''
  action=''

  get active(){return !!(this.street||this.metroRide)}
  get kind(){return this.metroRide?'metro':this.street?.kind}
  get id(){return this.metroRide?.id??this.street?.id}
  get tail(){return this.street?.tail}
  get route(){
    const v=this.street?.lastStop
    if(v)return 'trainId' in v?'26':v.route?.toString()
  }
  get stop(){return this.street?.goal}

  chooseStop(stop:StopPin){
    if(!this.street||!stop.berth||this.route!==stop.number)return false
    this.street.goal=stop
    this.exitRequested=false
    this.retry=0
    return true
  }

  reset(){
    this.street=this.metroRide=this.boarding=this.pose=undefined
    this.elapsed=this.retry=0
    this.exitRequested=false
    this.hint=this.action=''
  }

  /** Вызывать по событию нажатия. true поглощает и повторное действие в салоне. */
  interact(frame:TransitFrame){
    return this.step(0,frame,true)
  }

  /** Секунды игрового времени. Поза высадки доступна до следующего update. */
  update(dt:number,frame:TransitFrame){
    this.step(Number.isFinite(dt)?Math.max(0,dt):0,frame,false)
    return this.pose
  }

  leavePlatform(){
    const r=this.metroRide
    if(!r||this.elapsed>=0)return false
    return this.finish(r.departure,'Станция «'+r.train.from.name+'»')
  }

  private finish(p:TransitPose,message:string){
    this.reset()
    this.pose={...p}
    this.hint=message
    return true
  }

  private step(dt:number,p:TransitFrame,press:boolean){
    this.boarding=undefined
    if(this.metroRide){
      const r=this.metroRide
      if(!p.metro){this.reset();return true}
      this.elapsed+=dt
      if(this.elapsed>=r.duration-1e-8){
        // На промежуточной станции берём ту же дверь поезда у того же края.
        const next=p.through?p.metro.board(r.arrival.x,r.arrival.z):undefined
        if(next&&next.from===r.to&&next.to!==r.from){
          this.metroRide=next
          this.elapsed-=r.duration+metroDwell
          this.pose=next.pose(this.elapsed)
          return true
        }
        return this.finish(r.arrival,'Станция «'+r.name+'»')
      }
      const pose=r.pose(this.elapsed)
      if(!valid(pose))return this.finish(r.departure,'Поездка прервана')
      this.pose=pose
      return true
    }
    if(this.street)return this.follow(this.street,p,dt,press)
    if(press&&this.pose)return true
    this.pose=undefined
    this.action=this.hint=''
    if(!p.walking||!valid(p))return false

    if(p.metro){
      const r=p.metro.board(p.x,p.z)
      if(!r||!valid(r.departure)||!valid(r.arrival)||Math.abs(r.departure.y-p.y)>.35||
        !Number.isFinite(r.duration)||r.duration<=0)return false
      this.hint='Метро до станции «'+r.name+'»'
      const elapsed=p.metro.departure(r)
      if(!press||elapsed===undefined){
        this.boarding=r
        if(elapsed!==undefined)this.action='Сесть'
        return true
      }
      const pose=r.pose(elapsed)
      if(!valid(pose)){this.hint='Поезд недоступен';return true}
      this.elapsed=elapsed
      this.metroRide=r
      this.pose=pose
      return true
    }

    const near=nearDoor(p)
    if(!near)return false
    const {car:v,door}=near
    this.hint=label(v)
    if(!open(v)){
      this.hint+=Math.abs(v.speed)>.2?' · Дождитесь остановки':' · Двери закрыты'
      return true
    }
    if(!press){this.action='Сесть';return true}
    // При выгрузке квартала прежняя остановка может быть недоступна для проверки.
    const {x,y,z,heading}=p
    const start=landing(v,door,p.sidewalk)??{x,y,z,heading}
    this.street={kind:kindOf(v),id:'trainId' in v?v.trainId:v.id,tail:'tail' in v?v.tail:undefined,
      door,start,lastStop:{...v},wasOpen:true}
    this.pose=seat(v,door)
    this.action='Выйти'
    return true
  }

  private follow(s:StreetRide,p:TransitFrame,dt:number,press:boolean){
    if(p.metro){this.reset();return true}
    // Снимки пересоздают объекты и меняют порядок машин. Нужен именно свой вагон.
    const v=s.kind==='tram'?p.trams?.find(c=>c.trainId===s.id&&c.tail===s.tail):
      p.vehicles?.find(c=>c.id===s.id&&c.kind===s.kind)
    if(!v||!present(v)){
      return this.finish(landing(s.lastStop,s.door,p.sidewalk)??s.start,'Поездка прервана')
    }
    const stopped=open(v)
    if(stopped&&!s.wasOpen)s.lastStop={...v}
    s.wasOpen=stopped
    this.pose=seat(v,s.door)
    this.hint=label(v)
    // У одноимённых остановок в разных направлениях разные места стоянки.
    // Для заднего вагона сверяем головной, но выходим только из своих дверей.
    const goal=s.goal?.berth
    if(stopped&&goal){
      const front=s.tail?p.trams?.find(c=>c.trainId===s.id&&!c.tail):v
      if(front&&(front.x-goal.x)**2+(front.z-goal.z)**2<1)this.exitRequested=true
    }
    if(press)this.exitRequested=true
    if(this.exitRequested)s.goal=undefined
    this.retry=stopped?Math.max(0,this.retry-dt):0
    if(stopped&&this.exitRequested&&(press||!this.retry)){
      const point=landing(v,s.door,p.sidewalk)
      if(point)return this.finish(point,'Вы вышли · '+this.hint)
      this.retry=.4
    }
    if(this.exitRequested){
      this.action=''
      this.hint+=stopped?' · Нет безопасного выхода, ждём':' · Выход на следующей остановке'
    }else this.action=stopped?'Выйти':'Заказать выход'
    return true
  }
}
