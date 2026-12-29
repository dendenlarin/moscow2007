import { CAR_SIZE, paints, type CarKind } from '../models/cars/spec.ts'
import { angleDiff, clamp, dist2, ease, mix, randomSequence, type Vec } from '../math.ts'
import { laneCount, ONE, LINK, roadClass, Roads, drivable, QUIET, type RoadPoint } from '../world/roads.ts'
import { drivingOffset } from '../world/route.ts'
import {TramService} from './trams.ts'
import {laneBlend,stepDriverContact} from './car-contact.ts'
import type { Motion, Vehicle } from './physics.ts'

export type Focus=Vec & {speed:number;heading:number;y:number}
export interface Driver extends Vehicle {
  id:number
  edge:number;from:number;done:number;lane:number;speed:number;cruise:number
  steer:number;stop:number;phase:number;brake:boolean;active:boolean;patrol:boolean
}
const models:CarKind[]=['classic','hatch','sedan','classic','hatch','taxi','van','sedan','suv',
  'sedan','classic','hatch','sedan','taxi','classic','suv','police','bus','sedan','hatch','van','sedan']
const speeds=[28,22,17,14,12,10,8,7,5,8,5,4]
const modelColor=(kind:CarKind,rnd:number)=> kind==='taxi'?0xf7b629:
  kind==='police'?0xe8eced:kind==='bus'?0xf4eee1:kind==='van'?(rnd>.46?0xedbd44:0xe9e9de):paints[Math.floor(rnd*paints.length)]

export const signalRed=(heading:number,time:number)=>((Math.floor(time/11)+(Math.abs(Math.sin(heading))>.71?1:0))&1)===0

export class Traffic {
  readonly trams=new TramService()
  cars:Driver[]=[]
  private random=randomSequence(1953)
  private serial=0
  private respawn=0
  private g: Roads
  density=1
  constructor(roads:Roads) {this.g=roads}
  reset(p:Vec){
    this.cars.length=0
    this.trams.reset()
    if(this.density)this.trams.simulate([{...p, y:0, speed:0,heading:0}],[],0)
    this.random=randomSequence(Math.round(31*p.x+p.z))
    this.seed(p,true)
    this.respawn=.4
  }

  private spawn(edge:number,t:number,lane:number,reverse:boolean,p:Vec,near:boolean,patrol=false) {
    const g=this.g
    const pt=g.point(edge,t,drivingOffset(g,edge,lane,t)*(reverse?-1:1))
    const d2=dist2(pt,p)
    if(d2<(near?12:57)**2 || d2>168**2)return
    if(this.trams.entering(pt))return
    for(const o of this.cars) {
      if(!o.active)continue
      const x=pt.x-o.x,z=pt.z-o.z
      if(x*x+z*z>260) continue
      const side=Math.abs(x*Math.cos(o.heading)+z*Math.sin(o.heading))
      if(side<2.1 && x*x+z*z<178 || side>=2.1 && x*x+z*z<15)return
    }
    const kind=patrol?'police':models[Math.floor(this.random()*models.length)]
    const cruise=(.69+this.random()*.43)*(kind==='bus'?.77:1)
    const car:Driver={id:++this.serial,x:pt.x,z:pt.z,y:pt.y+.089,edge,from:reverse?g.b[edge]:g.a[edge],
      done:(reverse?1-t:t)*g.len[edge],lane,kind,color:modelColor(kind,this.random()),heading:pt.heading+(reverse?Math.PI:0),
      speed:speeds[roadClass(g.attr[edge])]*cruise,cruise,steer:0,stop:0,phase:this.random()*6.28,brake:false,active:true,patrol}
    this.cars.push(car)
    return car
  }

  private seed(p:Vec,near:boolean,extra=0) {
    const g=this.g
    const pool:number[]=[]
    const limit=Math.round(this.density*63)+extra
    if(limit<=this.cars.length)return
    if(!near){
      // Отпускаем накопившуюся очередь на зелёный, прежде чем
      // добавлять поток на подходах к тому же перекрёстку.
      let waiting=0
      for(const c of this.cars)if(c.speed<1&&dist2(c,p)<168**2&&++waiting>=9)return
    }
    g.nearby(p.x,p.z,175,i=>{
      const a=g.a[i],b=g.b[i],e=roadClass(g.attr[i])
      if(!drivable(i,g.attr[i]) || e>6 || g.len[i]<4)return
      const d=((g.x[a]+g.x[b])*.5-p.x)**2+((g.z[a]+g.z[b])*.5-p.z)**2
      if(d<184**2 && (near || d>37**2))pool.push(i)
    })
    for(let i=pool.length-1;i>0;i--) {
      const k=Math.floor(this.random()*(i+1)),v=pool[i]
      pool[i]=pool[k]; pool[k]=v
    }
    if(near){
      const metric=(i:number)=>dist2(g.point(i,.5),p)/(roadClass(g.attr[i])<4?1.7:1)
      pool.sort((a,b)=>metric(a)-metric(b))
    }
    for(const i of pool){
      const f=g.attr[i],n=laneCount(f),one=!!(f&ONE),perDir=one?n:Math.max(1,n>>1)
      const rate=g.len[i]/((f&LINK)?85:roadClass(f)<3?48:71)*this.density
      for(let j=0;j<n && this.cars.length<limit;j++) {
        if(this.random()>rate)continue
        const backward=!one && j>=perDir
        this.spawn(i,.08+this.random()*.84,j%perDir,backward,p,near)
      }
      if(this.cars.length>=limit)break
    }
  }

