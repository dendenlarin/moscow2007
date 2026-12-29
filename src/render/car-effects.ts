import * as T from 'three'
import {shapes,type CarKind} from '../models/cars/spec.ts'
import {GLASS,LENS,BODY} from '../models/cars/mesh.ts'
import {TAU,clamp} from '../math.ts'
import {readDents,lampPower} from '../game/car-damage.ts'
import {dentedCar} from './car-dents.ts'

// Координаты трещин привязаны к стеклу до крена. У торца две половины,
// у борта два окна. Одинаковая проекция для самого стекла и его бликов.
const glassVertex=`
  bool sidePane=abs(normal.x)>.7;
  vPane=vec3(sidePane?position.z:position.x,
    (position.y-uPane.x)/max(.4,max(abs(normal.x),abs(normal.z))),sidePane?1.:0.);
  vBreaks=sidePane?(position.x<0.?uDoors.xz:uDoors.yw)
                  :(position.z<0.?uEnds.xy:uEnds.zw);
`
const crackedGlass=`
  if(vBreaks.x+vBreaks.y>0.){
    bool firstPane=vPane.x<0.;
    float strength=firstPane?vBreaks.x:vBreaks.y;
    float center=vPane.z>.5?(firstPane?uPane.z:uPane.w):(firstPane?-uPane.y:uPane.y);
    vec2 d=vPane.xy-vec2(center,firstPane?.027:-.041);
    float r=length(d),radius=.066+.22*strength;
    float pixel=clamp(.55*length(fwidth(vPane.xy)),.001,.025);
    if(strength>0. && r<radius){
      float a=atan(d.y,d.x+.00001)+center*.77;
      float rays=1.432395*a+.17*sin(5.*a)+.15*abs(fract(r*22.)-.5)+.055*sin(74.*r-2.*a);
      float ray=abs(fract(rays)-.5)*r*.69;
      float ring=abs(fract(22.*r+.18*sin(6.*a))-.5)*.045+max(0.,r-.4*radius);
      float crack=(1.-smoothstep(.0008,.0018+pixel,min(ray,ring)))*min(1.,.004/pixel);
      crack*=strength*(1.-smoothstep(.49*radius,radius,r));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.69,.78),crack);
      totalEmissiveRadiance+=vec3(.12,.16,.19)*crack;
    }
  }
`

/** Оси колёс входят в буфер кузова. Пружины наклоняют только кузов.
 * Своя геометрия нужна только после первого удара и до ремонта. */
export class CarEffects {
  private materials:T.MeshStandardMaterial[]=[]
  private drive={value:new T.Vector4()}
  private body={value:new T.Vector3()}
  private spin=0
  private attached?:{mesh:T.Mesh;stock:T.Material[];shadow:boolean}
  private bent?:ReturnType<typeof dentedCar>
  private dents=0
  private lamps={value:new T.Vector4(1,1,1,1)}
  private ends={value:new T.Vector4(0,0,0,0)}
  private doors={value:new T.Vector4(0,0,0,0)}
  private pane={value:new T.Vector4()}

