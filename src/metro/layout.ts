import {clamp,type Vec} from '../math.ts'
import {gates,type Gate} from './gates.ts'
import {lobbyHeight,offset,stations} from './line.ts'

export interface Rect {x:number,z:number,w:number,d:number}
const rect=(x1:number,z1:number,x2:number,z2:number):Rect=>({x:(x1+x2)/2,z:(z1+z2)/2,w:x2-x1,d:z2-z1})
const contains=(r:Rect,x:number,z:number,p=0)=>Math.abs(x-r.x)<r.w/2+p&&Math.abs(z-r.z)<r.d/2+p
export const lanes=[-2.7,-.9,.9,2.7],stairsRun=9,stairsRise=4,edgeZ=81.5
export const aisle=4.7,escalatorWidth=7.2
export const stairPoint=(g:Gate,d:number,x=0)=>offset({...g.door,yaw:g.face},x,d)

// Стены, пол и навигация используют одно сечение переходов. Коридоры
// спрямлены между лестничными площадками, без позднейших вестибюлей.
function passages(index:number,top:number){
  const paths:Rect[]=[]
  const across=(a:number,b:number,z:number)=>{
    paths.push(rect(a-2.5,z-2.5,b+2.5,z+2.5))
  }
  const along=(x:number,a:number,b:number)=>{
    paths.push(rect(x-2.5,a-2.5,x+2.5,b+2.5))
  }
  if(index===1){
    paths.push(rect(-10,-202,32,-185),rect(-10,-185,-7,-162),rect(7,-185,32,-162))
  }else{
    const main=index===2?-217:index===3?-167:-181
    paths.push(rect(-12,main,12,top))
    if(index===2){
      across(-61,67,main)
      for(const x of [-61,-22,67])along(x,-228,x===67?-210:-206)
    }else if(index===3){
      across(-51,29,main)
      along(-41,main,-160)
      along(29,-179,main)
      across(20,37,-179)
    }else{
      across(-22,36,main)
      along(-22,-188,main)
      along(36,main,-158)
      across(36,96,-158)
      along(82,-171,-158)
      along(96,-158,-119)
      across(96,134,-119)
      along(134,-123,-119)
      along(121,-119,-95)
      across(121,139,-100)
    }
  }
  return paths
}

// Прямоугольники без наложений и участки стен вдоль внешнего контура.
export function partition(rooms:Rect[]){
  const cuts=(axis:'x'|'z',size:'w'|'d')=>Array.from(new Set(rooms.flatMap(r=>
    [r[axis]-r[size]/2,r[axis]+r[size]/2]))).sort((a,b)=>a-b)
  const xs=cuts('x','w'),zs=cuts('z','d')
  const floor:Rect[]=[],walls:(Vec&{yaw:number,w:number})[]=[]
  const inside=(x:number,z:number)=>rooms.some(r=>contains(r,x,z))
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
    const r=rect(xs[i-1],zs[j-1],xs[i],zs[j])
    if(!inside(r.x,r.z))continue
    floor.push(r)
    for(const s of [-1,1]){
      const x=r.x+s*r.w/2,z=r.z+s*r.d/2
      if(!inside(x+s*.01,r.z))walls.push({x,z:r.z,w:r.d,yaw:-s*Math.PI/2})
      if(!inside(r.x,z+s*.01))walls.push({x:r.x,z,w:r.w,yaw:s>0?Math.PI:0})
    }
  }
  return {floor,walls}
}

