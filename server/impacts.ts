import {angleDiff,clamp,dist2} from '../src/math.ts'
import {collideCar,contactMotion,writeContactPose} from '../src/game/car-contact.ts'
import {Motion} from '../src/game/physics.ts'
import type {Driver} from '../src/game/traffic.ts'
import {bitAway,bitFoot,netKinds,type Bump,type Impact,type Pose,type TrafficFrame} from '../src/net/protocol.ts'

export function trafficFrame(c:Driver):TrafficFrame{
  const result:TrafficFrame=[c.id,Math.round(c.x*20),Math.round(c.z*20),Math.round(c.y*100),Math.round(c.heading*1000),
    Math.round(c.speed*20),netKinds.indexOf(c.kind),c.color,Number(c.brake)]
  const m=contactMotion(c)
  if(m)result.push(Math.round(m.vx*20),Math.round(m.vz*20),Math.round(m.yaw*1000))
  return result
}

function body(p:Pose){
  const m=new Motion()
  m.snap({x:p.x,z:p.z,y:p.y,heading:p.h,kind:p.k})
  m.vx=p.vx;m.vz=p.vz
  return m
}

// Клиент сообщает, как подъехал, но не задаёт положение или скорость
// чужой машины. Импульс и точку контакта заново вычисляет комната.
export function hitTraffic(p:Pose,c:Driver,msg:Bump,ageMs:number){
  if(p.f&(bitAway|bitFoot)||ageMs<0||ageMs>450||!c.active||c.id!==msg.id)return false
  const {dx,dz,h,vx,vz,yaw}=msg
  if(![dx,dz,h,vx,vz,yaw].every(Number.isFinite)||Math.hypot(dx,dz)>12||
      Math.abs(h)>7||Math.abs(yaw)>3.7||Math.abs(angleDiff(p.h,h))>.65||
      Math.hypot(vx,vz)>86||Math.hypot(vx-p.vx,vz-p.vz)>5+ageMs*.021)return false
  const m=body(p)
  m.x=c.x+dx;m.z=c.z+dz
  const uncertainty=1.6+Math.min(3.2,c.speed*.16)+Math.hypot(vx,vz)*clamp(ageMs*.001+.036,.055,.18)
  if(dist2(p,m)>uncertainty**2||dist2(p,c)>16**2)return false
  m.heading=h;m.vx=vx;m.vz=vz;m.yaw=yaw
  return collideCar(m,c)>.2
}

// Зацепленная машина может передать толчок следующей машине в очереди.
// Обычно задетых нет, тогда парный обход не выполняется.
export function chainContacts(cars:Driver[]){
  for(let i=0;i<cars.length;i++){
    const c=cars[i]
    if(!c.active)continue
    const m=contactMotion(c)
    if(!m)continue
    for(let j=0;j<cars.length;j++){
      const other=cars[j]
      if(i===j||!other.active||dist2(m,other)>12**2||j<i&&contactMotion(other))continue
      collideCar(m,other)
    }
    writeContactPose(c,m)
  }
}

function impulse(p:Pose,m:Motion):Impact{
  return {type:'impact',k:p.k,x:p.x,z:p.z,dx:m.x-p.x,dz:m.z-p.z,
    dvx:m.vx-p.vx,dvz:m.vz-p.vz,yaw:m.yaw,speed:m.lastImpact,contact:m.contact}
}

/** Один расчёт на два автомобиля. Полный снимок позы от сервера
 * вернул бы обоих туда, где они находились полкруга сети назад. */
export function hitPair(a:Pose,b:Pose):[Impact,Impact]|undefined{
  if((a.f|b.f)&(bitAway|bitFoot)||dist2(a,b)>13**2)return
  const ma=body(a),mb=body(b)
  if(collideCar(ma,mb)<.15)return
  return [impulse(a,ma),impulse(b,mb)]
}
