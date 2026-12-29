import {clamp,mix,randomSequence} from '../math.ts'
import {ground} from '../world/relief.ts'
import {east,foot,linkAt,octoberAt,railY,shoulder,south,type RailFace} from '../world/petro-rail.ts'
import type {CityData,Feature} from '../world/tiles.ts'
import type {Roads} from '../world/roads.ts'
import {clearOfRoads,type Decor} from './streets.ts'
import {Batch,GRAIN,MASONRY,MEADOW,METAL,PLAIN,type P3} from './batch.ts'

type Section=(t:number,s:number,h:number)=>P3
const interpolate=(p:P3,q:P3,t:number):P3=>[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)]
const wire=0x5c5952
function rails(b:Batch,left:number,right:number,len:number,at:Section,detail:boolean){
  // В одной системе координат строим головки рельсов, шпалы и подвес.
  for(const s of [-.76,.76]){
    const x=left+s,y=right+s
    // В выемке каждая полоса дробится по рельефу до 4 м. Одного
    // металлического канта хватает, чтобы передать головку рельса.
    const inset=detail&&b.level!==null
    const r=inset?.1295:.104
    b.quad(at(0,x-r,.01),at(0,x+r,.01),at(1,y+r,.01),at(1,y-r,.01),inset?0x433c36:0xbab9a9,METAL,.11,len*.25)
    if(inset)b.quad(at(0,x-.047,.021),at(0,x+.047,.021),at(1,y+.047,.021),at(1,y-.047,.021),0xd4cec0)
  }
  if(!detail)return
  const n=Math.ceil(len/1.12)
  for(let j=0;j<n;j++){
    const t=(j+.5)/n,u=t-.127/len,v=t+.127/len,x=mix(left,right,u),y=mix(left,right,v)
    b.quad(at(u,x-1.29,-.004),at(u,x+1.29,-.004),at(v,y+1.29,-.004),at(v,y-1.29,-.004),0x6a5946)
  }
}

function upper(b:Batch,a:RailFace,c:RailFace,open:boolean,g:Roads,world:CityData,decor?:Decor){
  const detail=!!decor
  const len=Math.hypot(c.x-a.x,c.z-a.z)
  const pt=(p:RailFace,x:number,h:number):P3=>[p.x+p.nx*x,railY(p,x)+h,p.z+p.nz*x]
  const at:Section=(t,s,y)=>interpolate(pt(a,s,y),pt(c,s,y),t)
  const l=shoulder(a),r=shoulder(c)
  b.quad(pt(a,-l,-.045),pt(a,l,-.045),pt(c,r,-.045),pt(c,-r,-.045),0x938270,GRAIN,2.4,len/4)
  for(const s of [-1,1]){
    rails(b,s*a.spacing,s*c.spacing,len,at,detail)
    const x=s*l,z=s*r,side=(p:RailFace,h:number,dx=0)=>pt(p,s*(shoulder(p)+dx),h)
    const wall=(low:number,high:number,dx:number,col:number,tile=PLAIN)=>{
      const p=s===1?a:c,q=s===1?c:a
      b.quad(side(p,low,dx),side(q,low,dx),side(q,high,dx),side(p,high,dx),col,tile,len*.31,(high-low)*.33)
    }
    if(!open){
      wall(-.63,-.04,0,0x817361,GRAIN)
      // Зелёный склон обрывается у бетонных устоев. В узком месте
      // между павильоном и путями вместо широкого откоса идёт стенка.
      const narrow=foot(a,s)-l<1.8&&foot(c,s)-r<1.8
      const start=s*foot(a,s),end=s*foot(c,s)
      const low=(t:number):P3=>{
        const [u,,v]=at(t,mix(start,end,t),0)
        return [u,ground(u,v)-.39,v]
      }
      const top=(t:number)=>at(t,mix(x,z,t),-.56)
      const m=Math.ceil(len/9)
      for(let j=0;j<m;j++){
        const p=(s>0?j:j+1)/m,q=(s>0?j+1:j)/m
        const base=low(p)
        b.quad(top(p),base,low(q),top(q),narrow?0x9d8b72:0xd9d3a9,narrow?MASONRY:MEADOW,1.2,1.15)
        if(!decor)continue
        const random=randomSequence(Math.round(base[0]*43+base[2]*121))
        for(let i=0;i<3;i++){
          const tall=i===0&&random()>.29,t=(j+random())/m
          const d=mix(start,end,t)+s*(tall?5.4+random()*11:1.55+random()*4)
          const [u,,v]=at(t,d,0),radius=tall?2.45+random()*1.84:.9+random()*.83
          if(Math.abs(mix(a.d,c.d,t))<18||world.blocked(u,v,radius)||world.onTrack(u,v,radius+1.46)||
            !clearOfRoads(g,u,v,radius))continue
          decor.plants.push({x:u,z:v,r:radius,seed:Math.floor(random()*65536),type:tall?1:8})
        }
      }
      const close=Math.min(Math.abs(a.d),Math.abs(c.d))<18
      if(close){
        const p=Math.abs(a.d)<18?a:c
        const heading=Math.atan2(c.z-a.z,c.x-a.x)
        const [u,h,v]=pt(p,0,-1.05)
        if(s<0){
          b.box(u,h-10,v,2.15,10.15,13.43,0x928977,heading)
          b.box(u,h-.53,v,2.32,.68,13.78,0xb7af9d,heading)
        }
        const [j,,k]=side(p,0,.2)
        b.box(j,h-9.25,k,3.8,10.45,1.15,0x998e7c,heading)
      }
    }else{
      // Глухая клёпаная балка образца до перестройки узла.
      wall(-1.16,1.38,0,0x965934,GRAIN)
      if(s>0)b.beam(at(0,0,.49),at(1,0,.49),.54,0x76462e)
      const back=s===1?c:a,front=s===1?a:c
      b.quad(side(back,-1.16,-.24),side(front,-1.16,-.24),side(front,1.38,-.24),side(back,1.38,-.24),0x804d33)
      for(const h of [-1.17,1.34])b.beam(at(0,x,h),at(1,z,h),.33,0x70412b)
      if(s>0)b.quad(pt(a,-l,-1.16),pt(c,-r,-1.16),pt(c,r,-1.16),pt(a,l,-1.16),0x473b32)
      if(detail){
        const n=Math.ceil(len/2.63)
        for(let i=0;i<n;i++)b.beam(at(i/n,x+s*.06,-1.09),at(i/n,x+s*.06,1.34),.141,0x824529)
      }
    }
    if(detail){
      b.beam(at(0,s*a.spacing,5.94),at(1,s*c.spacing,5.94),.045,wire)
      if(open)continue
      const n=Math.ceil(len/3.5)
      for(let i=0;i<n;i++){
        const d=mix(x,z,i/n)
        b.beam(at(i/n,d,-.12),at(i/n,d,.98),.083,0x666456)
      }
      for(const h of [.46,.99])b.beam(at(0,x,h),at(1,z,h),.078,0x6b6b60)
      for(const shift of [0,1]){
        if(shift===1&&Math.abs(c.d)>20)continue
        const d=mix(x,z,shift)*.83
        const off=s*(shift?c:a).spacing
        b.beam(at(shift,d,-.24),at(shift,d,7.23),.24,0x958c7b)
        b.beam(at(shift,d,6.17),at(shift,off-s*.43,6.17),.095,wire)
        b.beam(at(shift,d,7.14),at(shift,off,6.03),.062,wire)
      }
    }
  }
}
export function savelovoBridge(b:Batch,f:Feature,g:Roads,world:CityData,decor?:Decor){
  b.level=0
  for(let i=1;i<f.p.length-2;i+=2){
    for(const p of linkAt(f.p[i]))upper(b,p.a,p.b,p.open,g,world,decor)
  }
  b.level=null
}