  attach(group:T.Group){
    this.detach()
    const mesh=group.children[0] as T.Mesh
    if(!mesh||!Array.isArray(mesh.material)||!mesh.geometry.hasAttribute('axle'))return
    this.attached={mesh,stock:mesh.material,shadow:mesh.receiveShadow}
    if(!this.materials.length){
      this.materials=(mesh.material as T.MeshStandardMaterial[]).map((src,i)=>{
        const m=src.clone()
        if(i===BODY){m.roughness=.21;m.metalness=.29}
        if(i===GLASS){m.roughness=.107;m.metalness=.41}
        m.customProgramCacheKey=()=> 'ride-v2-'+i
        m.onBeforeCompile=shader=>{
          shader.uniforms.uDrive=this.drive
          shader.uniforms.uBody=this.body
          if(i===LENS)shader.uniforms.uLamps=this.lamps
          if(i===GLASS){
            shader.uniforms.uPane=this.pane
            shader.uniforms.uEnds=this.ends
            shader.uniforms.uDoors=this.doors
          }
          const header=`
            uniform vec4 uDrive;
            uniform vec3 uBody;
            ${i===LENS?'uniform vec4 uLamps; varying vec2 vLens;':''}
            ${i===GLASS?'uniform vec4 uPane,uEnds,uDoors; varying vec3 vPane; varying vec2 vBreaks;':''}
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
              ${i===LENS?'vLens=position.xz;':i===GLASS?glassVertex:''}
              vec3 pivot=axle.y>0.?axle:vec3(0.,.39,0.);
              vec3 transformed=animateVehicle(position-pivot)+pivot;
            `)
          let surface=''
          if(i===LENS)surface=`
            float red=step(diffuseColor.g*2.7+.02,diffuseColor.r);
            float lamp=1.;
            if(vLens.y>1.){
              lamp=vLens.x<0.?uLamps.z:uLamps.w;
              float tail=red*(.07+.54*uDrive.z+uDrive.w*2.4);
              float reversing=step(.24,diffuseColor.b)*uBody.z;
              totalEmissiveRadiance+=diffuseColor.rgb*(tail+reversing)*lamp;
            }else if(vLens.y< -1.){
              lamp=vLens.x<0.?uLamps.x:uLamps.y;
              totalEmissiveRadiance+=diffuseColor.rgb*(.18+uDrive.z*2.)*lamp;
            }
            diffuseColor.rgb*=mix(.055,1.,lamp);
            roughnessFactor=mix(.76,roughnessFactor,lamp);
          `
          else if(i===BODY||i===GLASS)surface=`
            float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
            totalEmissiveRadiance+=edge*vec3(.11,.145,.2)*(.89-.58*uDrive.z);
            ${i===GLASS?crackedGlass:''}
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
  private repair(){
    if(!this.bent)return
    this.attached!.mesh.geometry=this.bent.source
    this.bent.geometry.dispose()
    this.bent=undefined
    this.dents=0
    this.lamps.value.setScalar(1)
    this.ends.value.setScalar(0)
    this.doors.value.setScalar(0)
  }
  private detach(){
    this.repair()
    if(!this.attached)return
    const {mesh,stock,shadow}=this.attached
    mesh.material=stock
    mesh.receiveShadow=shadow
    this.attached=undefined
  }
  dispose(){
    this.detach()
    for(const material of this.materials)material.dispose()
    this.materials=[]
  }
  private damage(kind:CarKind|'bike',dents:number){
    if(!this.attached)return
    if(kind==='bike'||!readDents(dents))return this.repair()
    const {mesh}=this.attached
    this.bent??=dentedCar(mesh.geometry,kind)
    this.bent.apply(dents)
    mesh.geometry=this.bent.geometry
    this.dents=dents
    this.lamps.value.set(lampPower(dents,-1),lampPower(dents,1),lampPower(dents,-1,true),lampPower(dents,1,true))
    const crack=(shift:number)=>clamp((((dents>>>shift)&15)-5)*.14,0,1)
    this.ends.value.set(crack(0),crack(4),crack(8),crack(12))
    this.doors.value.set(crack(16),crack(20),crack(24),crack(28))
    const s=shapes[kind]
    this.pane.value.set(s.deck[1]+Math.min(.44,(s.roof-s.deck[1])*.42),s.body*.19,s.cabin[0]*.37,s.cabin[3]*.42)
  }
  update(kind:CarKind,dt:number,speed:number,steer:number,night:number,brake:boolean,roll=0,pitch=0,dents=0){
    if(dents!==this.dents)this.damage(kind,dents)
    this.spin=(this.spin-speed*dt/shapes[kind].wheel)%TAU
    const turn=clamp(steer,-1,1)*(.51/(1+Math.abs(speed)*.044))
    this.drive.value.set(this.spin,turn,night,brake?1:0)
    this.body.value.set(roll,pitch,speed<-.15?1:0)
  }
}
