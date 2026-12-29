import * as T from 'three'
import {area,dist2,project,type Ring,type Vec} from '../math.ts'
import {ground,DATUM} from '../world/relief.ts'
import type {Plans,Plan} from '../world/tiles.ts'
import {Batch,CURTAIN,VACANT,FELT,GRAIN,LIT,METAL,PLAIN,type Paint,type P3} from './batch.ts'
import {Elevation,eachWall} from './architecture.ts'
import {RIVER_LAYER} from './river.ts'
import {crane} from './crane.ts'

const alloy=0xb3bdc0,stone=0xb7ac94,slab=0x8e8a7f,rust=0xa44926,zinc=0x636e74
const cold=0x7ca3bd,ocean=0x468389,blue=0x5782ac,night=0x294457,dark=0x283335
const light=0xffde9c

function frame(p:Ring){
  let x=0,z=0
  for(let i=0;i<p.length;i+=2){x+=p[i];z+=p[i+1]}
  return {x:x*2/p.length,z:z*2/p.length}
}

function resize(p:Ring,scale:number,x=0,z=0){
  const c=frame(p)
  return Array.from(p,(d,i)=>i%2===0?c.x+x+(d-c.x)*scale:c.z+z+(d-c.z)*scale)
}

// Объединяем грани одного этажа в ряды. В отличие от обычной стены,
// радиус верхней части может отличаться и наклонять витражи внутрь.
function skin(b:Batch,p:Ring,lo:number,hi:number,n:number,tone:Paint,top:Ring=p,style=CURTAIN,unit=1.49){
  const reverse=area(p)<0
  let k=0
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const l=reverse?j:i,r=reverse?i:j
    const width=Math.hypot(p[r]-p[l],p[r+1]-p[l+1])
    const count=Math.max(1,Math.round(width/unit))
    b.quad([p[l],lo,p[l+1]],[p[r],lo,p[r+1]],[top[r],hi,top[r+1]],[top[l],hi,top[l+1]],
      tone,style,count,n,k,Math.floor(lo/3.82))
    k+=count
  }
}

function crown(b:Batch,p:Ring,y:number,close:boolean){
  b.plane(p,y,zinc,FELT,12)
  b.walls(resize(p,1.008),y-.92,1.06,alloy)
  if(!close)return
  const {x,z}=frame(p)
  const a=new Elevation(b,x,z,Math.atan2(p[1]-p[3],p[2]-p[0]))
  a.box(0,y,0,10.48,2.77,9.24,slab,alloy)
  for(const s of [-1,1]){
    a.box(-.5,y+2.74,s*1.94,8.36,.41,3.54,zinc)
    a.box(s*4.38,y+2.8,-3.9,.13,2.83,.13,alloy)
    a.box(s*4.38,y+5.54,-3.9,.36,.33,.36,rust)
  }
}

function lobby(b:Batch,p:Ring,close:boolean,h=7.6){
  b.walls(p,-6,6.51,0x645f55,GRAIN,7,1)
  skin(b,p,.51,h,2,night)
  b.walls(resize(p,1.01),h-.71,.74,alloy)
  if(!close)return
  eachWall(b,p,(a,w)=>{
    if(w<2.31)return
    const n=Math.max(1,Math.round(w/5.86))
    for(let i=0;i<n;i++)a.box(w*(i/n-.5),-.53,.056,.48,h+.55,.52,stone)
    if(w<11)return
    a.ledge(0,4.4,1.8,Math.min(w-.9,12.5),.44,4.25,zinc)
    a.panel(0,.29,.12,4.78,4.12,blue,CURTAIN,5,1)
    a.panel(0,3.91,.263,4.79,.22,light,LIT)
    for(const s of [-1,1])a.box(s*2.99,-.92,3.38,.22,5.32,.22,zinc)
  })
}

