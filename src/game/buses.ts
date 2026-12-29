import {clamp,dist2,ease,mix,type Vec} from '../math.ts'
import {CAR_SIZE} from '../models/cars/spec.ts'
import type {BusFrame} from '../net/protocol.ts'
import {busLines,type BusLine} from '../world/bus-lines.ts'
import {ground} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import {signalRed} from './flow.ts'
import type {Driver,Focus} from './traffic.ts'
import {clearance,type Coach} from './trams.ts'

type Kind=BusLine['kind']
export type StopVehicle=ReturnType<BusLine['at']>&{
  kind:Kind;id:number;route:string;speed:number;doors:number
  w:number;d:number;ux:number;uz:number
}
type Run={
  line:BusLine;v:StopVehicle;body:Focus
  s:number;next:number;wait:number;dwell:number
}
const perLine=3,range=280
const plans=new WeakMap<Roads,BusLine[]>()
const distanceTo=(s:number,target:number,length:number)=>target>=s?target-s:length-s+target
const wrap=(s:number,length:number)=>s>=0&&s<length?s:(s%length+length)%length

function position(t:Run,s:number,speed:number,doors:number){
  const v=t.v,p=t.line.at(s)
  t.s=s
  Object.assign(v,p)
  v.speed=speed;v.doors=doors
  v.ux=Math.sin(v.heading);v.uz=-Math.cos(v.heading)
  // Поток считает высоту от земли, пассажир и обе тележки — в мировых координатах.
  const b=t.body
  b.x=v.x;b.z=v.z;b.heading=v.heading;b.speed=speed;b.y=v.y-ground(v.x,v.z)
}

function start(line:BusLine,id:number){
  const {stops,length,kind,route}=line,size=CAR_SIZE[kind]
  const origin=stops.find(stop=>stop.name.includes('Академическая'))!
  const s=wrap(origin.s+(id%perLine)*length/perLine,length)
  const next=stops.findIndex(stop=>stop.s>s+.001)
  const v:StopVehicle={...line.at(s),id,kind,route,doors:0,speed:0,w:size.width,d:size.length,ux:0,uz:0}
  const dwell=kind==='bus'?12:9
  const stop=id%perLine===0
  const run:Run={line,s,next:next<0?0:next,wait:stop?dwell-1.6:0,dwell,v,body:{x:0,z:0,y:0,speed:0,heading:0,kind}}
  position(run,s,stop?0:Math.min(5,line.limit(s)),stop?1:0)
  return run
}

/** Зазор до кузова на своей полосе. Поворот второй машины учитывается
 * по её осям. Поперечный поток, уже выехавший на перекрёсток, выпускаем. */
function gap(v:StopVehicle,p:Vec,h:number,w:number,d:number){
  const x=p.x-v.x,z=p.z-v.z
  if(x*v.ux+z*v.uz<=0||x*x+z*z>48**2)return Infinity
  return clearance(x,z,v.ux,v.uz,v.d/2,v.w/2+.065,Math.sin(h),-Math.cos(h),d/2,w/2)
}

export class BusService {
  private runs:Run[]=[]
  private remote:BusFrame[]=[]
  private observed=new Set<number>()
  readonly cars:StopVehicle[]=[]
  readonly bodies:Focus[]=[]
  constructor(private roads:Roads){}

  private init(){
    if(this.runs.length)return
    let lines=plans.get(this.roads)
    if(!lines){lines=busLines(this.roads);plans.set(this.roads,lines)}
    for(const line of lines)for(let i=0;i<perLine;i++)this.runs.push(start(line,this.runs.length))
  }

  reset(keepRuns=false){
    if(!keepRuns)this.runs.length=0
    this.cars.length=this.bodies.length=0
    this.remote=[]
    this.observed.clear()
  }
  first(kind:Kind){
    this.init()
    return this.runs.find(t=>t.v.kind===kind)?.v
  }
  entering(p:Vec){
    return this.cars.some(v=>dist2(p,v)<16**2)
  }

