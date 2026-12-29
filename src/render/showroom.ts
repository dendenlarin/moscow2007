import * as T from 'three'
import { CarEffects } from './car-effects.ts'
import { CAR_SIZE,makeCar,type CarKind } from '../models/cars.ts'
import type { Stage } from './stage.ts'

/** Гараж делит с городом WebGL-контекст, материалы, отражения и модели. */
export class Showroom {
  private stage:Stage
  readonly scene=new T.Scene()
  private camera=new T.PerspectiveCamera(33,1,.05,95)
  private car?:T.Group
  private effects=new CarEffects()
  private platform=new T.Group()
  private shadow:T.Mesh
  private area?:HTMLElement
  private yaw=-.94
  private height=.32
  private extent=5
  private idle=0
  private dirty=true
  private stamp=0
  constructor(stage:Stage) {
    this.stage=stage
    this.scene.environment=stage.scene.environment
    this.scene.environmentIntensity=.85
    this.scene.background=new T.Color(0x12191e)
    this.scene.fog=new T.FogExp2(0x12191e,.033)
    const sun=new T.DirectionalLight(0xfff0d7,3.8)
    sun.position.set(-5,12,-5)
    const rim=new T.DirectionalLight(0xbcdaff,3.0)
    rim.position.set(1,2,6)
    const bounce=new T.DirectionalLight(0xffc475,1.3)
    bounce.position.set(8,3,-3)
    const sky=new T.HemisphereLight(0xdce9fe,0x645546,1.25)
    this.scene.add(sun,rim,bounce,sky,this.platform)
    const base=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x263039,roughness:.65}))
    base.rotation.x=-Math.PI*.5
    base.position.y=-.12
    this.scene.add(base)
    const grid=new T.GridHelper(80,40,0x4b565f,0x38434d)
    grid.position.y=-.112
    this.scene.add(grid)
    const plate=new T.Mesh(new T.CylinderGeometry(.72,.74,.12,80),new T.MeshStandardMaterial({color:0x1a232b}))
    plate.position.y=-.065
    this.platform.add(plate)
    for(const r of [.683,.71]){
      const ring=new T.Mesh(new T.RingGeometry(r,r+(r>.7?.004:.001),90),new T.MeshBasicMaterial({color:r>.7?0xf9b944:0xa4a8a2}))
      ring.rotation.x=-Math.PI/2
      this.platform.add(ring)
    }
    const c=document.createElement('canvas');c.width=c.height=128
    const ctx=c.getContext('2d')!
    const gradient=ctx.createRadialGradient(64,64,15,64,64,64)
    gradient.addColorStop(0,'#000')
    gradient.addColorStop(.51,'#000f')
    gradient.addColorStop(.76,'#0008')
    gradient.addColorStop(1,'#0000')
    ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
    this.shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:.98,depthWrite:false}))
    this.shadow.rotation.x=-Math.PI*.5
    this.shadow.position.y=.008
    this.scene.add(this.shadow)
  }
  setup(el:HTMLElement) {
    this.area=el
    el.onpointerdown=e=>{
      if(e.target instanceof Element && e.target.closest('button'))return
      el.setPointerCapture(e.pointerId)
      this.idle=Infinity
    }
    el.onpointermove=e=>{
      if(!el.hasPointerCapture(e.pointerId))return
      this.yaw+=e.movementX*.013
      this.height=T.MathUtils.clamp(this.height-e.movementY*.006,.06,1.4)
      this.dirty=true
    }
    el.onlostpointercapture=()=>{this.idle=performance.now()+3600}
  }
  choose(kind:CarKind,color:number,dents=0){
    if(this.car)this.scene.remove(this.car)
    const size=CAR_SIZE[kind]
    this.car=makeCar(kind,color,true)
    this.effects.attach(this.car)
    this.effects.update(kind,0,0,0,0,false,0,0,dents)
    this.extent=kind==='bike'?2.98:size.length
    this.scene.add(this.car)
    this.shadow.scale.set(size.width*1.65,size.length*1.48,1)
    this.platform.scale.set(size.length,1,size.length)
    this.resize()
  }
  resize() {
    if(!this.area)return
    const r=this.area.getBoundingClientRect()
    this.camera.clearViewOffset()
    this.camera.aspect=innerWidth/innerHeight
    const centerX=r.x+r.width/2,centerY=r.y+r.height*.46
    this.camera.setViewOffset(innerWidth,innerHeight,innerWidth/2-centerX,innerHeight/2-centerY,innerWidth,innerHeight)
    const span=Math.min(r.height*1.58,r.width)
    this.camera.zoom=span*.87/innerHeight
    this.camera.updateProjectionMatrix()
    this.dirty=true
  }
  draw(now:number) {
    if(!this.dirty && now-this.stamp<32)return
    if(now>this.idle)this.yaw+=.15*Math.min((now-this.stamp)*.001,.05)
    else if(!this.dirty)return
    this.dirty=false
    this.stamp=now
    const d=this.extent*1.98,y=this.extent*.139
    const r=d*Math.cos(this.height)
    this.camera.position.set(Math.sin(this.yaw)*r,y+d*Math.sin(this.height),-Math.cos(this.yaw)*r)
    this.camera.lookAt(0,y,0)
    this.stage.renderer.render(this.scene,this.camera)
  }
}
