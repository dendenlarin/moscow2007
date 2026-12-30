import {clamp,dist2,ease,mix,type Vec} from '../math.ts'
import {carriage,loopLength,onRails,platforms,tramLimit,wrapTrack,type Carriage} from '../world/tram-route.ts'
import {ground,relief,type Relief} from '../world/relief.ts'
import {CAR_SIZE} from '../models/cars/spec.ts'
import type {Driver,Focus} from './traffic.ts'
import type {TramFrame} from '../net/protocol.ts'

import {startTram,trainCount,tramSchedule,tramInterval,tramWait,type RunTime as Train} from './tram-time.ts'
export type Coach=Carriage&{trainId:number,speed:number,tail:boolean,w:number,d:number,doors:number}
const range=400
// Соседние такты проверяют одни и те же точки через 2 м. Для всех комнат
// храним не больше 1024 поз на рельеф. Дробный конец участка не округляем.
const samples=new WeakMap<Relief,{s:number;pose:Carriage}[]>()
function approachAt(s:number){
  if(!relief||s%2!==0)return carriage(s)
  let grid=samples.get(relief)
  if(!grid){grid=[];samples.set(relief,grid)}
  const slot=(s>>1)&1023
  if(grid[slot]?.s!==s)grid[slot]={s,pose:carriage(s)}
  return grid[slot].pose
}
const from=(s:number,at:number)=>s>=at?s-at:s+loopLength-at
function opening(t:Train){
  if(t.dwell<=0)return 0
  const x=clamp(Math.min(t.hold-t.dwell-.32,t.dwell-.62)/.91,0,1)
  return x*x*(3-2*x)
}

// Путь до касания двух повёрнутых прямоугольников, если первый
// движется вдоль своей оси. Проецируем оба габарита на четыре оси.
// Наискосок край вагона может быть гораздо дальше его ближнего угла.
export function clearance(dx:number,dz:number,u:number,v:number,len:number,half:number,
  vx:number,vz:number,length:number,width:number){
  const cos=u*vx+v*vz,sin=u*vz-v*vx,ac=Math.abs(cos),as=Math.abs(sin)
  const side=u*dz-v*dx,along=u*dx+v*dz
  if(Math.abs(side)>half+as*length+ac*width)return Infinity
  let reach=len+ac*length+as*width
  if(ac>.00001)reach=Math.min(reach,(length+ac*len+as*half-Math.sign(cos)*sin*side)/ac)
  if(as>.00001)reach=Math.min(reach,(width+as*len+ac*half+Math.sign(sin)*cos*side)/as)
  return along-reach
}

// В комнате сервер передаёт одну продольную координату на весь состав.
// Оба вагона опираются на те же рельсы у обоих игроков.
export class TramService{
  private trains:Train[]=[]
  private clock=0
  private departures=new Float64Array(platforms.length).fill(-Infinity)
  private remote:TramFrame[]=[]
  private received=new Map<number,{s:number,doors:number}>()
  private approach:Carriage[]=[]
  readonly cars:Coach[]=[]
  readonly visible:Train[]=[]
  reset(keepRuns=false){
    if(!keepRuns){
      this.clock=this.trains.length=0
      this.departures.fill(-Infinity)
    }
    this.approach.length=this.cars.length=this.visible.length=0
    this.remote=[]
    this.received.clear()
  }

  stopName(id:number){
    const t=this.received.get(id)??this.visible.find(train=>train.id===id)
    if(!t)return
    const open='doors' in t?t.doors>0:opening(t)>0
    const next=platforms.find(stop=>stop.s>=t.s+(open?-.25:.01))??platforms[0]
    return (open?'':'→ ')+next.name
  }

  private show(trainId:number,s:number,speed:number,doors=0){
    const first=carriage(s)
    const rear=carriage(s-16.4)
    this.cars.push({...first,trainId,speed,doors,tail:false,w:2.46,d:15.32},{...rear,trainId,speed,doors,tail:true,w:2.46,d:15.32})
  }

  // Не ставим новые машины прямо на переезде перед поездом.
  entering(p:Vec){
    return this.cars.some(t=>dist2(p,t)<14**2)||this.approach.some(t=>dist2(p,t)<7**2)
  }

  // На подходе к перекрёстку водитель уступает и вагону на путях,
  // и его передней части в повороте. Если уже въехал, освобождает путь.
  limit(c:Driver,u:number,v:number,target:number){
    if(!this.cars.some(t=>dist2(c,t)<105**2))return target
    const size=CAR_SIZE[c.kind],len=size.length*.5,w=size.width*.5
    let y:number|undefined
    const front=(coach:Carriage,expect:boolean)=>{
      const dx=coach.x-c.x,dz=coach.z-c.z
      if(dx*dx+dz*dz>52**2)return Infinity
      const gap=clearance(dx,dz,u,v,len,w+.17,coach.ux,coach.uz,7.77,1.31)
      if(gap>34)return Infinity
      y??=ground(c.x,c.z)+c.y
      if(Math.abs(y-coach.y)>2.4)return Infinity
      if(gap>=-.21)return gap
      if(expect&&clearance(dx,dz,-u,-v,len,w,coach.ux,coach.uz,7.7,1.25)<0)return -1
      return Infinity
    }
    let limit=Infinity
    for(const coach of this.cars)limit=Math.min(limit,front(coach,false))
    let next=Infinity
    for(const coach of this.approach)next=Math.min(next,front(coach,true))
    if(next!==-1)limit=Math.min(limit,next)
    if(limit<34){
      target=Math.min(target,Math.max(0,(limit-3.1)*.92))
      c.speed=Math.min(c.speed,Math.sqrt(16*Math.max(0,limit-1.76)))
    }
    return target
  }

