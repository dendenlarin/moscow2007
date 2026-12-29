import {portico,gnezdnik} from '../world/portico.ts'
import {GRAIN,LIT} from './batch.ts'
import type {Elevation} from './architecture.ts'

const porcelain=0xffefd4,stone=0xe6d4b8
const sides=[-1,1]
const ashlar=0xe6d9c6,gravel=0x9b8270,metal=0x3e4240

/** Косой свод следует оси переулка. Геометрия проёма остаётся
 * сквозной в обоих направлениях, в том числе на дальнем плане. */
export function vault(a:Elevation,x:number,r:number,y:number,top:number,n:number,arch:typeof gnezdnik=portico){
  const {back,front,skew}=arch
  const p=(u:number,h:number,d:number)=>a.pt(x+u+skew*d,h,d)
  const point=(k:number,d:number,dy?:number)=>{
    const t=Math.PI*(1-k/n)
    return p(r*Math.cos(t),dy??(y+r*Math.sin(t)),d)
  }
  for(let i=0;i<n;i++){
    a.b.quad(point(i,front),point(i+1,front),point(i+1,front,top),point(i,front,top),ashlar,GRAIN,1,1)
    a.b.quad(point(i+1,back),point(i,back),point(i,back,top),point(i+1,back,top),0xbcab98,GRAIN,1,1)
    a.b.quad(point(i,back),point(i+1,back),point(i+1,front),point(i,front),0x897e70,GRAIN,1,3,0,0,0xb7ae9f)
  }
  for(const s of sides){
    const c=p(s*r,0,back),d=p(s*r,0,front),e=p(s*r,y,front),f=p(s*r,y,back)
    if(s===1)a.b.quad(c,d,e,f,0x756558,GRAIN,3,2,0,0,ashlar)
    else a.b.quad(d,c,f,e,0x756558,GRAIN,3,2,0,0,ashlar)
    const plane=(h:number,height:number,color:number,w:number)=>{
      const u=s*(r-w)
      const l=p(u,h,back),v=p(u,h,front),t=p(u,h+height,front),q=p(u,h+height,back)
      if(s===1)a.b.quad(l,v,t,q,color,GRAIN,6,1)
      else a.b.quad(v,l,q,t,color,GRAIN,6,1)
    }
    plane(0,1.08,gravel,.025)
    plane(1.09,.12,0xddcdb3,.04)
    if(r>2){
      plane(y-.31,.29,porcelain,.05)
      plane(3.97,.18,stone,.03)
      for(const depth of [-12.66,-8.32,-3.98]){
        const face=a.at(x+s*(r-.05)+depth*skew,depth,-s*(Math.PI/2+Math.atan(skew)))
        face.masonry(0,.01,0,.63,y-.29,stone)
        face.box(0,3.8,.12,.43,.84,.42,metal)
        face.panel(0,3.92,.34,.29,.62,0xffd697,LIT)
        face.ledge(0,4.59,.18,.61,.09,.63,metal)
      }
    }
  }
  for(const d of [back,front]){
    const face=a.at(x+skew*d,d,d===front?0:Math.PI),k=r>2?1:.42
    for(const s of sides){
      face.box(s*(r+.18*k),0,.05,.38*k,y,.28,stone)
      face.box(s*(r+.24*k),.02,.08,.51*k,1.04,.39,gravel)
      face.ledge(s*(r+.29*k),y-.23,.06,.93*k,.29,.43,porcelain)
    }
    face.arc(0,y,.094,r,.22*k,porcelain,r,0,Math.PI,n)
    face.arc(0,y,.11,r+.26*k,.23*k,stone,r+.26*k,0,Math.PI,n)
    face.arc(0,y,.16,r+.52*k,.08*k,porcelain,r+.52*k,0,Math.PI,n)
    for(let i=1;i<n;i++){
      const t=Math.PI*i/n
      face.beam((r+.19*k)*Math.cos(t),y+(r+.19*k)*Math.sin(t),.133,
        (r+.49*k)*Math.cos(t),y+(r+.49*k)*Math.sin(t),.133,.06*k,0xb2a290)
    }
    face.box(0,y+r,.09,.63*k,.97*k,.26,porcelain)
  }
}

export function balcony(u:Elevation,x:number,y:number,d:number,w:number){
  u.ledge(x,y,d+.38,w,.17,1.13,stone)
  u.rail(x,y+.16,d+.92,w,1.02,metal,.18)
  for(const s of sides){
    const a=u.at(x+s*w/2,d+.48,s*Math.PI/2)
    a.rail(0,y+.16,0,.91,1.02,metal)
    u.beam(x+s*w*.34,y-.72,d,x+s*w*.34,y,d+.8,.144,stone)
  }
}
