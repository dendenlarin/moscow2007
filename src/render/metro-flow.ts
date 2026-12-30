import {angleDiff,clamp,mix} from '../math.ts'
import {metroCars,metroDoors,type Metro,type MetroStation,type MetroTrain} from '../world/metro.ts'
import {metroDwell,metroInterval,type MetroRun} from '../world/metro-time.ts'

type Side=MetroTrain['side']
type Car=ReturnType<MetroTrain['at']>
export type Passenger={
  x:number; z:number; turn:number; step:number; speed:number; seated:number
}
type Visit=(at:Car,p:Passenger,style:number)=>void

// Координаты вагона как у RollingStock. +Z к кабине, +X к обычному острову.
// Один обмен на вагон. Место на ближнем к двери конце длинного дивана.
const doors=[1,3,2,1,2,1,0,2].map(i=>metroDoors[i])
const flank=(i:number)=>Math.abs(doors[i])<4?Math.sign(doors[i]):-Math.sign(doors[i])
const axis=(i:number)=>metroCars[i]+doors[i]
const rightAngle=Math.PI/2
const smooth=(t:number)=>{const a=clamp(t,0,1);return a*a*(3-2*a)}
const turn=(a:number,b:number,t:number)=>a+angleDiff(a,b)*smooth(t)
const variation=(i:number)=>((i*5+3)&7)/7

export function metroSeat(i:number):Passenger{
  return {x:1.035,z:doors[i]+flank(i)*1.52,turn:rightAngle,step:0,speed:0,seated:1}
}

// В дороге сохраняются одежда и место. На следующей станции вышедший
// пассажир идёт вдоль платформы к соседнему вагону следующего состава.
export function metroLook(metro:Metro,s:MetroStation,side:Side,i:number){
  const n=metro.lines[s.line].stations.indexOf(s)
  return (3*(i+side*n)+side)&7
}

const rise=.62,bend=1.02,corner=.58,lane=2.04+corner,wait=1.29
const arc=.5+bend*rightAngle,straight=arc+.72,outer=straight+corner*rightAngle
const pace=(i:number)=>1.7+.14*variation(i)
const delay=(i:number,out:boolean)=>.44*(out?1-variation(i):variation(i))
const onPlatform=(i:number)=>rise+delay(i,true)+outer/pace(i)
const platformSpeed=1.48

// Один и тот же путь в обе стороны. Перед поручнем поворот по дуге,
// у створок прямая по оси проёма. После порога встречные расходятся.
// t отсчитывается от подъёма с дивана или обратно от момента посадки.
function exchange(i:number,face:Side,along:number,out:boolean,t:number):Passenger{
  const p=metroSeat(i),hand=flank(i),v=pace(i)
  const time=t-delay(i,out)
  if(time<=0)return p
  const forward=(hand>0?0:Math.PI)+(out?0:Math.PI)
  if(time<rise){
    p.seated=1-smooth(time/rise)
    p.x=mix(face*.3,p.x,p.seated)
    p.turn=turn(rightAngle,forward,time/rise)
    return p
  }
  const walkTime=time-rise
  const d=out&&walkTime>outer/v?outer+(walkTime-outer/v)*platformSpeed:walkTime*v
  let x=.3,z=hand*(1.52-d),yaw=forward
  const across=-face*rightAngle+(out?0:Math.PI)
  if(d>=straight){
    const a=clamp((d-straight)/corner,0,rightAngle),walk=Math.max(0,d-outer)
    x=2.04+corner*Math.sin(a)
    z=along*(corner*(1-Math.cos(a))+walk)
    yaw=across-face*along*a
    if(!out){
      z=along*Math.min(wait,Math.abs(z))
      yaw=turn(yaw,face*rightAngle-along*face*.32,(walk-.18)/(wait-corner-.18))
    }
  }else if(d>=arc){
    x=1.32+d-arc;z=0;yaw=across
  }else if(d>=.5){
    const a=(d-.5)/bend
    x+=bend*(1-Math.cos(a))
    z=hand*bend*(1-Math.sin(a))
    yaw=forward-face*hand*a
  }
  p.x=x*face;p.z=doors[i]+z;p.turn=yaw;p.seated=0
  p.step=(out?d:-d)*4.06
  p.speed=out&&d>=outer?platformSpeed:v*clamp(Math.min(d,out?1:outer+wait-corner-d)*5,0,1)
  return p
}

