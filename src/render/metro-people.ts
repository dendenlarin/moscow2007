import * as T from 'three'
import {clamp,dist2,mix} from '../math.ts'
import type {Commute} from '../game/commute.ts'
import {makePerson,posePerson,poseWaitingPerson,poseSeated} from '../models/street.ts'
import {metroCars,type MetroPoint,type MetroTrain} from '../world/metro.ts'
import {metroTime} from '../world/metro-time.ts'
import {metroFlow,metroLook,metroSeat,type Passenger} from './metro-flow.ts'

// Ещё одно место на продольном диване занимает пассажир у двери.
const seats=[[-1,-.38,1],[1,4.4,6],[-1,4.4,3],[1,-4.4,7],[-1,-4.4,2]]
type Car=ReturnType<MetroTrain['at']>
type Slot={position:T.Vector3;d:number;body?:T.Group;pose?:Passenger;car?:Car}

// poseSeated меняет лишь часть костей. При переходе из походки или ожидания
// сначала возвращаем стопы и плечи в нейтральное положение.
function animate(body:T.Group,p:Passenger,now:number,phase:number){
  if(!p.seated){
    if(p.speed>0)posePerson(body,p.step+phase,p.speed)
    else poseWaitingPerson(body,now,phase)
    return
  }
  posePerson(body,0,0)
  const bones=(body.children[0] as T.SkinnedMesh).skeleton.bones
  const hip=bones[0].position,y=hip.y
  poseSeated(body,now,phase)
  if(p.seated<1){
    // Высота таза меняется с вертикальной проекцией бедра.
    hip.y=mix(y,hip.y,1-Math.cos(p.seated*Math.PI/2))
    for(const {rotation:r} of bones)r.set(r.x*p.seated,r.y*p.seated,r.z*p.seated)
  }
}

/** Два ближайших экземпляра каждой одежды, один на низком качестве
 * или при поездке. Пул переживает смену сцены, позы задают часы поездов. */
export class MetroPeople {
  private root=new T.Group()
  private cabin=new T.Group()
  private slots:Slot[]=Array.from({length:16},()=>({position:new T.Vector3(),d:Infinity}))
  private point=new T.Vector3()
  private angle=new T.Euler()

  leave(){
    this.root.removeFromParent()
    // У каждой фигуры своя текстура костей. Геометрия и материал общие с улицей.
    const release=(o:T.Object3D)=>{if(o instanceof T.SkinnedMesh)o.skeleton.dispose()}
    for(const slot of this.slots)slot.body?.traverse(release)
    this.cabin.traverse(release)
  }

  update(scene:T.Scene,trip:Commute,eye:MetroPoint,low:boolean,opening:boolean,now:number,yaw?:number){
    if(opening){this.root.removeFromParent();return}
    const {metro,ride,cab}=trip,r=ride.metroRide,radius=low?27:48
    const station=r?(dist2(eye,r.train.from)<dist2(eye,r.train.to)?r.train.from:r.train.to):trip.station
    const near=station&&Math.abs(eye.y-station.y)<6&&dist2(eye,station)<(station.halfLength+radius+6)**2
    if(!near&&!r){this.root.removeFromParent();return}
    if(this.root.parent!==scene)scene.add(this.root)
    for(const slot of this.slots)slot.d=Infinity
    const own=r&&!cab?r.train.at(r.train.state(ride.elapsed).distance+r.car):undefined
    const facing=!r&&yaw!==undefined,ux=facing?Math.sin(yaw):0,uz=facing?-Math.cos(yaw):0
    const offer=(car:Car,p:Passenger,style:number)=>{
      const up=.03*(1-p.seated)*clamp((1.91-Math.abs(p.x))/.45,0,1)
      // Человек с рюкзаком садится на край подушки, оставляя место за спиной.
      const x=style===4?p.x-.15*p.seated:p.x
      const point=this.point.set(x,up,p.z).applyEuler(this.angle.set(-car.pitch,Math.PI-car.heading,0,'YXZ')).add(car)
      const d=dist2(eye,point)
      if(d>radius**2||d<(r?.48:.8)**2||!r&&dist2(trip.hero.motion,point)<.64**2)return
      const a=this.slots[style],b=this.slots[style+8]
      const slot=!low&&!r&&b.d>a.d?b:a
      // Ближняя фигура на платформе не вытесняет попутчика в том же пальто.
      // При одном экземпляре костюма прохожий за камерой мог вытеснить
      // пассажира, пересекающего порог прямо перед наблюдателем.
      const ahead=(point.x-eye.x)*ux+(point.z-eye.z)*uz
      const priority=own&&dist2(own,car)<.01&&Math.abs(p.z)<8.5?d-radius**2:
        facing&&(ahead<=0||ahead*ahead<.19*d)?d+radius**2:d
      if(priority>=slot.d)return
      slot.position.copy(point)
      slot.d=priority;slot.car=car;slot.pose=p
    }

    if(station&&near){
      const time=metroTime(metro)
      for(const side of [-1,1] as const){
        const run=time.at(station,side,now)
        if(!run)continue
        metroFlow(metro,station,run,(car,p,style)=>{
          // В пути собственный вагон берём с той же точностью, что и камеру.
          if(r&&side===r.train.side&&ride.elapsed>=0&&p.seated===1)return
          offer(car,p,style)
        })
      }
    }

    const cabin=this.cabin
    if(r&&own){
      if(ride.elapsed>=0){
        const i=metroCars.indexOf(r.car)
        offer(own,metroSeat(i),metroLook(metro,r.train.from,r.train.side,i))
      }
      if(!cabin.parent)this.root.add(cabin)
      cabin.position.copy(own)
      cabin.rotation.set(-own.pitch,Math.PI-own.heading,0,'YXZ')
      const count=low?2:seats.length
      for(let i=0;i<Math.max(count,cabin.children.length);i++){
        if(i>=count){cabin.children[i].visible=false;continue}
        if(!cabin.children[i]){
          const [side,z,style]=seats[i],body=makePerson(style)
          body.position.set(side*1.035,0,z)
          body.rotation.y=side*Math.PI/2
          cabin.add(body)
        }
        const body=cabin.children[i] as T.Group
        body.visible=true
        poseSeated(body,now,i*4.85)
      }
    }else cabin.removeFromParent()

    for(let i=0;i<this.slots.length;i++){
      const slot=this.slots[i]
      if(slot.d===Infinity){slot.body?.removeFromParent();continue}
      const body=slot.body??=makePerson(i%8),car=slot.car!,p=slot.pose!
      if(!body.parent)this.root.add(body)
      body.position.copy(slot.position)
      body.rotation.set(-car.pitch,Math.PI-car.heading,0,'YXZ')
      body.rotateY(p.turn)
      animate(body,p,now,(i%8+.5)/8)
    }
  }
}
