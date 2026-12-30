import {CAR_SIZE} from '../models/cars/spec.ts'
import {dist2} from '../math.ts'
import {clearOfRoads} from '../render/streets.ts'
import {parapet} from '../world/quays.ts'
import {ground} from '../world/relief.ts'
import {WATER,type CityData} from '../world/tiles.ts'
import {carriage,platforms} from '../world/tram-route.ts'
import {collideBox} from './physics.ts'
import type {Player,Street} from './player.ts'
import type {Traffic} from './traffic.ts'
import {waitingPoint,type TransitCoach,type TransitFrame,type TransitPose} from './transit.ts'

const probe={push(){}}

export class StreetTransit {
  private waiting?:TransitPose
  private line=''
  constructor(private hero:Player,private world:CityData,private street:Street,private traffic:Traffic){}

  /** Проезжая часть, пути и ограды исключаются до проверки припаркованных машин.
   * Вызывается при выходе, для точки старта и у открытых дверей посреди улицы. */
  sidewalk=(x:number,z:number,nearY:number)=>{
    const y=ground(x,z)+.09
    if(Math.abs(y-nearY)>.8||!clearOfRoads(this.hero.roads,x,z,.4)||this.world.onTrack(x,z,.6)||
      this.blocked(x,z,.4))return
    return y
  }

  doorBlocked=(x:number,z:number,r:number)=>
    this.street.readyAt!==undefined&&!this.street.readyAt({x,z})||this.blocked(x,z,r)

  blocked=(x:number,z:number,r:number)=>{
    const {hero,world,street,traffic}=this,y=ground(x,z)+.09
    if(!world.readyAround({x,z},1)||world.blocked(x,z,r)||world.has(x,z,WATER)||parapet(x,z,r))return true
    for(const b of street.obstacles)if(collideBox(probe,x,z,r,b))return true
    for(const list of [traffic.trams.cars,traffic.buses.cars])for(const v of list)
      if(Math.abs(y-v.y)<2.4&&dist2(v,{x,z})<105&&collideBox(probe,x,z,r,v))return true
    for(const list of [traffic.cars,street.parked,hero.emptyCars])for(const v of list){
      if((x-v.x)**2+(z-v.z)**2>65||('active' in v?!v.active:hero.taken.has(v.key)))continue
      const {width:w,length:d}=CAR_SIZE[v.kind]
      if(collideBox(probe,x,z,r,{x:v.x,z:v.z,heading:v.heading,w,d}))return true
    }
    return false
  }

  frame(p:TransitFrame){
    p.trams=this.traffic.trams.cars
    p.vehicles=this.traffic.buses.cars
    p.curbBoarding=true
    p.sidewalk=this.sidewalk
    return p
  }

  stopName(id:number,tram=false){
    return (tram?this.traffic.trams:this.traffic.buses).stopName(id)
  }

  get hint(){
    if(!this.waiting||!this.hero.walking)return ''
    if(this.hero.riding||dist2(this.waiting,this.hero.motion)>9){this.waiting=undefined;return ''}
    return this.line+'  ·  Ждём открытия дверей'
  }

  // Под навесом поперечный взгляд прячет всю сцену за стенкой.
  // Один раз при посадке или выходе выбираем свободный ракурс вдоль
  // тротуара. Ручной поворот камеры после этого ничем не ограничен.
  faceDoor(p:TransitPose,heading:number){
    const near=this.street.obstacles.filter(b=>dist2(p,b)<100)
    for(const angle of [1.32,1.02,.76,.53,.34,.19,.09,0]){
      for(const h of [heading+Math.PI+angle,heading-angle]){
        const u=Math.sin(h),v=-Math.cos(h)
        let free=true
        for(let d=.28;d<6.65;d+=.28){
          if(near.some(b=>collideBox(probe,p.x-u*d,p.z-v*d,.25,b))){
            free=false
            break
          }
        }
        if(free){p.heading=h;return}
      }
    }
    p.heading=heading
  }

  // Улицу вокруг точки ожидания загружаем до выбора тротуара.
  start(kind:'bus'|'van'|'tram'='tram'){
    const stop=platforms.find(s=>s.seed===35920)!
    const tram:TransitCoach={...carriage(stop.s),trainId:0,tail:false,doors:1,speed:0}
    const v=kind==='tram'?tram:this.traffic.buses.first(kind)
    if(!v)return false
    this.line='trainId' in v?'Трамвай № 26':(v.kind==='bus'?'Автобус':'Маршрутка')+' № '+v.route
    const p=waitingPoint(v,this.sidewalk)
    if(!p)return false
    if(kind!=='tram')this.faceDoor(p,v.heading)
    this.waiting=p
    this.hero.walking=true
    this.hero.motion.snap({...p,y:p.y-ground(p.x,p.z)})
    this.hero.invalidateCars()
    return true
  }
}
