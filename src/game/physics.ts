import { shapes, type CarKind } from '../models/cars/spec.ts'
import { area, clamp, ease, inside, mix, along, type Ring, type Vec } from '../math.ts'

export type Vehicle = Vec & {y:number;heading:number;kind:CarKind;color:number;dents?:number;damage?:number}
export type Control = { steer:number;gas:number;handbrake:boolean;boost:boolean }
export const idle:Control={steer:0,gas:0,handbrake:false,boost:false}
export const power:Record<CarKind,[number,number,number]>={
  sedan:[8.55,59,1],classic:[5.5,43,1.04],hatch:[6.75,47,1.13],
  suv:[7.2,50,.92],van:[4.55,37,.79],taxi:[7.1,50,.99],bus:[3.35,29,.54],police:[8.1,57,1.05],
  wagon:[5.15,41,1.02],compact:[4.95,39,1.23],delivery:[3.92,35,.76],
  executive:[8.7,62,.94],trail:[5.8,43,1.07],bike:[11.7,61,1.26]
}

// Игровые массы в кг. Момент инерции прямоугольника относительно центра кузова.
export const carMass:Record<CarKind,number>={
  sedan:1480,classic:1040,hatch:1080,suv:2180,van:2520,taxi:1560,bus:10500,police:1260,
  wagon:1170,compact:760,delivery:2350,executive:1950,trail:1330,bike:282
}
function inverseInertia(kind:CarKind){
  const {body,length}=shapes[kind]
  return 12/(carMass[kind]*(body*body+length*length))
}