  private next(car:Driver) {
    const g=this.g,node=g.other(car.edge,car.from)
    let choice=-1,score=-Infinity
    for(let j=g.offsets[node];j<g.offsets[node+1];j++) {
      const i=g.edges[j]
      if(!g.canGo(i,node) || g.attr[i]&QUIET || roadClass(g.attr[i])>6)continue
      const h=g.heading(i,g.b[i]===node)
      const bend=Math.abs(angleDiff(car.heading,h))
      const weight=(g.title[i]===g.title[car.edge]?1.7:0)-bend*1.25
        -roadClass(g.attr[i])*.21+this.random()*2.9-(i===car.edge?10:0)
      if(weight>score){score=weight;choice=i}
    }
    if(choice<0){car.active=false;return}
    car.done-=g.len[car.edge]
    car.from=node;car.edge=choice
    const lanes=laneCount(g.attr[choice])
    car.lane=clamp(car.lane,0,Math.max(0,(g.attr[choice]&ONE?lanes:lanes>>1)-1))
  }

  // У сужения водитель из соседнего ряда заранее занимает место
  // в общей очереди. Иначе на коротких звеньях его зажимают сбоку.
  private merging(c:Driver){
    const g=this.g,i=c.edge
    if(!(g.attr[i]&ONE)||g.len[i]-c.done>14||laneCount(g.attr[i])<2)return false
    const node=g.b[i]
    for(let k=g.offsets[node];k<g.offsets[node+1];k++){
      const n=g.edges[k]
      if(g.a[n]===node&&g.title[n]===g.title[i]&&laneCount(g.attr[n])<laneCount(g.attr[i]))return true
    }
    return false
  }

  private carAhead(c:Driver,heroes:Focus[]) {
    const u=Math.sin(c.heading),v=-Math.cos(c.heading)
    let gap=34,target=100
    const check=(o:Driver)=>{
      const dx=o.x-c.x,dz=o.z-c.z
      if(Math.abs(dx)>40 || Math.abs(dz)>40)return
      const forward=u*dx+v*dz,side=Math.abs(-v*dx+u*dz)
      if(side>4.3 || forward<=.1 || forward>39)return
      if(side>2.05&&(c.lane===o.lane||this.g.title[c.edge]!==this.g.title[o.edge]||!this.merging(o)))return
      const cos=Math.cos(o.heading-c.heading)
      if(cos<-.4)return
      let clear=forward-(CAR_SIZE[c.kind].length+CAR_SIZE[o.kind].length)*.5
      if(cos<.87){
        // На перекрёстке первым выезжает тот, кто дальше вошёл
        // в пересечение. Иначе два водителя ждут друг друга.
        const other=dz*Math.cos(o.heading)-dx*Math.sin(o.heading)
        if(other>0&&(other>forward||other===forward&&c.id<o.id))return
        clear=forward-CAR_SIZE[c.kind].length*.5-CAR_SIZE[o.kind].width*.5
      }
      const speed=o.speed*Math.max(0,cos)
      c.speed=Math.min(c.speed,Math.sqrt(speed*speed+16*Math.max(0,clear-1.1)))
      if(clear<gap){gap=clear;target=Math.max(0,speed+(clear-Math.min(4,2+speed*.28))*.85)}
    }
    for(const hero of heroes){
      if(Math.abs(hero.y-c.y)>2.5)continue
      // При въезде в район сгенерированный водитель может сразу
      // оказаться в пределах тормозного пути. Учитываем угол машины,
      // стоящей поперёк улицы, и уклон на съездах.
      const dx=hero.x-c.x,dz=hero.z-c.z,forward=u*dx+v*dz
      if(forward<=0||forward>62)continue
      const cos=Math.cos(hero.heading-c.heading),sin=Math.abs(Math.sin(hero.heading-c.heading))
      const halfW=CAR_SIZE[c.kind].width*.5+1.06*Math.abs(cos)+2.5*sin
      if(Math.abs(-v*dx+u*dz)>halfW+.32)continue
      const free=forward-CAR_SIZE[c.kind].length*.5-2.52*Math.abs(cos)-sin*1.1
      const velocity=Math.max(0,hero.speed*cos)
      if(free<gap){
        gap=free
        target=Math.max(0,velocity+(free-4)*.79)
      }
      const safe=Math.sqrt(velocity*velocity+16*Math.max(0,free-1.6))
      if(c.speed>safe){c.speed=safe;c.brake=true}
    }
    for(const car of this.cars) if(car!==c && car.active && Math.abs(car.y-c.y)<2.5)check(car)
    if(gap<1.6)target=0
    return this.trams.cars.length?this.trams.limit(c,u,v,target):target
  }

