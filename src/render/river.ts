import * as T from 'three'
import {gridKey} from '../math.ts'
import {CELL} from '../world/roads.ts'
import {DATUM,relief} from '../world/relief.ts'
import type {Lighting} from './materials.ts'

// В отражение попадают только крупные статические ориентиры,
// мосты и небоскрёбы, без дорожного трафика и без самой реки.
export const RIVER_LAYER=1

function surface(p:T.Vector3){
  if(!relief)return
  const i=Math.floor(p.x/CELL),j=Math.floor(p.z/CELL)
  let d=270**2,y
  for(let x=i-2;x<=i+2;x++)for(let z=j-2;z<=j+2;z++){
    const block=relief.banks.get(gridKey(x,z))
    if(!block?.[2])continue
    const dist=((x+.5)*CELL-p.x)**2+((z+.5)*CELL-p.z)**2
    if(dist<d){y=block[2]*.1-DATUM;d=dist}
  }
  return y
}

export class River {
  private target=new T.WebGLRenderTarget(416,248,{generateMipmaps:false})
  private view=new T.PerspectiveCamera()
  private from=new T.Vector3()
  private direction=new T.Vector3()
  private forward=new T.Vector3()
  private clear=new T.Color()
  private time=-1
  private light=-2
  private level=Infinity
  private fov=0
  private aspect=0
  constructor(){this.view.layers.set(RIVER_LAYER)}
  update(r:T.WebGLRenderer,scene:T.Scene,c:T.PerspectiveCamera,l:Lighting,active:boolean){
    const y=active?surface(c.position):undefined
    const now=l.time.value
    if(y===undefined||c.position.y<y+.5||c.position.y>y+108){
      l.riverY.value=999
      return
    }
    const distance=this.from.distanceToSquared(c.position)
    c.getWorldDirection(this.direction)
    const dot=this.forward.dot(this.direction)
    const refresh=distance>.08||dot<.99995||Math.abs(c.fov-this.fov)>.4||
      Math.abs(this.light-l.night.value)>.02||now-this.time>.79
    // Переиспользуем матрицу вместе с текстурой, поэтому изображение не
    // приклеено к экрану, даже пока камера едет между двумя обновлениями.
    if(this.level!==y||distance>14**2||dot<.94||c.aspect!==this.aspect||(refresh&&now-this.time>.112)){
      this.time=now
      this.level=y
      this.from.copy(c.position)
      this.forward.copy(this.direction)
      this.fov=c.fov
      this.aspect=c.aspect
      this.light=l.night.value
      const v=this.view
      v.position.copy(c.position)
      v.position.y=2*y-v.position.y
      this.direction.y*=-1
      v.up.set(0,1,0).applyQuaternion(c.quaternion)
      v.up.y*=-1
      v.lookAt(this.direction.add(v.position))
      v.fov=Math.min(118,c.fov*1.23)
      v.aspect=c.aspect
      v.near=.86
      v.far=2150
      v.updateProjectionMatrix()
      v.updateMatrixWorld()
      l.riverProjection.value.multiplyMatrices(v.projectionMatrix,v.matrixWorldInverse)
      const bg=scene.background,shadow=r.shadowMap.needsUpdate,depth=l.depth.value,target=r.getRenderTarget()
      const alpha=r.getClearAlpha()
      r.getClearColor(this.clear)
      try{
        scene.background=null
        r.shadowMap.needsUpdate=false
        l.riverY.value=999
        l.riverMap.value=null
        l.depth.value=0
        r.setRenderTarget(this.target)
        r.setClearColor(0,0)
        r.render(scene,v)
      }finally{
        r.setRenderTarget(target)
        r.setClearColor(this.clear,alpha)
        r.shadowMap.needsUpdate=shadow
        scene.background=bg
        l.depth.value=depth
      }
    }
    l.riverMap.value=this.target.texture
    l.riverY.value=y
  }
}
