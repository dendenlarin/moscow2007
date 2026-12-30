import * as T from 'three'
import {clamp,dist2,ease,mix} from '../math.ts'
import {acrossDoor,alongDoor} from '../game/metro-walk.ts'
import type {MetroDoor} from '../world/metro-doors.ts'
import type {Commute} from '../game/commute.ts'
import {makePerson,posePerson,poseWaitingPerson,poseSeated} from '../models/street.ts'
import type {Online} from '../net/client.ts'
import {bitMetro,bitTransit} from '../net/protocol.ts'
import {metroPoint,metroCars,trackOffset} from '../world/metro.ts'
import {ground} from '../world/relief.ts'
import type {Stage} from './stage.ts'
import {MetroView} from './metro.ts'
import {overheadBlend,streetBlend} from './metro-camera.ts'

// Привязка в локальных координатах вагона. Проход напротив дверей свободен.
const seats=[[1,4.32],[-1,-.38],[-1,5.2],[1,-4.76],[-1,-4.14],[1,.75]]

/** На открытой лестнице обе сцены используют одну камеру и один буфер глубины. */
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

  draw(stage:Stage,trip:Commute,net:Online,dt:number,rear:boolean,opening?:MetroDoor){
    const view=this.view??=new MetroView(trip.metro)
    const {scene}=view,{hero,ride}=trip,r=ride.metroRide,p=hero.motion
    const approach=!hero.inMetro&&opening&&stage.mode!=='chase'?overheadBlend(opening,p):1
    const camera=hero.inMetro||approach<1?view.camera:stage.camera
    const reset=trip.look!==undefined
    const look=hero.inMetro?stage.chase.indoor(trip.look):{yaw:stage.yaw,pitch:0}
    if(hero.inMetro)trip.look=undefined
    this.clock+=dt
    const y=trip.y
    this.passengers.visible=!!r&&!trip.cab
    let yaw=look.yaw+(rear?Math.PI:0),pitch=look.pitch
    let outside=0
    if(!hero.inMetro){
      this.body.visible=false
      this.behind=3.36*stage.zoom
      if(approach<1){
        const d=Math.min(this.behind,3.8)
        outside=approach
        camera.position.set(p.x-d*Math.sin(yaw),y+2.1,p.z+d*Math.cos(yaw))
        camera.rotation.set(-Math.atan2(.78,d),-yaw,0,'YXZ')
      }
    }else if(r){
      const {distance}=r.train.state(ride.elapsed)
      const at=r.train.at(distance+(trip.cab?metroCars.at(-1)!:r.car))
      const sway=clamp(Math.min(ride.elapsed-1.35,r.duration-ride.elapsed-1.35)*.27,0,1)
      const bob=Math.sin(distance*.6)*sway*.012
      if(trip.cab){
        camera.rotation.set(-at.pitch,Math.PI-at.heading,0,'YXZ')
        camera.position.set(-.39,1.54+bob,8.12).applyEuler(camera.rotation).add(at)
        yaw=at.heading+clamp(look.yaw,-1.13,1.13)
        pitch+=.122-at.pitch
      }else{
        const seatCar=at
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
        const ahead=(p.x-seatCar.x)*Math.sin(seatCar.heading)-(p.z-seatCar.z)*Math.cos(seatCar.heading)
        yaw+=p.heading+(ahead>0?Math.PI:0)
        pitch+=.08-seatCar.pitch*Math.cos(yaw-p.heading)
      }
      camera.rotation.set(-pitch,-yaw,sway*.004*Math.sin(distance*.16),'YXZ')
      this.body.visible=false
    }else{
      const dx=Math.sin(yaw),dz=-Math.cos(yaw)
      let max=0,floor=y,ceiling=trip.floor?.ceiling??y+3
      // Луч может выйти с верхних ступеней на тротуар, но не сквозь парапет.
      const along=opening?alongDoor(opening,p):Infinity
      const side=opening?acrossDoor(opening,p):0
      // Замеряем пол под текущим объективом, а не в конце вытянутого
      // до упора луча. После поворота на лестнице высоты различаются.
      const want=opening?Math.min(3.36*stage.zoom,3.8):3.36*stage.zoom
      const reach=reset?want:Math.min(want,mix(this.behind,want,ease(7,dt)))
      while(max<reach){
        const d=Math.min(max+.12,reach)
        const x=p.x-d*dx,z=p.z-d*dz
        if(opening&&along-d*(dx*opening.ux+dz*opening.uz)<opening.hall+.05){
          if(along-d*(dx*opening.ux+dz*opening.uz)>-.3&&
            Math.abs(side-d*(dx*opening.uz-dz*opening.ux))>opening.half+.11)break
          const h=ground(x,z)
          if(Math.abs(h-floor)>.42)break
          floor=h;ceiling=h+5;max=d
          continue
        }
        const f=trip.metro.floor(x,z,floor)
        if(!f||Math.abs(f.y-floor)>.35)break
        max=d;floor=f.y;ceiling=f.ceiling
      }
      if(opening&&stage.mode==='chase')outside=streetBlend(opening,p,y,stage.camera.position)
      this.behind=max
      const d=this.behind
      this.body.visible=d>1.18||outside>.66
      if(!this.body.visible){
        camera.position.set(p.x,y+1.58,p.z)
        pitch+=.14
      }else{
        const rise=clamp(floor-y,-2,2)
        // У нижней ступени указатели подвешены на высоте 2,16 м.
        const eye=opening?mix(2.25,1.96,clamp(opening.y-floor-1.6,0,1)):2.25
        const h=clamp(y+1.36+rise+d*(.22+pitch),floor+.48,Math.min(floor+eye,ceiling-.25))
        camera.position.set(p.x-d*dx,h,p.z-d*dz)
        pitch=Math.atan2(h-y-1.32,d)
        if(this.body.parent!==scene)scene.add(this.body)
        this.body.position.set(p.x,y,p.z)
        this.body.rotation.y=-p.heading
        posePerson(this.body,p.steps,p.speed)
      }
      camera.rotation.set(-pitch,-yaw,0,'YXZ')
    }
    if(camera===view.camera){
      const far=opening?stage.camera.far:190
      const fov=mix((stage.camera.aspect<1?79:66)+(r&&!trip.cab?9:0),stage.camera.fov,outside)
      if(outside){
        camera.position.lerp(stage.camera.position,outside)
        camera.quaternion.slerp(stage.camera.quaternion,outside)
      }
      if(camera.aspect!==stage.camera.aspect||camera.fov!==fov||camera.far!==far){
        camera.aspect=stage.camera.aspect
        camera.fov=fov
        camera.far=far
        camera.updateProjectionMatrix()
      }
      stage.yaw=yaw-(rear?Math.PI:0)
    }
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
    view.update(x,z,stage.lowDetail,r,ride.elapsed,!!opening)
    const station=!opening&&trip.metro.stations.find(s=>dist2(s,camera.position)<135**2)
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
    const {renderer}=stage
    if(opening){
      const bg=scene.background,clear=renderer.autoClear
      renderer.render(stage.scene,camera)
      try{
        scene.background=null
        renderer.autoClear=false
        renderer.render(scene,camera)
      }finally{
        renderer.autoClear=clear
        scene.background=bg
      }
    }else renderer.render(scene,camera)
    return camera
  }
}
