import {clamp,dist2,type Vec} from '../math.ts'
import {shapes} from '../models/cars/spec.ts'
import {ground} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import {addDent} from './car-damage.ts'
import {carMass,Motion,type Vehicle} from './physics.ts'
import type {Driver} from './traffic.ts'

// Состояние нужно только задетым машинам. speed водителя остаётся
// неотрицательной скоростью вдоль кузова, вектор отката храним отдельно.
const sliding=new WeakMap<Vehicle,Motion>()
const returning=new WeakSet<Driver>()

export function clearContact(car:Vehicle|Driver){
  sliding.delete(car)
  if('active' in car)returning.delete(car)
}

export function contactMotion(car:Vehicle){
  const m=sliding.get(car)
  if(!m)return
  // Внешний перенос или сетевой снимок заменяет локальное положение.
  if(m.x!==car.x||m.z!==car.z||m.y!==car.y||m.heading!==car.heading||m.kind!==car.kind){
    clearContact(car)
    return
  }
  return m
}

export function writeContactPose(car:Vehicle|Driver,m:Motion){
  car.x=m.x;car.z=m.z;car.heading=m.heading
  const s=Math.sin(m.heading),c=Math.cos(m.heading)
  m.speed=m.vx*s-m.vz*c;m.slip=m.vx*c+m.vz*s
  if('active' in car)car.speed=Math.max(0,m.speed)
}

/** Нормаль по четырём осям кузовов. На плоскости посередине
 * перекрытия отсекаем лишнюю часть обоих бамперов и бортов.
 * Один импульс в середине общего отрезка даёт плечо для каждого кузова. */
export function collideCar(a:Motion,car:Vehicle|Driver|Motion){
  if('active' in car&&!car.active)return 0
  const sa=shapes[a.kind],sb=shapes[car.kind]
  const aw=sa.body*.5,al=sa.length*.5,bw=sb.body*.5,bl=sb.length*.5
  if(dist2(a,car)>(al+bl+.5)**2)return 0
  const dx=a.x-car.x,dz=a.z-car.z
  const ac=Math.cos(a.heading),as=Math.sin(a.heading),bc=Math.cos(car.heading),bs=Math.sin(car.heading)
  const cos=Math.abs(ac*bc+as*bs),sin=Math.abs(ac*bs-as*bc)
  const u=dx*ac+dz*as,v=dz*ac-dx*as,s=dx*bc+dz*bs,t=dz*bc-dx*bs
  const ax=aw+bw*cos+bl*sin-Math.abs(u),az=al+bl*cos+bw*sin-Math.abs(v)
  const bx=bw+aw*cos+al*sin-Math.abs(s),bz=bl+al*cos+aw*sin-Math.abs(t)
  const depth=Math.min(ax,az,bx,bz)
  if(depth<=0||Math.abs(a.y+ground(a.x,a.z)-car.y-ground(car.x,car.z))>2.1)return 0
  let nx:number,nz:number
  if(depth===ax){nx=ac;nz=as}
  else if(depth===az){nx=-as;nz=ac}
  else if(depth===bx){nx=bc;nz=bs}
  else {nx=-bs;nz=bc}
  if(nx*dx+nz*dz<0){nx=-nx;nz=-nz}

  const reach=aw*Math.abs(nx*ac+nz*as)+al*Math.abs(nz*ac-nx*as)
  const px=a.x+nx*(depth*.5-reach),pz=a.z+nz*(depth*.5-reach)
  let lo=-Infinity,hi=Infinity
  // Координата на оси кузова вдоль линии (px,pz) + q*(-nz,nx).
  function clip(origin:number,slope:number,half:number){
    if(Math.abs(slope)<1e-7)return
    const center=-origin/slope,radius=half/Math.abs(slope)
    lo=Math.max(lo,center-radius);hi=Math.min(hi,center+radius)
  }
  clip((px-a.x)*ac+(pz-a.z)*as,nx*as-nz*ac,aw)
  clip((pz-a.z)*ac-(px-a.x)*as,nx*ac+nz*as,al)
  clip((px-car.x)*bc+(pz-car.z)*bs,nx*bs-nz*bc,bw)
  clip((pz-car.z)*bc-(px-car.x)*bs,nx*bc+nz*bs,bl)
  const q=(lo+hi)*.5
  let b=car instanceof Motion?car:contactMotion(car)
  if(!b&&!(car instanceof Motion)){
    b=new Motion()
    b.snap(car)
    if('active' in car){
      b.vx=Math.sin(car.heading)*car.speed
      b.vz=-Math.cos(car.heading)*car.speed
    }
  }
  if(!b)return 0
  const hit=a.impact(nx,nz,px-nz*q,pz+nx*q,b)
  // Устранение пересечения не меняет скорости и не считается новым ударом.
  const correction=Math.min(.55,depth+.00001)
  const da=correction*carMass[car.kind]/(carMass[a.kind]+carMass[car.kind])
  a.x+=nx*da;a.z+=nz*da
  b.x-=nx*(correction-da);b.z-=nz*(correction-da)
  if(car instanceof Motion)return hit
  if(hit>0)sliding.set(car,b)
  if(hit>3){
    const x=px-nz*q-car.x,z=pz+nx*q-car.z
    car.dents=addDent(car.dents??0,car.kind,hit,x*bc+z*bs,z*bc-x*bs,-nx*bc-nz*bs,-nz*bc+nx*bs)
    car.damage=Math.min(100,(car.damage??0)+Math.min(32,(hit-2)*1.12))
  }
  if('active' in car){
    returning.add(car)
    if(hit>1.5){
      car.stop=Math.max(car.stop,.55)
      car.brake=true
    }
  }
  writeContactPose(car,b)
  return hit
}

