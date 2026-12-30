import {ground} from '../world/relief.ts'
import type {Traffic,Driver} from '../game/traffic.ts'
import type {StopVehicle} from '../game/buses.ts'
import {clearance,type Coach} from '../game/trams.ts'
import {grade} from '../world/grade.ts'
import {downRio,garageLevel,garageView,lowerFloor} from '../world/rio-deck.ts'
import {garage} from '../world/rio.ts'
import type {Roads} from '../world/roads.ts'
import {passageAt} from '../world/portico.ts'
import * as T from 'three'
import { angleDiff, clamp, ease, gridKey, mix, type Vec } from '../math.ts'
import type { CarKind } from '../models/cars.ts'
import { shapes } from '../models/cars/spec.ts'
import { HOUSE, type CityData } from '../world/tiles.ts'
import type { CameraTarget } from './stage.ts'

import {wallDistance,facadeView,type FacadeView} from './facade-view.ts'
import type {Plant} from './streets.ts'
export {wallDistance} from './facade-view.ts'

// Высоту задаёт ближняя грань крыши между целью и объективом.
// Обычные машины ниже луча. Для дальних даже не считаем поворот кузова.
function overRoof(c:Driver|Coach|StopVehicle,p:CameraTarget,ux:number,uz:number,distance:number,above:number){
  const traffic='active' in c
  if(traffic&&!c.active)return 0
  const shape='kind' in c?shapes[c.kind]:undefined
  if(shape&&shape.roof<2)return 0
  const dx=c.x-p.x,dz=c.z-p.z
  if(dx*dx+dz*dz>(distance+9)**2)return 0
  const y=c.y+(traffic?ground(c.x,c.z):0)-p.y
  if(Math.abs(y)>3.5)return 0
  const length=traffic?shape!.length:c.d,width=traffic?shape!.body:c.w
  const near=clearance(dx,dz,-ux,-uz,0,.32,traffic?Math.sin(c.heading):c.ux,
    traffic?-Math.cos(c.heading):c.uz,length*.5,width*.5)
  if(near<0||near>distance+.35)return 0
  const roof=y+(shape?.roof??3.2)+.32+(traffic?0:Math.abs(c.pitch)*length*.5)
  return Math.min(1.48,(roof-above)/Math.max(.4,near))*clamp((distance+.35-near)/.7,0,1)
}

