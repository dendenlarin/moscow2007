import * as T from 'three'
import {ground} from '../world/relief.ts'
import {alongRio,downRio,garageLevel} from '../world/rio-deck.ts'
import {front,garage} from '../world/rio.ts'
import { angleDiff, clamp, ease, mix, randomSequence, TAU, type Vec } from '../math.ts'
import { type Roads } from '../world/roads.ts'
import { type CityData } from '../world/tiles.ts'
import { Materials } from './materials.ts'
import {RIVER_LAYER,River} from './river.ts'
import type {TowerData} from './towers.ts'
import { City } from './city.ts'
import {FrameRate} from './frame-rate.ts'
import { ChaseCamera } from './camera.ts'
import { skyDome } from './sky.ts'
import type { CarKind } from '../models/cars.ts'

export type Quality = 'auto'|'high'|'low'
export type CameraTarget = Vec & {y:number;heading:number;speed:number}
export type CameraMode = 'chase'|'follow'|'north'|'wide'
const sunAfternoon=new T.Color(0xffedcd),sunset=new T.Color(0xffaa66),evening=new T.Color(0xe4aa88)
const nightLight=new T.Color(0x92beff), daySky=new T.Color(0xdfedff), nightSky=new T.Color(0x758acc)
const duskFloor=new T.Color(0x8394ae), dayFloor=new T.Color(0xe4cdb9)
const garageLight=new T.Color(0xe4eeff),garageBounce=new T.Color(0xa6a6a4)
const envLight=new T.Color(0xf6daba),darkSky=new T.Color(0x293449),stormSky=new T.Color(0x8e9da6)
const target=new T.Vector3(),position=new T.Vector3(),proj=new T.Vector3()
const drawingBuffer=new T.Vector2()

function makeEnvironment(){
  const c=document.createElement('canvas')
  c.width=512;c.height=256
  const g=c.getContext('2d')!
  const grad=g.createLinearGradient(0,0,0,256)
  grad.addColorStop(0,'#83a7c7');grad.addColorStop(.38,'#f1f5fd')
  grad.addColorStop(.49,'#fff1c9');grad.addColorStop(.5,'#5e554d');grad.addColorStop(.98,'#292927')
  g.fillStyle=grad;g.fillRect(0,0,512,256)
  const rnd=randomSequence(7709)
  for(let i=0;i<38;i++) {
    g.fillStyle=['#a49d90','#8d9191','#746e65','#464338'][i%4]
    const h=12+rnd()*40
    g.fillRect(i*14,128-h,8+rnd()*14,h+3)
  }
  g.fillStyle='#ffeed2';g.fillRect(224,45,33,13);g.fillRect(60,77,80,4)
  const tx=new T.CanvasTexture(c)
  tx.colorSpace=T.SRGBColorSpace
  tx.mapping=T.EquirectangularReflectionMapping
  return tx
}

function makeRenderer(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  return renderer
}

export class Stage {
  private river=new River()
  renderer:T.WebGLRenderer
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(42,1,.85,3820)
  chase:ChaseCamera
  carKind:CarKind='sedan'
  city:City
  materials:Materials
  sun=new T.DirectionalLight(sunAfternoon,2.52)
  sky=new T.HemisphereLight(daySky,dayFloor,1.81)
  shadowDirty=true
  quality:Quality='auto'
  pixelRatio=1
  yaw=0
  zoom=1
  mode:CameraMode='chase'
  shake=0
  night=0
  clock=0
  rain=0
  private rate=new FrameRate()
  get fps(){return this.rate.fps}
  get lowDetail(){return this.quality==='low'||this.quality==='auto'&&this.pixelRatio<.8}
  private lookBack=false
  inTunnel=false
  private focus=new T.Vector3()
  private altitude=0
  private lastNight=-1
  private lastMinute=-1
  private minutes=1052
  get playtime(){return this.minutes>=510&&this.minutes<1200&&this.rain<.56}
  private warmth=.26
  private lightPos=new T.Vector3(Infinity,0,Infinity)

