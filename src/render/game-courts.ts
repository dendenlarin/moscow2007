import {inside,mix,TAU} from '../math.ts'
import {ground} from '../world/relief.ts'
import {PATH,type Feature,type CityData} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {GRAIN,type Batch} from './batch.ts'
import type {Decor} from './streets.ts'

const paint=[0x92aba2,0xb96c50,0x598d85,0x488377,0x758e89,0xb28168]
const chalk=0xf5ecd7,red=0xc7432d,blue=0x34678b,steel=0x344e55,sides=[-1,1]

export function gameCourt(b:Batch,f:Feature,d?:Decor,world?:CityData):void{
  const {style}=f,{level,profile}=b,color=paint[style-4]
  let p=f.p
  if(!color||p.length<6)return
  // У коробки 398606447 сжимаем только скругление вдоль дорожки 388737949.
  if(style===4&&Math.hypot(f.x+2037,f.z-7145)<4){
    p=p.slice()
    for(let i=0;i<p.length;i+=2){
      const shift=Math.max(0,3.3-(p[i]+2050.5)*.862-(p[i+1]-7117.4)*.508)*.55
      p[i]+=.862*shift;p[i+1]+=.508*shift
    }
  }
  b.level=null;b.profile=undefined
  try{b.plane(p,-.033,color,GRAIN,8);if(d)details(b,p,style,d,world)}
  finally{b.level=level;b.profile=profile}
}

