import {type Vec} from '../../math.ts'
import {landings,waterline} from '../../world/shipping.ts'
import {spans,type Crossing} from '../../world/river-crossings.ts'
import type {Sight} from '../sights.ts'
import {Model, type Point} from './geometry.ts'

const granite=0xa79a8c, pale=0xd2c7b1, stone=0x9b877d, shade=0x6a6561
const dark=0x333d42,light=0xd2ddd9,frame=0x727f82, brass=0xcb9b53,lit=0xffdb91

function landing(name:string,level:number){
  const m=new Model()
  const rise=Math.max(2.4,level-.85)
  m.box(0,-.46,4.52,25.9,1.31,7.88,shade,granite)
  m.box(0,.66,4.49,26.24,.21,8.15,stone,pale)
  m.box(0,.28,8.598,26.21,.185,.21,0x443e36)
  m.box(0,.874,4.41,12.69,.041,7.65,0xaf9e89)
  for(const s of [-1,1]){
    const f=m.at(0,0,0)
    // Два схода с площадками у воды. Боковые стенки следуют уклону ступеней.
    f.box(s*14.19,-.4,2.4,4.57,level+.42,4,stone,pale)
    const n=Math.ceil(rise/.156),d=8.1/n,h=rise/n
    for(let i=0;i<n;i++)f.box(s*(4.03+(i+.5)*d),.79,2.37,d+.012,.06+(i+1)*h,3.54,granite,pale)
    for(const z of [.62,4.16]){
      f.beam([s*4,.99,z],[s*12.03,level+.14,z],.41,granite)
      f.beam([s*4,1.82,z],[s*12.03,level+.97,z],.072,dark)
      f.beam([s*4,1.38,z],[s*12.03,level+.53,z],.046,dark)
      for(let i=0;i<=6;i++)f.box(s*(4+8.02*i/6),.86+rise*i/6,z,.087,.99,.094,dark)
      f.box(s*14.23,level,z,4.59,.77,.41,stone,pale)
    }
    for(const xx of [1.71,6.6,10.64]){
      const x=s*xx
      f.cyl(x,.872,7.91,.158,.32,dark,8)
      f.cyl(x,1.15,7.91,.217,.092,dark,8)
      // Отбойные шины с видимым отверстием.
      f.arc(x,.364,8.734,.41,.224,0x272829,12,0,Math.PI*2)
      f.beam([x-.14,.586,8.72],[x-.18,.87,8.48],.04,dark)
    }
    for(const q of [-1,1])f.box(s*3.48,.93,2.27+q*1.14,.087,2.77,.092,frame)
    f.box(s*3.48,.98,2.11,.34,.45,1.75,0x486878)
    f.box(s*3.48,1.39,2.11,.42,.13,1.98,0xa5805e)
    for(const z of [1.72,3.36])f.cyl(s*11.83,.87,z,.063,3.79,0x778484,7)
    f.box(s*11.83,4.49,2.61,.14,.12,2.32,0xd3d2c8)
    f.cyl(s*11.83,4.39,3.76,.22,.11,lit,8)
  }
  m.box(0,3.69,2.41,8.32,.21,3.8,0x325779,0xd3dcda)
  for(let i=-6;i<=6;i++)m.box(i*.614,3.91,2.41,.054,.042,3.76,frame)
  m.panel(0,3.53,4.36,8.19,.47,0x2479a5)
  for(let i=-6;i<=6;i++)m.panel(i*.237,3.64,4.367,.151,.22,i%4===0?light:0x9eb7c8)
  m.cyl(0,.94,6.77,.061,4.31,light,8)
  m.panel(.02,3.58,6.852,1.01,1.01,0x285e9a)
  m.panel(.02,3.62,6.864,.916,.924,0xdfdeda)
  m.panel(.02,3.69,6.879,.304,.79,0x285e9a)
  m.panel(.02,3.93,6.893,.727,.275,0x285e9a)
  return m.finish('Причал «'+name+'»')
}

