import * as T from 'three'
import type {TransitVehicle} from '../game/transit.ts'
import {clamp,dist2,TAU,type Vec} from '../math.ts'
import {CAR_LIGHTS,CAR_SIZE} from '../models/cars.ts'
import {sides} from '../models/cars/mesh.ts'
import {shapes} from '../models/cars/spec.ts'
import {lineBody,lineLeaf,lineSpec,type LineKind} from '../models/cars/line.ts'
import type {Stage} from './stage.ts'

type Decals={add(x:number,y:number,z:number,heading:number,sx:number,sz:number,color:number,
  power:number,pitch:number,roll:number,level:number):void}
type Effects={shadows:Decals;halo:Decals;glow:Decals;spots:Decals}
type View={
  id:TransitVehicle['id'];kind:LineKind;mesh:T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>
  drive:T.Vector4;spin:number;leaves?:T.InstancedMesh;open:number
}
const capacity=6
function distance2(c:TransitVehicle,focus:Vec){
  if(c.active===false||!Number.isFinite(c.y+c.heading+c.speed+c.doors+(c.pitch??0)+(c.roll??0)))return Infinity
  const d=dist2(focus,c)
  return Number.isFinite(d)?d:Infinity
}

function release(v:View){
  v.mesh.removeFromParent()
  v.mesh.material.dispose()
  v.leaves?.dispose()
}

// Колёса, фары и маршрутное табло остаются частью одного буфера кузова.
// linePart.x — продольная координата оси, linePart.y — оптика (1) или табло (2).
function paint(drive:T.Vector4){
  const m=new T.MeshLambertMaterial({vertexColors:true})
  m.onBeforeCompile=shader=>{
    shader.uniforms.lineDrive={value:drive}
    shader.vertexShader=`
      attribute vec2 linePart;
      uniform vec4 lineDrive;
      varying float lineGlow;
    `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      mat2 spin=mat2(lineDrive.x,lineDrive.y,-lineDrive.y,lineDrive.x);
      if(linePart.x!=0.)objectNormal.yz=spin*objectNormal.yz;
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(linePart.x!=0.){
        vec2 pivot=vec2(lineDrive.z,linePart.x);
        transformed.yz=pivot+spin*(position.yz-pivot);
      }
      lineGlow=linePart.y>1.5 ? .47+lineDrive.w :
        linePart.y*lineDrive.w*(position.z<0.?1.6:.6);
    `)
    shader.fragmentShader='varying float lineGlow;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*lineGlow;
      `)
  }
  m.customProgramCacheKey=()=> 'line-cars-v1'
  return m
}

const leaf=new T.Object3D()
function poseDoors(mesh:T.InstancedMesh,kind:LineKind,t:number){
  const w=shapes[kind].body/2
  if(kind==='van'){
    // Сначала ролики выводят дверь за плоскость борта, затем она уходит назад.
    const slide=clamp((t-.12)/.88,0,1)
    leaf.position.set(w-.022+.133*Math.min(1,t/.12),0,lineSpec.van.doors[0].z+slide*1.107)
    leaf.scale.setScalar(1)
    leaf.rotation.y=0
    leaf.updateMatrix()
    mesh.setMatrixAt(0,leaf.matrix)
  }else{
    const angle=t*Math.PI/2,cs=Math.cos(angle),sn=Math.sin(angle)
    let i=0
    for(const {z,half} of lineSpec.bus.doors)for(const s of sides){
      const r=half/2-.032
      leaf.position.set(w-.041-r*sn,0,z+s*(half-.032-r*cs))
      leaf.rotation.y=s*angle
      leaf.scale.set(1,1,half)
      leaf.updateMatrix()
      mesh.setMatrixAt(i++,leaf.matrix)
    }
  }
  mesh.instanceMatrix.needsUpdate=true
  mesh.computeBoundingSphere()
}

