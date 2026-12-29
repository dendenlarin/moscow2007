import {gridKey,mix,randomSequence} from '../math.ts'
import {CELL} from '../world/roads.ts'
import {ox,oz,east,south} from '../world/petro-rail.ts'
import type {Decor} from './streets.ts'
import type {Feature} from '../world/tiles.ts'
import {ground} from '../world/relief.ts'
import {eachWall,Elevation,shell} from './architecture.ts'
import {Batch,GRAIN,MASONRY,METAL,SLABS} from './batch.ts'
import type {Address} from './plates.ts'

const white=0xe6ddc7,brick=0x9b4431,dark=0x69402d,copper=0x416343
const green=0x2d523e,sand=0xcabc9e,blue=0x306991
function roof(a:Elevation,x:number,z:number,y:number,w:number,d:number,h:number,inset:number){
  const u=w/2,v=d/2,r=u-inset,t=v-inset
  const p=(s:number,f:number)=>a.pt(x+s*u,y,z+f*v)
  const q=(s:number,f:number)=>a.pt(x+s*r,y+h,z+f*t)
  for(const s of [-1,1]){
    a.b.quad(p(-s,s),p(s,s),q(s,s),q(-s,s),copper,METAL,w*.16,h*.31)
    a.b.quad(p(s,s),p(s,-s),q(s,-s),q(s,s),green,METAL,d*.16,h*.31)
  }
  a.box(x,y+h,z,r*2+.17,.13,t*2+.17,green)
}

/** Станционный дом с полукруглыми завершениями и парными шатрами.
 * Силуэт по фотографии марта 2003 года со стороны Валаамской улицы. */
function station(b:Batch,f:Feature,detail:boolean){
  const a=new Elevation(b,f.x,f.z,-.85)
  shell(b,{...f,height:4.85},brick,white,copper,MASONRY,8)
  a.ledge(0,4.59,0,31.42,.32,13.91,white)
  roof(a,0,0,4.91,31.46,13.86,1.08,2.4)
  for(const s of [-1,1]){
    const x=s*8.46
    roof(a,x,0,5.02,9.45,12.18,3.17,1.72)
    if(detail){
      for(const j of [-1,1]){
        const face=a.at(x,j*4.29,j<0?Math.PI:0)
        face.rail(0,8.29,0,6.11,.48,0x554f43,.55)
        face.box(j*2.85,8.18,0,.074,1.09,.074,0x604e37)
      }
      a.box(x-1.42,6.27,-1.7,.73,2.52,.69,brick)
      a.box(x-1.42,8.7,-1.7,.89,.24,.8,sand)
    }
  }
  eachWall(b,f.p,(p,w)=>{
    const long=w>23
    p.panel(0,-.8,.019,w,1.32,0x857467)
    const n=long?11:5,step=(w-1.45)/n
    for(const s of [-1,1])p.box(s*(w/2-.31),.31,.063,.64,4.41,.23,white)
    for(let i=0;i<n;i++){
      const x=(i+.5-n*.5)*step,portal=i===Math.floor(n/2)
      const floor=portal?.27:1.04
      const gable=long?i===2||i===8:portal
      if(gable){
        p.box(x,4.39,.12,3.38,.67,.59,white)
        p.disk(x,5.04,.45,1.64,white,1.58,14)
        p.disk(x,5.04,.46,1.29,brick,1.22,12)
        p.panel(x,4.04,.47,2.43,.97,brick)
        if(detail){
          p.arc(x,5.11,.494,.66,.16,white,.61,0,Math.PI,8)
          p.disk(x,5.13,.492,.607,0x492f20,.536,12)
          for(const j of [-1,1])p.panel(x+.213*j,5.13,.507,.064,.49,sand)
          p.panel(x,5.09,.52,1.66,.102,white)
          p.box(x,6.47,.38,.26,.49,.21,white)
          p.disk(x,6.96,.473,.187,white,.193,9)
        }
      }
      const d=gable?.5:.045
      p.panel(x,floor,d,1.68,3.28-floor,white)
      p.panel(x,floor+.14,d+.016,1.25,3.23-floor,0x2f3431)
      if(!detail)continue
      p.arc(x,3.29,d+.022,.612,.234,white,.48,0,Math.PI,7)
      p.disk(x,3.31,d+.012,.62,dark,.468,10)
      p.panel(x,3.64,d+.029,.236,.395,white)
      p.glass(x,floor+.19,d+.033,1.13,3.07-floor,1,1,0x303334)
      p.panel(x,floor+.18,d+.043,.067,3.48-floor,dark)
      p.panel(x,2.66,d+.043,1.26,.058,dark)
      p.box(x,floor,.175,1.94,.16,.51,sand,white)
      if(portal){
        p.box(x,-.45,.52,2.6,.59,1.28,0x908679)
        p.box(x,.12,.43,2.32,.19,.99,0xb1a38f)
      }
    }
  })
}

