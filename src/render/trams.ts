import * as T from 'three'
import {dist2,type Vec} from '../math.ts'
import type {Coach} from '../game/trams.ts'
import {tramCar} from '../models/tram.ts'
import {ground} from '../world/relief.ts'
import {Batch} from './batch.ts'
import {guardView} from './materials.ts'
import type {Stage} from './stage.ts'

type Shadows={add(x:number,y:number,z:number,heading:number,sx:number,sz:number,c:number,brightness:number,pitch:number,roll:number):void}

function paint(stage:Stage){
  const m=new T.MeshLambertMaterial({vertexColors:true})
  const swing={value:new T.Vector2(1,0)}
  const depth={value:0}
  guardView(m,{...stage.materials.lights,depth})
  const base=m.onBeforeCompile
  m.onBeforeCompile=(shader,renderer)=>{
    base.call(m,shader,renderer)
    shader.uniforms.swing=swing
    // Пара вагонов использует общий угол открывания. Поворот и сдвиг
    // створок происходят в шейдере без отдельных вызовов отрисовки.
    shader.vertexShader='attribute float tile; attribute vec2 leaf; uniform vec2 swing; varying float lit;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        float k=leaf.y*swing.y;
        mat2 turn=mat2(swing.x,k,-k,swing.x);
        if(leaf.y!=0.)objectNormal.xz=turn*objectNormal.xz;
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        lit=step(17.5,tile);
        if(leaf.y!=0.){
          vec2 pivot=vec2(leaf.x,1.182);
          transformed.xz=pivot+turn*(position.xz-pivot)+vec2(-.289*leaf.y,.156)*(1.-swing.x);
        }
      `)
    shader.fragmentShader='varying float lit; uniform float night;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        vec3 pigment=diffuseColor.rgb;
        vec3 glow=pigment.r>pigment.b?pigment*(.72+night*.87):night*vec3(1.,.79,.51)*(.052+1.47*pigment.g);
        totalEmissiveRadiance+=lit*glow;
      `)
      .replace('#include <fog_fragment>',`
        #include <fog_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(278.,365.,vFogDepth));
      `)
  }
  m.customProgramCacheKey=()=> 'tram-26-doors'
  return {body:m,swing,depth}
}

export class Trams{
  private geometries=new Map<number,T.BufferGeometry>()
  private meshes:T.Mesh[]=[]
  private bars:T.Mesh[]=[]
  private paints:ReturnType<typeof paint>[]=[]
  private barGeometry=new T.BoxGeometry(.185,.174,1)
  private steel=new T.MeshLambertMaterial({color:0x585453})

  private geometry(rear:boolean,detail:boolean){
    const id=Number(rear)+Number(detail)*2
    let g=this.geometries.get(id)
    if(!g){
      const b=new Batch()
      const leaves=tramCar(b,rear?1145:1146,detail)
      g=b.geometry()
      const attrs=new Float32Array(b.size*2)
      for(const leaf of leaves)for(let i=leaf.start;i<leaf.end;i++){
        attrs[i*2]=leaf.x;attrs[i*2+1]=leaf.sign
      }
      g.setAttribute('leaf',new T.BufferAttribute(attrs,2))
      this.geometries.set(id,g)
    }
    return g
  }

  update(stage:Stage,p:Vec,cars:Coach[],shadow:Shadows,tramId?:number|string){
    let n=0,pairs=0
    for(let i=0;i<cars.length;i++){
      const c=cars[i],d=dist2(p,c)
      if(d>380**2)continue
      const g=this.geometry(c.tail,d<(stage.lowDetail?64:109)**2)
      const pair=this.paints[i>>1]??=paint(stage)
      // Состав пассажира сам служит целью камеры. Другие составы по-прежнему
      // могут заслонить игрока. Сверяем рейс заново при перестановке пар.
      pair.depth.value=c.trainId===tramId?0:stage.materials.lights.depth.value
      const angle=c.doors*1.532
      pair.swing.value.set(Math.cos(angle),Math.sin(angle))
      if(!this.meshes[n]){
        const m=new T.Mesh(g,pair.body)
        m.receiveShadow=true
        stage.scene.add(m)
        this.meshes.push(m)
      }
      const m=this.meshes[n++]
      m.geometry=g
      m.material=pair.body
      m.visible=true
      m.position.set(c.x,c.y,c.z)
      m.rotation.set(0,Math.PI*.5-c.heading,c.pitch,'YXZ')
      if(d>138**2)continue
      shadow.add(c.x,c.y-ground(c.x,c.z)+.012,c.z,c.heading,3.8,18.3,0x151617,1,c.pitch,0)
      if(c.tail){
        // На стрелке оси кузовов расходятся. Тяга поворачивается между
        // двумя точками крепления, в том числе при переломе уклона.
        if(!this.bars[pairs]){
          const bar=new T.Mesh(this.barGeometry,this.steel)
          stage.scene.add(bar)
          this.bars.push(bar)
        }
        const bar=this.bars[pairs++],a=cars[i-1]
        const x=c.x+c.ux*7.33,y=c.y+.534+7.33*c.pitch,z=c.z+c.uz*7.33
        const u=a.x-a.ux*7.33,v=a.y+.534-7.33*a.pitch,w=a.z-a.uz*7.33
        bar.position.set((x+u)*.5,(y+v)*.5,(z+w)*.5)
        bar.lookAt(u,v,w)
        bar.scale.z=Math.hypot(u-x,v-y,w-z)
        bar.visible=true
      }
    }
    for(let i=n;i<this.meshes.length;i++)this.meshes[i].visible=false
    for(let i=pairs;i<this.bars.length;i++)this.bars[i].visible=false
  }
}