const point=new T.Vector3()
function effects(pool:Effects,stage:Stage,c:TransitVehicle,mesh:T.Mesh){
  const {x,y,z,heading:h,pitch=0,roll=0}=c
  const {width:w,length:l}=CAR_SIZE[c.kind],q=mesh.quaternion
  // Decals обычно прибавляет ground(x,z). Здесь уровень уже абсолютный.
  pool.shadows.add(x,.017,z,h,w*1.37,l*1.3,0x0a0b12,1,pitch,roll,y)
  point.set(0,1,0).applyQuaternion(q)
  const level=y+(.27*point.z-.28*point.x)/point.y
  pool.shadows.add(x+.28,.021,z-.27,h,w*1.43,l*1.28,0x15161a,1,pitch,roll,level)
  const n=stage.night,brake=Math.abs(c.speed)<=.2&&c.doors>0
  if(!brake&&n<=.1)return
  const {front,rear}=CAR_LIGHTS[c.kind],camera=stage.camera.position
  const toward=(camera.x-x)*Math.sin(h)-(camera.z-z)*Math.cos(h)
  for(const s of sides){
    if(toward<0){
      const d=brake?1.18:.66
      point.set(s*rear.x,rear.y,rear.z+.09).applyQuaternion(q).add(mesh.position)
      pool.halo.add(point.x,0,point.z,h,d,d*.68,0xff250c,(brake?.76:.22)+n*.57,pitch,roll,point.y)
    }else if(n>.09){
      point.set(s*front.x,front.y,front.z-.09).applyQuaternion(q).add(mesh.position)
      pool.halo.add(point.x,0,point.z,h,.82+n,.61+n,0xffefd7,1.3*n,pitch,roll,point.y)
    }
    point.set(s*rear.x,0,rear.z+.35).applyQuaternion(q).add(mesh.position)
    pool.glow.add(point.x,.036,point.z,h,2,2.1,0xf32a0f,brake?.69:.29,pitch,roll,point.y)
    if(n>.01){
      point.set(s*front.x,0,front.z-3.7).applyQuaternion(q).add(mesh.position)
      pool.spots.add(point.x,.038,point.z,h,3.8,11.5,0xffe6b3,.56*n,pitch,roll,point.y)
    }
  }
}

/** Только рейсовые машины. Геометрия общая для каждого типа и уровня детализации. */
export class LineCars {
  private views:View[]=[]
  private geometries=new Map<string,T.BufferGeometry>()
  private trim=new T.MeshLambertMaterial({vertexColors:true})
  private pools?:Effects

  constructor(pools?:Effects){this.pools=pools}

  private geometry(kind:LineKind,part:'near'|'far'|'leaf'){
    const key=kind+part
    let g=this.geometries.get(key)
    if(!g){
      g=part==='leaf'?lineLeaf(kind):lineBody(kind,part==='near')
      this.geometries.set(key,g)
    }
    return g
  }

  update(stage:Stage,focus:Vec,cars:readonly TransitVehicle[],dt:number){
    // В обычном кадре все шесть рейсов помещаются без сортировки и копирования.
    const list=cars.length<=capacity?cars:[...cars]
      .sort((a,b)=>distance2(a,focus)-distance2(b,focus)).slice(0,capacity)
    for(const v of this.views)v.mesh.visible=false
    for(const c of list){
      const d=distance2(c,focus)
      if(d>190**2)continue
      const {id,kind}=c
      let v=this.views.find(a=>a.kind===kind&&a.id===id)
      const near=d<((stage.lowDetail?38:58)+(v?.leaves?.visible?5:0))**2
      const g=this.geometry(kind,near?'near':'far')
      if(!v){
        const drive=new T.Vector4()
        const mesh=new T.Mesh(g,paint(drive))
        mesh.name=kind+' '+lineSpec[kind].route+' #'+id
        mesh.receiveShadow=true
        stage.scene.add(mesh)
        this.views.push(v={id,kind,mesh,drive,spin:0,open:-1})
      }
      const {mesh}=v
      mesh.visible=true
      mesh.geometry=g
      mesh.position.set(c.x,c.y,c.z)
      mesh.rotation.set(c.pitch??0,-c.heading,c.roll??0,'YXZ')
      const r=shapes[kind].wheel
      v.spin=(v.spin-c.speed*dt/r)%TAU
      v.drive.set(Math.cos(v.spin),Math.sin(v.spin),r,stage.night)
      if(near){
        if(!v.leaves){
          const leaves=v.leaves=new T.InstancedMesh(this.geometry(kind,'leaf'),this.trim,kind==='bus'?6:1)
          leaves.instanceMatrix.setUsage(T.DynamicDrawUsage)
          leaves.receiveShadow=true
          mesh.add(leaves)
        }
        v.leaves.visible=true
        const t=clamp(c.doors,0,1)
        if(v.open!==t){
          poseDoors(v.leaves,kind,t)
          v.open=t
        }
      }else if(v.leaves)v.leaves.visible=false
      if(this.pools)effects(this.pools,stage,c,mesh)
    }
    for(let i=this.views.length-1;i>=0;i--){
      const v=this.views[i]
      if(v.mesh.visible||list.some(c=>c.id===v.id&&c.kind===v.kind))continue
      release(v)
      this.views.splice(i,1)
    }
  }

  dispose(){
    for(const v of this.views)release(v)
    this.views.length=0
    for(const g of this.geometries.values())g.dispose()
    this.geometries.clear()
    this.trim.dispose()
  }
}
