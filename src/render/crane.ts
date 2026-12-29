import {Elevation} from './architecture.ts'
import {LIT,type Batch} from './batch.ts'

const yellow=0xf5b134,railing=0xffcf61,red=0xad462d,cable=0x57534c,box=0x847f79

/** Верхнеповоротный башенный кран с отдельной консолью противовеса.
 * Мачта задана от текущего перекрытия. Издалека оставляем силуэт. */
export function crane(b:Batch,x:number,z:number,y:number,turn:number,h:number,l:number,close:boolean){
  const a=new Elevation(b,x,z,turn)
  const w=Math.min(1.24,l*.024),r=l*.274
  if(close){
    for(const i of [-w,w])for(const j of [-w,w])a.box(i,y,j,.22,h,.22,yellow)
    const n=Math.ceil(h/(3.6*w)),step=h/n
    for(let i=0;i<n;i++){
      const u=i%2===0?w:-w
      const start=y+step*i
      for(const s of [-w,w]){
        a.beam(-u,start,s,u,start+step,s,.136,railing)
        a.beam(s,start,u,s,start+step,-u,.126,yellow)
      }
    }
  }else a.box(0,y,0,w*1.52,h,w*1.52,yellow)
  y+=h
  a.box(0,y-.5,0,w*2.7,.74,w*2.7,red)
  a.box(1.44,y,-1.31,2.25,2.25,1.66,railing)
  a.box(1.62,y+.39,-1.33,2.15,1.61,1.7,0x293d44)
  a.box(1.44,y+2,-1.31,2.34,.26,1.8,yellow)
  const j=y+2.42
  a.box(-r/2,j,0,r,.76,2.2,red)
  a.box(-r+2.09,j-1.42,0,3.8,3.5,2.57,box)
  for(const s of [-1,1])a.beam(0,j+7.82,0,2.14*s,j,0,.32,red)
  for(const u of [-r+1,l*.44,l*.87])a.beam(0,j+7.73,0,u,j,0,.108,cable)
  if(close){
    const step=l/Math.ceil(l/2.5)
    a.box(l/2,j+1.39,0,l,.19,.19,railing)
    for(const side of [-.68,.68]){
      a.box(l/2,j,side,l,.21,.21,yellow)
      for(let d=0;d<l-.2;d+=step){
        a.beam(d,j,side,d+step/2,j+1.39,0,.095,yellow)
        a.beam(d+step/2,j+1.39,0,d+step,j,side,.095,yellow)
      }
    }
  }else a.box(l/2,j,0,l,.91,1.05,yellow)
  a.box(l-.53,j-.18,0,1.18,1.21,1.46,red)
  a.panel(l-.53,j+.22,.77,.71,.42,0xf33e19,LIT)
  const lock=l*.64
  a.box(lock,j-.42,0,1.43,.57,1.62,box)
  a.box(lock,j-9.17,0,.091,9,.091,cable)
  a.box(lock,j-10.43,0,.89,1.46,.86,yellow)
}
