import * as T from 'three'
import {clamp,dist2,ease,mix} from '../math.ts'
import type {Commute} from '../game/commute.ts'
import {makePerson,posePerson,poseWaitingPerson,poseSeated} from '../models/street.ts'
import type {Online} from '../net/client.ts'
import {bitMetro,bitTransit} from '../net/protocol.ts'
import {metroPoint,metroCars,trackOffset} from '../world/metro.ts'
import {ground} from '../world/relief.ts'
import type {Stage} from './stage.ts'
import {MetroView} from './metro.ts'

// Привязка в локальных координатах вагона. Проход напротив дверей свободен.
const seats=[[1,4.32],[-1,-.38],[-1,5.2],[1,-4.76],[-1,-8.14],[1,8.35]]

/** Один WebGL-контекст. Уличный кадр и подготовка кварталов под землёй остановлены. */
export class MetroActors {
  private view?:MetroView
  get scene(){return this.view?.scene}
  private body=makePerson(0)
  private friends:{body:T.Group;steps:number}[]=[]
  private waiting:T.Group[]=[]
  private passengers=new T.Group()
  private behind=0
  private clock=0

  leave(){
    this.view?.dispose()
    this.view=undefined
    this.behind=0
  }

  draw(stage:Stage,trip:Commute,net:Online,dt:number,rear:boolean){
    const view=this.view??=new MetroView(trip.metro)
    const {scene,camera}=view,{hero,ride}=trip,r=ride.metroRide,p=hero.motion
    const reset=trip.look!==undefined
    const look=stage.chase.indoor(trip.look)
    trip.look=undefined
    this.clock+=dt
    const y=trip.y
    this.passengers.visible=!!r&&!trip.cab
    let yaw=look.yaw+(rear?Math.PI:0),pitch=look.pitch
    if(r){
      const {distance}=r.train.state(ride.elapsed)
      const at=r.train.at(distance+(trip.cab?metroCars.at(-1)!+9.54:0))
      const sway=clamp(Math.min(ride.elapsed-1.35,r.duration-ride.elapsed-1.35)*.27,0,1)
      const bob=Math.sin(distance*.6)*sway*.012
      if(trip.cab){
        camera.position.set(at.x,at.y+1.54+bob,at.z)
        yaw=at.heading+clamp(look.yaw,-1.13,1.13)
        pitch+=.122-at.pitch
      }else{
        const seatCar=r.train.at(distance+r.car)
        const cabin=this.passengers
        if(cabin.parent!==scene)scene.add(cabin)
        cabin.position.set(seatCar.x,seatCar.y,seatCar.z)
        cabin.rotation.set(-seatCar.pitch,Math.PI-seatCar.heading,0,'YXZ')
        const amount=stage.lowDetail?3:seats.length
        for(let i=0;i<Math.max(amount,cabin.children.length);i++){
          if(i>=amount){cabin.children[i].visible=false;continue}
          const [side,z]=seats[i]
          if(!cabin.children[i]){
            const body=makePerson(2*i+1)
            body.position.set(side*1.035,0,z)
            body.rotation.y=side*Math.PI/2
            cabin.add(body)
          }
          const body=cabin.children[i] as T.Group
          body.visible=true
          poseSeated(body,this.clock,i*4.85)
        }
        camera.position.set(p.x,y+1.56+bob,p.z)
        yaw+=p.heading
        pitch+=.08-at.pitch*Math.cos(look.yaw)
      }
      camera.rotation.set(-pitch,-yaw,sway*.004*Math.sin(distance*.16),'YXZ')
      this.body.visible=false
    }else{
      const dx=Math.sin(yaw),dz=-Math.cos(yaw)
      let max=0,floor=y,ceiling=trip.floor?.ceiling??y+3
      // Резко укоротить луч у стены, отводить плавно. На верхней
      // ступени глаза переходят вперёд, если за спиной уже нет пола.
      for(let d=.12;d<3.36*stage.zoom;d+=.12){
        const f=trip.metro.floor(p.x-d*dx,p.z-d*dz,floor)
        if(!f||Math.abs(f.y-floor)>.35)break
        max=d;floor=f.y;ceiling=f.ceiling
      }
      this.behind=reset?max:Math.min(max,mix(this.behind,max,ease(7,dt)))
      const d=this.behind
      this.body.visible=d>1.18
      if(!this.body.visible){
        camera.position.set(p.x,y+1.58,p.z)
        pitch+=.14
      }else{
        const h=clamp(y+1.36+d*(.22+pitch),floor+.48,Math.min(floor+2.25,ceiling-.25))
        camera.position.set(p.x-d*dx,h,p.z-d*dz)
        pitch=Math.atan2(h-y-1.36,d)
        if(this.body.parent!==scene)scene.add(this.body)
        this.body.position.set(p.x,y,p.z)
        this.body.rotation.y=-p.heading
        posePerson(this.body,p.steps,p.speed)
      }
      camera.rotation.set(-pitch,-yaw,0,'YXZ')
    }
    const fov=(stage.camera.aspect<1?79:66)+(r&&!trip.cab?9:0)
    if(camera.aspect!==stage.camera.aspect||camera.fov!==fov){
      camera.aspect=stage.camera.aspect
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    stage.yaw=yaw-(rear?Math.PI:0)
    for(const f of this.friends)if(f)f.body.visible=false
    for(const f of net.friends.values()){
      const q=f.pose
      if(!(q.f&bitMetro)||q.f&bitTransit||dist2(q,camera.position)>76**2)continue
      const slot=this.friends[f.slot]??={body:makePerson(f.slot+1),steps:0}
      const {body}=slot
      if(body.parent!==scene)scene.add(body)
      const speed=Math.hypot(q.vx,q.vz)
      slot.steps+=dt*speed*3.59
      body.visible=true
      body.position.set(q.x,ground(q.x,q.z)+q.y,q.z)
      body.rotation.y=-q.h
      posePerson(body,slot.steps,speed)
    }
    const {x,z}=camera.position
    view.update(x,z,stage.lowDetail,r,ride.elapsed)
    const station=trip.metro.stations.find(s=>dist2(s,camera.position)<135**2)
    let count=0
    if(station){
      for(const longitudinal of [-68,-58,-42,-37,-21,-8,5,12,24,33,45,56,69]){
        const side=longitudinal%2===0?1:-1
        // Оба пути линии у южных кромок разных островов. Ждут на северном.
        const twin=station.id==='tretyakovskaya'
        const localX=twin?-trackOffset(station)-3.07:side*(station.depth>40?station.halfWidth-1.6:3.12)
        const point=metroPoint(station,localX,longitudinal+.45)
        if(trip.metro.floor(point.x,point.z,station.y)?.zone!=='platform')continue
        const d=dist2(point,camera.position)
        if(d>(stage.lowDetail?29:51)**2||d<1.6)continue
        const body=this.waiting[count]??=makePerson(count+2)
        if(body.parent!==scene)scene.add(body)
        body.visible=true
        body.position.set(point.x,station.y,point.z)
        body.rotation.y=-station.heading+(twin?1:side)*1.21
        poseWaitingPerson(body,this.clock,longitudinal*.127)
        count++
      }
    }
    for(let i=count;i<this.waiting.length;i++)this.waiting[i].visible=false
    stage.renderer.render(scene,camera)
    return camera
  }
}