  constructor(canvas:HTMLCanvasElement,world:CityData,readonly roads:Roads,mat:Materials,towers:TowerData) {
    this.materials=mat
    this.daytime(this.minutes)
    this.chase=new ChaseCamera(world,canvas,roads)
    this.renderer=makeRenderer(canvas)
    this.scene.background=envLight
    this.scene.fog=new T.Fog(0xdce3ea,95,278)
    this.scene.environment=makeEnvironment()
    this.scene.add(skyDome(mat.sky,mat.lights,this.scene.fog.color))
    this.city=new City(world,roads,mat,towers)
    this.scene.add(this.city.root,this.city.detail,this.sun,this.sun.target,this.sky)
    this.sun.layers.enable(RIVER_LAYER)
    this.sky.layers.enable(RIVER_LAYER)
    this.sun.castShadow=true
    this.sun.shadow.mapSize.set(2048,2048)
    Object.assign(this.sun.shadow.camera,{left:-77,right:77,bottom:-77,top:77,near:1,far:475})
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.bias=-.00015
    this.sun.shadow.normalBias=.064
    this.sun.shadow.radius=2
    this.setQuality('auto')
    window.addEventListener('resize',()=>this.resize())
  }
  releaseGraphics(...views:(T.Scene|undefined)[]){
    // Пока контекст потерян, снимаем обработчики старого рендерера.
    // Иначе при выгрузке квартала они удалят буферы уже в новом контексте.
    const materials=new Set<T.Material>()
    for(const scene of [this.scene,...views])scene?.traverse(o=>{
      if(o instanceof T.InstancedMesh)o.dispose()
      if(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Points||o instanceof T.Sprite){
        if(Array.isArray(o.material))for(const m of o.material)materials.add(m)
        else materials.add(o.material)
      }
    })
    for(const material of materials)material.dispose()
    this.scene.environment?.dispose()
    this.sun.shadow.dispose()
    this.sun.shadow.map=null
    this.renderer.dispose()
  }
  restoreGraphics(){
    this.renderer=makeRenderer(this.renderer.domElement)
    this.river=new River()
    this.materials.lights.riverMap.value=null
    this.materials.lights.riverY.value=999
    this.resize()
  }
  private targetRatio() {
    const cap=this.quality==='high'?4.4e6:this.quality==='auto'?2.35e6:1.04e6
    return Math.max(.52,Math.min(devicePixelRatio||1,this.quality==='high'?2:1.5,Math.sqrt(cap/(innerWidth*innerHeight))))
  }

  resize() {
    this.pixelRatio=Math.min(this.targetRatio(),this.pixelRatio)
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
    // setPixelRatio уже вызывает setSize. Одна смена масштаба должна
    // переопределять размеры буфера только один раз.
    this.renderer.getSize(drawingBuffer)
    if(drawingBuffer.x!==w||drawingBuffer.y!==h||this.renderer.getPixelRatio()!==this.pixelRatio)
      this.renderer.setDrawingBufferSize(w,h,this.pixelRatio)
    this.resizeShadows()
    this.camera.aspect=w/h
    this.camera.updateProjectionMatrix()
    this.shadowDirty=true
  }
  setQuality(quality: Quality) {
    this.quality=quality
    this.rate=new FrameRate()
    this.pixelRatio=this.targetRatio()
    this.resize()
  }
  private resizeShadows(){
    const size=this.lowDetail?1024:2048
    this.sun.shadow.mapSize.set(size,size)
    if(this.sun.shadow.map && this.sun.shadow.map.width!==size) {
      this.sun.shadow.map.dispose()
      this.sun.shadow.map=null
    }
  }
  measure(dt:number) {
    const next=this.rate.measure(dt,this.pixelRatio)
    if(this.quality!=='auto'||next===this.pixelRatio)return
    const scale=Math.min(next,this.targetRatio())
    if(Math.abs(this.pixelRatio-scale)>.04) {
      this.pixelRatio=scale
      this.rate.changed()
      this.resize()
    }
  }