  update(p:Motion,dt:number,time:number,wanted:number) {
    this.simulate([p],dt,time,wanted)
  }
  simulate(heroes:Focus[],dt:number,time:number,wanted=0) {
    const p=heroes[0]
    if(!p)return
    const g=this.g
    if(this.density)this.trams.simulate(heroes,this.cars,dt)
    this.respawn-=dt
    if(this.respawn<=0) {
      this.respawn=.43
      this.cars=this.cars.filter(c=>c.active && heroes.some(h=>dist2(c,h)<187**2))
      const centers:Focus[]=[]
      for(const h of heroes){
        if(centers.some(q=>dist2(q,h)<175**2))continue
        const hasCars=this.cars.some(c=>dist2(c,h)<120**2)
        this.seed(h,heroes.length>1&&!hasCars,centers.length*29)
        centers.push(h)
      }
      if(wanted>0 && !this.cars.some(c=>c.patrol)){
        const police=this.cars.filter(c=>dist2(p,c)>42**2 && dist2(p,c)<115**2)
          .sort((a,b)=>dist2(a,p)-dist2(b,p))[0]
        if(police){
          police.patrol=true
          police.kind='police'
          police.color=0xe6e9eb
        }
      }
    }
    for(const car of this.cars) {
      if(!car.active) continue
      if(stepDriverContact(car,dt,g))continue
      if(car.stop>0){car.stop-=dt;car.brake=true;continue}
      const i=car.edge,next=g.other(i,car.from)
      const remaining=g.len[i]-car.done
      const paint=g.courts?.paint.get(i)
      const stop=paint&&(car.from===g.a[i]?paint.forward:paint.backward)
      const red=paint?stop&&signalRed(stop.heading,time):g.pointFlags[next]===1&&signalRed(car.heading,time)
      if(car.patrol && !wanted)car.patrol=false
      const desired=speeds[roadClass(g.attr[i])]*car.cruise*(car.patrol?1.45:1)
      let redLimit=Infinity
      if(red&&!car.patrol){
        if(stop){
          const clear=stop.line-car.done-CAR_SIZE[car.kind].length*.5-.85
          if(clear> -1.5)redLimit=clear<=0?0:Math.min(clear*1.15,Math.sqrt(13*clear))
        }else if(remaining>3)redLimit=Math.max(0,(remaining-7)*1.15)
      }
      const ahead=this.carAhead(car,heroes)
      const target=Math.min(desired,redLimit,ahead)
      car.brake=target<car.speed-1 || target<1
      car.speed+=clamp(target-car.speed,-9.6*dt,3.8*dt)
      // Доворот кузова к следующей полосе — часть движения. При полной
      // остановке он иначе продолжает толкать стоящую рядом машину.
      if(car.speed===0)continue
      car.done+=dt*car.speed
      for(let n=0; car.active && car.done>=g.len[car.edge] && n<12;n++) this.next(car)
      if(!car.active)continue
      const id=car.edge,reverse=g.b[id]===car.from
      const t=car.done/g.len[id]
      const offset=drivingOffset(g,id,car.lane,t)
      const newPos=g.point(id,reverse?1-t:t,reverse?-offset:offset)
      const direction=newPos.heading+(reverse?Math.PI:0)
      const delta=angleDiff(car.heading,direction)
      const moving=dt*Math.min(1,car.speed/4)
      car.heading+=delta*ease(8.7,moving)
      const alpha=laneBlend(car,newPos,ease(19,moving),dt)
      car.x=mix(car.x+Math.sin(car.heading)*car.speed*dt,newPos.x,alpha)
      car.z=mix(car.z-Math.cos(car.heading)*car.speed*dt,newPos.z,alpha)
      car.y=newPos.y+.089
      car.steer=delta
    }
  }
}