// Полоса на 1,15 м от края свободна на обоих островах, в узких
// боковых залах и у колонн. При смене ближайшего рейса продолжаем шаг.
function approach(i:number,face:Side,along:number,remaining:number,speed:number,step=-remaining*4.06):Passenger{
  const back=along>0?0:Math.PI
  return {x:face*lane,z:doors[i]+along*(wait+Math.max(0,remaining)),
    turn:turn(face*rightAngle-along*face*.32,back,remaining/.75),step,
    speed:speed*clamp(remaining*4,0,1),seated:0}
}

/** Только одна видимая сторона станции. На перегонах достаточно metroSeat.
 * Передаём положение вагона вместе с локальной позой, в том числе на уклоне. */
export function metroFlow(metro:Metro,s:MetroStation,run:MetroRun,visit:Visit){
  const {train,arrivalOnly,delta,distance}=run,{side}=train
  const line=metro.lines[s.line].stations,first=(side<0?line[0]:line.at(-1))===s
  const face:Side=(s.id==='tretyakovskaya'||s.id==='kitaygorod')&&side<0?-1:1
  const period=metroInterval(s.line),stop=train.from===s?0:train.tunnel.length
  const open=run.doors===1&&Math.abs(distance-stop)<.001&&(run.boarding||arrivalOnly)
  const before=delta>metroDwell||delta>0&&!open
  const t=metroDwell-(before?Math.max(metroDwell,delta):delta)
  const base=metroLook(metro,s,side,0)
  for(let i=0;i<metroCars.length;i++){
    const car=metroCars[i],end=Math.sign(car)
    const style=(base+3*i)&7,arriving=(style+3)&7
    const platform=(p:Passenger,look:number)=>{
      // У лестницы Тимирязевской проходимая полоса заканчивается раньше края плиты.
      if(Math.abs(car+p.z)<Math.min(76,s.halfLength-.7))visit(train.at(stop+car),p,look)
    }
    if(!first){
      if(before)visit(train.at(distance+car),metroSeat(i),arriving)
      else{
        const p=exchange(i,face,arrivalOnly?end:1,true,t)
        if(!arrivalOnly&&i+1<metroCars.length&&t>onPlatform(i)){
          const d=axis(i+1)-car-wait-p.z
          const next=approach(i+1,face,-1,d,platformSpeed,p.step)
          next.z+=metroCars[i+1]-car
          platform(next,arriving)
        }else platform(p,arriving)
      }
      // На конечной только выходят. Дальний поток предыдущего рейса
      // доходит до торца, даже если на путь уже подали другой поезд.
      if(arrivalOnly){
        platform(exchange(i,face,end,true,t+period),arriving)
        if(before)platform(exchange(i,face,end,true,t+2*period),arriving)
      }
    }
    if(arrivalOnly)continue
    if(t>=metroDwell)visit(train.at(distance+car),metroSeat(i),style)
    else if(!before)platform(exchange(i,face,first?end:-1,false,metroDwell-t),style)
    if(first){
      const until=before?-t:period-t
      for(let j=0;j<2;j++){
        const d=(until+period*j-3.5)*1.26
        platform(approach(i,face,end,d,1.26),style)
      }
    }else if(before&&i===0){
      // К последнему вагону подходят от торца платформы.
      platform(approach(i,face,-1,(-t-4)*platformSpeed,platformSpeed),style)
    }else if(before){
      const prev=i-1
      const walk=(period+t-onPlatform(prev))*platformSpeed
      const d=axis(i)-wait-axis(prev)-corner-walk
      platform(approach(i,face,-1,d,platformSpeed,(outer+walk)*4.06),style)
    }
  }
}