function capitals(b:Batch,h:Plan,moscow:boolean,detail:boolean){
  const {p,height}=h
  const angle=.527,sn=Math.sin(angle),cs=Math.cos(angle)
  lobby(b,p,detail)
  // Призматические объёмы двух корпусов чуть смещены друг над другом.
  const breaks=moscow?[7.6,69,123,176,233,285,height]:[7.6,69,111,156,201,246,height]
  const steps=moscow?[[0,0],[1.67,-.31],[.59,.48],[-.92,.17],[.24,-.26],[-.44,0]]:
                     [[0,0],[-1.28,.19],[.48,.57],[-.97,-.66],[-.04,.42],[.53,0]]
  for(let i=0;i<steps.length;i++){
    const [dx,dz]=steps[i],lo=breaks[i],hi=breaks[i+1]
    const q=resize(p,i===5?.93:.993,dx*cs+dz*sn,dz*cs-dx*sn)
    const n=Math.max(2,Math.round((hi-lo)/3.93))
    b.plane(q,lo+.21,alloy,PLAIN)
    b.walls(resize(q,1.01),lo,.91,alloy)
    skin(b,q,lo+.87,hi,n,i%2?blue:cold)
    b.walls(resize(q,1.006),hi-2.9,1.94,night)
    b.walls(resize(q,1.015),hi-.96,.96,zinc)
    if(i===steps.length-1)crown(b,q,hi,detail)
    else b.plane(q,hi-.013,zinc,FELT,8)
    if(detail)eachWall(b,q,(a,w)=>{
      if(w>6)for(const s of [-1,1])a.box(s*(w*.5-.19),lo,.033,.24,hi-lo,.33,alloy)
    })
  }
}

function quay(b:Batch,f:Plan,key:string,close:boolean){
  const {p,height,levels}=f
  const tall=key==='quayC'
  lobby(b,p,close)
  skin(b,p,7.6,height-2.11,levels-2,tall?ocean:0x649b99,p,CURTAIN,1.47)
  b.walls(p,height-2.11,2.11,zinc)
  for(let k=1;k<(tall?5:3);k++){
    const h=(height-7.6)/ (tall?5:3)*k+7.6
    b.walls(resize(p,1.003),h-1.6,1.47,0x3e6065)
    b.walls(resize(p,1.006),h-.29,.38,alloy)
  }
  crown(b,p,height,close)
  if(close){
    eachWall(b,p,(a,w)=>{
      if(w<3)return
      a.box(-w/2,7.65,.02,.139,height-8,.18,0x9ca9a2)
    })
  }
}

function federation(b:Batch,f:Plan,close:boolean,framing:boolean){
  const p=f.p
  lobby(b,p,close)
  let bottom=p,y=7.6
  const scales=[1.046,1.061,1.026,.918,.875]
  const sections=framing?[54,111,156,185]:[52,103,158,210,239]
  for(let i=0;i<sections.length;i++){
    const top=resize(p,scales[i])
    const z=sections[i]
    skin(b,bottom,y,z,Math.max(1,Math.round((z-y)/3.85)),i%2?0x80a1b6:0x83aabd,top,framing?VACANT:CURTAIN)
    skin(b,resize(top,1.003),z-1.87,z,1,i%2?zinc:night,resize(top,1.003),PLAIN)
    if(close){
      for(let j=0;j<p.length;j+=2){
        b.beam([bottom[j],y,bottom[j+1]],[top[j],z,top[j+1]],.185,alloy)
      }
    }
    bottom=top
    y=z
  }
  if(framing){
    construction(b,resize(p,.917),185,f.height,15,close)
    const {x,z}=frame(p)
    crane(b,x-11,z,241.7,1.43,29,56,close)
    crane(b,x+10,z-5,241.7,-1.96,17,41,close)
  }else{
    skin(b,bottom,y,f.height,1,0x6a8da4,resize(p,.831))
    crown(b,resize(p,.831),f.height,close)
  }
}

// Ребро каждой открытой плиты, монолитное ядро и стальная сетка.
// На расстоянии оставляем полосатое ограждение без стоек по периметру.
function construction(b:Batch,p:Ring,lo:number,top:number,n:number,close:boolean){
  const step=(top-lo)/n,core=resize(p,.48)
  if(lo===0)b.walls(p,-5.7,5.92,slab,GRAIN)
  b.walls(core,lo,top-lo+4,0x8a877f,GRAIN,12,n*.75)
  b.plane(core,top+4,slab,FELT,9)
  if(close){
    eachWall(b,resize(p,.944),(a,w)=>{
      const count=Math.max(1,Math.round(w/5.15))
      for(let k=0;k<count;k++)a.box((k/count-.5)*w,lo,0,.49,top-lo,.57,slab)
    })
  }else b.walls(resize(p,.932),lo,top-lo,dark)
  for(let k=1;k<=n;k++){
    const y=lo+k*step
    b.walls(p,y-.42,.42,slab)
    if(close)b.plane(p,y,0x716966,FELT,12)
    if(k>n-3||k%7===0)b.walls(resize(p,1.008),y-.16,1.48,k%2?rust:0xd3682e,GRAIN,6,.45)
  }
}