function abutment(m:Model,x:number,top:number,w:number){
  const f=m.at(x,0,0)
  f.box(0,-.55,0,7.8,1.94,w+4.4,shade,granite)
  f.taper(0,1.39,0,7.2,top-2.14,w+3.89,5,w+1.24,stone)
  for(const s of [-1,1]){
    f.taper(0,1.39,s*(w*.5+.7),5.14,top-2.14,3.35,3.71,2.35,granite)
    f.box(0,top-.99,s*(w*.5+.7),4.47,.34,2.65,pale)
  }
  f.box(0,top-.72,0,6.43,.74,w+2.32,granite,pale)
}

function deck(m:Model,len:number,w:number,y:number,rail:boolean){
  m.box(0,y-1.08,0,len,.92,w,rail?0x687772:0x5c676a)
  m.box(0,y-.16,0,len,.18,w+.32,rail?granite:pale)
  for(const s of [-1,1]){
    const z=s*(w*.5-.045)
    m.box(0,y,z,len,.21,.33,shade)
    m.box(0,y+.95,z,len,.103,.119,dark)
    m.box(0,y+.52,z,len,.058,.081,frame)
    const n=Math.ceil(len/2.1)
    for(let i=0;i<=n;i++)m.box(len*(i/n-.5),y,z,.083,1.028,.116,dark)
    if(!rail)continue
    for(const sign of [-1,1])m.box(0,y+.18,s*2.35+sign*.766,len,.157,.16,0x423e37,0xa6a090)
  }
  if(rail)for(let x=1-len*.5;x<len*.5;x+=1.38)m.box(x,y+.011,0,.26,.165,w-.9,0x64594e)
}

function ribs(m:Model,half:number,y:number,rail:boolean,open:boolean){
  const rise=rail?17:15
  const chord=rail?0x536e62:open?0xedbd55:0xd9d8b8
  const gold=rail?0x758175:open?0xc88937:0xb8bec3
  const count=32,d=rail?5.33:open?5.8:4.9
  const high=(t:number)=>y-5.15+rise*(1-t*t)
  const low=(t:number)=>high(t)-1.12-(1-t*t)*3.29
  for(let i=0;i<count;i++){
    const u=i*2/count-1,v=(i+1)*2/count-1
    const a=half*u,b=half*v
    for(const s of [-1,1]){
      const z=s*d
      m.beam([a,high(u),z],[b,high(v),z],.47,chord,.65)
      m.beam([a,low(u),z],[b,low(v),z],.41,chord,.57)
      m.beam([a,high(u),z],[a,low(u),z],.227,gold)
      m.beam([a,low(u),z],[b,high(v),z],.177,gold)
      if(i%2===0)m.beam([a,high(u),z],[a,y-.7,z],.28,chord)
      if(i%4===2&&high(u)>y+7.7)m.beam([a,high(u),z],[b,high(v),-z],.173,gold)
    }
    if(i%2===0&&high(u)>y+7.02)m.beam([a,high(u),-d],[a,high(u),d],.38,gold)
  }
}

function gallery(m:Model,w:number,len:number,y:number,vault:boolean){
  const n=Math.round(len/3.44),h=vault?10.3:4.6
  const pt=(i:number,j:number):Point=>[len*(i/n-.5),y+1.67+h*Math.sin(j*Math.PI/12),w*Math.cos(j*Math.PI/12)]
  for(let i=0;i<n;i++){
    const x=len*(i/n-.5)
    for(const s of [-1,1]){
      m.box(x,y,s*w,.132,1.85,.181,light)
      m.box(x+len/(2*n),y+.18,s*w,len/n-.05,1.43,.107,0x557882)
    }
    for(let j=0;j<12;j++){
      const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1)
      const color=[0x476879,0x588295,0x6d92a1,0x90b4c0,0x648995][(i+j*3)%5]
      m.face(color,a,b,c,d)
      m.beam(a,d,.145,vault?light:0x91a6a2)
      if(j%3===0)m.beam(a,b,.12,light)
    }
  }
  for(const i of [0,n]){
    const x=len*(i/n-.5)
    m.box(x,y,0,.145,1.67,w*2,0x415766)
    for(let j=0;j<12;j++){
      const a=pt(i,j),b=pt(i,j+1)
      m.face(j%2?0x446476:0x607d8b,[x,y+1.66,0],i?b:a,i?a:b)
      m.beam(a,b,.22,light)
    }
  }
}

