import { CAR_SIZE, type CarKind } from '../models/cars/spec.ts'
import { radialSights } from '../models/sights.ts'
import { dist2, clamp, mix, type Vec } from '../math.ts'
import {parapet} from '../world/quays.ts'
import {gardenDeck,ground} from '../world/relief.ts'
import {gubkinPorch} from '../world/gubkin-65.ts'
import {garageBlocked,garageLevel,garageWalls,inGarageHall} from '../world/rio-deck.ts'
import {crossingPose,grade} from '../world/grade.ts'
import {tramDeck} from '../world/railway.ts'
import {acrossGarden,spanAxis} from '../world/fortress.ts'
import { drivable, Roads, type RoadPoint, BRIDGE } from '../world/roads.ts'
import {driveway} from '../world/access.ts'
import { drivingOffset } from '../world/route.ts'
import { CityData, HOUSE, WATER, yardAsphalt } from '../world/tiles.ts'
import type { Parked, Block } from '../render/streets.ts'
import {addDent,readDents} from './car-damage.ts'
import {bitBrake,bitBoost,type Bump,type Impact,type Pose} from '../net/protocol.ts'
import type { Driver } from './traffic.ts'
import type { Coach } from './trams.ts'
import { collideBox, collidePolygon, type Control, Motion, SurfaceContacts } from './physics.ts'
import { clearContact, collideCar, contactMotion, stepParkedContact, writeContactPose } from './car-contact.ts'

type Barrier=Pick<Coach,'x'|'y'|'z'|'d'|'w'|'ux'|'uz'|'heading'|'speed'>
const rioName='РИО · Парковка −1'

export interface Street {
  readyAt?:(p:Vec)=>boolean
  parked:Parked[]
  obstacles:Block[]
}
export interface CarInfo { kind: CarKind;color:number;dents?:number }
export type FreeCar = Parked | Driver

export class Player {
  motion=new Motion()
  walking=false
  inMetro=false
  riding=false
  car:CarInfo={kind:'sedan',color:0xc9291b}
  // Собственная машина остаётся в гараже и сохранении.
  passenger?:CarInfo
  get vehicle(){return this.passenger??this.car}
  emptyCars:Parked[]=[]
  taken=new Set<string>()
  private parkedId=0
  private safe:RoadPoint
  road:RoadPoint
  offRoad=false
  distance=0
  speedRecord=0
  damage=0
  wanted=0
  cash=1200
  penalty=0
  impactTime=0
  private onBridge=false
  private inGallery=false
  private cached:Parked[]=[]
  private moving:FreeCar[]=[]
  private surfaces=new SurfaceContacts()
  private prior={x:Infinity,z:Infinity}
  private lastRoad=0
  private screenRoad=''
  private readonly city:CityData
  readonly roads:Roads
  onFootStep?:(x:number,z:number,y:number)=>boolean
  onBump?:(msg:Bump)=>void
  events: {message:(s:string)=>void;hit:(strength:number)=>void;reward:()=>void}={message:()=>{},hit:()=>{},reward:()=>{}}

  constructor(roads:Roads,world:CityData,p:RoadPoint){
    this.roads=roads
    this.city=world
    this.safe=p;this.road=p
    this.teleport(p)
  }
  get street(){return this.screenRoad}
  get dims() {return CAR_SIZE[this.car.kind]}
  get speedKmh(){return Math.round(Math.hypot(this.motion.vx,this.motion.vz)*3.6)}
  get nearestParked(){return this.cached}

  teleport(place:RoadPoint) {
    if(this.walking && this.emptyCars.length)this.emptyCars.pop()
    this.walking=this.inMetro=this.riding=false
    this.inGallery=false
    this.road=place
    this.safe=place
    this.lastRoad=0
    const id=place.id
    const offset=drivingOffset(this.roads,id,Math.min(1,((this.roads.attr[id]>>>4)&15)-1))
    const pt=place.court===undefined?this.roads.point(id,place.t,offset):place
    this.motion.snap({...pt,y:pt.y+.09,kind:this.car.kind})
    this.prior={x:Infinity,z:Infinity}
    this.offRoad=false
    this.screenRoad=pt.court===undefined?this.roads.name(id)||'Москва':driveway
  }