function shell(b:Batch,p:Ring,h:number,tone:number,n:number,close:boolean){
  lobby(b,p,close)
  skin(b,p,7.6,h,n,tone)
  crown(b,p,h,close)
}

function site(b:Batch,key:string,f:Plan,close:boolean){
  const {p,height}=f
  const {x,z}=frame(p)
  b.level=ground(x,z)
  if(key.startsWith('quay'))quay(b,f,key,close)
  if(key==='west'||key==='east')federation(b,f,close,key==='east')
  if(key==='moscow'||key==='peter')capitals(b,f,key==='moscow',close)
  if(key==='baseW'||key==='baseE'||key==='link'||key==='podium'||key==='hall'){
    shell(b,p,height,key==='hall'?blue:night,Math.round((height-7)/3.9),close)
  }
  if(key==='imperia'){
    lobby(b,p,close)
    skin(b,p,7.6,158,38,0x447980,p,VACANT)
    construction(b,p,158,height,13,close)
    crane(b,x+20,z-9,height,-.29,27,51,close)
    crane(b,x-18,z+5,height,2.056,32,55,close)
    if(close){
      const a=new Elevation(b,x,z,.551)
      for(const s of [-1,1])a.box(s*32.34,8,0,.51,150,46.6,zinc)
    }
  }
  if(key==='eurasia'||key==='mercury'){
    construction(b,p,0,height,6,close)
    crane(b,x-10,z,height,key==='eurasia'?.54:2.6,27.2,51,close)
  }
  if(key==='center'){
    b.walls(p,-7,7.32,stone,GRAIN)
    skin(b,p,.32,height,6,0xb6b8af,p,METAL,13)
    crown(b,p,height,false)
    const a=new Elevation(b,-5075,113,.527)
    for(let i=0;i<12;i++){
      const u=-66+i*12
      const r=36*Math.sqrt(1-(u/77)**2)
      const prev=36*Math.sqrt(1-((u-12)/78)**2)
      for(let j=0;j<10;j++){
        const point=(k:number,t:number,d:number):P3=>a.pt(t,height+Math.sin(k*Math.PI/10)*d*.55,Math.cos(k*Math.PI/10)*d)
        const p=point(j,u-12,prev),q=point(j,u,r),v=point(j+1,u,r)
        b.quad(p,q,v,point(j+1,u-12,prev),0x6f888f,CURTAIN,6,4)
        if(close)b.beam(q,v,.37,alloy)
      }
    }
    crane(b,x-72,z+58,height,.96,31,61,close)
  }
  if(key==='north'){
    shell(b,p,34,night,7,close)
    const a=new Elevation(b,-5486.7,-211.6,.075)
    const q=[[-22,22],[22,22],[22,-22],[-22,-22]].flatMap(([x,z])=>{
      const [u,,v]=a.pt(x,0,z)
      return [u,v]
    })
    skin(b,q,34,height-4,17,0x688693)
    for(let k=0;k<8;k++)b.walls(resize(q,1.009),34+k*8.46,.65,stone)
    if(close)for(const side of [-1,1])for(const x of [-21.92,21.92])a.box(x,0,side*21.84,1.73,height-4,1.83,stone)
    b.walls(q,height-4,4,0x5c6e73,METAL,12,1)
    crown(b,q,height,close)
  }
  if(key==='tower2k'){
    shell(b,p,height,cold,28,close)
    for(let i=0;i<7;i++)b.walls(resize(p,1.009),7.6+i*13.4,1.26,stone)
    const a=new Elevation(b,x,z,-.532)
    for(const s of [-1,1]){
      a.box(s*23.42,-.8,0,5.2,height+1.6,16.9,stone)
      a.box(s*25.87,9,0,.41,height-13,5.4,zinc)
    }
  }
  if(key==='lobby')shell(b,p,height,night,2,close)
}