/** Три главных пути до прокладки четвёртого в 2010-х.
 * Расходимся у островной платформы и возвращаемся на общий шаг.
 * Вдали от станции оба добавочных пути входят в архивную ось. */
export function octoberTracks(b:Batch,f:Feature,detail:boolean){
  b.level=null
  const p=f.p
  for(let i=2;i<p.length;i+=2){
    const x=p[i-2],z=p[i-1],u=p[i],v=p[i+1],len=Math.hypot(u-x,v-z)
    const l=octoberAt(x,z),r=octoberAt(u,v)
    const at:Section=(t,s,y)=>[mix(x,u,t)+south*s,y,mix(z,v,t)-east*s]
    const axis=(d:number,s:number)=>{
      const factor=clamp(Math.min((d+1344)/83,(776-d)/91),0,1)
      const outer=s===1?clamp(Math.min((-400-d)/86,(d+1005)/160),0,1):0
      return (4.52*s+outer*3.84)*factor
    }
    const a=axis(l,-1),c=axis(r,-1),e=axis(l,1),k=axis(r,1)
    const w=2.625,y=-.039
    b.quad(at(0,a-w,y),at(0,e+w,y),at(1,k+w,y),at(1,c-w,y),0x908374,GRAIN,3,len/4)
    const n=Math.ceil(len/48)
    b.level=0
    const contact=(t:number,s:number,h:number):P3=>{
      const [x,,z]=at(t,s,h)
      return [x,ground(x,z)+h,z]
    }
    // Ни поперечины, ни стойки не попадают в просвет пролётов.
    for(let j=0;j<n;j++){
      const t=j/n,d=mix(l,r,t)
      if(Math.abs(d)<21||Math.abs(d+426)<53||Math.abs(d+699)<35||Math.abs(d-219)<29)continue
      if(Math.abs(d+727)<6)continue
      const platform=d< -495&&d> -820
      const left=platform?-9.75:mix(a,c,t)-3.28,right=platform?12.94:mix(e,k,t)+3.28
      const [x,,z]=at(t,0,0),h=ground(x,z)+7.28
      const over=(s:number,dy=0):P3=>at(t,s,h+dy)
      for(const s of [left,right])b.beam(contact(t,s,-.35),over(s,.43),.27,0x928979)
      b.beam(over(left),over(right),.19,0x5b5a54)
      if(detail){
        const m=Math.ceil((right-left)/1.72)
        b.beam(over(left,.48),over(right,.48),.094,wire)
        for(let i=0;i<m;i++){
          const a=mix(left,right,i/m),c=mix(left,right,(i+1)/m)
          const u=i%2*.48,v=.48-u
          const p=over(a,u-.052),q=over(c,v-.052),r=over(c,v+.052),s=over(a,u+.052)
          b.quad(p,q,r,s,wire)
          b.quad(s,r,q,p,wire)
        }
        for(const s of [mix(a,c,t),0,mix(e,k,t)])b.beam(over(s),contact(t,s,5.46),.055,wire)
      }
    }
    for(const [start,end] of [[a,c],[0,0],[e,k]]){
      if(detail)for(let j=0;j<n;j++){
        const wireAt=(t:number)=>contact(t,mix(start,end,t),5.46)
        b.beam(wireAt(j/n),wireAt((j+1)/n),.045,wire)
      }
      b.level=null
      rails(b,start,end,len,at,detail)
      b.level=0
    }
    b.level=null
  }
}