  reset() {
    const p=this.motion,g=this.roads
    const pt=g.stop(p,120,p.y-.09) ?? this.safe
    this.teleport(pt)
  }

  invalidateCars(){this.prior.x=Infinity;this.cached.length=0}
  vehicles(street:Street,traffic:Driver[]) {
    const p=this.motion
    if(dist2(p,this.prior)>7**2) {
      this.cached.length=0
      for(const car of street.parked) if(!this.taken.has(car.key) && dist2(car,p)<28**2)this.cached.push(car)
      for(const car of this.emptyCars)if(dist2(car,p)<28**2)this.cached.push(car)
      this.prior={x:p.x,z:p.z}
    }
    let nearest: FreeCar | undefined
    let best=4.8**2
    for(const entries of [this.cached,traffic])for(const c of entries){
      if('active' in c && (!c.active || c.speed>4.5))continue
      const d=dist2(p,c)
      if(d>=best||Math.abs(c.y+ground(c.x,c.z)-p.y-ground(p.x,p.z))>=2.4)continue
      const body=contactMotion(c)
      if(body&&body.vx*body.vx+body.vz*body.vz>4.5**2)continue
      best=d;nearest=c
    }
    return nearest
  }
  ride(p:Pose,dt:number){
    const m=this.motion
    if(!this.passenger){
      this.passenger={kind:p.k,color:p.c}
      this.walking=false
      this.lastRoad=0
      this.invalidateCars()
      m.stop()
    }
    this.passenger.dents=readDents(p.dents)
    m.roll=p.lean??0
    m.x=p.x;m.z=p.z;m.y=p.y;m.heading=p.h
    m.vx=p.vx;m.vz=p.vz
    m.speed=p.vx*Math.sin(p.h)-p.vz*Math.cos(p.h)
    m.brake=!!(p.f&bitBrake)
    m.boosting=!!(p.f&bitBoost)
    m.gear=m.speed<-.3?-1:Math.min(5,1+Math.floor(Math.abs(m.speed)/9))
    m.rpm=850+Math.min(5600,Math.abs(m.speed)*470/Math.max(1,m.gear))
    this.lastRoad-=dt
    if(this.lastRoad<=0){
      const road=this.roads.stop(m,60,m.y-.09)
      if(road){
        this.road=road
        this.screenRoad=road.court===undefined?this.roads.name(road.id)||'Москва':driveway
      }
      if(garageLevel(m.x,m.z,m.y)!==undefined)this.screenRoad=rioName
      else if(this.screenRoad===rioName)this.screenRoad=driveway
      this.lastRoad=.35
    }
  }
  private freeDoor(x:number,z:number){
    const m=this.motion
    if(garageBlocked(x,z,m.y,.37))return false
    if(garageLevel(m.x,m.z,m.y)!==undefined)return garageLevel(x,z,m.y)!==undefined
    return !this.city.blocked(x,z,.37)
  }
  leaveSeat(){
    if(!this.passenger)return
    const m=this.motion,size=CAR_SIZE[this.passenger.kind]
    this.passenger=undefined
    const c=Math.cos(m.heading),s=Math.sin(m.heading)
    // Выходим на правую сторону. Если там стена, проверяем левую и место позади.
    const side=size.width*.5+.73,back=size.length*.5+.74
    for(const [a,b] of [[side,0],[-side,0],[side,-1.2],[-side,-1.2],[0,-back]]){
      const x=m.x+a*c+b*s,z=m.z+a*s-b*c
      if(!this.freeDoor(x,z)||Math.abs(m.y)<.45&&(this.city.has(x,z,WATER)||parapet(x,z,.37)))continue
      m.x=x;m.z=z
      break
    }
    m.stop()
    this.walking=true
    this.invalidateCars()
    this.lastRoad=0
  }
  interact(street:Street,traffic:Driver[]) {
    if(this.passenger)return
    const m=this.motion
    if(!this.walking){
      if(Math.hypot(m.vx,m.vz)>2.7) {
        this.events.message('Остановись, чтобы выйти')
        return
      }
      const d=this.dims.width*.5+.73
      let place:Vec|undefined
      for(const k of [-1,1]) {
        const x=m.x+k*Math.cos(m.heading)*d,z=m.z+k*Math.sin(m.heading)*d
        if(this.freeDoor(x,z)&&(this.onBridge||!parapet(x,z,.37))){
          place={x,z}; break
        }
      }
      if(!place){this.events.message('Нет места у дверей');return}
      this.emptyCars.push({...this.car,damage:this.damage,x:m.x,z:m.z,heading:m.heading,y:m.y,key:'mine-'+this.parkedId++})
      if(this.emptyCars.length>18)this.emptyCars.shift()
      m.x=place.x;m.z=place.z
      m.y=garageLevel(m.x,m.z,m.y)??m.y
      m.stop()
      this.walking=true
      this.prior.x=Infinity
    } else {
      const vehicle=this.vehicles(street,traffic)
      if(!vehicle){this.events.message('Подойди к стоящей машине');return}
      clearContact(vehicle)
      if('active' in vehicle) {
        vehicle.active=false
        this.wanted=Math.max(this.wanted,32)
        this.events.message('Милиция ищет машину')
      } else if(vehicle.key.startsWith('mine-')) {
        this.emptyCars=this.emptyCars.filter(v=>v!==vehicle)
      } else {
        this.taken.add(vehicle.key)
        this.wanted=Math.max(this.wanted,16)
      }
      this.damage=vehicle.damage??0
      this.impactTime=0
      this.car={kind:vehicle.kind,color:vehicle.color,dents:readDents(vehicle.dents)}
      m.snap(vehicle)
      this.walking=false
      this.prior.x=Infinity
    }
    this.vehicles(street,traffic)
  }

