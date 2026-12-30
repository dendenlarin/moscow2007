import {ground} from '../world/relief.ts'
import {cellOf} from '../world/rio.ts'
import {Elevation} from './architecture.ts'
import {Batch,GRAIN,SLABS,tint,type P3} from './batch.ts'
import type {Decor} from './streets.ts'

/** Памятник водителям у ворот бывшего автокомбината № 23, открыт
 * 5 ноября 1988 года. X направлен вперёд по ходу машины, поэтому
 * левый борт с красной звездой смотрит к улице. */
export const zis={x:-1238.5,z:6586.5,turn:.601}
const green=0x3e4c34,shade=0x2d3828,rubber=0x23231f,stone=0x85888a,deck=2.3

/** Колесо из граней, ось направлена поперёк машины. */
function wheel(a:Elevation,x:number,d:number,w:number){
  const r=.47,n=12,y=deck+r
  const p=(i:number,k:number,s=1):P3=>a.pt(x+Math.cos(i*Math.PI*2/n)*r*s,y+Math.sin(i*Math.PI*2/n)*r*s,d+k)
  for(let i=0;i<n;i++){
    a.b.quad(p(i,w/2),p(i,-w/2),p(i+1,-w/2),p(i+1,w/2),rubber)
    a.b.triangle(a.pt(x,y,d+w/2),p(i,w/2),p(i+1,w/2),rubber)
    a.b.triangle(a.pt(x,y,d-w/2),p(i+1,-w/2),p(i,-w/2),rubber)
    a.b.triangle(a.pt(x,y,d+w/2+.012),p(i,w/2+.012,.56),p(i+1,w/2+.012,.56),green)
    a.b.triangle(a.pt(x,y,d-w/2-.012),p(i+1,-w/2-.012,.56),p(i,-w/2-.012,.56),green)
  }
}
/** Усечённая призма. Половины длины и ширины заданы для низа и верха. */
function block(a:Elevation,y:number,h:number,l:number,w:number,l2:number,w2:number,c:number){
  const p=(s:number,t:number,top:boolean)=>a.pt(s*(top?l2:l),top?y+h:y,t*(top?w2:w))
  const ring=[[-1,1],[1,1],[1,-1],[-1,-1]]
  for(let i=0;i<4;i++){
    const [s,t]=ring[i],[u,v]=ring[(i+1)%4]
    a.b.quad(p(s,t,false),p(u,v,false),p(u,v,true),p(s,t,true),c,GRAIN,1.4,.3)
  }
  a.b.quad(p(-1,1,true),p(1,1,true),p(1,-1,true),p(-1,-1,true),tint(c,1.08),GRAIN,1.4,.6)
}

export function zisMonument(b:Batch,key:number,decor?:Decor){
  if(cellOf(zis)!==key)return
  const a=new Elevation(b,zis.x,zis.z,zis.turn)
  b.level=null
  b.quad(a.pt(-5.4,-.02,3.6),a.pt(5.4,-.02,3.6),a.pt(5.4,-.02,-3.6),a.pt(-5.4,-.02,-3.6),0xb9b2a4,SLABS,2.2,1.4)
  b.level=ground(zis.x,zis.z)
  // Постамент расширяется кверху и собран из пяти поясов.
  block(a,-.5,.62,2.1,1.14,2.1,1.14,0x6d7072)
  for(let i=0;i<5;i++){
    const l=2.12+i*.22,w=1.12+i*.07
    block(a,.12+i*.436,.37,l,w,l+.18,w+.06,stone)
    block(a,.49+i*.436,.066,l+.08,w+.02,l+.08,w+.02,0x5b5e60)
  }
  // Рама, капот, угловатые крылья, деревянная кабина и кузов ЗиС-5В.
  a.box(-.05,deck+.55,0,5.75,.17,.78,shade)
  for(const s of [-1,1]){
    wheel(a,1.95,s*.78,.2)
    wheel(a,-1.86,s*.84,.36)
    a.box(1.95,deck+1,s*.8,1.02,.05,.36,green)
    a.beam(1.44,deck+1,s*.8,1.02,deck+.62,s*.8,.08,green)
    a.beam(2.45,deck+1,s*.8,2.62,deck+.7,s*.8,.08,green)
    a.box(.62,deck+.56,s*.82,.96,.06,.36,shade)
  }
  a.box(1.86,deck+.72,0,1.34,.72,.8,green)
  a.box(1.86,deck+1.44,0,1.32,.1,.56,green)
  a.box(2.56,deck+.66,0,.1,.86,.72,0x25291f)
  a.box(2.8,deck+.56,0,.1,.14,1.86,shade)
  // Фара только слева, как на машинах военного времени.
  a.box(2.52,deck+1.12,-.62,.2,.24,.24,0x30342c)
  a.box(.62,deck+.72,0,1.2,.78,1.52,green)
  a.box(.62,deck+1.5,0,1.14,.56,1.46,0x20282a)
  for(const x of [.05,.66,1.17])for(const s of [-1,1])a.box(x,deck+1.48,s*.73,.09,.62,.07,green)
  a.box(.6,deck+2.06,0,1.36,.1,1.62,shade)
  a.box(-1.6,deck+.92,0,3.08,.1,2.08,shade)
  for(const s of [-1,1]){
    a.box(-1.6,deck+1.02,s*1.02,3.08,.58,.05,green)
    for(let i=0;i<4;i++)a.box(-2.98+i*.92,deck+.98,s*1.06,.07,.64,.05,shade)
  }
  for(const x of [-3.12,-.08])a.box(x,deck+1.02,0,.05,.58,2.04,green)
  a.at(.62,0,Math.PI).star(0,deck+1.12,.768,.19,0xb52520)
  b.level=null
  if(!decor)return
  decor.obstacles.push({x:zis.x,z:zis.z,w:6.2,d:2.8,heading:-zis.turn})
}