  // Только для прямой ссылки при создании одиночной игры.
  // Все 18 составов получают одну фазу расписания, включая вторую сцепку.
  start(boarding=false){
    if(!this.trains.length)for(let id=0;id<trainCount;id++)this.trains.push(startTram(id,boarding))
  }
  simulate(heroes:Focus[],cars:Driver[],dt:number,buses:Focus[]=[]){
    this.approach.length=this.cars.length=this.visible.length=0
    if(!this.trains.length)this.start()
    this.clock+=dt
    for(const t of this.trains){
      const at=onRails(t.s)
      const near=heroes.some(p=>dist2(p,at)<range*range)
      if(t.dwell>0)t.dwell=Math.max(0,t.dwell-dt)
      else{
        const station=platforms[t.next]
        const stop=from(station.s,t.s)
        let gap=from(this.trains[(t.id+1)%trainCount].s,t.s)-37
        if(near&&heroes.some(p=>dist2(p,at)<285**2)){
          // Встречные водители и вагон видят одни и те же габариты
          // в повороте. Фиксированный шаг вдоль рельсов не сдвигает
          // точку ожидания, пока к перекрёстку подходит трамвай.
          const first=Math.ceil(t.s*.5)*2
          const end=t.s+Math.min(stop,48)
          for(let s=first-16;s<first;s+=4)this.approach.push(approachAt(s))
          const start=this.approach.length
          for(let s=first;s<end+2;s+=2)this.approach.push(approachAt(Math.min(s,end)))
          const block=(p:Focus,width:number,length:number,margin:number)=>{
            if(dist2(p,at)>62**2)return
            const u=Math.sin(p.heading),v=-Math.cos(p.heading)
            for(let i=start;i<this.approach.length;i++){
              const head=this.approach[i]
              const dx=p.x-head.x,dz=p.z-head.z
              if(dx*dx+dz*dz>15**2)continue
              if(dx*head.ux+dz*head.uz<0)break
              if(clearance(dx,dz,head.ux,head.uz,7.77,1.37,u,v,length,width)>0)continue
              if(Math.abs(ground(p.x,p.z)+p.y-head.y)<2.4)
                gap=Math.min(gap,Math.min(end,first+2*(i-start))-t.s-margin)
              break
            }
          }
          for(const hero of heroes)if(!hero.riding)block(hero,hero.kind?1.02:.32,hero.kind?2.52:.32,hero.kind?3:5.3)
          for(const c of buses)if(c.kind)block(c,CAR_SIZE[c.kind].width*.5,CAR_SIZE[c.kind].length*.5,9)
          for(const c of cars)if(c.active)block(c,CAR_SIZE[c.kind].width*.5,CAR_SIZE[c.kind].length*.5,9)
          // Если переезд уже занят, сначала выпускаем скопившиеся машины.
          if(gap<.15&&t.speed<.18)this.approach.length=start
        }
        const target=Math.min(tramLimit(t.s),Math.sqrt(2.6*stop),Math.sqrt(Math.max(0,5*gap)))
        t.speed+=clamp(target-t.speed,-(gap<stop?3.7:1.55)*dt,1.14*dt)
        const travel=Math.max(0,Math.min(t.speed*dt,stop,gap))
        if(gap<=travel)t.speed=0
        if(stop<=travel){
          // Не уезжаем раньше слота. После пробки оставляем время на
          // посадку и восстанавливаем интервал, не перескакивая остановки.
          const hold=tramWait(station.seed),interval=tramSchedule().headway
          const leave=Math.max(t.due,this.clock+hold*.78,this.departures[t.next]+interval*.48)
          this.departures[t.next]=leave
          t.s=station.s;t.speed=0
          t.hold=t.dwell=leave-this.clock
          t.due=Math.max(t.due,leave-interval*.35)+tramInterval(t.next)
          t.next=(t.next+1)%platforms.length
        }else t.s=wrapTrack(t.s+travel)
      }
      if(near){
        this.visible.push(t)
        this.show(t.id,t.s,t.speed,opening(t))
      }
    }
  }

  snapshot(p:Vec){
    const out:TramFrame[]=[]
    for(const t of this.visible)if(dist2(p,onRails(t.s))<range*range)
      out.push([t.id,Math.round(t.s*100),Math.round(t.speed*100),Math.round(opening(t)*100)])
    return out
  }

  receive(frames:TramFrame[]){
    this.remote=frames
    for(const id of this.received.keys())if(!frames.some(f=>f[0]===id))this.received.delete(id)
  }
  interpolate(dt:number,seconds:number){
    this.cars.length=0
    for(const frame of this.remote){
      const [id,s,v,open]=frame,speed=v*.01
      const goal=wrapTrack(s*.01+speed*seconds)
      const prev=this.received.get(id)
      const at=prev&&Math.abs(goal-prev.s)<6?mix(prev.s+speed*dt,goal,ease(24,dt)):goal
      const doors=prev&&!speed?mix(prev.doors,open*.01,ease(21,dt)):open*.01
      this.received.set(id,{s:at,doors})
      this.show(id,at,speed,doors)
    }
  }
}
