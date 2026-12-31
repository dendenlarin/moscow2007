import * as T from 'three'
import {ground} from '../world/relief.ts'
import {byGarage} from '../world/rio-deck.ts'
import {grade,crossingPose} from '../world/grade.ts'
import { CAR_SIZE, CAR_LIGHTS, makeCar, type CarKind } from '../models/cars.ts'
import { makePerson, posePerson } from '../models/street.ts'
import {Residents} from './residents.ts'
import type {ImpactCar} from '../game/pedestrian-impact.ts'
import {Trams} from './trams.ts'
import {LineCars} from './line-cars.ts'
import { clamp, dist2, TAU, type Vec } from '../math.ts'
import type { Player } from '../game/player.ts'
import type { Vehicle } from '../game/physics.ts'
import {CarView,carVisibility,detailedNeighbor,ParkedGrades} from './car-view.ts'
import {signalRed,TRAFFIC_VIEW,type Traffic} from '../game/traffic.ts'
import type { Stage } from './stage.ts'
import {lampPower} from '../game/car-damage.ts'
import { CarEffects } from './car-effects.ts'
import { groundY } from './streets.ts'
import type { Online } from '../net/client.ts'
import { bitAway,bitBrake,bitFoot,bitMetro,bitTransit,bitSiren } from '../net/protocol.ts'

function softTexture(shape:'car'|'spot'|'haze'|'skid') {
  const size=128
  const c=document.createElement('canvas')
  c.width=c.height=size
  const g=c.getContext('2d')!
  const pixels=g.createImageData(size,size)
  for(let i=0;i<size*size;i++){
    const dx=Math.abs((i%size+.5)*2/size-1),dz=Math.abs(((i>>7)+.5)*2/size-1)
    let k=Math.min(1,dx*dx+dz*dz)
    if(shape==='car') k=Math.min(1,Math.pow(dx,4)+Math.pow(dz,7))
    let a=(1-k)**(shape==='spot'?4:shape==='haze'?2:2.4)
    if(shape==='skid')a=dx>.91?0:(dx>.52 && dx<.63?.13:.73)
    pixels.data[i*4]=pixels.data[i*4+1]=pixels.data[i*4+2]=255
    pixels.data[i*4+3]=Math.round(255*a)
  }
  g.putImageData(pixels,0,0)
  return new T.CanvasTexture(c)
}

const matrix=new T.Object3D(),color=new T.Color()
class Decals {
  mesh:T.InstancedMesh
  private facing?:T.Camera
  constructor(root:T.Scene,shape:'car'|'spot'|'haze'|'skid',max:number,opacity:number,glow=false,facing?:T.Camera){
    const geometry=new T.PlaneGeometry(1,1)
    this.facing=facing
    if(!facing)geometry.rotateX(-Math.PI/2)
    const material=new T.MeshBasicMaterial({map:softTexture(shape),transparent:true,
      blending:glow?T.AdditiveBlending:T.NormalBlending,opacity,depthWrite:false,toneMapped:false})
    this.mesh=new T.InstancedMesh(geometry,material,max)
    this.mesh.name=shape
    this.mesh.frustumCulled=false
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.count=0
    this.mesh.renderOrder=glow?4:1
    root.add(this.mesh)
  }
  reset() {this.mesh.count=0}
  add(x:number,y:number,z:number,heading:number,sx:number,sz:number,c:number,brightness=1,pitch?:number,roll?:number,level?:number){
    const m=this.mesh
    if(m.count>=m.instanceMatrix.count)return
    matrix.position.set(x,y+(level??ground(x,z)),z)
    if(this.facing){
      matrix.quaternion.copy(this.facing.quaternion)
      matrix.scale.set(sx,sz,1)
    }else{
      const cs=Math.cos(heading),sn=Math.sin(heading)
      matrix.rotation.set(pitch??Math.atan(grade(x,z,sn,-cs,sz)),-heading,
        roll??Math.atan(grade(x,z,cs,sn,sx)),'YXZ')
      matrix.scale.set(sx,1,sz)
    }
    matrix.updateMatrix()
    m.setMatrixAt(m.count,matrix.matrix)
    m.setColorAt(m.count,color.setHex(c).multiplyScalar(brightness))
    m.count++
  }
  draw(){
    const m=this.mesh
    m.visible=m.count>0
    if(!m.visible)return
    m.instanceMatrix.needsUpdate=true
    if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
}

interface Trail extends Vec {y:number;heading:number;len:number;life:number}
export class Actors {
  private stage:Stage
  private playerCar:T.Group|undefined
  private effects=new CarEffects()
  private current=''
  private playerBody=makePerson(0)
  private friends:{car?:T.Group;key?:string;body?:T.Group;step:number;fx?:CarEffects;detailed?:boolean}[]=[]
  private view=new CarView()
  private parkedGrades=new ParkedGrades()
  private autos=new Map<string,T.InstancedMesh>()
  private residents=new Residents()
  private friendCars:ImpactCar[]=[]
  private trams=new Trams()
  private lineCars:LineCars
  private shadows:Decals
  private halo:Decals
  private glow:Decals
  private spots:Decals
  private tracks:Decals
  private dust:Decals
  private trails:Trail[]=[]
  private smoke:Trail[]=[]
  private lastSkid:Vec={x:Infinity,z:Infinity}
  private clock=0
  private allDecals:Decals[]