function ticketHall(b:Batch,f:Feature,plates?:Address[]){
  shell(b,f,0xcac1a3,blue,0x8b8880,GRAIN,2)
  eachWall(b,f.p,(a,w)=>{
    const y=ground(a.x,a.z)-b.level!
    a.panel(0,y-.48,.033,w,.99,0x787263)
    a.ledge(0,f.height-.98,.31,w+.98,.89,1.11,blue)
    if(w<10||!plates)return
    const n=Math.max(2,Math.round(w/4.62)),t=w/n
    for(let j=0;j<n;j++){
      const x=(j+.5-n/2)*t,gate=j===Math.floor(n/2)
      a.panel(x,y+(gate?.16:1.08),.042,t-.32,gate?3.29:2.22,white)
      a.glass(x,y+(gate?.24:1.19),.064,t-.61,gate?3.06:1.99,4,2,0x445556)
    }
    const sign=f.seed!==61045&&a.turn*(f.seed===19442?-1:1)>0&&w>19
    if(sign)a.sign(plates,0,f.height-.89,.91,12.57,.79,'ПЕТРОВСКО-РАЗУМОВСКОЕ','#356a94','#dfe7d2')
  })
}

export function railStation(b:Batch,f:Feature,plates?:Address[]){
  if(f.seed===2877)station(b,f,!!plates)
  else ticketHall(b,f,plates)
}

// Общая ось платформ и перехода совпадает с линией Октябрьской дороги.
const crossing=-727
const frame=(b:Batch)=>new Elevation(b,ox,oz,Math.atan2(east,south))
const platforms=[[-8.26,3.54],[4.3,4.21],[11.71,2.85]]
const parts=[-788,-705,-622].map(t=>{
  const mid=t+41.5
  return {mid,k:gridKey(Math.floor((ox+east*mid)/CELL),Math.floor((oz+south*mid)/CELL))}
})

function stationBridge(a:Elevation,decor?:Decor){
  const b=a.b
  const h=ground(a.x,a.z)+8.53
  b.level=0
  a.box(0,h-.84,0,66.4,.87,3.82,0x897e68,sand)
  for(const s of [-1,1]){
    a.box(0,h-.79,1.96*s,66.3,.21,.23,green)
    a.box(0,h+1.12,1.86*s,66.4,.093,.083,0x6a6e5f)
    if(!decor)continue
    a.panel(0,h+.34,1.86*s,66,.054,green)
    for(let i=-49;i<=49;i++)a.box(i*.665,h+.01,1.86*s,.058,1.13,.061,green)
  }
  for(const side of [-31,-8.26,4.3,11.98,31]){
    const f=a.at(side,0),outside=Math.abs(side)>25
    const base=ground(f.x,f.z)
    f.box(0,base-.5,0,1.12,h-base-.49,1.38,0x948771)
    f.box(0,h-1.6,0,2.1,.81,3.62,0xa29680)
    const s=outside?-1:1,depth=outside?16.1:14.26
    const foot=f.at(0,s*(depth+1.91))
    const y=ground(foot.x,foot.z)+(outside?.04:1.12)
    for(const dir of [-1,1]){
      const x=dir*1.14
      f.beam(x,h-.16,1.86*s,x,y-.16,s*(depth+1.91),.37,0x817965)
      f.beam(x,h+1.1,1.86*s,x,y+1.1,s*(depth+1.91),.088,green)
    }
    const n=decor?42:2
    for(let i=0;i<n;i++){
      const u=i/n,v=(i+1)/n,l=(1.87+u*depth)*s,r=(1.87+v*depth)*s
      const step=mix(h,y,u),next=mix(h,y,v)
      const rise=decor?step:next
      b.quad(f.pt(-1.16*s,step,l),f.pt(-1.16*s,rise,r),f.pt(1.16*s,rise,r),f.pt(1.16*s,step,l),0xbcb49e)
      if(!decor)continue
      b.quad(f.pt(-1.16*s,next,r),f.pt(1.16*s,next,r),f.pt(1.16*s,step,r),f.pt(-1.16*s,step,r),0x897d6c)
      if(!(i%3))for(const d of [-1,1])f.box(d*1.14,step-.12,l,.052,1.22,.052,green)
    }
    if(outside&&decor){
      const o=f.at(0,-depth*.5-.57)
      decor.obstacles.push({x:o.x,z:o.z,heading:-f.turn,w:2.51,d:depth+3.26})
    }
  }
  b.level=null
}

