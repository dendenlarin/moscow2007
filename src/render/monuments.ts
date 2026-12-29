import * as T from 'three'
import ModelWorker from '../models/sight.worker.ts?worker&inline'
import {deserializeGeometry,type MeshData} from '../models/mesh-data.ts'
import {sights,type Sight} from '../models/sights.ts'
import {dist2,type Vec} from '../math.ts'
import {DATUM,ground} from '../world/relief.ts'
import {floodlighting,type Lighting} from './materials.ts'
import {RIVER_LAYER} from './river.ts'

type Pending={done:Promise<void>;resolve:()=>void;sight:Sight & Vec}

/** Запас в 300 м даёт больше четырёх секунд даже на большой скорости.
 * При переносе сразу к памятнику дожидаемся его вместе с кварталами. */
export class Monuments {
  private worker?:Worker
  private jobs=new Map<string,Pending>()
  private models=new Map<string,T.Mesh>()
  private visible=new Set<string>()
  private needed:Promise<void>[]=[]

  constructor(private root:T.Group,private lights:Lighting,private changed:()=>void){
    try{
      this.worker=new ModelWorker()
      this.worker.onmessage=({data}:{data:{id:string;model:MeshData}})=>{
        if(this.jobs.has(data.id))this.finish(data.id,deserializeGeometry(data.model))
      }
      this.worker.onerror=event=>{event.preventDefault();this.fallback()}
      this.worker.onmessageerror=()=>this.fallback()
    }catch{this.fallback()}
  }

  private finish(id:string,g:T.BufferGeometry){
    const {resolve,sight:s}=this.jobs.get(id)!
    this.jobs.delete(id)
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}))
    mesh.name=s.name
    mesh.position.set(s.x,s.elevation===undefined?ground(s.x,s.z):s.elevation-DATUM,s.z)
    mesh.rotation.y=s.rotation
    mesh.matrixAutoUpdate=false
    mesh.updateMatrix()
    mesh.castShadow=mesh.receiveShadow=true
    mesh.layers.enable(RIVER_LAYER)
    floodlighting(mesh,this.lights,s.range)
    mesh.visible=this.visible.has(id)
    this.models.set(id,mesh)
    this.root.add(mesh)
    if(mesh.visible)this.changed()
    resolve()
  }

  private profile(s:Sight & Vec){
    if(!s.samples)return
    const base=s.elevation===undefined?ground(s.x,s.z):s.elevation-DATUM
    return s.samples.map(p=>ground(p.x,p.z)-base)
  }

  private build(id:string){
    const sight=this.jobs.get(id)!.sight
    const obj=sight.build(this.profile(sight))
    this.finish(id,(obj.children[0] as T.Mesh).geometry)
  }

  private fallback(){
    this.worker?.terminate()
    this.worker=undefined
    for(const id of this.jobs.keys())this.build(id)
  }

  private enqueue(s:Sight & Vec){
    const job=this.jobs.get(s.id)
    if(job)return job.done
    let finish!:()=>void
    const done=new Promise<void>(resolve=>{finish=resolve})
    this.jobs.set(s.id,{done,resolve:finish,sight:s})
    if(this.worker)this.worker.postMessage({id:s.id,levels:this.profile(s)})
    else this.build(s.id)
    return done
  }

  plan(p:Vec,panorama:number){
    this.needed=[]
    this.visible.clear()
    for(const s of sights){
      const range=s.range??panorama+s.radius+175
      const d=dist2(s,p),show=d<range*range
      if(show)this.visible.add(s.id)
      const model=this.models.get(s.id)
      if(model)model.visible=show
      else if(d<(range+300)**2){
        const done=this.enqueue(s)
        if(show)this.needed.push(done)
      }
    }
  }

  ready(){return Promise.all(this.needed)}
}
