import {readDents} from './car-damage.ts'
import {hasRadio} from './radio.ts'
import { clamp } from '../math.ts'
import type { CarKind } from '../models/cars.ts'
import type { Quality, CameraMode } from '../render/stage.ts'
import type { Journey } from './journey.ts'
import type { Player } from './player.ts'
import { roadClass, TECHNICAL, type RoadPoint, type Roads } from '../world/roads.ts'

export const vehicles:Record<CarKind,{name:string;price:number;paint:number}>={
  sedan:{name:'Седан',price:0,paint:0xc9291b},
  classic:{name:'Классика',price:0,paint:0xf3ddad},
  hatch:{name:'Хэтчбек',price:900,paint:0x147f84},
  taxi:{name:'Такси',price:1800,paint:0xefb43c},
  van:{name:'Маршрутка',price:2200,paint:0xf5c265},
  suv:{name:'Внедорожник',price:3500,paint:0x23252a},
  police:{name:'Патрульная',price:5000,paint:0xf1f1ee},
  bus:{name:'Автобус',price:6200,paint:0xeee7d9},
  wagon:{name:'Универсал',price:0,paint:0x375979},
  compact:{name:'Малолитражка',price:450,paint:0x527969},
  delivery:{name:'Грузовой фургон',price:1500,paint:0xe8eced},
  executive:{name:'Представительский',price:4900,paint:0x191925},
  trail:{name:'Вездеход',price:2000,paint:0x59724c},
  bike:{name:'Мотоцикл',price:0,paint:0xab2b24}
}
export const kinds=Object.keys(vehicles) as CarKind[]
export const colors=[0xc9291b,0xf5b328,0x437648,0x1e6099,0x473678,0xfff8e9,0x9aabb7,0x1d2129]
export const isCar=(name:unknown):name is CarKind=>kinds.includes(name as CarKind)

export type Settings={
  quality:Quality;camera:CameraMode;zoom:number;minutes:number;automatic:boolean;rain:boolean;
  volume:number;radioVolume:number;station:number;traffic:number;fps:boolean;hints:boolean;muted:boolean;invertMouseY:boolean
}
export const defaults:Settings={quality:'auto',camera:'chase',zoom:1,minutes:17*60+32,
  automatic:true,rain:false,volume:.45,radioVolume:.75,station:Number(hasRadio),traffic:1,fps:false,hints:true,muted:false,invertMouseY:false}
// Встроенная копия карты на том же сервере не должна менять позицию в основной игре.
const key=globalThis.window?.__cityFiles&&location.protocol!=='file:'?'moskva-09.archive.v1':'moskva-09.v1'

export class Save {
  settings:Settings={...defaults}
  owned=new Set<CarKind>(['classic','sedan','wagon','bike'])
  paints:Partial<Record<CarKind,number>>={}
  available=true
  private data:Partial<{
    cash:number;owned:CarKind[];paints:Partial<Record<CarKind,number>>;car:Player['car']
    place:{id:number;t:number;yard?:{x:number;z:number}};settings:Settings;damage:number;distance:number;record:number
    jobs:Record<number,number>;finished:number;viewVersion:number
  }>={}
  constructor(){
    if(typeof window==='undefined')return
    try{
      this.data=JSON.parse(localStorage.getItem(key)??'{}')??{}
      const s=this.data.settings
      if(s && typeof s==='object') {
        for(const k of Object.keys(defaults) as (keyof Settings)[]){
          if(typeof s[k]===typeof defaults[k])Object.assign(this.settings,{[k]:s[k]})
        }
        const t=this.settings
        if(!this.data.viewVersion)t.camera='chase'
        if(!['auto','high','low'].includes(t.quality))t.quality='auto'
        if(!['chase','follow','wide','north'].includes(t.camera))t.camera='chase'
        // Раньше единственный ползунок управлял обеими дорожками.
        // Старую настройку пользователя, в том числе тишину, сохраняем.
        if(typeof s.radioVolume!=='number'&&typeof s.volume==='number'){
          if(s.volume===.6)t.volume=defaults.volume
          else t.radioVolume=s.volume
        }
        t.volume=clamp(t.volume,0,1)
        t.radioVolume=clamp(t.radioVolume,0,1)
        t.zoom=clamp(t.zoom,.62,1.8)
        t.station=Number(hasRadio&&t.station>0)
        t.traffic=clamp(t.traffic,0,1.3)
      }
    }catch{this.data={}}
  }
  spawn(roads:Roads,fallback:RoadPoint) {
    const p=this.data.place
    if(!p||!Number.isInteger(p.id)||p.id<0||p.id>=roads.a.length||!Number.isFinite(p.t))return fallback
    if(p.yard&&Number.isFinite(p.yard.x)&&Number.isFinite(p.yard.z)){
      const spot=roads.courts?.nearest(p.yard,1.9)
      if(spot)return spot
    }
    const at=roads.point(p.id,clamp(p.t,0,1))
    // Номер упразднённого проезда остаётся в графе. Не ставим машину
    // в стену старой постройки, если игрок сохранился на месте новой арки.
    return roadClass(roads.attr[p.id])===TECHNICAL?roads.stop(at,250)??fallback:at
  }
  restore(hero:Player,j:Journey) {
    const d=this.data
    if(Array.isArray(d.owned))for(const car of d.owned)if(isCar(car))this.owned.add(car)
    for(const k of kinds)if(Number.isInteger(d.paints?.[k]))this.paints[k]=d.paints?.[k]
    if(isCar(d.car?.kind)&&Number.isInteger(d.car?.color))hero.car={kind:d.car!.kind,color:d.car!.color,dents:readDents(d.car?.dents)}
    if(Number.isFinite(d.cash))hero.cash=Math.max(0,d.cash!)
    if(Number.isFinite(d.damage))hero.damage=clamp(d.damage!,0,100)
    if(Number.isFinite(d.distance))hero.distance=Math.max(0,d.distance!)
    if(Number.isFinite(d.record))hero.speedRecord=Math.max(0,d.record!)
    if(Number.isFinite(d.finished))j.finishCount=d.finished!
    if(d.jobs && typeof d.jobs==='object')j.records=d.jobs
  }
  write(hero:Player,j:Journey,soloWeather?:Pick<Settings,'minutes'|'rain'|'automatic'>) {
    this.data={
      viewVersion:1,settings:{...this.settings,...soloWeather},cash:hero.cash,car:{...hero.car},owned:[...this.owned],paints:this.paints,
      place:{id:hero.road.id,t:hero.road.t,yard:hero.road.court===undefined?undefined:{x:hero.road.x,z:hero.road.z}},
      damage:hero.damage,distance:hero.distance,
      record:hero.speedRecord,jobs:j.records,finished:j.finishCount
    }
    if(typeof window==='undefined')return
    try{localStorage.setItem(key,JSON.stringify(this.data))}
    catch{this.available=false}
  }
  price(hero:Player,k:CarKind,color:number) {
    if(!this.owned.has(k))return vehicles[k].price
    if(hero.car.kind===k && hero.car.color===color)return 0
    return color!==(this.paints[k]??vehicles[k].paint)?150:0
  }
  pick(hero:Player,k:CarKind,color:number) {
    const cost=this.price(hero,k,color)
    if(cost>hero.cash)return false
    this.owned.add(k)
    this.paints[k]=color
    hero.cash-=cost
    if(hero.car.kind!==k)hero.damage=0
    hero.car={kind:k,color,dents:hero.car.kind===k?hero.car.dents:0}
    hero.reset()
    return true
  }
}
