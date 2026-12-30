import { CAR_SIZE, paints, type CarKind } from '../models/cars/spec.ts'
import { angleDiff, clamp, dist2, ease, mix, randomSequence, type Vec } from '../math.ts'
import { dubrovskayaStop, laneCount, ONE, LINK, roadClass, Roads, drivable } from '../world/roads.ts'
import { drivingOffset } from '../world/route.ts'
import {laneBlend,stepDriverContact} from './car-contact.ts'
import {BusService} from './buses.ts'
import { Flow, MAX_STEP,signalRed } from './flow.ts'
import { TramService } from './trams.ts'
import type { Motion, Vehicle } from './physics.ts'

export type Focus=Vec & {speed:number;heading:number;y:number;kind?:CarKind;riding?:boolean;wanted?:boolean}
export interface Driver extends Vehicle {
  id:number
  edge:number;from:number;done:number;lane:number;speed:number;cruise:number
  steer:number;stop:number;phase:number;brake:boolean;active:boolean;patrol:boolean
  coasting?:boolean
  backing?:number
  exit?:{edge:number;node:number;lane:number;turn:number}
}
const models:CarKind[]=['classic','hatch','sedan','classic','hatch','taxi','van','sedan','suv',
  'sedan','classic','hatch','sedan','taxi','classic','suv','police','bus','sedan','hatch','van','sedan',
  'wagon','compact','delivery','classic','executive','trail','wagon','compact','sedan','bike','taxi']
const speeds=[28,22,17,14,12,10,8,7,5,8,5,4]
const modelColor=(kind:CarKind,rnd:number)=> kind==='taxi'?0xf7b629:
  kind==='police'?0xe8eced:kind==='bus'?0xf4eee1:kind==='van'?(rnd>.46?0xedbd44:0xe9e9de):paints[Math.floor(rnd*paints.length)]

export {signalRed}

// Радиусы считаются от игрока во всех направлениях, в том числе за спиной.
// Между последней видимой машиной, первым пакетом и спавном есть запас
// на встречное движение и интервал сетевых снимков.
export const TRAFFIC_VIEW=150
export const TRAFFIC_SNAPSHOT=TRAFFIC_VIEW+24
const entry=TRAFFIC_SNAPSHOT+16,outer=entry+54,release=outer+24
const refresh=.42

// Не ведём транзит через дворы и однопутные двусторонние проезды.
// Для нечётного числа полос не дублируем крайний встречный ряд.
const usable=(i:number,f:number)=>drivable(i,f)&&roadClass(f)<=6&&(!!(f&ONE)||laneCount(f)>=2)
const lanes=(f:number)=>f&ONE?laneCount(f):laneCount(f)>>1
const capacity=(density:number)=>Math.round(36*clamp(density,0,1.3)**1.65)

export class Traffic {
  readonly trams=new TramService()
  readonly buses:BusService
  get obstacles(){
    const {trams,buses}=this
    return buses.cars.length?[...trams.cars,...buses.cars]:trams.cars
  }
  cars:Driver[]=[]
  private random=randomSequence(1953)
  private serial=0
  private respawn=0
  private g: Roads
  private flow=new Flow()
  private views:Vec[]=[]
  private pool:{edge:number;rank:number}[]=[]
  density=1
  carBudget=Infinity
  transitOnly=false
  constructor(roads:Roads) {this.g=roads;this.buses=new BusService(roads)}
  reset(p:Vec){
    this.cars.length=0
    this.trams.reset(true);this.buses.reset(true)
    this.random=randomSequence(Math.round(31*p.x+p.z))
    this.views=[]
    if(this.density||this.transitOnly){
      const hero={...p,y:0,speed:0,heading:0}
      this.trams.simulate([hero],[],0)
      this.buses.simulate([hero],[],this.trams.cars,0,0)
      this.seed(hero,[hero],true,false)
    }
    this.views.push({x:p.x,z:p.z})
    this.respawn=refresh
  }

  private through(edge:number,node:number){
    const g=this.g
    for(let k=g.offsets[node];k<g.offsets[node+1];k++){
      const i=g.edges[k]
      if(i!==edge&&g.len[i]>.1&&g.canGo(i,node,edge)&&usable(i,g.attr[i]))return true
    }
    return false
  }

  private observed(p:Vec){
    for(const q of this.views)if(dist2(p,q)<90**2)return true
    return false
  }

