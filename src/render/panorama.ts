import * as T from 'three'
import {dist2,gridKey,ungrid,type Vec} from '../math.ts'
import {Panorama,SIDE,STEP,X0,Z0} from '../world/panorama.ts'
import {novoHeight} from '../world/cheryomushki-south-03.ts'
import {academicWestHeight} from '../world/academic-west.ts'
import {kotlovkaEastHeight} from '../world/kotlovka-east.ts'
import {DATUM,ground,relief} from '../world/relief.ts'
import {Batch,tint} from './batch.ts'
import {RIVER_LAYER} from './river.ts'
import {distanceFog,type Lighting} from './materials.ts'

const groundColors=[0xafa688,0x928779,0x809750,0x455936,0x598391]
const paints=[0xe6ccaa,0xdbcdb7,0xbd9673,0xcac0b4,0xba9e80,0xbeb9b0,0x829998,0xaeaca1]
const n=SIDE/STEP

function land(batch:Batch,map:Panorama,x:number,z:number){
  const base=batch.size
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const u=x+i*STEP,v=z+j*STEP
    const cover=map.zone(u,v)
    const water=cover===4&&relief?.banks.get(gridKey(Math.floor(u/128),Math.floor(v/128)))?.[2]
    const y=water?water*.1-DATUM:ground(u,v)
    batch.put([u,y-2.65,v],groundColors[cover],0,1,0,0,0,0)
    if(i===0||j===0)continue
    const a=base+j*(n+1)+i
    batch.index.push(a,a-n-1,a-n-2,a,a-n-2,a-1)
  }
  // Низкие кроны на месте архивных лесопарков. Соседние стороны
  // имеют разный оттенок, квадраты не пересекаются по высоте.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=x+i*STEP,v=z+j*STEP
    if(map.zone(u,v)!==3)continue
    const r=(Math.imul(u,331)+Math.imul(v,1709))>>>5&255
    const px=u+(r%11)-5,pz=v+(r%13)-6
    const level=ground(u,v)
    batch.level=level
    const s=13+r%6,h=6+r%8,c=r%3?0x667946:0x51683c
    const k=batch.size
    for(let d=0;d<6;d++){
      const a=d*Math.PI/3,dx=Math.sin(a),dz=Math.cos(a)
      batch.put([px+s*dx,-3,pz+s*dz],0x384931,dx,.24,dz,1,px,pz)
      batch.put([px+s*.81*dx,h-2+r%3,pz+s*.81*dz],c,.64*dx,.76,.64*dz,1,px,pz)
    }
    batch.put([px,h+2,pz],0x899855,0,1,0,1,px,pz)
    for(let i=0;i<12;i+=2){
      const a=k+i,b=k+(i+2)%12
      batch.index.push(a,b,b+1,a,b+1,a+1,a+1,b+1,k+12)
    }
  }
}

export function distantMesh(map:Panorama,key:number){
  const [i,j]=ungrid(key)
  const batch=new Batch()
  land(batch,map,i*SIDE,j*SIDE)
  for(const rows of map.houses.get(key)??[]){
    for(let k=0;k<rows.length;k+=8){
      const x=X0+rows[k]+rows[k+1]*256,z=Z0+rows[k+2]+rows[k+3]*256
      const w=rows[k+4],d=rows[k+5],raw=rows[k+6],attr=rows[k+7]
      const h=j===17&&(i===-7||i===-8)?novoHeight(x,z,w,d,raw,attr):
        (i===-4||i===-3)&&(j===14||j===15)?kotlovkaEastHeight(x,z,w,d,raw,attr):
        i>=-8&&i<=-6&&(j===12||j===13)?academicWestHeight(x,z,w,d,raw,attr):raw
      const tinting=.68+((x^z)&15)*.024
      batch.level=ground(x,z)
      const start=batch.size
      batch.box(x,-6,z,w,h+6,d,tint(paints[attr&7],tinting),(attr>>3)*Math.PI/32,0x76746d)
      for(let v=start;v<batch.size;v++){
        batch.uv[v*2]=x
        batch.uv[v*2+1]=z
      }
    }
  }
  return batch.geometry()
}