// Короткий накат с торможением. У стоящей машины затянут ручник.
function coast(m:Motion,dt:number,parked:boolean){
  m.lastImpact=0
  const speed=Math.hypot(m.vx,m.vz)
  // При поперечном скольжении заблокированные колёса не останавливают
  // кузов так резко, как при движении вдоль шин с затянутым ручником.
  const side=Math.min(1,Math.abs(m.slip)/Math.max(speed,2))
  const drag=(parked?1.35:.9)*(1-.48*side)
  const brake=(parked?3.2:2.4)*(1-.34*side)
  const next=Math.max(0,speed*Math.exp(-drag*dt)-brake*dt)
  const scale=speed>0?next/speed:0
  m.x+=m.vx*dt*(1+scale)*.5;m.z+=m.vz*dt*(1+scale)*.5
  m.vx*=scale;m.vz*=scale
  const decay=Math.exp(-4.2*dt)
  m.heading+=m.yaw*(1-decay)/4.2
  m.yaw*=decay
  return next<.04&&Math.abs(m.yaw)<.015
}

/** Пока летит подтверждение комнаты, задетая машина катится с тем
 * же замедлением. После подтверждения направление задаёт общий снимок. */
export function predictDriverContact(car:Driver,dt:number){
  const m=contactMotion(car)
  if(!m)return false
  coast(m,dt,false)
  writeContactPose(car,m)
  return true
}

export function followDriverContact(car:Driver,vx:number,vz:number,yaw:number){
  let m=sliding.get(car)
  if(!m){m=new Motion();sliding.set(car,m)}
  m.snap(car)
  m.vx=vx;m.vz=vz;m.yaw=yaw
  writeContactPose(car,m)
}

export function stepParkedContact(car:Vehicle,dt:number){
  const m=contactMotion(car)
  if(!m)return
  if(coast(m,dt,true))sliding.delete(car)
  writeContactPose(car,m)
}

/** Один раз на шаг Traffic.simulate, до проверки car.stop. При true
 * весь ход уже выполнен, обычное следование полосе пропускается. */
export function stepDriverContact(car:Driver,dt:number,g:Roads){
  const m=contactMotion(car)
  if(!m)return false
  const stopped=coast(m,dt,false)
  writeContactPose(car,m)
  car.stop=Math.max(0,car.stop-dt)
  car.brake=true
  const h=g.heading(car.edge,g.b[car.edge]===car.from)
  const along=(car.x-g.x[car.from])*Math.sin(h)-(car.z-g.z[car.from])*Math.cos(h)
  car.done=clamp(along,0,g.len[car.edge])
  m.y=car.y=g.levelAt(car.edge,car.x,car.z)+.089
  if(stopped||car.stop<=0&&car.speed>0&&Math.abs(m.slip)<.32&&Math.abs(m.yaw)<.3)sliding.delete(car)
  return true
}

// Обычный коэффициент притягивает к маршруту за несколько кадров.
// После толчка ограничиваем поправку пройденным за шаг расстоянием.
export function laneBlend(car:Driver,target:Vec,alpha:number,dt:number){
  if(!returning.has(car))return alpha
  const travel=car.speed*dt
  const dx=target.x-car.x-Math.sin(car.heading)*travel
  const dz=target.z-car.z+Math.cos(car.heading)*travel
  const gap=Math.hypot(dx,dz)
  if(gap<.08){returning.delete(car);return alpha}
  return Math.min(alpha,.62*travel/gap)
}