  private spawn(edge:number,t:number,lane:number,reverse:boolean,p:Focus,heroes:Focus[],
    initial:boolean,patrol:boolean,min:number,max:number){
    const g=this.g,dir=reverse?-1:1
    const pt=g.point(edge,t,dir*drivingOffset(g,edge,lane,reverse?1-t:t))
    const d2=dist2(pt,p)
    if(d2<min*min||d2>max*max)return
    // При входе второго игрока начальную расстановку можно показать
    // только в той части нового района, которую никто ещё не наблюдал.
    for(const h of heroes)if(h!==p&&dist2(pt,h)<entry**2){
      if(!initial||this.observed(h)||dist2(pt,h)<38**2)return
    }
    if(initial)for(const h of this.views)if(dist2(pt,h)<entry**2)return

    const heading=pt.heading+(reverse?Math.PI:0)
    const u=Math.sin(heading),v=-Math.cos(heading)
    const base=speeds[roadClass(g.attr[edge])]
    if(!initial){
      // При движении игрока упреждаем область интереса. Медленная машина
      // в том же направлении впереди тоже приближается относительно него.
      const vx=u*base-Math.sin(p.heading)*p.speed,vz=v*base+Math.cos(p.heading)*p.speed
      const approach=(pt.x-p.x)*vx+(pt.z-p.z)*vz
      if(approach>=0)return
      // Преимущество получают траектории, попадающие в видимый круг.
      // Оставляем шанс боковым улицам, с которых можно повернуть к нему.
      if(approach*approach<(d2-TRAFFIC_VIEW**2)*(vx*vx+vz*vz)&&this.random()>.25)return
    }
    if(!this.through(edge,reverse?g.a[edge]:g.b[edge])||this.trams.entering(pt)||this.buses.entering(pt))return
    const kind=patrol?'police':models[Math.floor(this.random()*models.length)]
    const size=CAR_SIZE[kind]
    if(size.length>8&&roadClass(g.attr[edge])>4)return
    const cruise=(.69+this.random()*.43)*(kind==='bus'?.77:1)
    let queued=0,ahead=0
    for(const o of this.cars){
      const dx=o.x-pt.x,dz=o.z-pt.z,d=dx*dx+dz*dz
      if(Math.abs(pt.y+.089-o.y)>=2.5)continue
      // Затор перед одним светофором не перекрывает приток в соседний
      // квартал. Не подпираем неподвижную очередь в своём ряду.
      if(!initial&&d<outer**2&&dx*u+dz*v>0&&Math.abs(dz*u-dx*v)<3&&Math.cos(heading-o.heading)>.8){
        if(o.speed<1&&++queued>=2)return
        // Вместо непрерывного пополнения хвоста одной колонны оставляем
        // разрывы для манёвра. Соседние и встречные полосы независимы.
        if(++ahead>=Math.max(2,Math.round(this.density*3.2)))return
      }
      if(d>56**2)continue
      const other=CAR_SIZE[o.kind]
      // При рождении оставляем место и для разворота кузова. На одной
      // полосе добавляем запас по большей из двух скоростей.
      const room=(size.length+other.length)*.5+1.6
      if(d<room*room)return
      const gap=room+Math.max(9,base*cruise,o.speed)*(this.density<.65?1.65:1.05)
      if(d<gap*gap&&(Math.abs(dz*u-dx*v)<2.6||
        Math.abs(dx*Math.cos(o.heading)+dz*Math.sin(o.heading))<2.6))return
    }
    const car:Driver={id:++this.serial,x:pt.x,z:pt.z,y:pt.y+.089,edge,from:reverse?g.b[edge]:g.a[edge],
      done:(reverse?1-t:t)*g.len[edge],lane,kind,color:modelColor(kind,this.random()),heading,
      speed:base*cruise,cruise,steer:0,stop:0,phase:this.random()*6.28,brake:false,active:true,patrol}
    this.cars.push(car)
    return d2
  }