const material=(lights:Lighting,threshold:{value:number})=>{
  const m=new T.MeshLambertMaterial({vertexColors:true})
  m.onBeforeCompile=shader=>{
    shader.uniforms.nearby=threshold
    shader.uniforms.night=lights.night
    const vars='varying vec3 vPlace; varying float vBlock;\n'
    shader.vertexShader=vars+'attribute float tile;uniform float nearby;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vPlace=position;
        vBlock=normal.y>.93?0.:tile;
        float r=distance(cameraPosition.xz,uv);
        if(tile>.5&&r<nearby)transformed=vec3(uv.x,-280.,uv.y);
        if(tile<.5)transformed.y-=24.*(1.-smoothstep(185.,340.,distance(cameraPosition.xz,position.xz)));
      `)
    shader.vertexShader=distanceFog(shader.vertexShader)
    shader.fragmentShader=vars+'uniform float night;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        if(vBlock>1.5){
          vec2 pos=vec2(vPlace.x*.34+vPlace.z*.28,vPlace.y*.312);
          vec2 pane=abs(fract(pos)-.5);
          float lines=(1.-smoothstep(.17,.3,pane.x))*(1.-smoothstep(.2,.34,pane.y));
          float light=step(.73,fract(dot(floor(pos),vec2(.23713,.4131))));
          outgoingLight*=1.-lines*.42;
          outgoingLight+=lines*night*light*vec3(.62,.44,.27);
        }
        #include <opaque_fragment>
      `)
  }
  m.customProgramCacheKey=()=> 'distant-v1'
  return m
}

type Block=Vec&{mesh:T.Mesh}
/** Под детальными кварталами продолжается сетка земли. Модели домов
 * переключаются целиком по центру каждого корпуса в вершинном шейдере. */
export class BackgroundCity{
  private cache=new Map<number,Block>()
  private todo:number[]=[]
  private data?:Panorama
  private threshold={value:550}
  private mat:T.Material
  private anchor:Vec={x:Infinity,z:Infinity}
  private radius=0
  private root=new T.Group()
  private loading=Panorama.load().then(a=>{this.data=a}).catch(err=>console.warn('Дальний план недоступен',err))
  constructor(parent:T.Group,lights:Lighting){
    parent.add(this.root)
    this.mat=material(lights,this.threshold)
  }
  get count(){return this.cache.size}
  get pending(){return this.todo.length}
  async prepare(p:Vec){
    await Promise.race([this.loading,new Promise(resolve=>setTimeout(resolve,750))])
    this.plan(p,641)
    while(this.todo.length){
      this.fill(5)
      if(this.todo.length)await new Promise<void>(resolve=>setTimeout(resolve,0))
    }
  }
  plan(p:Vec,near:number){
    this.root.visible=near>=400
    if(!this.root.visible)return
    this.threshold.value=near+4
    const radius=near<500?1536:2450
    if(!this.data||this.radius===radius&&dist2(this.anchor,p)<114**2)return
    this.radius=radius
    this.anchor={x:p.x,z:p.z}
    for(const [key,t] of this.cache){
      if(dist2(t,p)>(radius+SIDE)**2){
        this.root.remove(t.mesh)
        t.mesh.geometry.dispose()
        this.cache.delete(key)
      }
    }
    const list:{key:number,d:number}[]=[]
    if(radius)for(let i=Math.floor((p.x-radius)/SIDE);i<=Math.floor((p.x+radius)/SIDE);i++)
      for(let j=Math.floor((p.z-radius)/SIDE);j<=Math.floor((p.z+radius)/SIDE);j++){
        const d=((i+.5)*SIDE-p.x)**2+((j+.5)*SIDE-p.z)**2
        if(d>(radius+380)**2)continue
        const key=gridKey(i,j)
        if(!this.cache.has(key))list.push({key,d})
      }
    this.todo=list.sort((a,b)=>b.d-a.d).map(t=>t.key)
  }
  fill(budget=1.1){
    if(!this.todo.length||!this.data)return
    const limit=performance.now()+budget
    do{
      const key=this.todo.pop()!
      const [i,j]=ungrid(key)
      const mesh=new T.Mesh(distantMesh(this.data,key),this.mat)
      mesh.name='Дальний план'
      mesh.matrixAutoUpdate=false
      mesh.layers.enable(RIVER_LAYER)
      this.root.add(mesh)
      this.cache.set(key,{mesh,x:(i+.5)*SIDE,z:(j+.5)*SIDE})
    }while(this.todo.length&&performance.now()<limit)
  }
}
