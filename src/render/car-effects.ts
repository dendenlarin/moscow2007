import * as T from 'three'
import {shapes,type CarKind} from '../models/cars/spec.ts'
import {GLASS,LENS,BODY} from '../models/cars/mesh.ts'
import {TAU,clamp} from '../math.ts'

/** Оси колёс входят в буфер кузова. Пружины наклоняют только кузов.
 * На каждую машину в комнате нужен один набор материалов без копий геометрии. */
export class CarEffects {
  private materials:T.MeshStandardMaterial[]=[]
  private drive={value:new T.Vector4()}
  private body={value:new T.Vector3()}
  private spin=0

  attach(group:T.Group){
    const mesh=group.children[0] as T.Mesh
    if(!this.materials.length){
      this.materials=(mesh.material as T.MeshStandardMaterial[]).map((src,i)=>{
        const m=src.clone()
        if(i===BODY){m.roughness=.21;m.metalness=.29}
        if(i===GLASS){m.roughness=.107;m.metalness=.41}
        m.customProgramCacheKey=()=> 'ride-v1-'+i
        m.onBeforeCompile=shader=>{
          shader.uniforms.uDrive=this.drive
          shader.uniforms.uBody=this.body
          const header=`
            uniform vec4 uDrive;
            uniform vec3 uBody;
            varying float vEnd;
          `
          shader.vertexShader=header+`
            attribute vec3 axle;
            mat2 rot(float a){
              float c=cos(a),s=sin(a);
              return mat2(c,s,-s,c);
            }
            vec3 animateVehicle(vec3 p){
              if(axle.y>0.){
                p.yz=rot(uDrive.x)*p.yz;
                if(axle.z<0.)p.xz=rot(uDrive.y)*p.xz;
              }else{
                p.xy=rot(uBody.x)*p.xy;
                p.yz=rot(uBody.y)*p.yz;
              }
              return p;
            }
          `+shader.vertexShader
            .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
              objectNormal = animateVehicle(objectNormal);`)
            .replace('#include <begin_vertex>',`
              vEnd=position.z;
              vec3 pivot=axle.y>0.?axle:vec3(0.,.39,0.);
              vec3 transformed=animateVehicle(position-pivot)+pivot;
            `)
          let surface=''
          if(i===LENS)surface=`
            float red=step(diffuseColor.g*2.7+.02,diffuseColor.r);
            if(vEnd>1.){
              float tail=red*(.07+.54*uDrive.z+uDrive.w*2.4);
              float reversing=step(.24,diffuseColor.b)*uBody.z;
              totalEmissiveRadiance+=diffuseColor.rgb*(tail+reversing);
            }else if(vEnd< -1.){
              totalEmissiveRadiance+=diffuseColor.rgb*(.18+uDrive.z*2.);
            }
          `
          else if(i===BODY||i===GLASS)surface=`
            float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
            totalEmissiveRadiance+=edge*vec3(.11,.145,.2)*(.89-.58*uDrive.z);
          `
          if(surface)shader.fragmentShader=header+shader.fragmentShader
            .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+surface)
        }
        return m
      })
    }
    mesh.material=this.materials
    mesh.receiveShadow=true
  }
  update(kind:CarKind,dt:number,speed:number,steer:number,night:number,brake:boolean,roll=0,pitch=0){
    this.spin=(this.spin-speed*dt/shapes[kind].wheel)%TAU
    const turn=clamp(steer,-1,1)*(.51/(1+Math.abs(speed)*.044))
    this.drive.value.set(this.spin,turn,night,brake?1:0)
    this.body.value.set(roll,pitch,speed<-.15?1:0)
  }
}