  private seed(p:Focus,heroes:Focus[],initial:boolean,patrol:boolean,limit=capacity(this.density)){
    const g=this.g,pool=this.pool
    if(!limit)return
    let count=0,inner=0,visible=0
    for(const c of this.cars){
      const d=dist2(p,c)
      if(d>release**2)continue
      count++
      if(d<98**2)inner++
      if(d<TRAFFIC_VIEW**2)visible++
    }
    const add=initial?Math.ceil(limit*.75):Math.ceil(limit*.1)
    const quota=Math.min(limit-count,add,Math.min(this.carBudget,limit*heroes.length)-this.cars.length)
    if(quota<=0)return
    const safe=this.density<.65?38:this.density<.9?25:18
    const max=initial?entry:outer
    let n=0
    g.nearby(p.x,p.z,max+18,i=>{
      const f=g.attr[i]
      if(g.len[i]<4||!usable(i,f))return
      const a=g.a[i],b=g.b[i]
      const d=((g.x[a]+g.x[b])*.5-p.x)**2+((g.z[a]+g.z[b])*.5-p.z)**2
      const reach=(g.len[i]+g.width[i])*.5
      if(d>(max+reach)**2||!initial&&d<(entry-reach)**2)return
      const item=pool[n++]??={edge:0,rank:0}
      item.edge=i
      item.rank=d/(roadClass(f)<4?1.7:1)
    })
    pool.length=n
    for(let i=n-1;i>0;i--){
      const k=Math.floor(this.random()*(i+1)),v=pool[i]
      pool[i]=pool[k];pool[k]=v
    }
    if(initial)pool.sort((a,b)=>a.rank-b.rank)
    // На магистралях вероятность выше, чем на жилой улице или съезде.
    // Длина звена даёт улицам одинаковый шанс при разном дроблении графа.
    const load=this.density**1.4
    let placed=0
    for(const {edge:i} of pool){
      const f=g.attr[i],perDir=lanes(f),total=f&ONE?perDir:perDir*2
      const rate=g.len[i]*load/(f&LINK?110:roadClass(f)<3?64:roadClass(f)<5?81:112)
      const first=Math.floor(this.random()*total)
      for(let k=0;k<total;k++){
        if(this.random()>rate)continue
        const j=(first+k)%total
        let min=entry
        if(initial)min=visible>=Math.ceil(limit*.52)?TRAFFIC_VIEW:inner>=Math.ceil(limit*.26)?98:safe
        const d=this.spawn(i,.08+this.random()*.84,j%perDir,j>=perDir,p,heroes,initial,patrol,min,max)
        if(d===undefined)continue
        patrol=false
        if(d<98**2)inner++
        if(d<TRAFFIC_VIEW**2)visible++
        if(++placed>=quota)return
      }
    }
  }

  private replenish(heroes:Focus[],wanted:number){
    // Освобождаем место только за последним наблюдателем. Если водитель
    // уже уходит из района, не держим за ним место во всём внешнем кольце.
    let kept=0
    for(const c of this.cars){
      if(!c.active)continue
      for(const h of heroes){
        const d=dist2(c,h)
        if(d>release**2||d>entry**2&&c.speed<.1)continue
        if(d>(entry+18)**2){
          const vx=Math.sin(c.heading)*c.speed-Math.sin(h.heading)*h.speed
          const vz=Math.cos(h.heading)*h.speed-Math.cos(c.heading)*c.speed
          if((c.x-h.x)*vx+(c.z-h.z)*vz>=0)continue
        }
        this.cars[kept++]=c
        break
      }
    }
    this.cars.length=kept
    // Делим бюджет по районам, не по игрокам. Все водители по-прежнему
    // участвуют в проверке габаритов. Видимые машины не удаляем при входе.
    const areas=heroes.filter((h,i)=>!heroes.some((other,j)=>j<i&&dist2(h,other)<90**2))
    const limit=Math.min(capacity(this.density),Math.floor(this.carBudget/areas.length))
    const sought=heroes.filter((h,i)=>h.wanted||i===0&&wanted>0)
    for(const c of this.cars)if(c.patrol&&!sought.some(h=>dist2(h,c)<release**2))c.patrol=false
    for(const h of areas){
      let patrol=false
      if(sought.some(q=>dist2(q,h)<90**2)&&!this.cars.some(c=>c.patrol&&dist2(c,h)<release**2)){
        // Розыск действует в районе игрока. Видимые машины не меняют модель.
        const police=this.cars.find(c=>c.kind==='police'&&dist2(c,h)<release**2)
        if(police)police.patrol=true
        else patrol=true
      }
      this.seed(h,heroes,!this.observed(h),patrol,limit)
    }
    this.views=heroes.map(({x,z})=>({x,z}))
  }

  private next(car:Driver) {
    const g=this.g,node=g.other(car.edge,car.from)
    const direction=g.heading(car.edge,g.b[car.edge]===car.from),rows=lanes(g.attr[car.edge])
    let edge=-1,score=-Infinity,turn=0
    for(let j=g.offsets[node];j<g.offsets[node+1];j++) {
      const i=g.edges[j]
      if(i===car.edge||g.len[i]<=.1||!g.canGo(i,node,car.edge)||!usable(i,g.attr[i]))continue
      const h=g.heading(i,g.b[i]===node)
      const angle=angleDiff(direction,h),bend=Math.abs(angle)
      if(bend>2.65)continue
      // Если есть прямой ход, не пересекаем все полосы ради съезда
      // или разворота из противоположного ряда.
      const wrongLane=angle<-.2?car.lane!==rows-1:angle>.2&&car.lane!==0
      const weight=(g.title[i]===g.title[car.edge]?1.7:0)-bend*1.25-(wrongLane?10:0)
        -roadClass(g.attr[i])*.21+this.random()*2.9-(this.through(i,g.other(i,node))?0:8)
      if(weight>score){score=weight;edge=i;turn=angle}
    }
    const nextRows=edge<0?rows:lanes(g.attr[edge])
    // Оси на площади проходят по центру полотна. При сужении 5 → 3
    // средние ряды продолжаются прямо, крайние сливаются с ними.
    const lane=clamp(car.lane+Math.trunc((nextRows-rows)/2),0,nextRows-1)
    return {edge,node,lane,turn}
  }

