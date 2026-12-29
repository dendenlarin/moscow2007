import type { CarKind } from '../models/cars.ts'
import { clamp, ease, inside, mix, along, type Ring, type Vec } from '../math.ts'

export type Vehicle = Vec & {y:number;heading:number;kind:CarKind;color:number}
export type Control = { steer:number;gas:number;handbrake:boolean;boost:boolean }
export const idle:Control={steer:0,gas:0,handbrake:false,boost:false}
export const power:Record<CarKind,[number,number,number]>={
  sedan:[8.55,59,1],classic:[5.5,43,1.04],hatch:[6.75,47,1.13],
  suv:[7.2,50,.92],van:[4.55,37,.79],taxi:[7.1,50,.99],bus:[3.35,29,.54],police:[8.1,57,1.05]
}

export class Motion {
  x=0
  z=0
  y=.09
  heading=0
  vx=0
  vz=0
  steer=0
  speed=0
  slip=0
  yaw=0
  pitch=0
  roll=0
  lastImpact=0
  brake=false
  drift=false
  boosting=false
  boost=1
  rpm=850
  gear=1
  throttle=0
  steps=0
  snap(p:Vec & {heading:number;y?:number}) {
    this.x=p.x;this.z=p.z;this.y=p.y??.09;this.heading=p.heading
    this.stop()
  }
  stop(){
    this.vx=this.vz=this.speed=this.steer=this.slip=this.yaw=this.roll=this.pitch=0
    this.lastImpact=this.throttle=0
    this.brake=this.drift=this.boosting=false
    this.rpm=850
    this.gear=1
  }
  drive(input:Control,kind:CarKind,dt:number,offRoad:boolean,wet:number,incline=0) {
    const [acceleration,maxSpeed,handling]=power[kind]
    const sin=Math.sin(this.heading),cos=Math.cos(this.heading)
    const forward=this.vx*sin-this.vz*cos
    const lateral=this.vx*cos+this.vz*sin
    const v=Math.abs(forward)
    const brake=forward*input.gas<-.25
    const drift=input.handbrake && v>4
    this.boosting=input.boost && this.boost>.003 && input.gas>0 && !input.handbrake && !brake
    this.boost=clamp(this.boost+dt*(this.boosting?-.32:input.boost?0:.061),0,1)
    this.brake=brake || input.handbrake
    this.throttle=mix(this.throttle,Math.abs(input.gas),ease(14,dt))
    this.steer=mix(this.steer,input.steer,ease(input.steer===0?13.5:8.7,dt))
    const turn=(2.18/(1+(v/18.5)**1.65)+.18)*handling
    const desired=turn*this.steer*Math.tanh(forward/7)*(drift?1.57:1)
    this.yaw=mix(this.yaw,desired,ease(drift?5.8:11.2,dt))
    this.heading+=this.yaw*dt

    const traction=(1-wet*.16)*(offRoad?.76:1)
    const engine=acceleration*(1-.38*Math.min(1,v/maxSpeed))
    let df=brake?16.2*traction*input.gas:input.gas*(input.gas<0?5.55:engine)*traction
    if(this.boosting) df+=7.8
    // Сила тяжести вдоль полотна, удержание на месте при отпущенной педали.
    const gravity=9.81*incline/Math.sqrt(1+incline*incline)
    let speed=forward+(df-gravity*(input.gas?1:clamp(v,0,1)))*dt
    if(brake && speed*forward<0)speed=0
    const resistance=(.34+acceleration*.566*(v/maxSpeed)**2+(!input.gas?1.29:0)+(offRoad?1.25+.012*v*v:0))
    const slow=(input.handbrake?9.8:0)+resistance
    speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-dt*slow)
    if(input.gas<0)speed=Math.max(speed,-11.8)
    speed=Math.min(speed,maxSpeed*1.17)
    const grip=drift?1.22:13.6*traction
    const side=lateral*Math.exp(-dt*grip)
    // На ручнике траектория сохраняет инерцию, кузов доворачивается независимо.
    const blend=drift?.18:.61
    const newAngle=this.heading-this.yaw*dt*(1-blend)
    this.vx=Math.sin(newAngle)*speed+Math.cos(newAngle)*side
    this.vz=-Math.cos(newAngle)*speed+Math.sin(newAngle)*side
    this.x+=this.vx*dt
    this.z+=this.vz*dt
    this.speed=speed; this.slip=side
    this.drift=drift || Math.abs(side)>3.3
    this.roll=mix(this.roll,clamp(-this.yaw*speed*.0037,-.071,.071),ease(9,dt))
    this.pitch=mix(this.pitch,clamp((df-Math.sign(speed)*slow)*.0035,-.05,.043),ease(6,dt))
    const normalized=Math.abs(speed)*59/maxSpeed
    const gear=speed<-.25?-1:normalized<11?1:normalized<20?2:normalized<31?3:normalized<44?4:5
    this.gear=gear
    const ratio=normalized/([-1,11,20,31,44,59][Math.max(gear,1)])
    const target=Math.min(7250,850+ratio*5210+this.throttle*650+(drift?1400:0))
    this.rpm=mix(this.rpm,target,ease(13,dt))
  }
  walk(input:Control,heading:number,dt:number) {
    const dir=heading+Math.atan2(input.steer,input.gas)
    const amount=Math.min(1,Math.hypot(input.steer,input.gas))
    const walk=amount*(input.boost?6.8:3.85)
    this.vx=mix(this.vx,Math.sin(dir)*walk,ease(20,dt))
    this.vz=mix(this.vz,-Math.cos(dir)*walk,ease(20,dt))
    if(amount>.05)this.heading+=Math.atan2(Math.sin(dir-this.heading),Math.cos(dir-this.heading))*ease(19,dt)
    this.speed=Math.hypot(this.vx,this.vz)
    this.x+=this.vx*dt;this.z+=this.vz*dt
    this.steps+=this.speed*dt*3.59
  }

  push(nx:number,nz:number,overlap:number,otherX=0,otherZ=0) {
    this.x+=nx*overlap
    this.z+=nz*overlap
    const approach=(this.vx-otherX)*nx+(this.vz-otherZ)*nz
    if(approach>=0)return
    this.vx-=nx*approach*1.21
    this.vz-=nz*approach*1.21
    this.speed=Math.sin(this.heading)*this.vx-Math.cos(this.heading)*this.vz
    this.lastImpact=Math.max(this.lastImpact,-approach)
  }
}

