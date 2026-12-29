import * as T from 'three'
import {dist2,gridKey,randomSequence,type Vec} from '../math.ts'
import {sport,type Landmark} from '../world/landmarks.ts'
import {CELL,type Roads} from '../world/roads.ts'
import {PITCH,type CityData} from '../world/tiles.ts'
import {ground} from '../world/relief.ts'
import {Batch,SLABS,MEADOW,ASPHALT,tint} from './batch.ts'
import {Elevation} from './architecture.ts'
import {tree} from './land.ts'
import {clearOfRoads,type Decor,type Prop} from './streets.ts'
import type {Materials} from './materials.ts'
import {RIVER_LAYER} from './river.ts'

const keyFor=(x:number,z:number)=>gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
const cameraPaths=[[-4460,3642],[-4430,3133],[-3340,4236],[-4392,4050]]
const area=sport.luzhniki

/** Главная ось от реки к стадиону, подходы к другим площадкам
 * и ряды деревьев. Проезды сохраняются на исходных местах. */
export class SportsPark {
  private root=new T.Group()
  private props=new Map<number,Prop[]>()
  private ready=false
  constructor(parent:T.Group,private mat:Materials,private roads:Roads,private city:CityData){
    this.root.name='Лужники · аллеи'
    parent.add(this.root)
  }

  update(p:Vec){
    this.root.visible=dist2(p,area)<1600**2
    if(this.ready||!this.root.visible)return
    this.ready=true
    const base=new Batch(),leaves=new Batch()
    const frame=(v:Landmark)=>new Elevation(base,v.x,v.z,v.rotation)
    const main=frame(area),rnd=randomSequence(195606)
    const rect=(f:Elevation,x:number,z:number,w:number,d:number,y=-.062,tile=SLABS,col=0xc6beb1)=>{
      const points=[]
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const [px,,pz]=f.pt(x+u*w*.5,0,z+v*d*.5)
        points.push(px,pz)
      }
      base.level=null
      base.plane(points,y,tile===ASPHALT?tint(col,1.3):col,tile,14)
    }
    const add=(f:Elevation,u:number,v:number,r:number)=>{
      const [x,,z]=f.pt(u,0,v)
      if(!clearOfRoads(this.roads,x,z,2.4)||this.city.blocked(x,z,1.1)||this.city.onPath(x,z,1)||this.city.has(x,z,PITCH))return
      if(cameraPaths.some(([i,j])=>(x-i)**2+(z-j)**2<12**2))return
      base.level=leaves.level=ground(x,z)
      tree(base,leaves,{x,z,r,seed:Math.round(rnd()*999999)},false)
    }
    const fixture=(f:Elevation,u:number,v:number,kind:Prop['kind'],rot:number)=>{
      const [x,,z]=f.pt(u,0,v)
      if(!clearOfRoads(this.roads,x,z,.95)||this.city.blocked(x,z,1.2))return
      const k=keyFor(x,z),props=this.props.get(k)??[]
      props.push({x,z,heading:rot-f.turn,kind,y:0})
      this.props.set(k,props)
    }

    rect(main,0,0,346,288,-.094)
    for(const s of [-1,1]){
      rect(main,0,s*157,169,66,-.076)
      rect(main,-7,s*258,107,151,-.073)
      rect(main,-9,s*260,30,125,-.041,MEADOW,0xacc788)
      rect(main,29,s*261,14,131,-.043,MEADOW,0x9dab87)
      for(let j=0;j<4;j++){
        rect(main,-9,s*(213+j*30),21,19,-.028,MEADOW,0x779654)
        rect(main,-9,s*(213+j*30),15,4,-.01,MEADOW,j%2?0xd4a26b:0xb68252)
      }
      for(const u of [-48,-25,19,53])for(let j=0;j<6;j++){
        fixture(main,u,s*(195+j*26),'lamp',u<0?-1.57:1.57)
        if(j%2===0)fixture(main,u,s*(201+j*26),'bench',u<0?-1.57:1.57)
      }
      for(let j=0;j<17;j++){
        const v=191+j*9.1
        for(const u of [-55,23,35,54])add(main,u+rnd()*1.7,v*s,3.8+rnd()*1.5)
      }
      for(const side of [-1,1])for(let j=0;j<15;j++)for(let k=0;k<8;k++){
        const u=side*(65+k*12+rnd()*5),v=s*(157+j*12+rnd()*6)
        if(Math.abs(u)>108&&Math.abs(v)>286)continue
        if(k===3||j===6||rnd()<.17)continue
        add(main,u,v,3.36+rnd()*2.68)
      }
      for(let j=-8;j<8;j++){
        add(main,s*187,j*11.8,4+rnd()*1.36)
        add(main,s*199,j*11.8,4+rnd()*1.48)
      }
    }
    for(const site of [sport.palace,sport.minor,sport.pool,sport.druzhba]){
      const f=frame(site),wide=site===sport.pool?141:site===sport.druzhba?119:175
      rect(f,0,1.2,wide,119,-.057)
      rect(f,0,72,wide*.86,28,-.055,ASPHALT,0xeee7d2)
      for(const s of [-1,1]){
        for(let v=-6;v<=6;v++)add(f,s*(wide*.5+4),v*11,3.9+rnd()*1.9)
        for(let i=-3;i<=3;i++)fixture(f,i*20,56*s,'lamp',s>0?Math.PI:0)
      }
    }
    for(const [b,m] of [[base,this.mat.ground],[leaves,this.mat.canopy]] as const){
      const mesh=new T.Mesh(b.geometry(),m)
      mesh.castShadow=mesh.receiveShadow=true
      mesh.matrixAutoUpdate=false
      mesh.layers.enable(RIVER_LAYER)
      this.root.add(mesh)
    }
  }

  decorate(decor:Decor,key:number){
    const props=this.props.get(key)
    if(props)decor.props.push(...props)
  }
}
