import * as T from 'three'
import {dist2,TAU,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {RIVER_LAYER} from './river.ts'
import {towers,type TowerId} from '../world/landmarks.ts'
import {volumes,type Sections,type Volume} from '../world/houses.ts'
import {Batch,FELT,GRAIN,LIT,MASONRY,STALIN,tint,type Paint} from './batch.ts'
import {eachWall,Elevation} from './architecture.ts'

export type TowerData=Record<TowerId,Sections>
const cream=0xf5e3bf,shadow=0x8c7c69,gold=0xf6bf55,brass=0xc49749
const wallColors:Record<TowerId,number>={
  msu:0xffe6c1,mid:0xe2dbd4,red:0xffebce,hotel:0xffebc8,ukraina:0xffebcd,kotel:0xfff0d7,kudr:0xf6e4cc
}
const crowns:Record<TowerId,[number,number,number,number]>={
  msu:[180,3.8,5.4,0xb49758],mid:[138,4.1,0,0x857c71],ukraina:[132,3.4,4.1,0xd7ae68],
  kudr:[110,4.45,3.2,0xbc9965],red:[98,2.4,3.2,0xc0a267],hotel:[98,2.8,3.1,0xfbc758],kotel:[124,3.5,4,0xd6ac60]
}
function frustum(a:Elevation,lo:number,hi:number,r:number,s:number,c:Paint,n=8){
  const pos=(i:number,y:number,d:number)=>{
    const t=TAU*(i+.5)/n
    return a.pt(Math.cos(t)*d,y,Math.sin(t)*d)
  }
  for(let i=0;i<n;i++)a.b.quad(pos(i+1,lo,r),pos(i,lo,r),pos(i,hi,s),pos(i+1,hi,s),c)
}
function crown(a:Elevation,id:TowerId,detail:boolean){
  const [base,r,star,color]=crowns[id]
  const end=towers[id].height-star
  const shoulder=base+(end-base)*.23
  const n=id==='mid'?4:8
  frustum(a,base-.25,base+1.6,r*1.24,r*1.17,shadow,n)
  frustum(a,base+1.6,shoulder,r*1.08,r*.69,color,n)
  frustum(a,shoulder,end,r*.69,id==='mid'?.1:.36,color,n)
  for(const t of [.045,.092,.225,.25,.49,.7]){
    const y=base+(end-base)*t,k=(1-t)*r
    frustum(a,y,y+.53,k*1.21,k*1.21,id==='mid'?shadow:brass,n)
  }
  if(detail)for(let i=0;i<8;i++){
    const s=a.at(0,0,i*TAU/8)
    s.beam(0,base+1.6,r,0,end,.22,.11,id==='mid'?cream:gold)
  }
  if(!star)return
  for(let i=0;i<4;i++){
    const face=a.at(0,0,i*Math.PI/2)
    face.star(0,end,0,star,gold)
    if(id==='msu'){
      for(const side of [-1,1]){
        face.arc(0,end-.6,.12,star*.87,.46,brass,star*.87,side<0?2.36:-1.6,side<0?4.7:.76,13)
      }
    }
    face.panel(0,end-1.6*star,0,.74*star,.24*star,brass,LIT)
  }
}

function clock(a:Elevation,w:number){
  const r=Math.min(w*.32,4.62)
  a.box(0,72,.25,2*r+1.23,r*2+2,.65,0xaf7754)
  a.disk(0,78,.68,r+.42,cream,r+.42,36)
  a.disk(0,78,.7,r,0x292f33,r,36)
  a.arc(0,78,.73,r-.22,.13,gold,r-.22,0,TAU,36)
  for(let k=0;k<12;k++){
    const x=Math.sin(k*TAU/12),y=Math.cos(k*TAU/12)
    a.beam(x*r*.72,78+y*r*.72,.85,x*r*.93,78+y*r*.93,.85,.23,cream)
  }
  a.beam(0,78,.92,.72*r,78+.37*r,.92,.22,cream)
  a.beam(0,78,1,-.28*r,78-.52*r,1,.34,cream)
  a.disk(0,78,1.22,.45,brass)
}

function arms(a:Elevation){
  a.disk(0,79,.32,5.96,shadow)
  a.disk(0,79,.35,5.62,cream)
  a.disk(0,79,.38,3.63,0xb69b7a)
  for(const s of [-1,1])for(let i=0;i<8;i++){
    const d=i*.23-.98
    a.beam(s*Math.cos(d)*4.3,79+4.3*Math.sin(d),.53,s*Math.cos(d)*5.2,79+5.2*Math.sin(d)+.8,.53,.42,brass)
  }
  a.arc(0,79,.62,2.24,.5,cream,2.24,-1.7,.67)
  a.beam(-2,77,.79,1,80,.79,.43,cream)
  a.beam(-.45,81,.78,1.68,79,.78,.62,cream)
  a.star(0,83.5,.7,1,gold)
}

function decorate(a:Elevation,w:number,lo:number,hi:number,id:TowerId,c:Paint,details:boolean) {
  const height=hi-lo
  if(w<2||height<1.6)return
  const high=hi>=45
  const edge=high?.64:.39
  if(w>3.6 && (high || height>4)){
    a.box(0,hi-edge,.21,w+.32,edge,.62,c,shadow)
    if(details&&height>5)a.ledge(0,hi-edge-1.07,.15,w+.2,.26,.56,cream)
  }
  if(!details)return
  if(id==='msu'&&hi===90&&w>10){
    // Часы на двух башнях со стороны аллеи к смотровой площадке.
    const msu=towers.msu
    if((a.x-msu.x)*Math.sin(msu.rotation)+(a.z-msu.z)*Math.cos(msu.rotation)>28)clock(a,w)
    a.ledge(0,85.6,.33,w+.72,.65,.93,cream)
    a.ledge(0,87.6,.5,w+.95,.41,1.04,brass)
    for(const s of [-1,1])a.box(s*(w/2-.49),88,.2,.96,4,.93,cream)
  }
  if(id==='mid'&&hi===97&&w>13&&Math.cos(a.turn-1.797)<-.92)arms(a)
  if(height<6)return
  const trim=id==='hotel'?0xaa5740:id==='msu'?0xbd805c:0xc9b697
  if((high||height>16)&&w>5){
    const count=Math.max(1,Math.round(w/(high?3.7:5.7)))
    for(let i=0;i<=count;i++){
      const x=(w-.65)*(i/count-.5)
      const width=i===0||i===count?.54:.27
      a.box(x,lo+.21,.18,width,height-.68,.54,cream)
      a.box(x,hi-1.93,.27,width+.18,.87,.57,trim)
      if(high&&height>12&&hi<140&&(i===0||i===count)){
        a.box(x,hi-.22,.1,.79,1.51,.79,c)
        frustum(a.at(x,.1),hi+1.29,hi+3.46,.63,.1,trim,4)
      }
    }
  }
  if(id==='hotel'&&hi>=70&&w>6){
    for(const s of [-1,1])a.panel(s*w*.35,lo+.32,.105,1.25,height-.96,0xab553e,MASONRY,1,height/.61)
  }
  if(lo===0&&w>7){
    const cols=Math.max(2,Math.round(w/4.15))
    const entry=w>16&&w<44
    for(let j=0;j<cols;j++){
      const x=w*((j+.5)/cols-.5)
      if(entry&&j===cols>>1){
        a.box(x,.12,.19,2.1,3.39,.47,0x4c3a2f)
        a.glass(x,1,.45,1.87,2.34)
        a.ledge(x,3.52,.62,3.55,.37,1.8,cream)
      }else{
        // До тысячи проёмов в одном комплексе. Лёгкая арка и один
        // прямоугольник стекла вместо отдельной геометрии каждого переплёта.
        a.panel(x,1.2,.056,1.86,2.1,cream)
        a.glass(x,1.33,.088,1.57,1.97)
        if(id!=='msu'||w>22){
          for(let k=0;k<6;k++){
            const tip=(i:number)=>a.pt(x+.78*Math.cos(i*Math.PI/6),3.3+.69*Math.sin(i*Math.PI/6),.102)
            a.b.triangle(a.pt(x,3.3,.102),tip(k),tip(k+1),0x293340)
          }
          a.arc(x,3.3,.116,.77,.15,cream,.69,0,Math.PI,6)
        }
      }
    }
  }
}

export function towerGeometry(id:TowerId,vols:Volume[],details=true){
  const b=new Batch(),v=towers[id],c=wallColors[id]
  const center=new Elevation(b,v.x,v.z,v.rotation)
  const floor=ground(v.x,v.z)
  b.level=floor
  for(const {bottom,top,p,holes} of vols){
    const height=top-bottom
    if(height<.04)continue
    const cap=Math.min(height*.2,height>7?.84:.19),foot=bottom===0?Math.min(4.7,height*.68):0
    const rest=height-cap-foot
    const wall=(loop:Float32Array,courtyard=false)=>{
      if(foot){
        let start=-.32
        for(let i=0;i<loop.length;i+=2)start=Math.min(start,ground(loop[i],loop[i+1])-floor-.39)
        b.walls(loop,start,foot-start,0x897362,MASONRY,1.5,(foot-start)/.65,0xd2be9e,courtyard)
      }
      const flat=rest<2.8
      b.walls(loop,bottom+foot,rest,tint(c,courtyard?.59:bottom?.79:.67),flat?GRAIN:STALIN,
        flat?6:12.16,flat?.46:Math.max(1,Math.round(rest/3.7))*.25,c,courtyard)
      b.walls(loop,top-cap,cap,shadow,GRAIN,4,.52,cream,courtyard)
      if(!courtyard)eachWall(b,loop,(a,w)=>decorate(a,w,bottom,top,id,c,details))
    }
    wall(p)
    for(const hole of holes)wall(hole,true)
    b.plane(p,top,0x867b6c,FELT,8,0,0,holes)
  }
  crown(center,id,details)
  return b.geometry()
}

/** Дальние ориентиры живут вне сетки 128 м. Стены секций не дробятся
 * при переходе границы квартала, ближняя версия есть только вокруг машины. */
export class Skyline {
  private models=new Map<TowerId,{mesh:T.Mesh;close:boolean;data:Volume[]}>()
  constructor(private root:T.Group,private mat:T.Material,private data:TowerData){}
  update(p:Vec){
    for(const id of Object.keys(this.data) as TowerId[]){
      const v=towers[id],d=dist2(p,v)
      let obj=this.models.get(id)
      if(d>3470**2){
        if(obj)obj.mesh.visible=false
        continue
      }
      const close=d<(obj?.close?575:490)**2
      if(!obj){
        const data=volumes(this.data[id])
        const mesh=new T.Mesh(towerGeometry(id,data,close),this.mat)
        mesh.matrixAutoUpdate=false
        mesh.layers.enable(RIVER_LAYER)
        mesh.name=v.name
        this.root.add(mesh)
        obj={mesh,close,data}
        this.models.set(id,obj)
      }else if(close!==obj.close){
        obj.mesh.geometry.dispose()
        obj.mesh.geometry=towerGeometry(id,obj.data,close)
        obj.close=close
      }
      obj.mesh.visible=true
      obj.mesh.castShadow=obj.mesh.receiveShadow=close
    }
  }
}
