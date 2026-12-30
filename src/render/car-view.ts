import {clamp} from '../math.ts'
import {Frustum,Matrix4,Sphere,type Camera} from 'three'
import type {Vehicle} from '../game/physics.ts'
import {CAR_SIZE} from '../models/cars/spec.ts'
import {grade} from '../world/grade.ts'
import {ground} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'

/** Ширина перехода 36 м. Не зависит от направления камеры. */
export function carVisibility(distance2:number,radius:number){
  if(distance2<=(radius-36)**2)return 1
  if(distance2>=radius*radius)return 0
  const t=clamp((radius-Math.sqrt(distance2))/36,0,1)
  return t*t*(3-2*t)
}

// Смена модели с запасом, чтобы на границе машина не мигала при торможении.
export function detailedNeighbor(d2:number,low:boolean,previous=false){
  return d2<=((low?42:70)+(previous?8:0))**2
}

/** До добавления машины в общую группу отсеиваем тех, кто за кадром.
 * В запас входят тень, наклон кузова и пятно света перед автобусом. */
export class CarView {
  private frustum=new Frustum()
  private clip=new Matrix4()
  private sphere=new Sphere()
  update(camera:Camera){
    this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  }
  visible(x:number,y:number,z:number,lit:boolean){
    this.sphere.center.set(x,y+1,z)
    this.sphere.radius=lit?18:10
    return this.frustum.intersectsSphere(this.sphere)
  }
}

type Tilt={x:number;y:number;z:number;heading:number;kind:Vehicle['kind'];level:number;shadow:number;pitch:number;roll:number}
export class ParkedGrades {
  private cache=new WeakMap<Vehicle,Tilt>()
  get(car:Vehicle,roads:Roads){
    const {x,y,z,heading,kind}=car
    const saved=this.cache.get(car)
    if(saved&&saved.x===x&&saved.z===z&&saved.y===y&&saved.heading===heading&&saved.kind===kind)return saved
    const s=Math.sin(heading),c=Math.cos(heading),size=CAR_SIZE[kind]
    const tilt={x,y,z,heading,kind,level:ground(x,z),shadow:ground(x+.28,z-.27),
      pitch:Math.atan(grade(x,z,s,-c,size.length*.64,roads,y)),
      roll:Math.atan(grade(x,z,c,s,size.width*.88,roads,y))}
    this.cache.set(car,tilt)
    return tilt
  }
}