  /** Условный ясный день конца лета. Положение солнца для широты
   * Москвы, полдень по летним часам, ночью переходим к лунному свету. */
  daytime(minutes:number){
    this.minutes=minutes
    this.night=Math.max(clamp((minutes-1140)/106,0,1),clamp((360-minutes)/95,0,1))
    const h=(minutes-810)*Math.PI/720
    const x=-.986*Math.sin(h),z=.815*Math.cos(h)-.094,y=.138+.555*Math.cos(h)
    const sun=this.materials.lights.sunward.value
    this.warmth=clamp((.62-y)/.58,0,1)
    // Небольшой запас у горизонта не даёт длинным теням
    // пересекать границу ближнего плана в центре кадра.
    sun.set(x,Math.max(.22,y),z).normalize()
    const n=this.night*this.night
    sun.set(mix(sun.x,.419,n),mix(sun.y,.67,n),mix(sun.z,-.614,n)).normalize()
  }

  // Тот же план ячеек, что при ходьбе по улице. За кадр строится
  // не более одной, по мере подхода к выходу с другой станции.
  warmStreet(p:{x:number;z:number}){
    const low=this.lowDetail
    this.city.root.visible=true
    if(this.city.update(p,low?163:212,low?465:this.quality==='high'?750:641))this.shadowDirty=true
  }