export function boarding(b:Batch,k:number,d?:Decor,signs?:Address[]){
  for(const part of parts){
    if(k!==part.k)continue
    const a=frame(b)
    b.level=null
    if(part.mid< -705)stationBridge(a.at(0,crossing),d)
    if(d){
      const rnd=randomSequence(k)
      for(const s of [-1,1])for(let i=0;i<19;i++){
        const t=part.mid-40+i*4.22
        if(Math.abs(t-crossing)<8||Math.abs(t+692)<26)continue
        const tree=a.at((18.5+rnd()*(s===1?10:17))*s,t)
        if(part.mid< -705&&s<0&&t< -765)continue
        d.plants.push({x:tree.x,z:tree.z,r:2.68+rnd(),seed:Math.round(t*41),type:i%3===0?8:rnd()>.6?3:1})
      }
    }
    for(const [side,w] of platforms){
      const p=a.at(side,part.mid)
      d?.obstacles.push({x:p.x,z:p.z,w,d:83,heading:-p.turn})
      for(let j=0;j<12;j++){
        const step=83/12,z=step*(j-5.5)
        const half=w*.5,h=1.134,v=step*.5
        b.quad(p.pt(-half,h,z+v),p.pt(half,h,z+v),p.pt(half,h,z-v),p.pt(-half,h,z-v),0xc7b99f,SLABS,w*.35,step*.35)
        if(j===0||j===11){
          const sign=j===0?-1:1
          p.at(0,z+v*sign,j===0?Math.PI:0).panel(0,.84,0,w,h-.84,0x81796a)
        }
        for(const s of [-1,1]){
          const x=s*(half-.43),u=half*s
          b.quad(p.pt(u,.84,z+s*v),p.pt(u,.84,z-s*v),p.pt(u,h,z-s*v),p.pt(u,h,z+s*v),0x897d6d)
          b.quad(p.pt(x-.075,1.148,z+v),p.pt(x+.075,1.148,z+v),
            p.pt(x+.075,1.148,z-v),p.pt(x-.075,1.148,z-v),white,GRAIN,.06,step*.25)
        }
        p.box(0,-.33,z,w-.78,1.21,.68,0x9e9585)
      }
      if(!d||!signs)continue
      // Пассажирские платформы. Уличный инвентарь стоит выше рельса.
      const border=Math.sign(side)*(w*.5-.19)
      if(side!==4.3){
        const face=p.at(border,0,Math.PI/2)
        const gap=part.mid< -705?-1:part.mid> -622?1:0
        if(gap){
          const start=gap*12.7
          for(const h of [1.32,1.88,2.18])face.box(-start,h,0,56.9,.068,.071,green)
          for(let j=0;j<=38;j++)face.box(-start-28.45+j*56.9/38,1.13,0,.056,1.08,.056,green)
        }
        for(const dt of [-11,12]){
          if(Math.abs(part.mid+dt-crossing)<12)continue
          const v=p.at(border*.56,dt)
          d.props.push({x:v.x,z:v.z,kind:'bench',heading:-p.turn+Math.sign(side)*Math.PI/2,y:1.145})
        }
      }
      for(const dt of [-24,21]){
        if(Math.abs(part.mid+dt-crossing)<18)continue
        const lamp=p.at(Math.sign(side)*.97,dt)
        lamp.box(0,1.12,0,.136,4.81,.136,0x605e55)
        lamp.box(0,5.9,0,.32,.16,1.72,0xa59f94,white)
      }
      if(part.mid< -705||part.mid> -622){
        const face=p.at(Math.sign(side)*.92,part.mid< -705?-7:0,side>0?-Math.PI/2:Math.PI/2)
        for(const s of [-1,1])face.box(s*2.35,1.12,0,.083,2.63,.085,green)
        face.box(0,3.08,0,5.84,.63,.089,blue)
        face.sign(signs,0,ground(face.x,face.z)+3.115,.072,5.67,.536,
          'ПЕТРОВСКО-РАЗУМОВСКОЕ','#356a94','#fff6da')
      }
    }
  }
}
