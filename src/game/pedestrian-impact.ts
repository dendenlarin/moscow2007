import {angleDiff,clamp} from '../math.ts'
import {CAR_SIZE} from '../models/cars/spec.ts'
import type {Vehicle} from './physics.ts'
import type {Driver} from './traffic.ts'

type Body=Omit<Vehicle,'color'>
export type ImpactCar=Body & {vx:number;vz:number}
export type ImpactDriver=Body & Pick<Driver,'active'|'speed'|'stop'>

const radius=.29,gravity=9.81
const slideTime=.28,restTime=.45,riseTime=1.29,stepTime=.46
const smooth=(t:number)=>t*t*(3-2*t)

export function movingCar(car:ImpactCar|ImpactDriver){
  return 'vx' in car?car.vx*car.vx+car.vz*car.vz>=.45**2:
    car.active&&car.stop<=0&&Math.abs(car.speed)>=.45
}

/** Координаты кузова на конец кадра. Обратный ход и снос задаёт вектор
 * скорости машины, а скорость сближения учитывает и шаг прохожего. */
export function pedestrianImpact(x:number,z:number,y:number,wx:number,wz:number,
  car:ImpactCar|ImpactDriver,dt:number){
  if(dt<=0||Math.abs(y-car.y)>.78)return
  const dx=x-car.x,dz=z-car.z
  // Даже у автобуса полудиагональ меньше 6 м. Кадр игры ограничен 84 мс.
  if(Math.abs(dx)>13||Math.abs(dz)>13||!movingCar(car))return
  const c=Math.cos(car.heading),s=Math.sin(car.heading)
  const vx='vx' in car?car.vx:s*car.speed,vz='vz' in car?car.vz:-c*car.speed
  const size=CAR_SIZE[car.kind],w=size.width*.44,d=size.length*.485
  const du=(vx-wx)*c+(vz-wz)*s,dv=(vz-wz)*c-(vx-wx)*s
  const u=dx*c+dz*s+du*dt,v=dz*c-dx*s+dv*dt

  // Центр прохожего движется из (u,v) по лучу (-du,-dv) в системе машины.
  // Сначала грани, затем точное касание круглого угла. Так быстрый бампер
  // не пропустит человека между кадрами и не зацепит пустой угол рамки.
  let t=Math.max(0,du?(u-Math.sign(du)*(w+radius))/du:0,
    dv?(v-Math.sign(dv)*(d+radius))/dv:0)
  if(t>dt)return
  const a=u-du*t,b=v-dv*t
  let nx=a-clamp(a,-w,w),nz=b-clamp(b,-d,d)
  if(Math.abs(nx)>radius+1e-6||Math.abs(nz)>radius+1e-6)return
  const gap=nx*nx+nz*nz-radius*radius
  // Учитываем только вход в контакт. Внутри кузова новый импульс не возникает.
  if(gap< -1e-6)return
  if(gap>1e-6){
    const dot=nx*du+nz*dv,speed2=du*du+dv*dv
    const root=dot*dot-gap*speed2
    if(dot<=0||root<0)return
    const extra=gap/(dot+Math.sqrt(root))
    t+=extra
    if(t>dt)return
    nx-=du*extra
    nz-=dv*extra
  }
  const normalX=(c*nx-s*nz)/radius,normalZ=(s*nx+c*nz)/radius
  const toward=vx*normalX+vz*normalZ
  const closing=toward-wx*normalX-wz*normalZ
  if(toward<.28||closing<.25)return

  // Касательный перенос ограничен, чтобы скользящее касание даже на
  // большой скорости не превратилось в сильный лобовой удар.
  const along=clamp((vx*normalZ-vz*normalX)*.22,-.6*closing,.6*closing)
  const fx=normalX*closing+normalZ*along,fz=normalZ*closing-normalX*along
  const length=Math.hypot(fx,fz),age=dt-t
  return new PedestrianImpact(x-wx*age,z-wz*age,fx/length,fz/length,closing,age)
}

