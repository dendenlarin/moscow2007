import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation,shell} from './architecture.ts'
import {Batch,BARE,CURTAIN,GRAIN,METAL,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'

const milk=0xefe9dc,band=0xc16e35,glass=0x60b5bb,olive=0xb3a67e,stone=0x8e8477

// Корпуса 351694016–19 занимают углы вокруг четырёх лучей башни.
export function lowWing(b:Batch,f:Feature,detail:boolean){
  const h=f.height,step=(h-.42)/5
  shell(b,f,milk,stone,0x73706a,BARE)
  eachWall(b,f.p,(a,w)=>{
    if(w<2)return
    const n=Math.max(2,Math.round((w-1.6)/1.77))
    a.panel(0,-.27,.063,w,.97,stone,GRAIN,w/4,.22)
    a.panel(0,h-.3,.08,w,.29,0x867969)
    for(let i=0;i<5;i++){
      const y=i*step+.84
      a.panel(0,y,.041,w-1.65,step*.59,glass,CURTAIN,n,1,1,i)
      if(detail)a.box(0,y-.093,.127,w-1.48,.146,.24,0xa7a192)
    }
    if(w<10)return
    const x=-w*.22
    a.panel(x,.42,.154,3.98,h-.84,olive,BARE,2,5)
    a.panel(x,.61,.173,2.52,h-1.19,glass,CURTAIN,2,5)
    if(detail)for(let i=1;i<5;i++)a.box(x,i*step+.35,.192,3.7,.76,.18,olive)
  })
}

/** Просвет между соседними лучами позволяет видеть ленты остекления
 * на ядре. Высота ступеней берётся из этажности, длины из плана секций. */
export function pyramid(b:Batch,f:Feature,plates?:Address[]){
  const root=new Elevation(b,-2168.55,7258.99,-.553)
  const h=f.height,step=h/25,base=4*step,core=14
  root.box(0,-2,0,core*2,h+2,core*2,milk,stone)
  root.box(0,h,0,19.5,2.95,19.5,0x578c83,0x817e73)
  root.box(0,h+2.92,0,23.2,.36,23.2,0x626963,0x839084)
  for(let k=0;k<4;k++){
    const a=root.at(0,0,k*Math.PI/2)
    const outer=[40.64,38.93,41,40.93][k],run=(outer-core)/20
    const half=6.1,slope=(10.03-half)/(outer-core)
    const angle=Math.PI/2-Math.atan(slope)
    const sideLength=Math.hypot(outer-core,10.03-half)
    a.panel(0,0,core+.018,28,h,milk,WINDOWS,9,25)
    a.panel(0,h-2.85,core+.05,17.1,2.32,glass,CURTAIN,10,1)
    // Глубокий прямоугольный проём с витражом под первым балконом.
    a.panel(0,-.31,outer-2.78,12.41,base+.5,0x2e7277,CURTAIN,6,6)
    a.box(0,base-.49,outer-1.55,12.21,.49,3.16,olive)
    for(const s of [-1,1]){
      const flank=a.at(s*10.03,core,s*angle)
      const u=-s*sideLength
      a.box(s*5.91,-2,outer-1.45,.63,base+2.16,3.23,milk)
      a.panel(s*11.85,.13,core+.077,2.45,h-.29,glass,CURTAIN,2,25,s*3,k)
      a.box(s*10.51,-.24,core+.23,.55,h+1,.91,milk)
      a.box(s*13.31,-.27,core+.11,.69,h+.97,.62,milk)
      flank.panel(u*.5,-2,0,sideLength,base+2,milk,WINDOWS,7,4)
      // На каждом следующем этаже уменьшается длина боковой стены.
      for(let j=0;j<20;j++){
        const w=sideLength*(1-j/20),y=base+j*step
        flank.panel(-s*w/2,y,0,w,step+.003,milk,BARE,w/3,1)
        if(w>3.7){
          const n=Math.max(1,Math.floor((w-1.8)/3.3))
          flank.panel(-s*(.95+n*1.65),y+.016,.035,n*3.3,step-.04,milk,WINDOWS,n,1,k,j)
        }
      }
      flank.panel(-s*3.13,.53,.066,2.43,h-12.72,glass,CURTAIN,2,21)
      flank.beam(u,base,0,0,h-step,0,.62,milk)
      if(plates){
        a.panel(s*5.68,.22,outer+.19,.12,base-.85,0xcac6b9,METAL)
        a.beam(s*10.5,h+.71,core+.31,s*10.5,h+1.08,core+.31,.12,0x9e4133)
      }
    }
    for(let j=0;j<20;j++){
      const y=base+j*step,z=outer-j*run,w=2*(half+3.93*j/20)
      a.panel(0,y,z,w,step,milk)
      a.panel(0,y+.04,z+.019,w-1.32,1.04,j%4===1?0xc99a6c:band,BARE,6,1)
      a.panel(0,y+1.1,z+.037,w-1.42,step-1.28,glass,CURTAIN,Math.round(w/1.49),1,k*9,j)
      a.panel(0,y,z+.064,.47,step,milk)
      const behind=z-run
      b.quad(a.pt(-w*.5,y+step,z),a.pt(w*.5,y+step,z),a.pt(w*.5+.2,y+step,behind),
        a.pt(-w*.5-.2,y+step,behind),tint(milk,.65))
      if(plates)a.box(0,y-.072,z+.055,w+.14,.12,.31,0xb7ad9a,milk)
    }
    if(plates){
      a.glass(0,.06,outer-2.69,4.35,3.14,4)
      a.box(0,.07,outer-1.95,5.43,.14,3.36,stone)
      a.tag(plates,-5.84,2.7,outer+.202,'улица Дмитрия Ульянова|31',2.92,.52)
    }
  }
}
