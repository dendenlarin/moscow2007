import {ground} from '../world/relief.ts'
import {IRON,OPEN,ROSE,RED} from '../world/quays.ts'
import {Batch, GRAIN, MASONRY, PLAIN, SLABS, type P3} from './batch.ts'
import {projected} from './surface.ts'

/** Облицовка к воде, парапет со стороны дороги и тротуар. Грани
 * в обоих уровнях детализации совпадают по верхней кромке. */
export function embankment(b:Batch,x:number,z:number,X:number,Z:number,water:number,style:number,close:boolean){
  const len=Math.hypot(X-x,Z-z)
  if(len<.05)return
  const u=(X-x)/len,v=(Z-z)/len,heading=Math.atan2(v,u)
  const rose=style===ROSE,red=style===RED,grille=style===IRON
  const stone=red?0xb87a6a:0xbab5af
  const cap=rose?0xca8977:red?0x9d675e:0xb6aca6
  const side=rose?0xb07062:red?0xa16858:0x9c928a
  const white=rose||red?0xd4a091:0xd9ccc1
  const top=grille?.256:1.04
  const n=Math.max(1,Math.ceil(len/9))
  const span=len/n,blocks=Math.max(1,Math.round(len/2.1))/n
  const point=(s:number,d:number,h:number):P3=>[x+u*s-v*d,h,z+v*s+u*d]
  if(style!==OPEN){
    // Грани тротуара повторяют ту же триангуляцию, что и подстилающий склон.
    projected(b,point(0,-2.16,.019),point(0,.06,.019),point(len,.06,.019),point(len,-2.16,.019),0xd2c7b9,SLABS,10.8)
  }
  b.level=0
  let h=ground(x,z)
  for(let i=0;i<n;i++){
    const a=span*i,c=span*(i+1)
    const y=ground(x+u*c,z+v*c)
    const A=(d:number,t:number)=>point(a-(i?0:.036),d,h+t)
    const C=(d:number,t:number)=>point(c+(i===n-1?.036:0),d,y+t)
    // На уровне воды гранит темнее, верхняя полка нависает над цоколем.
    const bottomA=point(a,.87,water-.25),bottomC=point(c,.87,water-.25)
    b.quad(bottomA,bottomC,C(.117,-.22),A(.117,-.22),0x6a6560,MASONRY,blocks,6,i*blocks,0,stone)
    b.quad(A(.117,-.22),C(.117,-.22),C(.229,.08),A(.229,.08),0x877970,GRAIN,span*.7,1,0,0,stone)
    if(style===OPEN){
      b.quad(A(.229,.08),C(.229,.08),C(-.05,-.13),A(-.05,-.13),stone)
      h=y
      continue
    }
    const ledge=close?top-.141:top
    b.quad(A(.215,.073),C(.215,.073),C(.208,ledge),A(.208,ledge),side,MASONRY,blocks,1,i*blocks,0,cap)
    b.quad(C(-.273,-.14),A(-.273,-.14),A(-.256,ledge),C(-.256,ledge),0x776b63,MASONRY,blocks,1,i*blocks,0,cap)
    if(close){
      b.quad(A(.277,ledge-.015),C(.277,ledge-.015),C(.25,top),A(.25,top),cap,MASONRY,blocks,1,i*blocks,0,white)
      b.quad(C(-.334,ledge-.015),A(-.334,ledge-.015),A(-.301,top),C(-.301,top),side,MASONRY,blocks,1,i*blocks,0,white)
      b.quad(A(.25,top),C(.25,top),C(-.301,top),A(-.301,top),white,MASONRY,blocks,1,i*blocks)
    }else b.quad(A(.208,top),C(.208,top),C(-.256,top),A(-.256,top),white)
    if(i===0)b.quad(A(-.273,-.095),A(.215,-.095),A(.25,top),A(-.301,top),side)
    if(i===n-1)b.quad(C(.215,-.095),C(-.273,-.095),C(-.301,top),C(.25,top),side)
    if(grille){
      b.beam(A(-.049,1.076),C(-.049,1.076),.09,0x444543)
      const count=Math.max(1,Math.round(span/4.55))
      for(let j=0;j<count;j++){
        const [px,py,pz]=point(a+span*j/count,-.05,h+(y-h)*j/count)
        b.box(px,py+.12,pz,.46,.99,.47,side,heading,white)
        if(close)b.box(px,py+1.09,pz,.56,.11,.58,cap,heading,white)
      }
      if(close){
        for(const t of [.4,.934])b.beam(A(-.049,t),C(-.049,t),.045,0x313431)
        const bars=Math.ceil(span/.19)
        for(let j=0;j<bars;j++){
          const t=(j+.5)/bars,s=a+span*t,base=h+(y-h)*t
          const p=point(s-.017,-.05,base+.24),q=point(s+.017,-.05,base+.24)
          const b0=point(s-.017,-.05,base+1.08),b1=point(s+.017,-.05,base+1.08)
          b.quad(p,q,b1,b0,0x232925,PLAIN)
          b.quad(q,p,b0,b1,0x343936,PLAIN)
        }
      }
    }
    h=y
  }
  b.level=null
}