/** Только на время реакции. Полёт и торможение заданы временем, от FPS
 * не зависят. После подъёма догоняем движущуюся точку прежней прогулки. */
export class PedestrianImpact {
  x:number
  z:number
  height=0
  rotation=0
  speed=0
  stride=0
  fall=0
  rise=0
  step=0
  returning=false
  blend=0
  readonly flight:number
  private readonly pushSpeed:number
  private readonly startX:number
  private readonly startZ:number
  private readonly turn:number
  private from?:number
  private age:number
  private travel=Infinity

  constructor(x:number,z:number,readonly dx:number,readonly dz:number,closing:number,elapsed:number){
    this.x=this.startX=x
    this.z=this.startZ=z
    this.turn=Math.atan2(dx,dz) // Лицо модели смотрит в −Z, падение на спину вдоль +Z.
    this.flight=closing<3.4?0:2*Math.min(4.85,1.52+.16*closing)/gravity
    this.pushSpeed=this.flight?Math.min(8.4,1.3+.5*closing):(.34+.16*closing)/stepTime
    this.age=elapsed
  }

  // Проверка только в момент удара. Оставляем место для корпуса на земле
  // и не переносим точку приземления внутрь здания или за кромку набережной.
  limitTravel(world:{blocked(x:number,z:number,padding:number):boolean}){
    const range=this.pushSpeed*(this.flight?this.flight+slideTime*.5:1)
    const clearance=this.flight?1.27:.32
    for(let d=.28;d<range+clearance+.28;d+=.28){
      if(world.blocked(this.startX+this.dx*d,this.startZ+this.dz*d,.23)){
        this.travel=Math.max(0,d-clearance-.28)
        break
      }
    }
  }

  advance(dt:number,x:number,z:number,rotation:number){
    this.age+=dt
    const t=this.age
    this.from??=rotation
    const end=this.flight?this.flight+restTime+riseTime:stepTime
    if(t<=end){
      const progress=Math.min(1,t/(this.flight||end))
      let distance:number
      if(this.flight){
        this.fall=progress
        this.height=.5*gravity*this.flight**2*progress*(1-progress)
        this.rise=clamp((t-this.flight-restTime)/riseTime,0,1)
        // В воздухе скорость постоянная. За 0,28 с на земле гасим её до нуля.
        const slide=clamp((t-this.flight)/slideTime,0,1)
        distance=this.pushSpeed*(progress*this.flight+slideTime*slide*(1-.5*slide))
      }else{
        this.step=progress
        distance=this.pushSpeed*stepTime*smooth(progress)
      }
      distance=Math.min(distance,this.travel)
      this.x=this.startX+this.dx*distance
      this.z=this.startZ+this.dz*distance
      const turn=angleDiff(this.from,this.turn)
      this.rotation=this.from+turn*smooth(Math.min(1,t/.27))*(this.flight?1:.32)
      return true
    }

    this.returning=true
    this.height=this.step=0
    const dx=x-this.x,dz=z-this.z,d=Math.hypot(dx,dz)
    if(!this.blend){
      const pace=this.flight?3.5:2.55
      const move=Math.min(d,pace*dt*Math.min(1,(t-end)*4))
      if(d>0){
        this.x+=dx*move/d
        this.z+=dz*move/d
        this.stride+=move*3.65
        const turn=angleDiff(this.rotation,Math.atan2(-dx,-dz))
        this.rotation+=clamp(turn,-dt*8,dt*8)
      }
      if(dt>0)this.speed=move/dt
      if(move<d)return true
    }
    this.x=x
    this.z=z
    const fade=Math.min(1,dt/.42)
    this.rotation+=angleDiff(this.rotation,rotation)*Math.min(1,fade/(1-this.blend))
    this.blend=Math.min(1,this.blend+fade)
    this.stride+=this.speed*dt*3.65
    return this.blend<1
  }
}