  constructor(stage:Stage) {
    this.stage=stage
    stage.scene.add(this.playerBody)
    this.shadows=new Decals(stage.scene,'car',380,.72)
    this.glow=new Decals(stage.scene,'spot',480,.87,true)
    this.halo=new Decals(stage.scene,'spot',550,.87,true,stage.camera)
    this.spots=new Decals(stage.scene,'haze',108,.39,true)
    this.tracks=new Decals(stage.scene,'skid',240,.49)
    this.dust=new Decals(stage.scene,'haze',64,.28)
    this.lineCars=new LineCars({shadows:this.shadows,halo:this.halo,glow:this.glow,spots:this.spots})
    this.allDecals=[this.shadows,this.glow,this.halo,this.spots,this.tracks,this.dust]
  }

  private car(v:Vehicle,player:boolean,brake:boolean,police:boolean,roll=0,pitch=0,friend=-1,parked=false,visibility=1,riders:0|1|2=parked?0:1){
    const {x,z,heading:h}=v
    const tilt=parked?this.parkedGrades.get(v,this.stage.roads):undefined
    const level=tilt?.level??ground(x,z)
    if(!player&&!this.view.visible(x,level+v.y,z,!parked&&(this.stage.night>.01||v.y< -2)))return
    const dents=v.dents??0
    const key=v.kind+':'+v.color+(v.kind==='bike'?':'+riders:'')
    // Между пакетами положение друга продолжаем по местному профилю.
    const ramp=player||friend>=0?crossingPose(this.stage.roads,x,z,h,v.kind):undefined
    const y=ramp?.y??v.y
    const size=CAR_SIZE[v.kind],cs=Math.cos(h),sn=Math.sin(h)
    const worldY=y+level
    pitch+=tilt?.pitch??Math.atan(grade(x,z,sn,-cs,size.length*.64,this.stage.roads,y)+(ramp?.rise??0))
    roll+=tilt?.roll??Math.atan(grade(x,z,cs,sn,size.width*.88,this.stage.roads,y)+(ramp?.bank??0))
    if(player) {
      if(key!==this.current || !this.playerCar){
        if(this.playerCar)this.stage.scene.remove(this.playerCar)
        this.playerCar=makeCar(v.kind,v.color,true,riders)
        this.effects.attach(this.playerCar)
        this.stage.scene.add(this.playerCar)
        this.current=key
      }
      this.playerCar.visible=true
      this.playerCar.position.set(x,worldY,z)
      this.playerCar.rotation.set(pitch,-h,roll,'YXZ')
    } else if(friend>=0&&this.friends[friend].detailed) {
      const o=this.friends[friend]
      if(o.key!==key || !o.car){
        if(o.car)this.stage.scene.remove(o.car)
        o.car=makeCar(v.kind,v.color,true,riders)
        o.fx??=new CarEffects()
        o.fx.attach(o.car)
        this.stage.scene.add(o.car)
        o.key=key
      }
      o.car.visible=true
      o.car.position.set(x,worldY,z)
      o.car.rotation.set(pitch,-h,roll,'YXZ')
    } else {
      let m=this.autos.get(key)
      if(!m) {
        const car=makeCar(v.kind,v.color,false,riders).children[0] as T.Mesh
        m=new T.InstancedMesh(car.geometry,car.material,36)
        m.name=key
        m.count=0;m.receiveShadow=true
        m.instanceMatrix.setUsage(T.DynamicDrawUsage)
        this.autos.set(key,m)
        this.stage.scene.add(m)
      }
      if(m.count<m.instanceMatrix.count){
        matrix.position.set(x,worldY,z)
        matrix.rotation.set(pitch,-h,roll,'YXZ')
        matrix.scale.setScalar(1)
        matrix.updateMatrix()
        m.setColorAt(m.count,color.setRGB(visibility,dents&0xffff,dents>>>16))
        m.setMatrixAt(m.count++,matrix.matrix)
      }
    }
    const w=size.width*visibility,l=size.length*visibility
    this.shadows.add(x,y+.017,z,h,w*1.37,l*1.3,0x0a0b12,1,pitch,roll,level)
    this.shadows.add(x+.28,y+.021,z-.27,h,w*1.43,l*1.28,0x15161a,1,pitch,roll,tilt?.shadow)
    if(player||friend>=0)this.shadows.add(x,y+.01,z,h,w*1.12,l*1.09,0x080810,1,pitch,roll,level)
    const {front,rear}=CAR_LIGHTS[v.kind]
    const n=Math.max(this.stage.night,clamp((-y-2)*.24,0,.8))
    const active=!parked&&(player||friend>=0||brake||n>.1)
    if(active)for(const side of [-1,1]){
      if(front.x===0&&side===-1)continue
      const rx=x+side*rear.x*cs-sn*rear.z,rz=z+side*rear.x*sn+cs*rear.z
      const ax=x+side*front.x*cs-sn*front.z,az=z+side*front.x*sn+cs*front.z
      const d=brake?1.18:.66
      const headlight=visibility*lampPower(dents,side),taillight=visibility*lampPower(dents,side,true)
      const toward=(this.stage.camera.position.x-x)*sn-(this.stage.camera.position.z-z)*cs
      if(toward<0&&(brake||n>.09))this.halo.add(rx-sn*.09,y+rear.y,rz+cs*.09,h,d,d*.68,0xff250c,((brake?.76:.22)+n*.57)*taillight)
      if(toward>0 && n>.09)this.halo.add(ax+sn*.09,y+front.y,az-cs*.09,h,.82+n,.61+n,0xffefd7,1.3*n*headlight)
      if(brake||n>.1) this.glow.add(rx-sn*.35,y+.036,rz+cs*.35,h,2,2.1,0xf32a0f,(brake?.69:.29)*taillight)
      if(n>.01){
        const power=player?n:.56*n
        this.spots.add(ax+sn*3.7,y+.038,az-cs*3.7,h,3.8,11.5,0xffe6b3,power*headlight)
      }
    }
    if(police){
      const on=Math.sin(this.clock*18)>0
      for(const sign of [-1,1]) {
        if((sign===1)!==on)continue
        const hue=sign===1?0x006aff:0xff200d
        this.halo.add(x+cs*.48*sign,y+1.77,z+sn*.48*sign,h,3.4,2.4,hue,2.1*visibility)
        this.spots.add(x,y+.035,z,h,9,10,hue,1.08*visibility)
      }
    }
  }