function patriarch(s:Crossing){
  const m=new Model()
  const y=s.crown,half=52.5
  const base=m.at(s.c-5,0,0)
  deck(base,203,10,y,false)
  const arch=m.at(s.c,0,0)
  for(const dir of [-1,1]){
    const z=dir*5
    abutment(arch,dir*half,y-1.11,9.3)
    const q=(i:number):Point=>[i*half,y-1.37-5.76*i*i,z]
    for(let i=-20;i<20;i++){
      const a=q(i/20),b=q((i+1)/20)
      arch.beam(a,b,.65,0x727477)
      arch.beam(a,[b[0],y-.6,z],.147,0x85949b)
      if(i%2===0)arch.beam(a,[a[0],y-.91,z],.142,frame)
    }
    for(let i=-13;i<=13;i++){
      const x=i*7.52
      base.box(x,y,z,.225,1.33,.225,dark)
      if(i%2)continue
      base.cyl(x,y,z,.138,3.93,dark,8,.073)
      for(const r of [-1,1]){
        base.beam([x,y+3.36,z],[x+r*.69,y+3.92,z],.083,brass)
        base.cyl(x+r*.69,y+3.81,z,.166,.49,lit,6,.26)
        base.cyl(x+r*.69,y+4.29,z,.298,.25,dark,6,.046)
      }
    }
  }
  return m.finish(s.name)
}

function crossing(s:Crossing){
  if(s.id==='patriarch')return patriarch(s)
  const m=new Model(),y=s.crown
  const walk=s.id==='khmelnitsky'||s.id==='andreev',open=s.id==='andreev'
  const half=walk?67.5:67.37,w=walk?14.6:11.85
  deck(m,s.length,w,y,!walk)
  const arch=m.at(s.c,0,0)
  for(const side of [-1,1]){
    abutment(arch,side*half,y-6.02,w-.75)
    for(const z of [-1,1]){
      arch.box(side*half,y-6.41,z*4.85,2.24,5.48,1.81,granite,pale)
      if(open){
        arch.box(side*(half+.26),y-6.1,z*6.28,5.2,11.38,4,0xa48a79)
        for(let i=0;i<5;i++)arch.box(side*(half+.26),y-5.6+i*2.43,z*6.28,5.41,.24,4.22,pale)
        arch.taper(side*(half+.26),y+5.25,z*6.28,5.56,1.22,4.32,3.3,1.9,0x876f58)
      }
    }
    const edge=side*s.length*.5
    if(walk){
      m.box(edge,y-1.75,0,12,2.01,w+1.1,granite,pale)
      m.box(edge,y+1.02,0,7.3,4.31,10.33,0x5b8590,light)
      m.box(edge,y+5.26,0,7.87,.35,11.07,0xc0c7c4,light)
      for(const z of [-1,1])m.box(edge,-.17,z*5.2,5.1,y+1.06,2.27,granite,pale)
    }
    for(const z of [-1,1])m.beam([edge,y-1.36,z*4.23],[s.c+side*half,y-1.36,z*4.23],.78,frame)
  }
  ribs(arch,half,y,!walk,open)
  if(walk)gallery(m,open?3.81:6.25,s.length-6,y,!open)
  return m.finish(s.name)
}

export const waterfront:(Sight&Vec)[]=[
  ...landings.map(p=>({...p,radius:0,range:645,samples:[p],elevation:waterline,
    build:(levels?:number[])=>landing(p.name,levels?.[0]??3.9)})),
  ...spans.map(s=>({...s,radius:0,range:990,elevation:waterline,build:()=>crossing(s)}))
]
