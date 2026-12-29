import {mix} from '../math.ts'
import {HEADROOM,covered,lip,otherCovered} from '../world/portals.ts'
import type {Roads} from '../world/roads.ts'
import {Batch,GRAIN,LIT,MASONRY,PLAIN,type P3} from './batch.ts'

type Corner=(end:boolean,d:number,h:number)=>P3

/** Секции тоннеля и подпорные стенки открытого съезда. Продольная
 * отметка задаётся тем же профилем, что у разметки и колёс. */
export function tube(b:Batch,g:Roads,id:number,corner:Corner,detail=true){
  const a=g.a[id],c=g.b[id],length=g.len[id],half=g.width[id]*.5
  const w=half+lip,roof=covered(g,id),ceiling=HEADROOM
  const p=(t:number,d:number,y:number):P3=>{
    const v=corner(false,d,y),u=corner(true,d,y)
    return [mix(v[0],u[0],t),y,mix(v[2],u[2],t)]
  }
  const capA=roof?ceiling+.08:Math.max(.7,-g.y[a]+.82)
  const capC=roof?ceiling+.08:Math.max(.7,-g.y[c]+.82)
  for(const s of [-1,1]){
    const wall=(d:number,base:number,end:number,top:number,finish:number,color:number,tile=GRAIN)=>{
      const x=corner(false,d*s,base),y=corner(true,d*s,end)
      const u=corner(false,d*s,top),v=corner(true,d*s,finish)
      if(s<0)b.quad(x,y,v,u,color,tile,length/2.5,2)
      else b.quad(y,x,u,v,color,tile,length/2.5,2)
    }
    wall(w,-.2,-.2,capA,capC,roof?0xbba182:0xb8b3a5,MASONRY)
    if(!detail)continue
    wall(w-.058,.07,.07,.61,.61,0x444749)
    wall(w-.082,.58,.58,.64,.64,0xe5edec,LIT)
    b.beam(corner(false,s*w,capA),corner(true,s*w,capC),.19,0x817c70)
    if(roof){
      wall(w-.06,.84,.84,1.08,1.08,0xb8772c)
      wall(w-.065,1.07,1.07,1.12,1.12,0xffd697,LIT)
      b.beam(corner(false,s*(w-.2),4.61),corner(true,s*(w-.2),4.61),.3,0x676056)
    }
    const marks=Math.max(1,Math.round(length/5.5))
    for(let k=0;k<marks;k++){
      const u=k/marks,v=(k+.15)/marks
      const x=s*(w-.087)
      const l=p(u,x,.32),r=p(v,x,.32),t=p(u,x,.49),q=p(v,x,.49)
      if(s<0)b.quad(l,r,q,t,0xffb338,LIT)
      else b.quad(r,l,t,q,0xffb338,LIT)
    }
    if(!roof)continue
    const n=Math.max(1,Math.round(length/8.4))
    const offset=s*Math.max(1.58,w-2.6)
    b.beam(corner(false,offset,ceiling-.12),corner(true,offset,ceiling-.12),.28,0x655f59)
    for(let k=0;k<n;k++){
      const u=(k+.19)/n,v=(k+.76)/n
      b.quad(p(u,offset-.205,ceiling-.29),p(v,offset-.205,ceiling-.29),
        p(v,offset+.205,ceiling-.29),p(u,offset+.205,ceiling-.29),0xffe6ae,LIT)
    }
  }
  if(!roof)return
  b.quad(corner(false,-w,ceiling),corner(true,-w,ceiling),corner(true,w,ceiling),corner(false,w,ceiling),
    0x645d54,GRAIN,length/5,w/5)
  for(const end of [false,true]){
    const node=end?c:a
    if(otherCovered(g,id,node))continue
    const width=end?-w:w
    const top=Math.max(ceiling+.86,-g.y[node]+.76)
    const panel=(d:number,r:number,y:number,h:number,color:number,tile=PLAIN)=>
      b.quad(corner(end,-width*d,y),corner(end,width*r,y),corner(end,width*r,h),corner(end,-width*d,h),color,tile)
    panel(1,1,ceiling+.58,top,0x9e9a8f,GRAIN)
    panel(1,1,ceiling,ceiling+.18,0x35312e)
    panel(1,1,ceiling+.49,ceiling+.58,0x35312e)
    const n=2*Math.ceil(w*1.6)
    for(let k=0;k<n;k++)panel(1-2*k/n,2*(k+1)/n-1,ceiling+.18,ceiling+.49,k%2?0x302d28:0xffba39,k%2?PLAIN:LIT)
    b.beam(corner(end,-w,top),corner(end,w,top),.29,0x6a6d69)
  }
}
