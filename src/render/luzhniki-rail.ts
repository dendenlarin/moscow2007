import {clamp,mix} from '../math.ts'
import {DATUM,ground} from '../world/relief.ts'
import {spans,luzhnikiRail} from '../world/river-crossings.ts'
import {waterline} from '../world/shipping.ts'
import type {Roads} from '../world/roads.ts'
import {RAIL,type CityData,type Feature} from '../world/tiles.ts'
import type {Decor} from './streets.ts'
import {GRAIN,MEADOW,MASONRY,type Batch,type P3} from './batch.ts'

const west=spans.find(s=>s.id==='luzhRail')!,east=spans.find(s=>s.id==='andreevRail')!
const half=5.925

/** Две колеи с тем же поперечным сечением, что у речных ферм.
 * Концы опираются на их торцы. Внутренние узлы делят угол поровну,
 * в том числе когда в одном месте встречаются два фрагмента пути. */
function section(world:CityData,f:Feature,i:number){
  let x=f.p[i],z=f.p[i+1]
  const end=x< -4458?west:x> -2762?east:null
  if(end){
    const u=Math.cos(end.rotation),v=-Math.sin(end.rotation),s=end.length*(end===west ? .5 : -.5)
    x=end.x+s*u;z=end.z+s*v
    return {x,z,y:waterline-DATUM+end.crown,nx:-v,nz:u}
  }
  let nx=0,nz=0,n=0
  function tangent(p:Float32Array,k:number,l:number){
    const u=p[l]-p[k],v=p[l+1]-p[k+1],d=Math.hypot(u,v)
    if(d>.05){nx-=v/d;nz+=u/d;n++}
  }
  if(i>0)tangent(f.p,i-2,i)
  if(i+2<f.p.length)tangent(f.p,i,i+2)
  if(n===1)for(const other of world.at(x,z)){
    if(other===f||other.kind!==RAIL||!luzhnikiRail(other.seed,other.x,other.z))continue
    const p=other.p,last=p.length-2
    if(p[0]===x&&p[1]===z)tangent(p,0,2)
    if(p[last]===x&&p[last+1]===z)tangent(p,last-2,last)
  }
  const k=n/(nx*nx+nz*nz||1)
  const u=clamp((x+4458.8)/1696.9,0,1)
  return {x,z,y:waterline-DATUM+mix(west.crown,east.crown,u),nx:nx*k,nz:nz*k}
}

export function railViaduct(b:Batch,f:Feature,g:Roads,world:CityData,d?:Decor){
  const level=b.level
  b.level=0
  let a=section(world,f,0)
  for(let i=2;i<f.p.length;i+=2){
    const c=section(world,f,i)
    const len=Math.hypot(c.x-a.x,c.z-a.z),heading=Math.atan2(c.z-a.z,c.x-a.x)
    const at=(t:number,s:number,y:number):P3=>[
      mix(a.x+s*a.nx,c.x+s*c.nx,t),mix(a.y,c.y,t)+y,mix(a.z+s*a.nz,c.z+s*c.nz,t)]
    const band=(s:number,r:number,y:number,col:number)=>
      b.quad(at(0,s-r,y),at(0,s+r,y),at(1,s+r,y),at(1,s-r,y),col,GRAIN,r,len/4)
    band(0,half,0,0x857e71)
    b.quad(at(0,-half,-1.23),at(1,-half,-1.23),at(1,half,-1.23),at(0,half,-1.23),0x554f49)
    for(const s of [-1,1]){
      const x=s*half
      const u=s>0?0:1,v=1-u
      b.quad(at(u,x,-1.23),at(v,x,-1.23),at(v,x,.12),at(u,x,.12),0xa49d90,GRAIN,len/4,1)
      if(d){
        for(const y of [.44,1])b.beam(at(0,x,y),at(1,x,y),.094,0x4d5651)
        const n=Math.ceil(len/3.2)
        for(let j=0;j<n;j++)b.beam(at(j/n,x,.08),at(j/n,x,1),.093,0x505751)
      }
      for(const sign of [-1,1]){
        const mid=s*2.35+sign*.766
        if(d)b.beam(at(0,mid,.252),at(1,mid,.252),.16,0x443c36)
        band(mid,.082,.337,0xb7b5ae)
      }
    }
    if(d){
      const n=Math.ceil(len/1.38)
      for(let j=0;j<n;j++){
        const [x,y,z]=at((j+.5)/n,0,.01)
        b.box(x,y,z,.26,.165,10.94,0x665848,heading)
      }
    }
    const parts=Math.ceil(len/17)
    for(let j=0;j<parts;j++){
      const lo=j/parts,hi=(j+1)/parts
      const [x,y,z]=at((lo+hi)*.5,0,0)
      const open=f.seed===8948||f.seed===59006||x> -3213&&x< -3028||
        g.nearest({x,z},len/parts*.5+14,k=>!g.raised(k))
      if(open){
        // На улице под пролётом нет ни насыпи, ни случайных опор.
        if(j%2||g.nearest({x,z},12)||world.blocked(x,z,2))continue
        const base=ground(x,z)
        b.box(x,base-.5,z,1.9,y-base-1.42,5.5,0x948f82,heading)
        b.box(x,y-2,z,2.4,.83,10.9,0x837d72,heading)
        d?.obstacles.push({x,z,w:1.9,d:5.5,heading})
        continue
      }
      const wall=x> -3500
      const foot=wall?5.5:9
      for(const s of [-1,1]){
        const low=(t:number,side=s):P3=>{
          const p=at(t,side*foot,0)
          p[1]=ground(p[0],p[2])-1
          return p
        }
        const u=s>0?lo:hi,v=s>0?hi:lo
        b.quad(low(u),low(v),at(v,5.5*s,-1.2),at(u,5.5*s,-1.2),
          wall?0x9e9482:0xb5b36c,wall?MASONRY:MEADOW,4,2)
        b.quad(low(u),at(u,5.5*s,-1.2),at(u,-5.5*s,-1.2),low(u,-s),0x908679,GRAIN,3,2)
      }
      d?.obstacles.push({x,z,w:len/parts,d:foot*2,heading})
    }
    a=c
  }
  b.level=level
}
