import {TAU} from '../math.ts'
import type {Feature} from '../world/tiles.ts'
import {Batch,FELT,GRAIN,METAL} from './batch.ts'
import {Elevation,eachWall,shell} from './architecture.ts'

const white=0xeedfc8,red=0x9c4141,green=0x487766,iron=0x48433c
const roofs=new Map<number,number[][]>([
  [4438,[[-63.7,-33.95,36,18.3],[-36.5,-29.8,14.4,46],[-23.9,-58.56,32,12]]],
  [4592,[[33.55,-41.22,12.25,52],[17.22,-61.1,20.7,12.3]]],
  [1576,[[36.85,-6.2,7.36,17.92]]],
  [4568,[[-14.93,.16,16.3,15.52]]],
  [1583,[[14.05,-.46,16.1,15.9]]],
  [24063,[[-31.58,5.01,6.98,5.92]]],
  [1582,[[29.71,3.98,7.22,6.68]]]
])

// Одна ось по двум флигелям и голубятням вдоль Большой Черёмушкинской.
function roof(a:Elevation,y:number,w:number,d:number,rise:number){
  if(w<d)return roof(a.at(0,0,Math.PI*.5),y,d,w,rise)
  const l=w*.5+.35,r=d*.5+.35,h=y+rise,k=Math.max(.12,l-r)
  const p=a.pt(-l,y,r),q=a.pt(l,y,r),u=a.pt(l,y,-r),v=a.pt(-l,y,-r)
  const m=a.pt(-k,h,0),n=a.pt(k,h,0)
  a.b.quad(p,q,n,m,green,METAL,w*.32,1)
  a.b.quad(u,v,m,n,green,METAL,w*.32,1)
  a.b.triangle(q,u,n,green,METAL,d*.32,1)
  a.b.triangle(v,p,m,green,METAL,d*.32,1)
}

function turret(a:Elevation,h:number,detail:boolean){
  const n=detail?20:12
  const bands=[
    [.16,4.12,h-.98,4.12,red],[h-.98,4.43,h-.21,4.43,white],
    [h-.21,4.43,h+.06,4.71,white],[h+.06,4.73,h+.24,4.73,green],
    [h+.24,4.73,h+.41,3.95,green],[h+.41,3.52,h+2.42,3.52,red],
    [h+2.42,3.82,h+2.71,3.82,white],[h+2.71,3.94,h+4.38,2.07,green],
    [h+4.38,2.07,h+5.88,1.35,green],[h+5.88,1.43,h+6.07,1.43,white],
    [h+6.07,1.12,h+6.76,1.09,red],[h+6.76,1.31,h+6.91,1.31,green],
    [h+6.91,.85,h+8.37,.85,white],[h+8.37,1.22,h+10.98,.058,green]
  ]
  for(const [y,r,z,s,c] of bands){
    const pt=(i:number,d:number,v:number)=>a.pt(d*Math.sin(i*TAU/n),v,d*Math.cos(i*TAU/n))
    for(let i=0;i<n;i++)a.b.quad(pt(i,r,y),pt(i+1,r,y),pt(i+1,s,z),pt(i,s,z),c)
    a.b.disk(a.x,z,a.z,s,c,FELT,3,n)
  }
  for(let i=-1;i<=1;i++){
    const wall=a.at(0,0,i*Math.PI/4)
    wall.column(0,-.09,4.27,.31,h-.86,white,detail?10:6)
    const mid=a.at(0,0,(i+.5)*Math.PI/4)
    mid.window(0,.78,4.14,1.24,2.03,white)
    mid.window(0,h-3.49,4.14,1.22,1.79,white,true)
  }
  if(!detail)return
  for(let i=0;i<8;i++){
    const wall=a.at(0,0,i*Math.PI/4)
    wall.disk(0,h+1.41,3.53,.61,white)
    wall.disk(0,h+1.41,3.552,.46,iron)
    wall.panel(0,h+7,.858,.34,1.25,iron)
  }
  a.beam(0,h+10.92,0,0,h+11.64,0,.069,iron)
}

function dovecote(a:Elevation,w:number,d:number,h:number){
  const front=a.at(0,d*.5)
  front.panel(0,-.2,.08,4.77,3.74,0x776b59)
  front.glass(0,.08,.102,4.45,3.23,5,2)
  front.window(0,4,.098,2.6,2.52,white,true)
  front.ledge(0,3.36,.138,6.24,.39,.61,white)
  for(const s of [-1,1]){
    front.column(s*2.75,-.22,.23,.22,3.57,white,8)
    front.disk(s*2.24,6.73,.078,.25,white)
    front.disk(s*2.24,6.73,.091,.18,iron)
  }
  front.pediment(0,h-.23,.22,w+.45,1.83,white,red)
  a.box(0,h,0,3.62,2.38,3.5,red)
  roof(a,h+2.36,3.91,3.64,.72)
}

export function estate(b:Batch,f:Feature,detail:boolean){
  const plots=roofs.get(f.seed)
  if(!plots||f.house?.street!=='Большая Черёмушкинская улица')return false
  const a=new Elevation(b,-2177.24,7896.48,.545)
  const h=f.height,wing=f.seed===4568||f.seed===1583,dove=f.seed===24063||f.seed===1582
  shell(b,f,red,white,green)
  for(const [x,z,w,d] of plots){
    const base=a.at(x,z)
    roof(base,h,w,d,Math.min(w,d)*.164)
    if(dove)dovecote(base,w,d,h)
  }
  eachWall(b,f.p,(wall,w)=>{
    if(w<2||(dove&&Math.abs(wall.turn-.545)<.17))return
    const floors=f.house!.levels||2
    wall.ledge(0,h-.32,.13,w+.22,.31,.52,white)
    wall.panel(0,-.32,.04,w,.83,0x8c766a,GRAIN,3,1)
    if(floors>1)wall.panel(0,h/floors-.21,.06,w,.49,white)
    const n=Math.max(1,Math.floor(w/3.31)),dx=w/n
    for(let i=0;i<n;i++)for(let j=0;j<floors;j++){
      const x=(i-(n-1)*.5)*dx,y=j*h/floors+.91
      const high=Math.min(h/floors-1.6,2.09)
      if(detail)wall.window(x,y,.111,1.29,high,white)
      else wall.glass(x,y,.077,1.31,high)
    }
    if(!detail||w<5)return
    for(const s of [-1,1])wall.box(s*(w/2-.23),.27,.039,.41,h-.57,.128,white)
  })
  if(wing){
    const s=f.seed===4568?-1:1
    const origin=s<0?a.at(-10.2,5.05):a.at(9.26,4.44)
    turret(origin.at(0,0,-s*Math.PI/8),h,detail)
  }
  return true
}