  private step(heroes:Focus[],dt:number,time:number,wanted:number){
    const g=this.g,cars=this.cars
    this.flow.begin(heroes,this.buses.bodies)
    for(let i=0;i<cars.length;i++){
      const c=cars[i]
      if(!c.active)continue
      // Сначала двигаем задетый кузов по инерции. Водители увидят его
      // в новом месте, но повторного шага по полосе в этом такте не будет.
      c.coasting=stepDriverContact(c,dt,g)
      const remaining=g.len[c.edge]-c.done
      // Выбор сохраняется и при остановке. Машина не меняет намерение
      // перед самым перекрёстком от кадра к кадру.
      if(remaining<=Math.max(26,c.speed*1.6))c.exit??=this.next(c)
      this.flow.add(i,c,remaining)
    }
    for(let i=0;i<cars.length;i++){
      const c=cars[i]
      if(!c.active||c.coasting||c.stop>0)continue
      const body=this.flow.ahead(i)
      const edge=c.edge,node=g.other(edge,c.from)
      const paint=g.courts?.paint.get(edge)
      const stop=paint&&(c.from===g.a[edge]?paint.forward:paint.backward)
      const red=paint?stop&&signalRed(stop.heading,time):g.pointFlags[node]===1&&signalRed(c.heading,time)
      if(!wanted)c.patrol=false
      const desired=speeds[roadClass(g.attr[edge])]*c.cruise*(c.patrol?1.45:1)
      let target=Math.min(body.limit,desired)
      if(red&&!c.patrol){
        const setback=!paint&&node===g.b[edge]?dubrovskayaStop(g,edge):0
        if(stop||setback){
          const clear=(stop?stop.line:g.len[edge]-setback)-c.done-body.l-.85
          if(clear> -1.5)target=Math.min(target,clear<=0?0:Math.min(clear*1.15,Math.sqrt(13*clear)))
        }else if(body.remaining>3)target=Math.min(target,Math.max(0,(body.remaining-7)*1.15))
      }
      if(c.exit?.edge===-1){
        // Тупик без разрешённого продолжения. Остаёмся у края,
        // пока все игроки не покинут район.
        const clear=body.remaining-body.l-.5
        target=Math.min(target,clear<.2?0:clear)
      }else if(c.exit&&Math.abs(c.exit.turn)>.38){
        const corner=(body.l>4?4:6)/Math.max(.7,Math.abs(c.exit.turn)*.7)
        target=Math.min(target,Math.sqrt(corner*corner+10*Math.max(0,body.remaining-body.l)))
      }
      const before=c.speed
      if(this.trams.cars.length)target=this.trams.limit(c,body.u,body.v,target)
      if(this.buses.cars.length)target=this.buses.limit(c,body.u,body.v,target)
      c.speed+=clamp(target-c.speed,-9.6*dt,3.8*dt)
      if(c.speed*c.speed>body.safe)c.speed=Math.sqrt(body.safe)
      c.brake=target<1||c.speed<before-.8*dt
    }
    for(let i=0;i<cars.length;i++){
      const c=cars[i]
      if(!c.active||c.coasting)continue
      if(c.stop>0){c.stop-=dt;c.brake=true;continue}
      if(c.backing&&c.backing>0){
        c.backing-=dt
        const d=Math.min(c.done,.85*dt),u=Math.sin(c.heading),v=-Math.cos(c.heading)
        const x=c.x-u*d,z=c.z-v*d,y=g.levelAt(c.edge,x,z)+.089
        c.speed=0;c.brake=true
        if(d>0&&this.flow.move(i,x,z,y,u,v,0)){
          c.done-=d;c.x=x;c.z=z;c.y=y
        }
      }else if(c.speed>0)this.advance(i,c,dt)
    }
  }