  private collideWorld(m:Motion,street:Street,trams?:readonly Barrier[]) {
    const hero=m===this.motion,walking=hero&&this.walking,hit=this.surfaces
    const dims=CAR_SIZE[m.kind]
    const r=walking?.31:dims.width*.43
    const half=walking?0:dims.length*.5-r
    const count=walking?1:Math.max(3,Math.ceil(half/r)+1)
    const u=Math.sin(m.heading),v=-Math.cos(m.heading)
    const garage=garageWalls(m.x,m.z,m.y)
    for(let i=0;i<count;i++){
      const l=walking?0:mix(-half,half,i/(count-1))
      const x=m.x+u*l,z=m.z+v*l
      if(garage)for(const wall of garage)collideBox(hit,x,z,r,wall)
      if(Math.abs(m.y)<2&&(!garage||m.y>= -1.6)){
        if(hero ? !this.onBridge : Math.abs(m.y-.09)<.45){
          const touch=parapet(x,z,r)
          if(touch)hit.push(touch.nx,touch.nz,touch.overlap,0,0,x-r*touch.nx,z-r*touch.nz)
        }
        for(const f of this.city.at(x,z)) {
          if(f.kind!==HOUSE || f.underpass&&hero&&this.inGallery || x+r<f.minX || x-r>f.maxX || z+r<f.minZ || z-r>f.maxZ)continue
          if(f.arcade)for(const wall of f.arcade.walls)collidePolygon(hit,x,z,r,wall)
          else collidePolygon(hit,x,z,r,f.p,f.holes)
        }
        for(const b of street.obstacles)collideBox(hit,x,z,r,b)
        for(const sight of radialSights) {
          const dx=x-sight.x,dz=z-sight.z
          const d2=dx*dx+dz*dz,max=sight.radius*.58+r
          if(d2<max*max && d2>.0001){
            const d=Math.sqrt(d2)
            hit.push(dx/d,dz/d,max-d,0,0,x-r*dx/d,z-r*dz/d)
          }
        }
      }
      if(trams)for(const coach of trams){
        if(dist2(coach,m)>13**2||Math.abs(m.y+ground(x,z)-coach.y)>2.1)continue
        collideBox(hit,x,z,r,coach,coach.ux*coach.speed,coach.uz*coach.speed)
      }
    }
    hit.resolve(m)
    if(garage)m.y=garageLevel(m.x,m.z,m.y)??m.y
  }