// Ось архивного пешеходного перехода длиннее основного остеклённого
// пролёта. По краям оставляем примыкания к вестибюлям на обоих берегах.
export const right=project(55.746123,37.5462261),left=project(55.7480747,37.5441576)
export const crossing={x:(left.x+right.x)/2,z:(left.z+right.z)/2}
export function bagration(b:Batch,detail:boolean){
  const turn=Math.atan2(left.z-right.z,right.x-left.x)
  const a=new Elevation(b,crossing.x,crossing.z,turn)
  b.level=120.2-DATUM+14.5
  const p=(u:number,y:number,v:number)=>a.pt(u,y,v)
  a.ledge(0,0,0,251,.95,16,alloy)
  a.box(0,6.51,0,250.8,.47,15.92,0x879ba6)
  // Продольные фермы. Пилоны по бокам судоходного пролёта 140 м.
  for(const s of [-1,1]){
    const face=a.at(0,7.88*s,s===1?0:Math.PI)
    face.panel(0,.94,0,250,5.62,0x658893,CURTAIN,132,2)
    face.panel(0,6.91,-.77,250,1.35,0x89a6b0,CURTAIN,144,1)
    for(const h of [1.01,6.34,8.21])face.box(0,h,.14,251,.26,.4,alloy)
    const n=28
    for(let i=0;i<n;i++){
      const u=(i-n/2)*214/n
      const top=i%2===0
      face.beam(u,top?1.13:6.53,.22,u+214/n,top?6.53:1.13,.22,.38,alloy)
      if(detail)face.box(u,.76,.19,.26,6.24,.37,0xf5ebdb)
    }
    const x=70*s
    a.box(x,-18,0,4.35,15.3,12.76,slab)
    a.box(x,-2.8,0,5.97,2.83,15.5,alloy)
    if(detail)for(const d of [-1,1]){
      a.beam(x,-6,5.6*d,x+7,-.15,6.99*d,1.07,alloy)
      a.beam(x,-6,5.6*d,x-7,-.15,6.99*d,1.07,alloy)
    }
  }
  // Непрозрачный металлический пояс обрамляет стеклянную полубочку.
  for(const side of [-1,1]){
    const y=6.9,start=side<0?-125:30,stop=side<0?-30:125
    const arc=(k:number,x:number):P3=>p(x,y+5.25*Math.sin(k*Math.PI/12),7.83*Math.cos(k*Math.PI/12))
    for(let j=0;j<12;j++){
      b.quad(arc(j,start),arc(j,stop),arc(j+1,stop),arc(j+1,start),0xa2c2d7,CURTAIN,50,2)
      if(detail)for(let k=0;k<=18;k++){
        const d=start+k*(stop-start)/18
        b.beam(arc(j,d),arc(j+1,d),k%3===0?.34:.19,alloy)
      }
    }
    for(const [x,turn] of [[start,Math.PI/2],[stop,-Math.PI/2]]){
      const cross=a.at(x,0,turn)
      for(let j=0;j<12;j++){
        const t=(k:number)=>cross.pt(7.78*Math.cos(k*Math.PI/12),y+5.18*Math.sin(k*Math.PI/12),0)
        b.triangle(cross.pt(0,y,0),t(j),t(j+1),0x6a8590)
      }
    }
  }
  if(detail)for(let i=-12;i<=12;i++){
    a.box(i*9.5,-.17,0,.49,.21,15.99,0x888d90)
    for(const s of [-1,1])a.panel(i*9.5,5.9,s*8.15,1.92,.17,0xffe6bc,LIT)
  }
}

export function businessGeometry(plans:Plans,close:boolean){
  const b=new Batch()
  for(const [key,f] of Object.entries(plans))site(b,key,f,close)
  bagration(b,close)
  return b.geometry()
}

const anchor={x:-5090,z:100}
export class BusinessCenter {
  private models:(T.Mesh|undefined)[]=[]
  constructor(private root:T.Group,private mat:T.Material,private plans?:Plans){}
  update(p:Vec){
    if(!this.plans?.moscow)return
    const d=dist2(p,anchor)
    const lod=d<(this.models[1]?.visible?1050:920)**2?1:d<3620**2?0:-1
    for(let index=0;index<=1;index++){
      let m=this.models[index]
      if(m)m.visible=index===lod
      else if(index===lod){
        m=this.models[index]=new T.Mesh(businessGeometry(this.plans,!!index),this.mat)
        m.layers.enable(RIVER_LAYER)
        m.name='Пресненская набережная · 2009'
        m.matrixAutoUpdate=false
        m.castShadow=m.receiveShadow=!!index
        this.root.add(m)
      }
    }
  }
}
