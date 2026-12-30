import * as T from 'three'
import {ground} from '../world/relief.ts'
import {grade} from '../world/grade.ts'
import {inGarageHall} from '../world/rio-deck.ts'
import { bearing, clamp, distance, mix, randomSequence, type Vec } from '../math.ts'
import type { Journey } from '../game/journey.ts'
import type { Stage } from './stage.ts'
import type { Roads } from '../world/roads.ts'
import type { Motion } from '../game/physics.ts'

const scratch=new T.Object3D()
const color=0xffbb33
function chevron(){
  const shape=new T.Shape()
  shape.moveTo(0,1.08)
  shape.lineTo(1.18,0);shape.lineTo(1.18,-.56)
  shape.lineTo(0,.35);shape.lineTo(-1.18,-.56)
  shape.lineTo(-1.18,0)
  return new T.ShapeGeometry(shape)
}

export class Guide {
  private arrows:T.InstancedMesh
  private beacon=new T.Group()
  private marker=new T.Group()
  private roads:Roads
  private anchor?:Vec
  constructor(stage:Stage,roads:Roads){
    this.roads=roads
    const base=chevron()
    this.arrows=new T.InstancedMesh(base.clone().rotateX(-Math.PI/2),new T.MeshBasicMaterial({
      color,transparent:true,opacity:.83,depthWrite:false}),26)
    this.arrows.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.arrows.frustumCulled=false
    const ring=new T.Mesh(new T.RingGeometry(5.7,6,56),new T.MeshBasicMaterial({color,transparent:true,opacity:.93,depthWrite:false}))
    ring.rotation.x=-Math.PI*.5
    this.beacon.add(ring)
    const disk=new T.Mesh(new T.CircleGeometry(5.75,56),new T.MeshBasicMaterial({color,transparent:true,opacity:.18,depthWrite:false}))
    disk.rotation.x=-Math.PI*.5
    this.beacon.add(disk)
    for(let i=0;i<2;i++){
      const arrow=new T.Mesh(base,new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.96,depthWrite:false}))
      arrow.rotation.z=Math.PI
      arrow.position.y=i*1.35
      this.marker.add(arrow)
    }
    this.beacon.add(this.marker)
    stage.scene.add(this.arrows,this.beacon)
  }
  update(p:Motion,stage:Stage,j:Journey) {
    const target=j.target,route=j.route,g=this.roads
    this.beacon.visible=!!target && distance(p,target)<105
    if(target && this.beacon.visible){
      if(this.anchor!==target){
        const x=target.x,z=target.z,y=target.y??g.nearest(target,28)?.y??0
        this.beacon.position.set(x,ground(x,z)+y+.185,z)
        this.beacon.rotation.set(Math.atan(grade(x,z,0,-1,9,g,y+.09)),0,
          Math.atan(grade(x,z,1,0,9,g,y+.09)),'YXZ')
        this.anchor=target
      }
      this.marker.position.y=3.65+Math.sin(stage.clock*3)*.51
      this.marker.quaternion.copy(this.beacon.quaternion).invert().multiply(stage.camera.quaternion)
    }
    const arrows=this.arrows
    arrows.visible=false
    if(!route)return
    let n=0
    const gap=clamp(7+Math.abs(p.speed)*.23,7,17)
    let left=Math.floor((route.left-5)/gap)*gap
    const shade=stage.night
    for(let i=route.index;i<route.points.length-1 && n<26;i++){
      const a=route.points[i],b=route.points[i+1]
      if(left<route.left-135)break
      if(a.left-b.left<.05)continue
      while(left>b.left && n<26 && left>route.left-135) {
        const t=clamp((a.left-left)/(a.left-b.left),0,1)
        const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t)
        if((x-p.x)**2+(z-p.z)**2>5**2){
          const y=g.levelAt(b.edge,x,z)
          const h=bearing(a,b),cs=Math.cos(h),sn=Math.sin(h)
          scratch.position.set(x,ground(x,z)+y+.14,z)
          scratch.rotation.set(Math.atan(grade(x,z,sn,-cs,3,g,y+.09)),-h,
            Math.atan(grade(x,z,cs,sn,3,g,y+.09)),'YXZ')
          scratch.updateMatrix()
          arrows.setMatrixAt(n++,scratch.matrix)
        }
        left-=gap
      }
    }
    if(!n)return
    arrows.visible=true
    arrows.count=n
    arrows.instanceMatrix.needsUpdate=true
    ;(arrows.material as T.Material).opacity=.76+shade*.14
  }
}

/** Локальный дождь в объёме камеры. Все капли за один вызов рендера. */
export class Rain {
  private drops:T.LineSegments
  private positions:T.BufferAttribute
  private seeds:Float32Array
  constructor(stage:Stage) {
    const n=1800,rnd=randomSequence(4073)
    this.seeds=new Float32Array(n*3)
    for(let i=0;i<this.seeds.length;i++)this.seeds[i]=rnd()
    this.positions=new T.BufferAttribute(new Float32Array(n*6),3).setUsage(T.DynamicDrawUsage)
    const g=new T.BufferGeometry()
    g.setAttribute('position',this.positions)
    this.drops=new T.LineSegments(g,new T.LineBasicMaterial({color:0xc2dcff,transparent:true,opacity:.21,depthWrite:false}))
    this.drops.frustumCulled=false
    stage.scene.add(this.drops)
  }
  update(p:Motion,stage:Stage){
    this.drops.visible=stage.rain>.01&&p.y> -5.3&&!inGarageHall(p.x,p.z,p.y)
    if(!this.drops.visible)return
    const a=this.seeds,pos=this.positions
    const t=stage.clock
    const w=112,h=72
    const base=ground(p.x,p.z)-10
    const fract=(v:number)=>v-Math.floor(v)
    for(let i=0;i<a.length;i+=3) {
      const x=p.x+(fract(a[i]+(t*3-p.x)/w)-.5)*w
      const z=p.z+(fract(a[i+1]+(t*1.2-p.z)/w)-.5)*w
      const y=base+fract(a[i+2]-t*.43)*h
      const j=i/3*2
      pos.setXYZ(j,x,y,z)
      pos.setXYZ(j+1,x-.18,y+1.18,z-.06)
    }
    pos.needsUpdate=true
    ;(this.drops.material as T.Material).opacity=stage.rain*.205
  }
}