function details(b:Batch,p:Float32Array,style:number,d:Decor,world?:CityData){
  let turn=0,longest=0
  eachWall(b,p,(e,w)=>{if(w>longest){longest=w;turn=e.turn+Math.PI/2}})
  const c=Math.cos(turn),s=Math.sin(turn),u=[],v=[]
  for(let i=0;i<p.length;i+=2){u.push(c*p[i]-s*p[i+1]);v.push(s*p[i]+c*p[i+1])}
  const x=Math.min(...u),z=Math.min(...v),dx=(Math.max(...u)-x)/2,dz=(Math.max(...v)-z)/2
  const a=new Elevation(b,0,0,turn).at(x+dx,z+dz,dx>dz?Math.PI/2:0)
  const half=Math.min(dx,dz),end=Math.max(dx,dz)
  if(half<2||end<3)return
  const solid=(e:Elevation,w:number,depth:number)=>d.obstacles.push({x:e.x,z:e.z,w,d:depth,heading:-e.turn})
  if(style===9){
    for(const offset of half>4?[-2,2]:[0]){
      const t=a.at(offset,0)
      b.level=ground(t.x,t.z);solid(t,1.53,2.74)
      for(const i of sides)for(const j of sides)t.box(i*.58,-.16,j*.98,.085,.86,.085,steel)
      t.box(0,.69,0,1.53,.07,2.74,steel,chalk);t.box(0,.77,0,1.48,0,2.69,blue)
      t.box(0,.78,0,.025,0,2.69,chalk);t.box(0,.77,0,1.78,.15,.035,steel,chalk)
    }
    return
  }
  const line=(x:number,z:number,X:number,Z:number,col=chalk)=>{
    const [ax,,az]=a.pt(x,0,z),[bx,,bz]=a.pt(X,0,Z)
    b.strip(ax,az,bx,bz,-.022,-.022,.095,col,GRAIN)
  }
  const arc=(r:number,col=chalk,z=0,side=0)=>{
    const h=TAU/20,dz=side?-side*r:r,steps=side?10:20
    for(let k=0,t=0;k<steps;k++,t+=h)
      line(r*Math.cos(t),z+dz*Math.sin(t),r*Math.cos(t+h),z+dz*Math.sin(t+h),col)
  }
  if(style===4){
    // Борта вдоль каждого ребра, разрывы у примыканий дорожек к длинным сторонам.
    eachWall(b,p,(e,len)=>{
      const gap=(x:number)=>{const t=e.at(x,0);return Math.hypot(t.x-a.x,t.z-a.z)<half+1?1.2:0}
      const panel=(from:number,to:number)=>{
        if(to-from<.05)return
        const n=Math.ceil((to-from)/10.5),step=(to-from)/n
        for(let i=0,x=from;i<n;i++,x+=step){
          e.box(x+step/2,-.18,-.135,step,1.21,.14,chalk)
          e.beam(x,1.065,-.135,x+step,1.065,-.135,.11,red)
        }
        solid(e.at((from+to)/2,-.135),to-from,.14)
      }
      const l=gap(-len/2),r=gap(len/2),edge=len/2-.015
      // У каждой длинной стороны может быть свой вход. Ось дорожки
      // ставим посередине разрыва и для видимых бортов, и для столкновений.
      let opening:number|undefined
      if(world&&len>6){
        const c=Math.cos(e.turn),s=Math.sin(e.turn)
        for(const f of world.at(e.x,e.z)){
          if(f.kind!==PATH||f.style===2)continue
          for(const j of [0,f.p.length-2]){
            const u=f.p[j]-e.x,v=f.p[j+1]-e.z,x=u*c-v*s
            if(Math.abs(x)<edge-1.1&&Math.abs(u*s+v*c)<.5)opening=x
          }
        }
      }
      if(opening===undefined&&len===longest&&!l&&!r)opening=0
      if(opening===undefined)panel(l-edge,edge-r)
      else {panel(l-edge,opening-1.1);panel(opening+1.1,edge-r)}
    })
    const w=half*.88,l=end-2.25
    line(-w,0,w,0,red);arc(Math.min(3,w*.35),red)
    for(const i of sides){
      line(-w,i*end*.31,w,i*end*.31,blue);line(-w*.67,i*l,w*.67,i*l,red)
      const g=a.at(0,i*l,i>0?0:Math.PI)
      solid(g.at(0,.46),1.9,.95)
      for(const j of sides){
        g.box(j*.92,-.1,0,.074,1.35,.074,red);g.beam(j*.92,1.22,0,j*.92,.035,.92,.058,red)
        g.beam(j*.31,1.22,0,j*.31,.035,.92,.025,chalk)
      }
      g.beam(-.92,.63,.46,.92,.63,.46,.025,chalk)
      g.box(0,1.19,0,1.85,.074,.074,red);g.box(0,0,.92,1.9,.065,.065,red)
    }
    return
  }
  const basket=style===5,tennis=style===7
  let w=Math.min(half-(tennis?1.2:.95),basket?7.5:tennis?5.49:4.5),l=Math.min(end-1,basket?14:tennis?11.89:9)
  // Срезанные углы и выступы, например у волейбольной площадки 1123535218.
  const fits=(u:number,v:number)=>{const [x,,z]=a.pt(u,0,v);return inside(x,z,p)}
  while(w>1&&sides.some(i=>sides.some(j=>!fits(i*(w+.2),j*(l+.2))))){w*=.94;l*=.94}
  if(w<=1)return
  line(-w,0,w,0)
  if(basket)arc(w*.24)
  if(tennis)line(0,-l*.54,0,l*.54)
  for(const i of sides){
    line(-w,i*l,w,i*l);line(i*w,-l,i*w,l)
    if(basket){
      const rim=i*(l-1.31),r=Math.min(w*.88,l-1.31-w*.28),z=rim-i*r*.62
      arc(r,chalk,rim,i);arc(r*.27,chalk,z,i);line(-r*.36,z,r*.36,z)
      for(const j of sides){line(j*r,rim,j*r,i*l);line(j*r*.36,z,j*r*.36,i*l)}
      const e=a.at(0,i*l,i>0?Math.PI:0),post=e.at(0,-.55)
      b.level=ground(post.x,post.z)
      post.box(0,-.17,0,.16,3.56,.16,steel);solid(post,.16,.16)
      e.beam(0,3.31,-.55,0,3.31,.86,.13,steel);e.beam(0,2.42,-.55,0,3.31,.6,.095,steel)
      e.box(0,2.89,.9,1.8,1.05,.08,chalk);e.box(0,3.025,1.01,.14,.05,.16,red)
      e.panel(0,3.02,.95,.62,.48,red);e.panel(0,3.07,.96,.52,.38,chalk)
      for(let k=0;k<12;k++){
        const t=k*TAU/12,h=t+TAU/12,x=Math.sin(t),z=Math.cos(t)
        e.beam(.23*x,3.05,1.31+.23*z,.23*Math.sin(h),3.05,1.31+.23*Math.cos(h),.04,red)
        if(k%2===0)e.beam(.23*x,3.04,1.31+.23*z,.14*x,2.67,1.31+.14*z,.018,chalk)
      }
      b.level=null
    }else{
      const r=tennis?w*.75:w,z=i*l*(tennis?.54:1/3)
      line(-r,z,r,z)
      if(tennis)line(i*r,-l,i*r,l)
    }
  }
  if(style===8||basket)return
  const span=w+.5,h=tennis?1:2.4,left=a.at(-span,0),right=a.at(span,0)
  for(const t of [left,right]){t.box(0,-.13,0,.098,h+.23,.098,blue);solid(t,.1,.1)}
  a.box(0,h-.065,0,2*span,.065,.044,chalk)
  for(let k=1;k<=5;k++)a.box(0,h-.18*k,0,2*span,.021,.021,steel)
  const low=ground(left.x,left.z),high=ground(right.x,right.z)
  for(let k=-13;k<=13;k++){
    b.level=mix(low,high,(k+14)/28)
    a.box(k*span/14,h-.9,0,.019,.85,.019,steel)
  }
}
