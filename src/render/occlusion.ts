import * as T from 'three'
import {dist2,type Vec} from '../math.ts'
import {HOUSE,type CityData} from '../world/tiles.ts'
import type {Plant,Prop} from './streets.ts'

const side=512,step=.68,span=side*step

/** Одноканальная карта затенения поверхности у оснований стен и под кронами.
 * Один тексель на 68 см. Сетка привязана к миру, на ходу обновляется через
 * несколько десятков метров и не требует отдельной сцены или вызова отрисовки. */
export class Shade {
  private pixels=new Uint8Array(side*side)
  readonly texture=new T.DataTexture(this.pixels,side,side,T.RedFormat)
  readonly frame=new T.Vector3(0,0,1/span)
  private focus={x:Infinity,z:Infinity}
  constructor(){
    this.texture.magFilter=this.texture.minFilter=T.LinearFilter
    this.texture.needsUpdate=true
  }
  private radial(x:number,z:number,r:number,dark:number,base:number){
    x=(x-this.frame.x)/step-.5
    z=(z-this.frame.y)/step-.5
    const radius=r/step,inv=1/(radius*radius)
    const min=Math.max(0,Math.ceil(x-radius)),max=Math.min(side-1,Math.floor(x+radius))
    const end=Math.min(side-1,Math.floor(z+radius))
    for(let i=Math.max(0,Math.ceil(z-radius));i<=end;i++){
      const dz=(z-i)*(z-i)
      for(let j=min;j<=max;j++){
        const d=dz+(x-j)*(x-j)
        const weight=1-d*inv
        if(weight<=0)continue
        const value=(dark*weight+base/(1+d*1.1))*weight
        const n=i*side+j
        if(value>this.pixels[n])this.pixels[n]=value
      }
    }
  }
  update(p:Vec,trees:Plant[],props:Prop[],world:CityData,visible:Iterable<number>,force:boolean){
    if(!force&&dist2(this.focus,p)<31**2)return
    this.focus={x:p.x,z:p.z}
    this.frame.set(Math.round(p.x/step)*step-span/2,Math.round(p.z/step)*step-span/2,1/span)
    this.pixels.fill(0)
    for(const key of visible)for(const h of world.owned(key)){
      if(h.kind!==HOUSE||h.minX>p.x+155||h.maxX<p.x-155||h.minZ>p.z+155||h.maxZ<p.z-155)continue
      const w=Math.min(6.7,2.1+h.height*.12)
      for(let k=-1;k<(h.holes?.length??0);k++){
        const loop=k<0?h.p:h.holes![k]
        for(let i=0,j=loop.length-2;i<loop.length;j=i,i+=2){
          const dx=loop[j]-loop[i],dz=loop[j+1]-loop[i+1]
          const count=Math.ceil(Math.hypot(dx,dz)/1.53)
          for(let n=0;n<count;n++)this.radial(loop[i]+dx*n/count,loop[i+1]+dz*n/count,w,99,68)
        }
      }
    }
    for(const obj of props)this.radial(obj.x,obj.z,obj.kind==='kiosk'||obj.kind==='stop'?3.4:1.75,52,79)
    for(const plant of trees)this.radial(plant.x,plant.z,plant.r*1.73,88,116)
    this.texture.needsUpdate=true
  }
}
