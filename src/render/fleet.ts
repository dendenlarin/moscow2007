import * as T from 'three'
import {dist2,randomSequence,type Vec} from '../math.ts'
import {passengerShip} from '../models/ship.ts'
import {interval,period,shipAt,waterline} from '../world/shipping.ts'
import {DATUM} from '../world/relief.ts'
import {RIVER_LAYER} from './river.ts'
import type {Stage} from './stage.ts'

/** Две расходящиеся волны, светлая пена за винтами и носовой вал.
 * Прозрачность убывает к краям и вдоль следа. */
function foam(){
  const pos:number[]=[],rgba:number[]=[],index:number[]=[]
  const rnd=randomSequence(83)
  for(const sign of [-1,1])for(let row=0;row<3;row++){
    const n=28
    for(let i=0;i<=n;i++){
      const t=i/n,q=pos.length/3
      const x=(row===0?-18.1:18)-t*(row===0?39:73)
      const width=row===0?.81+t: .19+t*.64
      const d=(row===0?1.26+t*1.52:1.55+t*(row===1?17:13))+.33*rnd()
      for(const s of [-1,0,1]){
        pos.push(x,.055+row*.014,sign*(d+s*width))
        const f=(row===2?.44:.82)*(1-t)**1.37*(.37+.63*rnd())
        rgba.push(.65,.86,.93,s===0?f:0)
      }
      if(i)for(let k=q;k<q+2;k++)index.push(k-3,k-2,k,k,k-2,k+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  geo.setIndex(index)
  return new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false}))
}

export class Fleet{
  private ships:T.Group[]=[]
  private prototype?:T.Group
  private light=new T.Color()
  private foam?:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
  private visible=false
  /** Ближайшее судно в кадре. По нему звучит двигатель. */
  nearest?:Vec&{slow:boolean;distance:number}
  constructor(private stage:Stage){}
  private create(){
    if(!this.prototype){
      this.prototype=passengerShip()
      const hull=this.prototype.children[0] as T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>
      hull.layers.enable(RIVER_LAYER)
      hull.receiveShadow=true
      hull.material.onBeforeCompile=shader=>{
        shader.uniforms.deckLight={value:this.light}
        shader.fragmentShader='uniform vec3 deckLight;\n'+shader.fragmentShader
          .replace('#include <opaque_fragment>',`
            float glass=step(.024,vColor.b)*step(vColor.r,.063)*step(vColor.b,.28);
            outgoingLight+=deckLight*(.065+.71*glass);
            #include <opaque_fragment>
          `)
      }
      this.foam=foam()
    }
    const group=new T.Group()
    group.add(this.prototype.clone(),this.foam!.clone())
    this.ships.push(group)
    this.stage.scene.add(group)
    return group
  }
  update(p:Vec,clock:number){
    const far=this.stage.lowDetail?455:655
    let visible=0
    this.nearest=undefined
    if(p.x> -5200-far&&p.x<2300+far&&p.z> -150-far&&p.z<4650+far){
      for(let i=0;i<Math.round(period/interval);i++){
        const point=shipAt(clock+interval*i)
        const d2=dist2(p,point)
        if(d2>far*far)continue
        const distance=Math.sqrt(d2)
        if(!this.nearest||distance<this.nearest.distance)this.nearest={x:point.x,z:point.z,slow:point.slow,distance}
        const ship=this.ships[visible++]??this.create()
        ship.visible=true
        ship.position.set(point.x,waterline-DATUM,point.z)
        ship.rotation.y=point.rotation
        const hull=ship.children[0],wake=ship.children[1]
        hull.position.y=.044*Math.sin(clock*1.179+i)
        hull.rotation.x=.014*Math.cos(clock*1.385+i)
        hull.rotation.z=.0029*Math.sin(clock*.831)
        wake.visible=!point.slow
        wake.scale.z=1+.031*Math.sin(clock*2.7+i)
      }
    }
    if(!visible&&!this.visible)return
    this.visible=!!visible
    for(let i=visible;i<this.ships.length;i++)this.ships[i].visible=false
    this.light.setRGB(.75,.446,.173).multiplyScalar(this.stage.night)
    if(this.foam)this.foam.material.opacity=.86-this.stage.night*.67
  }
}
