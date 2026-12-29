import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,FELT,GRAIN,LIT,METAL,SLABS} from './batch.ts'
import type {Address} from './plates.ts'
import {shops} from './storefronts.ts'

const shop=shops.find(p=>p.kind==='frost')!
const blue=0x304f99,steel=0x9caab2,pearl=0xd2d8d8,frame=0x343e45

// Кедрова, 7А. Надпись справа от лестницы, на синем щите с дугой снизу.
function sign(a:Elevation,plates?:Address[]){
  const x=8.12,y=4.78,steps=plates?16:6
  for(let i=0;i<steps;i++){
    const u=i*2/steps-1,v=(i+1)*2/steps-1
    const point=(t:number)=>a.pt(x+t*4.09,y-1.42*(1-t*t),.47)
    const left=a.pt(x+u*4.09,y,.47),right=a.pt(x+v*4.09,y,.47)
    if(i===0)a.b.triangle(left,point(v),right,blue)
    else if(i===steps-1)a.b.triangle(point(u),right,left,blue)
    else a.b.quad(point(u),point(v),right,left,blue)
  }
  if(!plates)return
  a.sign(plates,x,3.985,.5,5.08,.9,shop.title,'','#fbf7da','italic bold 32px Georgia')
  a.sign(plates,6.14,2.964,.319,14.28,.627,'у     н     и     в     е     р     с     а     м','','#1e4088','bold 34px Arial')
  a.tag(plates,15.4,3.82,.319,'Кедрова|7А',2.24,.41)
}

// Общая плоскость пола магазина на склоне. Под разгрузку во дворе оставлено
// глухое левое крыло. На малой детализации сохраняются витрины и маркизы.
export function morozko(b:Batch,f:Feature,plates?:Address[]){
  const {x,z,r,s,c,path}=shop,a=new Elevation(b,x,z,r)
  const base=b.level!,street=ground(x+s*2.7,z+c*2.7)-base
  const y=street+.64
  b.walls(f.p,-.13,4.52,0x939d9e,GRAIN,6,1,pearl)
  b.plane(f.p,4.39,0x747a7c,FELT)
  b.walls(f.p,4.39,.14,blue)
  eachWall(b,f.p,(wall,w)=>{
    if(Math.cos(wall.turn-r)>.99)return
    wall.panel(0,.01,.03,w,.61,steel)
    if(!plates)return
    for(let i=0;i<Math.floor(w/4);i++)wall.panel(2+4*i-w/2,.61,.03,.042,3.76,steel)
    if(w>40)for(const u of [-15,-10,-5]){
      wall.panel(u,.45,.06,3.8,3.16,frame)
      wall.panel(u,.45,.084,3.51,3.03,0x6a8086,METAL,1,1)
      wall.ledge(u,3.6,.824,4.51,.118,1.93,steel)
    }
  })
  // Панели под витринами спускаются ниже самой низкой точки тротуара.
  a.box(0,street-.65,.04,35.86,3.52-street,.32,0x657482)
  a.ledge(0,2.87,.11,36,1.52,.36,pearl)
  a.box(0,4.37,.13,36.16,.16,.41,blue)
  a.panel(0,y,.212,34.78,2.84-y,frame)
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      const u=side*(4.67+j*5.06)
      const l=u-2.502,r=u+2.502
      b.quad(a.pt(l,2.38,1.692),a.pt(r,2.38,1.692),a.pt(r,2.87,.284),a.pt(l,2.87,.284),0xe2dfd3,GRAIN)
      a.panel(u,2.244,1.69,5.004,.14,0xb9b7ac)
      if(!plates){
        a.glass(u,y+.45,.232,4.99,2.27-y,3,1,0x3c4749)
        continue
      }
      for(let i=-1;i<=1;i++){
        const w=u+i*1.68
        if((i+j)%3===0)a.display(w,y+.43,.232,1.604,2.33-y,14)
        else a.glass(w,y+.43,.232,1.604,2.33-y,1,1,0x333e43)
        a.panel(w,2.245,.245,1.6,.054,0xf6d797,LIT)
        a.panel(w,street-.39,.223,.023,1.46,0x45535e)
      }
      a.box(u,2.225,1.631,4.999,.056,.117,0x798185)
      a.beam(l,2.18,.25,l,2.361,1.66,.047,frame)
    }
  }
  if(plates){
    for(let j=-10;j<=10;j++)a.panel(j*1.66,2.9,.304,.019,1.46,steel)
    a.panel(0,3.64,.302,35.96,.031,steel)
    a.box(0,y,.28,4.33,2.83-y,.115,blue)
    for(let i=-2;i<=1;i++){
      const u=(i+.5)*1.046
      a.glass(u,y+.108,.359,.975,2.54-y,1,1,0x354854)
      if(i===-1||i===0)a.box(u*.29,y+.85,.411,.052,.57,.086,0xd1d4d0)
    }
    a.ledge(0,2.745,1.269,4.35,.17,2.06,blue)
    b.level=null
    b.strip(x,z,x+s*3.63,z+c*3.63,-.015,-.015,31.12,0xdad7c8,SLABS,3.1,.36)
    b.strip(x+s*3.6,z+c*3.6,x+s*path,z+c*path,-.014,-.014,3.88,0xe3dece,SLABS,.39,path/10)
    b.level=base
  }
  for(let i=0;i<4;i++){
    const d=2.86-i*.31
    a.box(0,street-.29,d/2,7.56-i*.39,.45+i*.16,d,0x968e83,0xcac6b9)
  }
  sign(a,plates)
}