  frame(source:CameraTarget,dt:number,walking=false,snap=false,rear=false) {
    const {x,z,heading,speed:v}=source
    const p={x,z,heading,speed:v,y:source.y+ground(x,z)}
    this.clock+=dt
    const speed=walking?0:Math.min(Math.abs(p.speed),53)
    // С высоты над тоннелем была бы видна лишь улица над ним.
    const parking=garageLevel(x,z,source.y)!==undefined
    const below=source.y< -1.26||parking
    if(below!==this.inTunnel&&this.mode!=='chase')snap=true
    this.inTunnel=below
    const chase=this.mode==='chase'||below,wide=this.mode==='wide'
    const shake=this.shake*=Math.exp(-dt*7)
    if(chase){
      this.chase.update(this.camera,p,dt,this.zoom,this.carKind,walking,rear,snap,this.clock,shake)
      this.yaw=this.chase.yaw
      const frame=this.chase.framing
      if(frame)this.focus.set(frame.x,frame.base+Math.min(27,frame.height*.32),frame.z)
      else this.focus.set(p.x,p.y,p.z)
      this.altitude=walking?12:21
    }else{
      if(this.camera.fov!==42){
        this.camera.fov=42
        this.camera.near=.85
        this.camera.updateProjectionMatrix()
      }
      if(this.mode==='north')this.yaw=0
      else if(!walking || snap)this.yaw+=angleDiff(this.yaw,p.heading)*(snap?1:ease(5.1,dt))
      const h=this.yaw+(rear?Math.PI:0)
      const ux=Math.sin(h),uz=-Math.cos(h)
      const mobile=this.camera.aspect<1
      const k=clamp(speed/43,0,1)
      const tilt=wide?.32:(walking?.57:.48+k*.092)
      const base=walking?20:mobile?39:49
      const height=base*this.zoom*(wide?1.87:1)*(1+k*.61)
      const lead=height*(walking?.035:.09+k*.117)
      target.set(p.x+ux*lead,p.y,p.z+uz*lead)
      if(snap||this.lookBack!==rear || !this.altitude){
        this.focus.copy(target)
        this.altitude=height
      } else {
        this.focus.lerp(target,ease(13,dt))
        this.altitude=mix(this.altitude,height,ease(2.6,dt))
      }
      this.lookBack=rear
      const offset=this.altitude*Math.tan(tilt)
      position.set(this.focus.x-ux*offset+Math.sin(this.clock*71)*shake,this.focus.y+this.altitude,this.focus.z-uz*offset+Math.cos(this.clock*57)*shake)
      this.camera.position.copy(position)
      this.camera.up.set(ux,0,uz)
      this.camera.lookAt(this.focus)
    }
    this.camera.updateMatrixWorld()
    const low=this.lowDetail
    const range=chase?low?163:212:wide||this.zoom>1.3?255:184
    const far=chase?low?465:this.quality==='high'?750:641:range+66
    if(this.city.update(p,range,far))this.shadowDirty=true
    const fog=this.scene.fog as T.Fog
    fog.near=chase?54-this.rain*20:110-this.rain*46
    fog.far=chase?far*(1-this.rain*.48):295-this.rain*88
    const frame=chase&&this.chase.framing
    this.updateLight(frame?this.focus:p,snap,frame?clamp(Math.round(frame.width*.84),77,285):77)
    // Улица хранится в памяти для выезда, только вид из зала за глухой
    // стеной пропускает отрисовку кварталов. Знаки остаются видимы.
    this.city.root.visible=true
    if(parking){
      const eye=this.camera.position,m=this.camera.matrixWorld.elements
      const d=downRio(eye.x,eye.z)-garage.end
      const side=Math.abs(alongRio(eye.x,eye.z)-garage.axis)
      const inward=m[8]*front.s-m[10]*front.c
      this.city.root.visible=!(d>1&&(side>garage.half+.3*d||inward>.78))
      // Свет в зале зависит от глубины въезда, даже при взгляде наружу.
      const shade=clamp((downRio(x,z)-garage.end+5)/10,0,1)
      this.sky.intensity=mix(this.sky.intensity,2.35,shade)
      this.sky.color.lerp(garageLight,shade)
      this.sky.groundColor.lerp(garageBounce,shade)
      this.sun.intensity=mix(this.sun.intensity,.55,shade)
    }
    this.renderer.getDrawingBufferSize(drawingBuffer)
    proj.set(p.x,p.y+.85,p.z).applyMatrix4(this.camera.matrixWorldInverse)
    const lights=this.materials.lights
    // При осмотре с противоположной стороны дома не просвечиваем стену до машины.
    lights.depth.value=chase&&this.chase.showingFacade?0:-proj.z
    lights.carY.value=p.y
    proj.applyMatrix4(this.camera.projectionMatrix)
    const size=drawingBuffer.y*clamp((walking?3.5:6.7)/this.altitude,.07,.2)
    lights.screen.value.set((proj.x+1)*.5*drawingBuffer.x,(proj.y+1)*.5*drawingBuffer.y,size,size*1.16)
    lights.time.value=this.clock
    lights.rain.value=this.rain
    lights.night.value=this.night
  }
  private updateLight(p:{x:number;y:number;z:number},snap:boolean,reach:number) {
    const n=this.night
    const cloud=1-.78*this.rain
    const low=this.warmth
    this.sun.color.copy(sunAfternoon).lerp(sunset,low*.79).lerp(nightLight,n)
    this.sun.intensity=mix(3.38+low*.66,.54,n)*cloud
    this.sky.color.copy(daySky).lerp(nightSky,n)
    this.sky.groundColor.copy(dayFloor).lerp(duskFloor,n)
    this.sky.intensity=mix(1.39-.16*low,.58,n)
    this.scene.environmentIntensity=mix(.63,.27,n)
    const fog=this.scene.fog as T.Fog
    fog.color.copy(envLight).lerp(evening,low*low*.64).lerp(stormSky,this.rain).lerp(darkSky,n)
    const shadow=this.sun.shadow
    if(shadow.camera.right!==reach){
      // При осмотре весь фасад попадает в один кэш теней. При движении
      // возвращаем прежнюю детализацию в окрестности машины.
      Object.assign(shadow.camera,{left:-reach,right:reach,bottom:-reach,top:reach,far:475+2*(reach-77)})
      shadow.camera.updateProjectionMatrix()
      shadow.normalBias=.064*reach/77
      this.shadowDirty=true
    }
    if(this.lightPos.distanceToSquared(this.focus)>9**2 || this.shadowDirty || snap || Math.abs(this.lastNight-n)>.25 ||
        n<1 && Math.abs(this.minutes-this.lastMinute)>1.25){
      const x=Math.round(p.x/8)*8,z=Math.round(p.z/8)*8
      this.lightPos.copy(this.focus)
      const y=Math.round(p.y/4)*4
      this.sun.target.position.set(x,y,z)
      this.sun.position.copy(this.sun.target.position).addScaledVector(this.materials.lights.sunward.value,232+reach-77)
      this.lastMinute=this.minutes
      this.sun.target.updateMatrixWorld()
      this.renderer.shadowMap.needsUpdate=true
      this.shadowDirty=false
      this.lastNight=n
    }
  }
  draw(){
    this.river.update(this.renderer,this.scene,this.camera,this.materials.lights,
      !this.inTunnel&&!this.lowDetail)
    this.renderer.render(this.scene,this.camera)
  }
}
