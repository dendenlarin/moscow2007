import {carriageLength,stationsByRail,type Carriage,type Terminal} from '../../world/railways.ts'
import type {Sight} from '../sights.ts'
import type {Vec} from '../../math.ts'
import {Model,TAU,glazed,lit} from './geometry.ts'

const ballast=0x72685d,rails=0x5c514e,silver=0xbeb9ad,
  concrete=0xa29785,pale=0xe6d7b6,glass=0x375261,red=0xb13e2d,
  grey=0x969586,axle=0x323336,steel=0x4a4b4b

function cabin(m:Model,color:number){
  m.box(0,.82,0,3.01,2.7,.32,color)
  m.panel(0,1.88,.18,2.81,1.48,axle)
  for(const s of [-1,1]){
    m.panel(s*.687,2,.22,1.26,1.24,glass)
    m.panel(s*.665,2.89,.23,1.21,.23,0x617982)
    m.arc(s*1.13,1.31,.203,.18,0,lit(pale),7,0,TAU)
    m.arc(s*.81,1.31,.203,.138,0,lit(red),7,0,TAU)
  }
  m.box(0,1.62,.22,3.03,.22,.28,0xe6be53)
  m.box(0,.24,.02,2.98,.49,.35,red)
  m.box(0,.54,.27,.54,.44,.49,axle)
  m.arc(0,3.76,.175,.273,0,axle,10,0,TAU)
  m.arc(0,3.76,.209,.179,0,pale,9,0,TAU)
}

function carriage(m:Model,car:Carriage){
  const half=carriageLength*.5-.24,w=1.53
  const head=!car.index,last=car.index===car.last
  m.box(0,.43,0,half*1.89,.49,w*1.6,axle)
  for(const side of [-1,1])m.box(6.87*side,.06,0,3.62,.72,w*1.77,steel)
  m.box(0,.86,0,half*2,2.73,w*2,car.color)
  m.taper(0,3.58,0,half*2,.52,3.12,half*2,2.38,grey,silver)
  if(!last)m.box(half+.13,1.1,0,.39,2.69,1.82,steel)
  for(const s of [-1,1]){
    const f=m.at(0,0,w*s,s<0?Math.PI:0)
    f.panel(0,1.42,.022,half*2,.193,pale)
    f.panel(0,3.27,.022,half*2,.103,pale)
    for(let i=0;i<10;i++){
      const x=(i-4.5)*1.51
      f.panel(x,1.94,.035,1.282,1.11,axle)
      f.panel(x,2,.052,1.163,.973,(i+car.index)%4?glazed(glass):0x68828a)
    }
    for(const j of [-1,1]){
      const x=8.68*j
      f.panel(x,.88,.04,1.53,2.52,steel)
      for(const k of [-1,1])f.panel(x+k*.34,1.05,.053,.637,2.27,car.color)
      f.panel(x,1.91,.068,1.07,1.01,glass)
      f.panel(x,1.91,.081,.089,1.01,silver)
    }
    if(head&&s<0||last&&s>0)cabin(m.at(s*half,0,0,s*Math.PI/2),car.color)
    m.box(s*4.4,4.11,0,2.36,.27,1.53,steel,grey)
    m.box(s*1.64,4.12,0,1.02,.16,1.04,grey)
  }
  if(car.index%3===1){
    for(const s of [-1,1]){
      m.beam([4.32,4.39,s*.58],[5.53,5.04,s*.58],.079,red)
      m.beam([5.53,5.04,s*.58],[4.5,5.91,s*.58],.087,red)
    }
    m.box(4.5,5.9,0,.26,.09,1.94,axle)
  }
}

function platform(m:Model,w:number,l:number,dy:number,id:number){
  const a=-l/2-.022,b=-a,y0=1.1-dy*.5,y1=1.1+dy*.5
  const r=w*.5
  m.face(silver,[a,y0,r],[b,y1,r],[b,y1,-r],[a,y0,-r])
  for(const side of [-1,1]){
    const p=m.at(0,0,0,side===1?0:Math.PI),h=side===1?y0:y1,k=side===1?y1:y0
    p.face(concrete,[a,-.7,r],[b,-.7,r],[b,k,r],[a,h,r])
    p.face(pale,[a,h+.016,r-.12],[b,k+.016,r-.12],[b,k+.016,r-.27],[a,h+.016,r-.27])
    p.face(concrete,[a,-.37,-r],[a,-.37,r],[a,h,r],[a,h,-r])
  }
  if(id%4===0){
    m.box(0,1.02,0,.154,5.61,.154,steel)
    m.box(0,6.52,0,.179,.153,2.62,steel)
    for(const s of [-1,1])m.box(0,6.42,s*.99,.28,.14,.71,lit(pale))
    m.box(0,3.43,0,2.1,.94,.18,0x2a4371)
  }
}

function track(m:Model,l:number,dy:number,id:number){
  const a=-l/2-.043,b=-a,y0=.065-dy*.5,y1=.065+dy*.5
  const strip=(z:number,r:number,h:number,c:number)=>m.face(c,
    [a,y0+h,z+r],[b,y1+h,z+r],[b,y1+h,z-r],[a,y0+h,z-r])
  strip(0,1.71,0,ballast)
  for(const s of [-1,1]){
    strip(s*.76,.135,.057,rails)
    strip(s*.76,.066,.094,silver)
  }
  for(let j=0;j<6;j++){
    const t=(j+.5)/6,x=(t-.5)*l,y=y0+dy*t+.028
    m.face(0x5c5048,[x-.16,y,1.18],[x+.16,y,1.18],[x+.16,y,-1.18],[x-.16,y,-1.18])
  }
  strip(0,.037,5.95,steel)
  strip(0,.042,6.33,rails)
  if(id%5===1){
    m.box(0,0,1.61,.18,6.81,.18,steel)
    m.box(0,6.34,.83,.116,.147,1.81,steel)
    m.beam([0,5.12,1.61],[0,6.34,.54],.094,steel)
  }
}

export function railYard(yard:Terminal,levels?:number[]){
  const root=new Model()
  const at=(i:number)=>levels?.[i]??0
  for(const row of yard.tracks){
    for(let j=0;j<row.count;j++){
      const i=row.start+j,p=yard.samples[i],q=yard.samples[i+1]
      const dx=q.x-p.x,dz=q.z-p.z,l=Math.hypot(dx,dz)
      const m=root.at((q.x+p.x)*.5-yard.x,(at(i)+at(i+1))*.5,(q.z+p.z)*.5-yard.z,Math.atan2(-dz,dx))
      if(row.width)platform(m,row.width,l,at(i+1)-at(i),j)
      else track(m,l,at(i+1)-at(i),j)
    }
  }
  for(const car of yard.trains){
    const y0=at(car.start),y1=at(car.start+1)
    const m=root.at(car.x-yard.x,(y0+y1)*.5+.14,car.z-yard.z,car.rotation)
    m.incline((y1-y0)/carriageLength,p=>carriage(p,car))
  }
  return root.finish('Вокзальные пути')
}

export const trainSheds:(Sight&Vec)[]=stationsByRail.map(yard=>({
  id:'tracks-'+yard.id,name:'Вокзальные пути',range:865,radius:0,
  x:yard.x,z:yard.z,rotation:0,samples:yard.samples,
  build:levels=>railYard(yard,levels)
}))