  private tyreEffects(player:Player,dt:number){
    const m=player.motion
    const skidding=!player.walking && (m.drift||m.brake&&Math.abs(m.speed)>14)
    const distance=Math.sqrt(dist2(this.lastSkid,m))
    const h=m.heading,dx=Math.sin(h),dz=-Math.cos(h)
    if(skidding && distance>.27) {
      this.lastSkid={x:m.x,z:m.z}
      const bike=player.vehicle.kind==='bike',axle=bike?.65:1.41
      for(const side of bike?[0]:[-.77,.77]){
        const x=m.x-dz*side-dx*axle,z=m.z+dx*side-dz*axle
        const level=crossingPose(this.stage.roads,x,z,h)?.y??m.y
        this.trails.push({x,z,y:level+.012,heading:h,len:clamp(distance,.33,1.5)+.1,life:5})
        if(this.smoke.length<40)this.smoke.push({x,z,y:m.y+.18,heading:Math.random()*TAU,len:1.55,life:.86})
      }
    } else if(!skidding) this.lastSkid.x=Infinity
    if(this.trails.length>240)this.trails.splice(0,this.trails.length-240)
    let left=0
    for(const t of this.trails){
      t.life-=dt
      if(t.life<=0)continue
      this.trails[left++]=t
      this.tracks.add(t.x,t.y,t.z,t.heading,.27,t.len,0x171719)
    }
    this.trails.length=left;left=0
    for(const s of this.smoke){
      s.life-=dt
      if(s.life<=0)continue
      s.y+=dt*1.25
      s.x+=Math.cos(s.heading)*dt
      s.z+=Math.sin(s.heading)*dt
      s.len+=dt*2.35
      this.smoke[left++]=s
      this.dust.add(s.x,s.y,s.z,s.heading,s.len,s.len,0xf2eee6,clamp(s.life*1.3,0,1))
    }
    this.smoke.length=left
  }