export function collidePolygon(p:Motion,x:number,z:number,r:number,outer:Ring,holes?:Ring[]) {
  let best=Infinity,dx=0,dz=0
  for(let k=-1;k<(holes?.length??0);k++){
    const ring=k<0?outer:holes![k]
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const ax=ring[j],az=ring[j+1],vx=ring[i]-ax,vz=ring[i+1]-az
      const t=along(x,z,ax,az,vx,vz)
      const tx=x-ax-t*vx,tz=z-az-t*vz,d2=tx*tx+tz*tz
      if(d2<best) {best=d2;dx=tx;dz=tz}
    }
  }
  const inBody=inside(x,z,outer)&&!holes?.some(p=>inside(x,z,p))
  if(!inBody && best>=r*r)return
  const d=Math.sqrt(best)
  if(d<1e-5) return
  const sign=inBody?-1:1
  p.push(sign*dx/d,sign*dz/d,r-sign*d)
}

export function collideBox(p:Motion,x:number,z:number,r:number,b:Vec & {w:number;d:number;heading:number},vx=0,vz=0) {
  const dx=x-b.x,dz=z-b.z
  const hw=b.w*.5,hd=b.d*.5
  if(dx*dx+dz*dz>(r+hw+hd)**2)return false
  const cs=Math.cos(b.heading),sn=Math.sin(b.heading)
  const u=cs*dx+sn*dz,v=cs*dz-sn*dx
  const sx=u-clamp(u,-hw,hw),sz=v-clamp(v,-hd,hd),d2=sx*sx+sz*sz
  if(d2>=r*r)return false
  const d=Math.sqrt(d2)
  if(d<.00001) {
    const a=hw-Math.abs(u),c=hd-Math.abs(v)
    const k=a<c?Math.sign(u)||1:0,l=a<c?0:Math.sign(v)||1
    p.push(cs*k-sn*l,sn*k+cs*l,r+Math.min(a,c),vx,vz)
  } else p.push((cs*sx-sn*sz)/d,(sn*sx+cs*sz)/d,r-d,vx,vz)
  return true
}