  private advance(index:number,c:Driver,dt:number){
    const g=this.g,travel=c.speed*dt
    let edge=c.edge,lane=c.lane,from=c.from,done=c.done+travel
    if(done>=g.len[edge]){
      if(!c.exit||c.exit.edge<0){c.speed=0;c.brake=true;return}
      from=c.exit.node
      // Очень короткое звено тоже получает отдельный шаг для выбора
      // полосы и проверки выхода. Остаток не переносит через два узла.
      done=Math.min(done-g.len[edge],g.len[c.exit.edge])
      edge=c.exit.edge
      lane=c.exit.lane
    }
    const to=g.other(edge,from),len=g.len[edge]
    const offset=drivingOffset(g,edge,lane,done/len)
    const ux=(g.x[to]-g.x[from])/len,uz=(g.z[to]-g.z[from])/len
    const goalX=g.x[from]+ux*done-uz*offset,goalZ=g.z[from]+uz*done+ux*offset
    let direction=Math.atan2(ux,-uz)
    const length=CAR_SIZE[c.kind].length
    if(edge===c.edge&&c.exit&&c.exit.edge>=0){
      const look=length*.5+2,remaining=g.len[edge]-done
      if(remaining<look)direction+=c.exit.turn*.45*(1-remaining/look)
    }
    // На стыке дорог центры полос могут отстоять на несколько метров.
    // Ограничены и ход центра, и поворот кузова за пройденный путь.
    const delta=angleDiff(c.heading,direction)
    const moving=dt*Math.min(1,c.speed/4)
    const rotation=Math.min(.2,travel*(length>8?.17:.32))
    const turn=clamp(delta*ease(8.7,moving),-rotation,rotation)
    const heading=c.heading+turn,u=Math.sin(heading),v=-Math.cos(heading)
    const alpha=laneBlend(c,{x:goalX,z:goalZ},ease(19,moving),dt)
    let dx=mix(u*travel,goalX-c.x,alpha)
    let dz=mix(v*travel,goalZ-c.z,alpha)
    const max=Math.min(MAX_STEP,1.35*travel),d=dx*dx+dz*dz
    if(d>max*max){
      const k=max/Math.sqrt(d)
      dx*=k;dz*=k
    }
    // На съезде высота над землёй меняется и поперёк настила.
    let x=c.x+dx,z=c.z+dz,y=g.levelAt(edge,x,z)+.089
    let facing=heading
    if(!this.flow.move(index,x,z,y,u,v,turn)){
      // На стыке полос центр ряда может сдвинуться в соседа. Если прямо
      // свободно, закончим проезд и отложим только боковое смещение.
      const a=Math.sin(c.heading),b=-Math.cos(c.heading)
      x=c.x+a*travel;z=c.z+b*travel;y=g.levelAt(edge,x,z)+.089
      const side=(z-g.z[from])*ux-(x-g.x[from])*uz
      if(Math.abs(delta)>.13||Math.abs(side)+CAR_SIZE[c.kind].width/2>g.width[edge]*.5||
        Math.abs(side-offset)>3.6||!this.flow.move(index,x,z,y,a,b,0)){
        c.speed=0;c.brake=true
        return
      }
      facing=c.heading
    }
    if(edge!==c.edge)c.exit=undefined
    c.edge=edge;c.from=from;c.lane=lane;c.done=done
    c.x=x;c.z=z;c.y=y;c.heading=facing;c.steer=delta
  }

  update(p:Motion,dt:number,time:number,wanted:number,kind?:CarKind,riding=false) {
    const {x,z,y,speed,heading}=p
    this.simulate([{x,z,y,speed,heading,kind,riding}],dt,time,wanted)
  }
  simulate(heroes:Focus[],dt:number,time:number,wanted=0) {
    if(!heroes.length)return
    if(this.density||this.transitOnly){
      this.trams.simulate(heroes,this.cars,dt,this.buses.bodies)
      this.buses.simulate(heroes,this.cars,this.trams.cars,dt,time)
    }
    this.respawn-=dt
    if(this.respawn<=0||heroes.some(p=>!this.observed(p))) {
      this.respawn=refresh
      this.replenish(heroes,wanted)
    }
    if(!this.cars.length||dt<=0)return
    // У таймера на 20 Гц типичный такт — 50–52 мс. Из-за лишней
    // миллисекунды не строим заново весь индекс столкновений. Длинные
    // задержки по-прежнему дробим, каждый сдвиг ограничен MAX_STEP.
    const n=dt<=.055?1:Math.min(3,Math.ceil(dt/.05))
    const patrol=wanted||Number(heroes.some(h=>h.wanted))
    for(let k=0;k<n;k++)this.step(heroes,dt/n,time+k*dt/n,patrol)
  }
}