  private bump(m:Motion,other:FreeCar){
    const x=m.x-other.x,z=m.z-other.z,vx=m.vx,vz=m.vz,yaw=m.yaw
    const hit=collideCar(m,other)
    if(hit>.2&&m===this.motion&&this.onBump&&'active' in other){
      this.onBump({type:'bump',id:other.id,dx:x,dz:z,h:Math.atan2(Math.sin(m.heading),Math.cos(m.heading)),vx,vz,yaw})
    }
    if(hit>0&&!this.moving.includes(other))this.moving.push(other)
    return hit
  }

  private collide(dt:number,street:Street,traffic:Driver[],trams?:readonly Barrier[]) {
    const m=this.motion,lists=[this.cached,traffic]
    // Вне аварии обходим только пары с игроком. Задетые машины могут
    // передать удар соседу и упереться в стену. NPC уже двигались в Traffic.
    let active=0
    for(const car of this.moving){
      if('active' in car){
        if(!car.active||!traffic.includes(car))continue
      }else{
        if(this.taken.has(car.key)||car.key.startsWith('mine-')&&!this.emptyCars.includes(car))continue
        stepParkedContact(car,dt)
      }
      if(contactMotion(car))this.moving[active++]=car
    }
    this.moving.length=active
    for(let i=active-1;i>=0;i--){
      const car=this.moving[i],body=contactMotion(car)!
      if(dist2(body,m)>44**2)continue
      for(const list of lists)for(const other of list){
        if(other===car||dist2(other,body)>12**2||this.moving.indexOf(other)>i)continue
        this.bump(body,other)
      }
      writeContactPose(car,body)
    }
    let carImpact=0
    for(const list of lists)for(const other of list){
      if(dist2(other,m)>12**2||'active' in other&&!other.active)continue
      if(this.walking){
        // Пешеход не сдвигает машины. Водитель уступает, как и раньше.
        if(Math.abs(m.y+ground(m.x,m.z)-other.y-ground(other.x,other.z))>2.1)continue
        const size=CAR_SIZE[other.kind],body=contactMotion(other)
        const speed='active' in other?other.speed:0
        const box={x:other.x,z:other.z,heading:other.heading,w:size.width*.88,d:size.length*.97}
        if(collideBox(m,m.x,m.z,.31,box,body?.vx??Math.sin(other.heading)*speed,body?.vz??-Math.cos(other.heading)*speed)
          &&'active' in other&&!body){
          other.speed=0;other.stop=.92
        }
      }else{
        const hit=this.bump(m,other)
        if('active' in other&&other.kind==='police'&&hit>2)this.wanted=Math.max(30,this.wanted)
        carImpact=Math.max(carImpact,hit)
      }
    }
    // Проверяем стену после передачи импульса, включая только что задетый кузов.
    for(const car of this.moving){
      const body=contactMotion(car)
      if(!body||dist2(body,m)>44**2)continue
      this.collideWorld(body,street,trams)
      writeContactPose(car,body)
    }
    this.collideWorld(m,street,trams)
    this.acceptImpact(carImpact)
  }

  private acceptImpact(carImpact:number){
    const m=this.motion
    if(!this.walking && m.lastImpact>3 && this.impactTime<=0) {
      const {x,z,nx,nz}=m.contact
      this.car.dents=addDent(this.car.dents??0,this.car.kind,m.lastImpact,x,z,nx,nz)
      this.impactTime=.37
      this.events.hit(m.lastImpact)
      this.damage=clamp(this.damage+Math.min(32,(m.lastImpact-2)*1.12),0,100)
      if(carImpact>8)this.wanted=clamp(this.wanted+14,0,55)
    }
  }