const focus=new T.Vector3(),forward=new T.Vector3()
export class ChaseCamera {
  private world:CityData
  private orbit=0
  private pitch=0
  private dragging=false
  private turn=0
  private decay=0
  private facade=0
  private shot?:FacadeView
  get showingFacade(){return !!this.shot}
  get framing(){return this.shot}
  private front=0
  private landmark=false
  private framedHeight=26
  private view=0
  private length=0
  private height=0
  private lastY=0
  private walking=false
  private lastRear=false
  private smoothFov=57
  private rotation=0
  yaw=0
  invertMouseY=false
  traffic?:Traffic
  constructor(world:CityData,canvas:HTMLCanvasElement,private roads?:Roads) {
    this.world=world
    let x=0,y=0,id=-1
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('pointerdown',e=>{
      if(id!==-1)return
      id=e.pointerId
      x=e.clientX;y=e.clientY
      this.dragging=true
      this.facade=0
      canvas.setPointerCapture(id)
    })
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerId!==id || !this.dragging)return
      const dx=(e.clientX-x)*.006,dy=(e.clientY-y)*.005
      // Мышью поворачиваем взгляд. Пальцем тянем саму сцену за точку касания.
      const mouse=e.pointerType==='mouse',turn=mouse?dx:-dx
      if(this.walking)this.rotation+=turn
      else this.orbit=angleDiff(0,this.orbit+turn)
      this.pitch=clamp(this.pitch+(mouse&&this.invertMouseY?-dy:dy),-.26,.85)
      x=e.clientX;y=e.clientY
    })
    canvas.addEventListener('lostpointercapture',e=>{
      if(e.pointerId!==id)return
      this.dragging=false
      id=-1
      this.decay=1.5
    })
  }
  indoor(heading?:number){
    if(heading!==undefined){
      this.shot=undefined
      this.walking=true
      this.rotation=heading
      this.pitch=this.orbit=0
    }
    return {yaw:this.rotation,pitch:this.pitch}
  }
  /** Повернуть взгляд к адресу, сохраняя автомобиль вдоль улицы. */
  inspect(p:Vec,house:Vec,height?:number,trees?:Plant[]) {
    this.shot=facadeView(this.world,p,house,trees)
    this.orbit=angleDiff(this.rotation,Math.atan2(house.x-p.x,p.z-house.z))
    this.pitch=0
    this.decay=this.shot?.hold??7
    this.facade=18
    for(const f of this.world.at(house.x,house.z)){
      if(f.kind===HOUSE && house.x>=f.minX && house.x<=f.maxX && house.z>=f.minZ && house.z<=f.maxZ)
        this.facade=clamp(f.height,7,92)
    }
    this.front=0
    const arch=passageAt(house.x,house.z)
    if(arch){
      this.facade=arch.top
      this.front=Math.hypot(p.x-arch.x,p.z-arch.z)
    }
    this.landmark=!!height
    if(height){
      this.facade=height
      this.front=Math.hypot(p.x-house.x,p.z-house.z)
    }
    this.framedHeight=this.facade
    this.view=1
    this.length=0
  }
  update(camera:T.PerspectiveCamera,p:CameraTarget,dt:number,zoom:number,car:CarKind,
    walking:boolean,rear:boolean,snap:boolean,clock:number,shake:number) {
    const change=walking!==this.walking
    if(this.shot){
      if(!snap&&!change&&!rear&&this.facade&&!this.dragging&&Math.abs(p.speed)<.6&&this.decay>dt){
        this.decay-=dt
        const {x,z,height,base,width}=this.shot
        const {cx,cz,y}=camera.aspect<.86&&this.shot.portrait?this.shot.portrait:this.shot
        const length=Math.hypot(cx-x,cz-z)
        const top=Math.atan2(base+height-y,length),bottom=Math.atan2(y-base,length)
        const span=top+bottom
        const fov=Math.max(span*1.68,2*Math.atan2(width*.64,length*camera.aspect))
        camera.fov=clamp(fov*180/Math.PI,length>800?22:camera.aspect<.93?55:41,camera.aspect<.93?86:78)
        camera.near=.31
        camera.updateProjectionMatrix()
        camera.up.set(0,1,0)
        this.yaw=Math.atan2(x-cx,cz-z)
        this.length=length
        // Медленное приближение не меняет сторону улицы и не проходит сквозь дома.
        const k=.032*(1-this.decay/(this.shot.hold??7))
        camera.position.set(mix(cx,x,k),y,mix(cz,z,k))
        focus.set(x,y+length*Math.tan(span*.5-bottom),z)
        camera.lookAt(focus)
        return focus
      }
      this.shot=undefined
      snap=true
    }
    if(snap||change||(!this.length&&!this.view)) {
      this.view=this.facade=0
      this.rotation=p.heading
      this.orbit=this.pitch=0
      this.turn=0
      this.lastY=p.y
      this.walking=walking
    }
    const speed=walking?0:Math.min(1,Math.abs(p.speed)/54)
    const walk=walking?Math.min(1,p.speed/6):0
    if(!this.dragging){
      this.decay-=dt
      if(rear||Math.abs(p.speed)>.6||this.decay<=0)this.facade=0
      if(!walking && (this.decay<=0||Math.abs(p.speed)>.6)){
        this.orbit*=Math.exp(-dt*3.8)
        this.pitch*=Math.exp(-dt*3)
      }
    }
    if(!walking) {
      const diff=angleDiff(this.rotation,p.heading)
      this.turn=mix(this.turn,clamp(diff,-.46,.46),ease(7.5,dt))
      this.rotation+=diff*ease(6.6+speed*2.7,dt)
    }
    this.view=this.facade?clamp(this.decay*1.5,0,1):Math.max(0,this.view-dt*3)
    this.yaw=this.rotation+this.orbit
    const yaw=this.yaw+(rear?Math.PI:0)
    const ux=Math.sin(yaw),uz=-Math.cos(yaw)
    const mobile=camera.aspect<.93
    const size=shapes[car]
    const zoomFactor=clamp(.05+.95*zoom,.7,1.98)
    const width=mobile?clamp(.85/camera.aspect,1,1.75):1
    const distance=(walking?3.7:Math.max(4.05+size.length*.65,5.6)+speed*1.35)*zoomFactor*width
    const above=walking?1.08:car==='bike'?.96:Math.max(.66,size.roof*.5)
    const rise=(walking?1.25:1.33+size.roof*.46+speed*.55)*zoomFactor*Math.sqrt(width)
    const pitch=clamp(Math.atan2(rise,distance)+this.pitch,-.075,1.29)
    const d=Math.hypot(distance,rise)
    const base=d*Math.cos(pitch)
    const inspect=this.view
    const baseY=ground(p.x,p.z)
    const parking=garageLevel(p.x,p.z,p.y-baseY)!==undefined
    const underground=parking||p.y-baseY< -.65
    const front=inspect?this.front||wallDistance(this.world,p,p.y+above,-ux,-uz,60):0
    const sizeY=this.framedHeight
    const want=mix(base,clamp(sizeY*(mobile?2.45:1.75)-front,this.landmark?6.3:15,50),inspect)
    // При показе адреса за камерой часто оказывается фасад на
    // другой стороне улицы. Оставляем место под балконы и козырьки.
    const margin=underground?.48:.58+inspect*3.41
    // У низкого парапета луч на высоте груди цеплял стенку за спиной
    // при спуске. Для пешехода проверяем обзор на уровне глаз.
    let space=underground?want+margin:wallDistance(this.world,p,p.y+(walking?1.65:above),ux,uz,want+margin)
    if(parking)space=garageView(p.x,p.z,ux,uz,space)
    else if(underground&&this.roads){
      const road=this.roads.nearest(p,32,undefined,p.y-baseY-.09)
      if(road){
        const cs=Math.cos(road.heading),sn=Math.sin(road.heading)
        const side=(p.x-road.x)*cs+(p.z-road.z)*sn
        const dx=-(ux*cs+uz*sn)
        if(Math.abs(dx)>.01){
          const wall=this.roads.width[road.id]*.5+.55
          space=Math.min(space,(wall-Math.sign(dx)*side)/Math.abs(dx))
        }
      }
    }
    const clear=clamp(space-margin,.28,want)
    // При тесном развороте камера уходит над крышей, сохраняя машину в кадре.
    const add=Math.max(0,base-clear)
    // На склоне сохраняем часть горизонта, сглаживая переход через гребень.
    const slope=grade(p.x,p.z,ux,uz,walking?7:16,this.roads,p.y-baseY)
    const back=Math.abs(p.y-baseY)>.3?-slope*clear:ground(p.x-ux*clear,p.z-uz*clear)-baseY
    const desired=mix(Math.max(.51+back,above+Math.sin(pitch)*d+add*(walking?.34:.95)-slope*clear*(underground?.87:.48)),(this.landmark?Math.min(7.9,sizeY*.372):7.9)+back,inspect)
    // Свод въезда во двор ниже тоннеля. Опускаем камеру до въезда,
    // в том числе когда машина уже на улице, но объектив ещё в арке.
    let ceiling=Infinity
    if(parking){
      // Ограничиваем высоту ещё на подходе, в том числе при выезде задним ходом.
      const carV=downRio(p.x,p.z),eyeV=downRio(p.x-ux*clear,p.z-uz*clear)
      const outside=Math.max(0,garage.end-Math.max(carV,eyeV))
      ceiling=lowerFloor(Math.max(garage.end,eyeV))+garage.roof-p.y-.67+outside*.3
    }
    if(!inspect)for(const f of this.world.at(p.x,p.z)){
      if(!f.arcade)continue
      for(const a of f.arcade.openings){
        const x=p.x-a.x,z=p.z-a.z
        const reach=Math.max(Math.abs(x*a.c-z*a.s)-a.half,Math.abs(x*a.s+z*a.c)-a.length*.5)
        if(reach<clear+4)ceiling=Math.min(ceiling,ground(a.x,a.z)-p.y+3.59+Math.max(0,reach-clear)*.45)
      }
    }
    let high=Math.min(ceiling,underground?Math.min(desired,3.83+back):desired)
    let reach=clear
    const traffic=this.traffic
    if(traffic&&!inspect&&!underground&&!this.dragging&&ceiling===Infinity){
      let slope=0
      for(const c of traffic.buses.cars)slope=Math.max(slope,overRoof(c,p,ux,uz,clear,above))
      for(const c of traffic.trams.cars)slope=Math.max(slope,overRoof(c,p,ux,uz,clear,above))
      for(const c of traffic.cars)slope=Math.max(slope,overRoof(c,p,ux,uz,clear,above))
      if(slope>0&&slope*clear>high-above){
        // По дуге вокруг машины, без смены курса и скачка масштаба.
        reach=Math.hypot(clear,high-above)/Math.sqrt(1+slope*slope)
        high=above+reach*slope
      }
    }
    if(snap||this.lastRear!==rear || !this.length){
      this.length=reach
      this.height=high
      this.lastY=p.y
    }else{
      this.length=mix(this.length,reach,ease(clear<this.length?21:reach<this.length?10:6,dt))
      this.length=Math.min(clear+.16,this.length)
      this.height=mix(this.height,high,ease(add>0?14:reach<clear?10:7,dt))
      this.lastY=mix(this.lastY,p.y,ease(24,dt))
    }
    if(underground)this.height=Math.min(this.height,4.02-slope*this.length)
    this.height=Math.min(this.height,ceiling)
    this.lastRear=rear
    const tower=this.landmark&&sizeY>27
    const baseFov=(mobile?64:56)+(walking?walk*3:speed*10)+Math.min(12,add*3)
    const span=Math.atan2(sizeY-this.height,front+this.length)+Math.atan2(this.height,front+this.length)
    const fov=mix(baseFov,tower?clamp(span*77+(mobile?12:6),mobile?51:41,82):
      baseFov+(this.landmark&&sizeY<17?-15:10),inspect)
    this.smoothFov=snap?fov:mix(this.smoothFov,fov,ease(3.75,dt))
    if(Math.abs(camera.fov-this.smoothFov)>.02 || camera.near!==.31){
      camera.fov=this.smoothFov
      camera.near=.31
      camera.updateProjectionMatrix()
    }
    const shoulder=parking?0:walking?.3:this.turn*-.62
    const cx=p.x-uz*shoulder,cz=p.z+ux*shoulder
    camera.position.set(cx-ux*this.length+Math.sin(clock*83)*shake*.4,
      this.lastY+this.height+Math.cos(clock*57)*shake*.35+walk*.02*Math.sin(clock*14),
      cz-uz*this.length+Math.cos(clock*68)*shake*.39)
    const framing=(walking?.063:.152)*this.smoothFov*Math.PI/180
    const look=mix(Math.atan2(this.height-above,this.length)-framing,
      tower?Math.atan2(this.height,this.length+front)-span*.46:Math.atan2(this.height-sizeY*.425,this.length+front),inspect)
    forward.set(ux*Math.cos(look),-Math.sin(look),uz*Math.cos(look))
    focus.copy(camera.position).add(forward)
    const roll=this.turn*.055
    camera.up.set(-uz*roll,1,ux*roll)
    camera.lookAt(focus)
    return focus
  }
}