  private advance(t:Run,dt:number,time:number,near:boolean,heroes:Focus[],cars:Driver[],trams:Coach[]){
    const {v,line,s}=t
    if(t.wait>0){
      t.wait=Math.max(0,t.wait-dt)
      const u=clamp(Math.min(t.dwell-t.wait-.2,t.wait-.5)/.83,0,1)
      v.doors=u*u*(3-2*u)
      return
    }
    const toStop=distanceTo(s,line.stops[t.next].s,line.length)
    let space=toStop
    for(const light of line.signals){
      const d=distanceTo(s,light.s,line.length)-v.d/2-.84
      if(d>=0&&d<44&&d<space&&signalRed(light.heading,time))space=d
    }
    for(const other of this.runs){
      if(t===other)continue
      if(line===other.line)space=Math.min(space,distanceTo(s,other.s,line.length)-v.d-2.6)
      else if(dist2(v,other.v)<48**2){
        const o=other.v
        space=Math.min(space,gap(v,o,o.heading,o.w,o.d)-1.4)
      }
    }
    if(near){
      for(const h of heroes){
        if(h.riding||dist2(v,h)>48**2||Math.abs(h.y+ground(h.x,h.z)-v.y)>2.35)continue
        const size=h.kind&&CAR_SIZE[h.kind]
        space=Math.min(space,gap(v,h,h.heading,size?.width??.65,size?.length??.65)-1.9)
      }
      for(const c of cars){
        if(!c.active||dist2(v,c)>48**2||Math.abs(c.y+ground(c.x,c.z)-v.y)>2.35)continue
        const size=CAR_SIZE[c.kind]
        space=Math.min(space,gap(v,c,c.heading,size.width,size.length)-1.6)
      }
      for(const c of trams)if(Math.abs(v.y-c.y)<2.35)space=Math.min(space,gap(v,c,c.heading,c.w,c.d)-2)
    }
    space=Math.max(0,space)
    const target=Math.min(line.limit(s),Math.sqrt(4.5*space))
    let speed=v.speed+clamp(target-v.speed,-5.7*dt,(v.kind==='bus'?1.61:2.26)*dt)
    const ds=Math.min(space,dt*speed)
    if(ds>=space)speed=0
    if(ds>=toStop){
      position(t,line.stops[t.next].s,0,0)
      t.wait=t.dwell
      t.next=(t.next+1)%line.stops.length
    }else if(ds>0)position(t,wrap(s+ds,line.length),speed,0)
    else v.speed=t.body.speed=0
  }

  simulate(heroes:Focus[],cars:Driver[],trams:Coach[],dt:number,time:number){
    this.cars.length=this.bodies.length=0
    // За пределами района на сервере не нужны ни траектории, ни машины.
    if(!this.runs.length){
      if(!heroes.some(h=>h.x> -4000&&h.x< -1610&&h.z>5480&&h.z<8340))return
      this.init()
    }
    for(const t of this.runs){
      const near=heroes.some(p=>dist2(p,t.v)<range**2)
      if(dt>0)this.advance(t,dt,time,near,heroes,cars,trams)
      if(near){this.cars.push(t.v);this.bodies.push(t.body)}
    }
  }

  snapshot(p:Vec){
    const out:BusFrame[]=[]
    for(const v of this.cars)if(dist2(v,p)<range**2)
      out.push([v.id,Math.round(this.runs[v.id].s*100),Math.round(v.speed*100),Math.round(v.doors*100)])
    return out
  }
  receive(frames:BusFrame[]){
    if(frames.length)this.init()
    this.remote=frames
    for(const id of this.observed)if(!frames.some(f=>f[0]===id))this.observed.delete(id)
  }
  interpolate(dt:number,seconds:number){
    this.cars.length=this.bodies.length=0
    for(const [id,cm,velocity,doors] of this.remote){
      const t=this.runs[id]
      if(!t)continue
      const length=t.line.length,v=velocity*.01,goal=cm*.01+v*seconds
      const diff=wrap(goal-t.s+length*.5,length)-length*.5
      const known=this.observed.has(id)&&Math.abs(diff)<6
      const step=known?mix(v*dt,diff,ease(24,dt)):diff
      const open=known&&!v?mix(t.v.doors,doors*.01,ease(21,dt)):doors*.01
      position(t,wrap(t.s+step,length),v,open)
      this.cars.push(t.v);this.bodies.push(t.body)
      this.observed.add(id)
    }
  }
}
