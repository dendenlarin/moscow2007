import {entrances} from '../metro/street.ts'
import * as T from 'three'
import {dist2,gridKey,ungrid,type Vec} from '../math.ts'
import {CELL,roadClass,type Roads} from '../world/roads.ts'
import {courtyardLane} from './yards.ts'
import {track} from './railway.ts'
import {HOUSE,RAIL,TRAMLINE,PARK,GRASS,WALL,PATH,PITCH,type CityData} from '../world/tiles.ts'
import {ASPHALT,Batch,MEADOW,SLABS,white} from './batch.ts'
import {tube} from './tunnel.ts'
import {baseTile,sportsField} from './land.ts'
import {farBuilding} from './buildings.ts'
import {drawAprons} from './forecourt.ts'
import {terminus} from './petro-square.ts'
import {academicSquare} from './academic-square.ts'
import {zisMonument} from './zis.ts'
import {plaza} from './plazas.ts'
import {radialSights} from '../models/sights.ts'

type Tile=Vec & {mesh:T.Mesh}

/** Дальние кварталы сохраняют контур и высоту дома. Один буфер на 128 м,
 * без рельефных фасадов, уличной мебели, отдельных источников света и теней. */
export class Horizon {
  private cache=new Map<number,Tile>()
  private todo:number[]=[]
  private world:CityData
  private roads:Roads
  private material:T.Material
  private group:T.Group
  get count(){return this.cache.size}
  get pending(){return this.todo.length}
  constructor(root:T.Group,world:CityData,roads:Roads,material:T.Material){
    this.world=world
    this.roads=roads
    this.material=material
    this.group=root
  }
  remove(key:number){
    const t=this.cache.get(key)
    if(!t)return
    this.group.remove(t.mesh)
    t.mesh.geometry.dispose()
    this.cache.delete(key)
  }
  plan(p:Vec,range:number,details:Map<number,unknown>,building:number[]){
    const limit=range+CELL*.71
    for(const [key,t] of this.cache){
      if(dist2(p,t)>(limit+55)**2)this.remove(key)
    }
    const ordered:{key:number;distance:number}[]=[]
    const next=new Set(building)
    for(let i=Math.floor((p.x-range)/CELL);i<=Math.floor((p.x+range)/CELL);i++){
      for(let j=Math.floor((p.z-range)/CELL);j<=Math.floor((p.z+range)/CELL);j++){
        const key=gridKey(i,j)
        if(details.has(key)||this.cache.has(key)||next.has(key)||!this.world.ready(i,j))continue
        const d=((i+.5)*CELL-p.x)**2+((j+.5)*CELL-p.z)**2
        if(d<=limit*limit)ordered.push({key,distance:d})
      }
    }
    this.todo=ordered.sort((a,b)=>b.distance-a.distance).map(o=>o.key)
  }
  fill(budget=1.6){
    if(!this.todo.length)return
    const end=performance.now()+budget
    let built=0
    do{
      this.build(this.todo.pop()!)
    }while(this.todo.length&&++built<7&&performance.now()<end)
  }
  private build(key:number){
    const [i,j]=ungrid(key)
    const b=new Batch(),g=this.roads,x=i*CELL,z=j*CELL
    const central=(x+64)**2+(z+64)**2<2680**2
    baseTile(b,i,j,CELL,central?0xf9eee5:0xe9e3ca,central?SLABS:MEADOW,central?12:17,false)
    for(const f of this.world.owned(key)){
      if(f.kind===HOUSE){
        if(!radialSights.some(s=>dist2(s,f)<s.radius*s.radius))farBuilding(b,f,this.world)
      }else if(f.kind===PARK||f.kind===GRASS)b.plane(f.p,-.08,0xb7cfa9,MEADOW,16)
      else if(f.kind===PITCH&&f.style!==1)sportsField(b,f)
      else if(f.kind===PATH&&(f.style===2||f.style>=5))courtyardLane(b,f)
      else if(f.kind===RAIL||f.kind===TRAMLINE)track(b,f,f.kind===TRAMLINE,g,this.world)
      else if(f.kind===WALL){
        for(let l=2;l<f.p.length;l+=2){
          const x=f.p[l-2],z=f.p[l-1],dx=f.p[l]-x,dz=f.p[l+1]-z
          b.box(x+dx/2,0,z+dz/2,Math.hypot(dx,dz)+.2,13.8,4.7,0xa4422d,Math.atan2(dz,dx))
        }
      }
    }
    plaza(b,key)
    academicSquare(b,key)
    zisMonument(b,key)
    terminus(b,key)
    entrances(b,key)
    drawAprons(b,key)
    for(const id of g.grid.get(key)??[]){
      if(roadClass(g.attr[id])>7)continue
      const a=g.a[id],d=g.b[id]
      if(g.raised(id)){
        const ux=g.x[d]-g.x[a],uz=g.z[d]-g.z[a]
        b.profile=(px,pz)=>g.level(id,Math.max(0,Math.min(1,((px-g.x[a])*ux+(pz-g.z[a])*uz)/(g.len[id]**2))),px,pz)
      }
      b.strip(g.x[a],g.z[a],g.x[d],g.z[d],.063,.063,g.width[id],white,ASPHALT,g.width[id]/12,g.len[id]/12)
      if(g.below(id)){
        const ux=(g.x[d]-g.x[a])/g.len[id],uz=(g.z[d]-g.z[a])/g.len[id]
        tube(b,g,id,(end,side,y)=>[g.x[end?d:a]-side*uz,y,g.z[end?d:a]+side*ux],false)
      }
      b.profile=undefined
    }
    const mesh=new T.Mesh(b.geometry(),this.material)
    mesh.matrixAutoUpdate=false
    mesh.name='Панорама'
    this.cache.set(key,{mesh,x:x+64,z:z+64})
    this.group.add(mesh)
  }
}