export class Motion {
  kind:CarKind='sedan'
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
  private steeringYaw=0
  private skid=0
  pitch=0
  roll=0
  lastImpact=0
  contact={x:0,z:0,nx:0,nz:0}
  brake=false
  drift=false
  boosting=false
  boost=1
  rpm=850
  gear=1
  throttle=0
  steps=0
  snap(p:Vec & {heading:number;y?:number;kind?:CarKind}) {
    this.x=p.x;this.z=p.z;this.y=p.y??.09;this.heading=p.heading
    if(p.kind)this.kind=p.kind
    this.stop()
  }
  stop(){
    this.vx=this.vz=this.speed=this.steer=this.slip=this.yaw=this.roll=this.pitch=0
    this.lastImpact=this.throttle=this.steeringYaw=this.skid=0
    this.brake=this.drift=this.boosting=false
    this.rpm=850
    this.gear=1
  }
  drive(input:Control,kind:CarKind,dt:number,offRoad:boolean,wet:number,incline=0) {
    this.kind=kind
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
    // Удар поворачивает кузов независимо от руля и направления инерции.
    const spin=this.yaw-this.steeringYaw
    this.steeringYaw=mix(this.steeringYaw,desired,ease(drift?5.8:11.2,dt))
    this.yaw=this.steeringYaw+spin*Math.exp(-4.2*dt)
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
    this.skid=Math.max(0,this.skid-dt)
    // После бокового толчка шины набирают сцепление постепенно.
    const grip=drift?1.22:mix(13.6,1.58,Math.min(1,this.skid*6))*traction
    const side=lateral*Math.exp(-dt*grip)
    // На ручнике траектория сохраняет инерцию, кузов доворачивается независимо.
    const blend=drift?.18:.61
    const newAngle=this.heading-(this.yaw-this.steeringYaw*blend)*dt
    this.vx=Math.sin(newAngle)*speed+Math.cos(newAngle)*side
    this.vz=-Math.cos(newAngle)*speed+Math.sin(newAngle)*side
    this.x+=this.vx*dt
    this.z+=this.vz*dt
    this.speed=speed; this.slip=side
    this.drift=drift || Math.abs(side)>3.3
    const bank=kind==='bike'?clamp(-Math.atan(this.steeringYaw*speed/13),-.55,.55):clamp(-this.yaw*speed*.0037,-.071,.071)
    this.roll=mix(this.roll,bank,ease(kind==='bike'?6.8:9,dt))
    this.pitch=mix(this.pitch,clamp((df-Math.sign(speed)*slow)*.0035,-.05,.043),ease(6,dt))
    const normalized=Math.abs(speed)*59/maxSpeed
    const gear=speed<-.25?-1:normalized<11?1:normalized<20?2:normalized<31?3:normalized<44?4:5
    this.gear=gear
    const ratio=normalized/([-1,11,20,31,44,59][Math.max(gear,1)])
    const target=Math.min(7250,850+ratio*5210+this.throttle*650+(drift?1400:0))
    this.rpm=mix(this.rpm,target,ease(13,dt))
  }
  walk(input:Control,heading:number,dt:number) {
    this.yaw=this.steeringYaw=0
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

  afterImpact(speed:number,dx:number,dz:number,nx:number,nz:number) {
    const s=Math.sin(this.heading),c=Math.cos(this.heading)
    this.speed=s*this.vx-c*this.vz
    this.slip=c*this.vx+s*this.vz
    this.skid=Math.max(this.skid,clamp((speed-2)*.048,0,.62))
    if(speed>.2&&speed>this.lastImpact){
      this.lastImpact=speed
      this.contact.x=dx*c+dz*s;this.contact.z=dz*c-dx*s
      this.contact.nx=nx*c+nz*s;this.contact.nz=nz*c-nx*s
    }
  }

  // Нормаль направлена от второго тела к этому. Для стены и вагона
  // обратная масса равна нулю, но у вагона есть собственная скорость.
  impact(nx:number,nz:number,x:number,z:number,b?:Motion,wallX=0,wallZ=0) {
    const ax=x-this.x,az=z-this.z,bx=b?x-b.x:0,bz=b?z-b.z:0
    const an=ax*nz-az*nx,bn=bx*nz-bz*nx
    const vx=this.vx-(b?.vx??wallX),vz=this.vz-(b?.vz??wallZ)
    const closing=-(vx*nx+vz*nz+this.yaw*an-(b?.yaw??0)*bn)
    if(closing<=1e-6)return 0
    const ma=1/carMass[this.kind],mb=b?1/carMass[b.kind]:0
    const ia=inverseInertia(this.kind),ib=b?inverseInertia(b.kind):0
    const restitution=(b ? .15 : .21)*clamp((closing-1)/5,0,1)
    let normal=closing*(1+restitution)/(ma+mb+an*an*ia+bn*bn*ib)
    // Трение ограничено нормальным импульсом. При скользящем касании
    // большая часть скорости вдоль препятствия остаётся у машины.
    const at=ax*nx+az*nz,bt=bx*nx+bz*nz
    const slip=vz*nx-vx*nz+this.yaw*at-(b?.yaw??0)*bt+normal*(an*at*ia+bn*bt*ib)
    const limit=normal*(b ? .16 : .11)
    const tangent=clamp(-slip/(ma+mb+at*at*ia+bt*bt*ib),-limit,limit)
    const turnA=clamp(this.yaw+(normal*an+tangent*at)*ia,-3.6,3.6)-this.yaw
    const turnB=b?clamp(b.yaw-(normal*bn+tangent*bt)*ib,-3.6,3.6)-b.yaw:0
    // Ограничитель вращения не должен оставлять точку контакта внутри стены.
    normal=Math.max(normal,(closing*(1+restitution)-turnA*an+turnB*bn)/(ma+mb))
    const ix=normal*nx-tangent*nz,iz=normal*nz+tangent*nx
    this.vx+=ix*ma;this.vz+=iz*ma;this.yaw+=turnA
    this.afterImpact(closing,ax,az,nx,nz)
    if(b){
      b.vx-=ix*mb;b.vz-=iz*mb;b.yaw+=turnB
      b.afterImpact(closing,bx,bz,-nx,-nz)
    }
    return closing
  }

  push(nx:number,nz:number,overlap:number,otherX=0,otherZ=0,x=this.x,z=this.z) {
    this.impact(nx,nz,x,z,undefined,otherX,otherZ)
    this.x+=nx*overlap
    this.z+=nz*overlap
  }
}

type Surface={push(nx:number,nz:number,depth:number,vx:number,vz:number,x:number,z:number):void}

// Круги одного борта могут одновременно коснуться одной стены. Берём
// самую глубокую точку, при ровном касании — середину участка контакта.
export class SurfaceContacts {
  private hits:{nx:number;nz:number;depth:number;vx:number;vz:number;x:number;z:number;count:number}[]=[]
  push(nx:number,nz:number,depth:number,vx:number,vz:number,x:number,z:number){
    for(const hit of this.hits){
      if(hit.nx*nx+hit.nz*nz<.995||vx!==hit.vx||vz!==hit.vz)continue
      if(depth>hit.depth+.012){
        hit.nx=nx;hit.nz=nz;hit.x=x;hit.z=z;hit.count=1
      }else if(depth>=hit.depth-.012){
        hit.count++
        hit.x+=(x-hit.x)/hit.count;hit.z+=(z-hit.z)/hit.count
      }
      hit.depth=Math.max(hit.depth,depth)
      return
    }
    this.hits.push({nx,nz,depth,vx,vz,x,z,count:1})
  }
  resolve(p:Motion){
    const x=p.x,z=p.z
    for(const h of this.hits){
      const dx=p.x-x,dz=p.z-z
      const depth=h.depth-Math.max(0,dx*h.nx+dz*h.nz)
      if(depth>0)p.push(h.nx,h.nz,depth,h.vx,h.vz,h.x+dx,h.z+dz)
    }
    this.hits.length=0
  }
}

export function collidePolygon(p:Surface,x:number,z:number,r:number,outer:Ring,holes?:Ring[]) {
  let best=Infinity,dx=0,dz=0,ex=0,ez=0,boundary=outer
  for(let k=-1;k<(holes?.length??0);k++){
    const ring=k<0?outer:holes![k]
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const ax=ring[j],az=ring[j+1],vx=ring[i]-ax,vz=ring[i+1]-az
      const t=along(x,z,ax,az,vx,vz)
      const tx=x-ax-t*vx,tz=z-az-t*vz,d2=tx*tx+tz*tz
      if(d2<best && (vx||vz)) {best=d2;dx=tx;dz=tz;ex=vx;ez=vz;boundary=ring}
    }
  }
  const inBody=inside(x,z,outer)&&!holes?.some(p=>inside(x,z,p))
  if(!inBody && best>=r*r)return
  const d=Math.sqrt(best)
  if(!Number.isFinite(d))return
  const sign=inBody?-1:1
  let nx:number,nz:number
  if(d<1e-5){
    const side=(area(boundary)<0?-1:1)*(boundary===outer?1:-1)/Math.hypot(ex,ez)
    nx=ez*side;nz=-ex*side
  }else{nx=sign*dx/d;nz=sign*dz/d}
  p.push(nx,nz,r-sign*d,0,0,x-r*nx,z-r*nz)
}

export function collideBox(p:Surface,x:number,z:number,r:number,b:Vec & {w:number;d:number;heading:number},vx=0,vz=0) {
  const dx=x-b.x,dz=z-b.z
  const hw=b.w*.5,hd=b.d*.5
  if(dx*dx+dz*dz>(r+hw+hd)**2)return false
  const cs=Math.cos(b.heading),sn=Math.sin(b.heading)
  const u=cs*dx+sn*dz,v=cs*dz-sn*dx
  const sx=u-clamp(u,-hw,hw),sz=v-clamp(v,-hd,hd),d2=sx*sx+sz*sz
  if(d2>=r*r)return false
  const d=Math.sqrt(d2)
  let nx:number,nz:number,depth:number
  if(d<.00001) {
    const a=hw-Math.abs(u),c=hd-Math.abs(v)
    const k=a<c?Math.sign(u)||1:0,l=a<c?0:Math.sign(v)||1
    nx=cs*k-sn*l;nz=sn*k+cs*l;depth=r+Math.min(a,c)
  } else {
    nx=(cs*sx-sn*sz)/d;nz=(sn*sx+cs*sz)/d;depth=r-d
  }
  p.push(nx,nz,depth,vx,vz,x-r*nx,z-r*nz)
  return true
}