  repair(){
    this.damage=0
    this.car.dents=0
    const car=this.emptyCars.at(-1)
    if(car&&(this.walking||this.passenger)){car.dents=car.damage=0}
  }

  roomImpact(u:Impact){
    const m=this.motion
    if(this.walking||this.passenger||this.car.kind!==u.k||dist2(m,u)>14**2)return
    m.x+=u.dx;m.z+=u.dz
    m.vx+=u.dvx;m.vz+=u.dvz;m.yaw=clamp(m.yaw+u.yaw,-3.6,3.6)
    const limit=86/Math.max(86,Math.hypot(m.vx,m.vz))
    m.vx*=limit;m.vz*=limit
    const {x,z,nx,nz}=u.contact,c=Math.cos(m.heading),s=Math.sin(m.heading)
    m.lastImpact=0
    m.afterImpact(u.speed,x*c-z*s,z*c+x*s,nx*c-nz*s,nz*c+nx*s)
    this.acceptImpact(u.speed)
  }

  update(dt:number,input:Control,camYaw:number,wet:number,street:Street,traffic:Driver[],trams?:readonly Barrier[]){
    if(this.passenger)return
    const m=this.motion,g=this.roads
    this.impactTime-=dt
    this.penalty=Math.max(0,this.penalty-dt)
    this.wanted=Math.max(0,this.wanted-dt)
    m.lastImpact=0
    const x0=m.x,z0=m.z,y0=m.y
    if(this.walking){
      m.walk(input,camYaw,dt)
      // Порог проходится до разрешения контакта с наружной стеной.
      if((x0!==m.x||z0!==m.z)&&this.onFootStep?.(x0,z0,y0))return
    }else m.drive(input,this.car.kind,dt,this.offRoad,wet&&inGarageHall(x0,z0,y0)?0:wet,
      grade(m.x,m.z,Math.sin(m.heading),-Math.cos(m.heading),4,g,m.y)+
      (crossingPose(g,m.x,m.z,m.heading,this.car.kind)?.rise??0))
    const [minX,minZ,maxX,maxZ]=g.meta.bounds
    if(m.x<minX+55 || m.x>maxX-55 || m.z<minZ+55 || m.z>maxZ-55) {
      this.teleport(this.safe)
      this.events.message('Граница игровой карты')
      return
    }
    this.lastRoad-=dt
    let near=g.nearest(m,32,undefined,m.y-.09)
    // На земле у насыпи поблизости может быть только верхнее полотно.
    if(near&&Math.abs(near.y+.09-m.y)>1.52)near=null
    // На Загородном вдоль улицы есть самостоятельный трамвайный мост.
    const tram=tramDeck(m.x,m.z)
    const onTram=tram&&Math.abs(tram.level+.09-m.y)<.85
    if(onTram)near=null
    // На заглублённой полосе и на пролёте боковые ограждения
    // не дают за один шаг физики переместиться на другую улицу.
    if(near&&Math.abs(m.y-.09)>.45&&g.raised(near.id)){
      const cs=Math.cos(near.heading),sn=Math.sin(near.heading)
      const side=(m.x-near.x)*cs+(m.z-near.z)*sn
      const span=this.walking?.31:this.dims.width*.5+Math.abs(Math.sin(m.heading-near.heading))*this.dims.length*.34
      const bound=g.width[near.id]*.5+(near.y<0?.95:1.28)-span
      if(Math.abs(side)>bound){
        const s=-Math.sign(side)
        m.push(cs*s,sn*s,Math.abs(side)-bound)
      }
    }
    this.offRoad=!near || near.distance>g.width[near.id]*.5+1.35
    this.onBridge=!!(near && (g.attr[near.id]&BRIDGE || g.raised(near.id)) && !this.offRoad)
    let surface=near?(this.onBridge?near.y:g.junctionHeight(near,m.x,m.z)):0
    if(surface>0&&!this.onBridge)this.offRoad=false
    if(onTram){
      this.offRoad=false
      this.onBridge=true
      surface=tram.level
      const across=Math.sin(m.heading)*tram.ux-Math.cos(m.heading)*tram.uz
      const reach=this.walking?.31:this.dims.width*.5+Math.abs(across)*this.dims.length*.34
      const overlap=Math.abs(tram.side)+reach-3.68
      if(overlap>0)m.push(-Math.sign(tram.side)*tram.ux,-Math.sign(tram.side)*tram.uz,overlap)
    }
    // Пешеходный мост отсутствует в автомобильном графе. Вход на настил
    // возможен с торцов, но не снизу при пересечении садовой аллеи.
    const bridge=acrossGarden(m.x,m.z)
    this.inGallery=false
    if(bridge){
      const offset=gardenDeck(bridge.s)-ground(m.x,m.z)
      if(Math.abs(m.y-.09-offset)<.58){
        surface=offset
        this.inGallery=true
        this.onBridge=true
        const reach=this.walking?.31:this.dims.width*.51+Math.abs(Math.sin(m.heading)*spanAxis.z+Math.cos(m.heading)*spanAxis.x)*this.dims.length*.34
        const overlap=Math.abs(bridge.side)+reach-4.94
        if(overlap>0){
          const sign=Math.sign(bridge.side)
          m.push(-spanAxis.z*sign,spanAxis.x*sign,overlap)
        }
      }
    }
    // Крыльцо университета на Ленинском, 65 выше асфальта на полтора метра.
    if(this.walking&&!surface)surface=gubkinPorch(m.x,m.z)
    m.y=surface+.09
    if(near && !this.offRoad) {
      this.road=near
      const name=g.name(near.id)
      if(name)this.screenRoad=name
      if(drivable(near.id,g.attr[near.id]) && this.lastRoad<=0 && near.distance<=g.width[near.id]*.55 &&
        near.x>minX+130 && near.z>minZ+130 && near.x<maxX-130 && near.z<maxZ-130){
        this.safe=near
        this.lastRoad=.45
      }
    }
    if(!this.onBridge && this.offRoad && this.city.has(m.x,m.z,WATER)){
      this.teleport(this.safe)
      this.events.message('Машину вытащили на берег')
      return
    }
    if(this.offRoad&&this.city.onPath(m.x,m.z,.35,true)){
      this.offRoad=false
      // За пониженным бордюром дворовая дорожка идёт ниже улицы.
      // Поперёк трамвайных путей настил сохраняет уличную отметку.
      const gap=near?near.distance-g.width[near.id]*.5:Infinity
      if(!surface&&gap>4.5&&!this.city.onTrack(m.x,m.z,2.4)){
        m.y=mix(.09,yardAsphalt+.006,clamp((gap-4.5)/3,0,1))
      }
      if(this.lastRoad<=0){
        const yard=g.courts?.nearest(m,2.52)
        if(yard){
          this.road=yard
          this.screenRoad=driveway
          this.lastRoad=.4
        }
      }
    }
    if(!surface){
      const onRamp=crossingPose(g,m.x,m.z,m.heading,this.walking?undefined:this.car.kind)
      if(onRamp)m.y=onRamp.y
      else if(y0>=0&&y0<=.09)m.y=clamp(m.y,y0-dt,y0+dt)
    }
    const level=garageLevel(m.x,m.z,y0)
    if(level!==undefined){
      m.y=level
      this.offRoad=false
      this.screenRoad=rioName
      this.lastRoad=0
    }else if(this.screenRoad===rioName)this.screenRoad=driveway
    this.vehicles(street,traffic)
    this.collide(dt,street,traffic,trams)
    if(!this.walking){
      this.distance+=Math.min(1,Math.hypot(m.x-x0,m.z-z0))
      this.speedRecord=Math.max(this.speedRecord,this.speedKmh)
    }
  }
}