export class Layout {
  readonly station
  readonly entrances
  readonly rooms
  readonly stairs:{gate:Gate,box:Rect}[]=[]
  readonly piers:Rect[]=[]
  readonly obstacles:Rect[]=[]
  readonly openings:number[]=[]
  readonly concourse:number
  readonly end:number
  readonly turn:number
  readonly seats:number[]=[]
  constructor(readonly index:number){
    const s=this.station=stations[index]
    this.entrances=gates.filter(g=>g.station===index)
    this.concourse=lobbyHeight(s)
    this.end=Math.min(80,-s.bottom)
    this.turn=s.top-5.8
    const paths=passages(index,s.top)
    for(const gate of this.entrances){
      if(index===1)continue
      const a=stairPoint(gate,stairsRun),b=stairPoint(gate,stairsRun/2)
      const horizontal=Math.abs(Math.sin(gate.face))>.5
      const w=horizontal?stairsRun:5,d=horizontal?5:stairsRun
      const box={x:Math.round(b.x*2)/2,z:Math.round(b.z*2)/2,w,d}
      this.stairs.push({gate,box})
      paths.push(box)
      const x=Math.round(a.x),z=Math.round(a.z)
      paths.push(horizontal?rect(x-.5,z-2.5,x+.5,z+2.5):rect(x-2.5,z-.5,x+2.5,z+.5))
    }
    this.rooms=paths
    if(index===1){
      for(let z=-72;z<=72;z+=6){
        for(const k of [-1,1])this.piers.push({x:k*4.25,z,w:1.28,d:1.38})
        if(z<72)this.openings.push(z+3)
      }
    }else if(index===2){
      for(let z=-65;z<=65;z+=13)this.seats.push(z)
    }else{
      for(let i=-4;i<=4;i++)if(index!==3||Math.abs(i)>1)this.openings.push(i*6.75)
      if(index===4)for(let i=5;i<=7;i++)this.openings.push(i*6.75,-i*6.75)
      this.openings.sort((a,b)=>a-b)
      for(const k of [-1,1]){
        let a=-edgeZ
        for(const z of [...this.openings,edgeZ+1.875]){
          this.piers.push({x:k*aisle,z:(a+z-1.875)/2,w:2.48,d:z-1.875-a})
          a=z+1.875
        }
      }
    }
    // Кассы и барьер с двумя проходами по краям.
    this.obstacles.push({x:index===1?18:10,z:s.top-(index===1?9.5:12.5),w:4,d:8})
    for(let i=-4;i<=4;i++)this.obstacles.push({x:i*1.5,z:this.turn,w:.31,d:1.27})
    for(const k of [-1,1]){
      this.obstacles.push({x:k*6.5,z:this.turn+2.9,w:.16,d:5.8})
      this.obstacles.push({x:k*6.26,z:this.turn,w:.53,d:.15})
    }
  }

  upper(x:number,z:number){
    return z<this.station.top||this.index===1&&z< -161&&Math.abs(x)>6.9||
      this.index===4&&z< -81&&x>15
  }
  onSlope(x:number,z:number){
    return z>=this.station.top&&z<this.station.bottom&&Math.abs(x)<escalatorWidth/2
  }
  rise(x:number,z:number){
    for(const {box,gate} of this.stairs)if(contains(box,x,z)){
      const d=(x-gate.door.x)*Math.sin(gate.face)+(z-gate.door.z)*Math.cos(gate.face)
      return stairsRise*clamp(1-d/stairsRun,0,1)
    }
    return 0
  }
  height(x:number,z:number){
    const s=this.station
    if(this.upper(x,z))return this.concourse+this.rise(x,z)
    return this.onSlope(x,z)?this.concourse*(s.bottom-z)/(s.bottom-s.top):0
  }
  canWalk(x:number,z:number){
    const s=this.station,r=.27,u=Math.abs(x)
    if(this.upper(x,z)){
      if(this.obstacles.some(b=>contains(b,x,z,r)))return false
      for(const i of [-r,r])for(const j of [-r,r]){
        if(z+j>=s.top&&Math.abs(x+i)<3.54)continue
        if(!this.rooms.some(b=>contains(b,x+i,z+j,.001)))return false
      }
      return true
    }
    if(this.onSlope(x,z))return lanes.some(t=>Math.abs(t-x)<.59)
    if(u>s.edge-.36||Math.abs(z)>edgeZ-r&&!(u<3.6&&z>=s.bottom&&z<0))return false
    if(u<6&&(z<s.bottom||z>this.end-3.1))return false
    if(this.index===2&&u<1&&this.seats.some(v=>Math.abs(v-z)<2.35))return false
    return !this.piers.some(p=>contains(p,x,z,r))
  }
}