  update(hero:Player,traffic:Traffic,dt:number,net:Online,tramId?:number|string){
    this.clock+=dt
    const m=hero.motion,stage=this.stage,city=stage.city
    const visible=stage.mode==='wide'||stage.zoom>1.3?138:98
    this.view.update(stage.camera)
    for(const mesh of this.autos.values())mesh.count=0
    for(const d of this.allDecals)d.reset()
    if(this.playerCar)this.playerCar.visible=false
    this.playerBody.visible=hero.walking&&!hero.riding&&!hero.inMetro
    if(this.playerBody.visible) {
      this.playerBody.position.set(m.x,m.y+ground(m.x,m.z),m.z)
      this.playerBody.rotation.y=-m.heading
      posePerson(this.playerBody,m.steps,m.speed)
      this.shadows.add(m.x,m.y+.01,m.z,m.heading,.79,.98,0x282426)
    } else if(!hero.walking){
      const car=hero.vehicle
      const bike=car.kind==='bike'
      const riders=bike&&(net.driver||net.passengerOf(net.id))?2:1
      this.car({x:m.x,y:m.y,z:m.z,heading:m.heading,...car},true,m.brake,car.kind==='police'&&m.boosting,
        bike?m.roll:0,0,-1,false,1,riders)
      this.effects.update(car.kind,dt,m.speed,m.steer,stage.night,m.brake,bike?0:m.roll,m.pitch,car.dents)
    }
    for(const o of this.friends)if(o){
      if(o.car)o.car.visible=false
      if(o.body)o.body.visible=false
    }
    this.friendCars.length=0
    for(const f of net.friends.values()){
      const d2=dist2(f,m)
      if(f.id===net.driver||f.pose.f&(bitMetro|bitTransit)||d2>185**2)continue
      const {x,y,z,h,k,c,f:flags}=f.pose
      const vx=flags&bitAway?0:f.pose.vx,vz=flags&bitAway?0:f.pose.vz
      const o=this.friends[f.slot]??={step:0}
      if(flags&bitFoot){
        const height=y+ground(x,z)
        if(!this.view.visible(x,height,z,false))continue
        if(!o.body){
          o.body=makePerson(f.slot+1)
          stage.scene.add(o.body)
        }
        const speed=Math.hypot(vx,vz)
        o.step+=speed*dt*3.2
        o.body.visible=true
        o.body.position.set(x,height,z)
        o.body.rotation.y=-h
        posePerson(o.body,o.step,speed)
        this.shadows.add(x,y+.01,z,h,.79,.98,0x282426)
      }else {
        const vehicle={x,y,z,heading:h,kind:k,color:c,vx,vz,dents:f.pose.dents}
        this.friendCars.push(vehicle)
        o.detailed=detailedNeighbor(d2,stage.lowDetail,o.detailed)
        this.car(vehicle,false,!!(flags&bitBrake),!!(flags&bitSiren),f.pose.lean??0,0,f.slot,false,1,
          k==='bike'&&net.passengerOf(f.id)?2:1)
        if(o.car?.visible)o.fx!.update(k,dt,vx*Math.sin(h)-vz*Math.cos(h),0,stage.night,!!(flags&bitBrake),0,0,f.pose.dents)
      }
    }
    const lights=stage.materials.lights
    lights.car.value.set(m.x,m.z,Math.sin(m.heading),-Math.cos(m.heading))
    const dents=hero.vehicle.dents??0
    lights.lamps.value=hero.walking?0:Math.max(stage.night*.91,clamp((-m.y-2)*.21,0,.7))*
      (lampPower(dents,-1)+lampPower(dents,1))*.5
    const range=stage.lowDetail&&visible===98?118:TRAFFIC_VIEW
    for(const c of traffic.cars){
      if(!c.active||!city.root.visible)continue
      const fade=carVisibility(dist2(c,m),range)
      if(fade)this.car(c,false,c.brake,c.patrol,0,0,-1,false,fade)
    }
    for(const list of [city.parked,hero.emptyCars])for(const c of list){
      if(!city.root.visible&&c.y>=-.6)continue
      if(c.y< -2&&m.y>-.6&&byGarage(c.x,c.z))continue
      const fade=carVisibility(dist2(c,m),visible)
      if(fade&&!hero.taken.has(c.key))this.car(c,false,false,false,0,0,-1,true,fade)
    }
    for(const mesh of this.autos.values()) {
      mesh.visible=mesh.count>0
      if(mesh.visible) {
        mesh.instanceMatrix.needsUpdate=true
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
        mesh.computeBoundingSphere()
      }
    }
    this.trams.update(stage,m,traffic.trams.cars,this.shadows,tramId)
    this.lineCars.update(stage,m,traffic.buses.cars,dt)
    this.residents.update(stage,m,net.active?net.time*.001:this.clock,this.shadows,dt,
      hero.walking?undefined:{x:m.x,y:m.y,z:m.z,heading:m.heading,kind:hero.vehicle.kind,vx:m.vx,vz:m.vz},
      traffic.cars,this.friendCars)
    const signalClock=net.active?net.tick:stage.clock
    for(const light of city.signals){
      if(dist2(light,m)>visible**2)continue
      const h=light.heading,dx=-Math.sin(h),dz=Math.cos(h)
      if((stage.camera.position.x-light.x)*dx+(stage.camera.position.z-light.z)*dz<0)continue
      const red=signalRed(h,signalClock)
      const yellow=!red&&signalRed(h,signalClock+1.1)
      const x=light.x+dx*.423,z=light.z+dz*.423
      const y=light.y+3.234-(red?0:yellow?1:2)*.405
      const col=red?0xff2f16:yellow?0xffaf18:0x26ff82
      this.halo.add(x,y,z,0,.53,.53,col,3.3)
      if(stage.night>.05)this.halo.add(x,y,z,0,1.7,1.7,col,stage.night*.65)
    }
    if(stage.night>.005)for(const lamp of city.lights){
      if(dist2(lamp,m)>visible**2)continue
      const u=Math.sin(lamp.heading),v=-Math.cos(lamp.heading),reach=lamp.bulb?.reach??2.27,x=lamp.x-u*reach,z=lamp.z-v*reach,y=lamp.bulb?.y??7.16
      this.halo.add(x,y,z,0,1.07,.59,0xffefb8,stage.night*3.1)
      this.halo.add(x,y,z,0,3.3,3.1,0xffb046,stage.night*.87)
      this.spots.add(x,groundY+.04,z,0,16,16,0xffb454,stage.night*.73)
    }
    this.tyreEffects(hero,dt)
    for(const d of this.allDecals)d.draw()
  }
}
