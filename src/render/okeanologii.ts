import {isOcean,isOceanSlab} from '../world/okeanologii.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,FELT,GLASS,GRAIN,METAL,PANE,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'

const stone=0xe3e2d8,rib=0xc4c5be,metal=0xc5cbce,frame=0xdfe1dc,glass=0x46515a,shade=0x596066,roof=0x74736e
// Отметки над землёй, м. Пол террасы, балкон с парапетом, низ белого объёма.
const deck=3.5,band=5.4,rail=7.05,low=10.8,inset=1.7
const pairs=9,half=1.3,back=-.35

/** Четырёхугольник со стенами, сдвинутыми внутрь на d. */
function shrink(p:ArrayLike<number>,d:number){
  const n=p.length/2,out:number[]=[]
  let s=0
  for(let i=0,j=n-1;i<n;j=i++)s+=p[j*2]*p[i*2+1]-p[i*2]*p[j*2+1]
  const line=(i:number)=>{
    const j=(i+1)%n,x=p[i*2],z=p[i*2+1],w=Math.hypot(p[j*2]-x,p[j*2+1]-z)
    const u=(p[j*2]-x)/w,v=(p[j*2+1]-z)/w,k=Math.sign(s)*d
    return [x-v*k,z+u*k,u,v]
  }
  for(let i=0;i<n;i++){
    const [x,z,u,v]=line((i+n-1)%n),[X,Z,U,V]=line(i)
    const t=((X-x)*V-(Z-z)*U)/(u*V-v*U)
    out.push(x+u*t,z+v*t)
  }
  return new Float32Array(out)
}
/** Низ свеса глубиной d по всей длине стены. */
const soffit=(a:Elevation,w:number,y:number,from:number,to:number)=>
  a.b.quad(a.pt(-w/2,y,from),a.pt(w/2,y,from),a.pt(w/2,y,to),a.pt(-w/2,y,to),0x6f7272)

/** Белый объём: выгнутые пилоны, между ними по два узких окна с ребром. */
function upper(a:Elevation,w:number,h:number,near:boolean){
  const step=w/9.4,at=(i:number)=>(i-(pairs-1)/2)*step,gap=step-2*half
  if(!near){
    a.panel(0,low,0,w,h-low,stone)
    for(let i=0;i<pairs;i++)a.panel(at(i),low,.03,2*half,h-low-.6,0xa9aeb0,WINDOWS,2,4)
    return
  }
  const edge=w/2-at(pairs-1)-half
  for(const s of [-1,1])a.panel(s*(w-edge)/2,low,0,edge,h-low,stone,GRAIN,edge/3,5)
  const n=4,arc=(t:number)=>.45*(1-(2*t-1)**2)
  for(let i=0;i<pairs-1;i++){
    const l=at(i)+half
    for(let k=0;k<n;k++){
      const x0=l+gap*k/n,x1=l+gap*(k+1)/n,d0=arc(k/n),d1=arc((k+1)/n)
      a.b.quad(a.pt(x0,low,d0),a.pt(x1,low,d1),a.pt(x1,h,d1),a.pt(x0,h,d0),stone,GRAIN,gap/n/3,5,k*gap/n/3)
      a.b.quad(a.pt(x0,h,d0),a.pt(x1,h,d1),a.pt(x1,h,-.4),a.pt(x0,h,-.4),0x8b8d89)
      a.b.quad(a.pt(x0,low,0),a.pt(x1,low,0),a.pt(x1,low,d1),a.pt(x0,low,d0),0x6f7272)
      a.b.quad(a.pt(x0,h-.14,d0+.02),a.pt(x1,h-.14,d1+.02),a.pt(x1,h,d1+.02),a.pt(x0,h,d0+.02),0x6d6f6d)
    }
  }
  for(let i=0;i<pairs;i++){
    const x=at(i)
    a.panel(x,low,back,2*half,h-low-.25,metal)
    for(const s of [-1,1]){
      // Откос пилона и окна в четыре этажа.
      const c=a.at(x+s*half,back/2,-s*Math.PI/2)
      c.panel(0,low,0,-back,h-low,tint(stone,.72))
      for(let k=0;k<4;k++){
        const y=13-.05+3.28*k
        a.panel(x+s*.74,y-.06,back+.02,1.02,1.8,frame)
        a.glass(x+s*.74,y,back+.035,.9,1.68,1,1,glass,PANE)
      }
      const q=a.at(x+s*.19,back/2,s*Math.PI/2)
      q.panel(0,low,0,-back,h-low-.1,tint(rib,.75))
    }
    a.panel(x,low,0,.38,h-low-.1,rib)
    a.ledge(x,h-.26,back/2,2*half,.23,-back,0x8b8d89)
  }
}

/** Два утопленных остеклённых этажа с колоннами под пилонами. */
function lower(a:Elevation,w:number,near:boolean){
  const step=w/9.4
  for(const [y,t] of [[deck,band],[rail-1.05,low]]){
    if(!near){
      a.panel(0,y,-.9,w-1.8,t-y,0x565e63,WINDOWS,18,1)
      continue
    }
    a.panel(0,y,-.92,w-1.8,t-y,shade)
    for(let i=0;i<pairs+1;i++){
      const l=Math.max(-w/2+.95,(i-5)*step),r=Math.min(w/2-.95,(i-4)*step)
      a.glass((l+r)/2,y+.06,-.9,r-l-.1,t-y-.12,.5,.25,0x8a9599,GLASS)
      for(let k=1;k<4;k++)a.panel(l+(r-l)*k/4,y,-.88,.07,t-y,0x9a9f9f)
    }
  }
  if(!near)return
  soffit(a,w,low,-.92,0)
  for(let i=0;i<=pairs;i++){
    const x=i===0?-w/2+.45:i===pairs?w/2-.45:(i-pairs/2)*step
    a.box(x,deck,-.4,.95,low-deck,.8,rib)
  }
}

function institute(b:Batch,f:Feature,plates?:Address[]){
  const near=!!plates,h=f.height,ring=shrink(f.p,inset),holes=f.holes
  // Цоколь по контуру на снимке закрыт машинами и насыпью, стена условная.
  eachWall(b,f.p,(a,w)=>{
    a.panel(0,-1.6,0,w,deck+1.6,0xc2c3bc,GRAIN,w/6,.8)
    a.box(0,deck,-.12,w,.12,.3,0x9c9e98)
    a.panel(0,band,0,w,rail-band,0xdadbd4,GRAIN,w/6,.4)
    if(!near)return
    a.box(0,rail,-.12,w,.1,.3,0x9c9e98)
    soffit(a,w,band,-2.7,0)
    if(Math.cos(a.turn)>0&&Math.sin(a.turn)>0)a.tag(plates!,-w/2+2,2.6,.03,'Нахимовский проспект|36',1.8,.3)
  })
  b.plane(f.p,deck+.02,0x8d8e88,FELT,9,0,0,holes)
  b.plane(f.p,rail-1.05,0x8d8e88,FELT,9,0,0,holes)
  b.plane(ring,h-.03,roof,FELT,9,0,0,holes)
  eachWall(b,ring,(a,w,i)=>{
    lower(a,w,near)
    upper(a,w,h,near)
    // Кондиционеры сняты со стены, обращённой к стоянке: от угла и по высоте.
    if(near&&i===wallToParking(ring))for(const [s,y] of cooling)
      a.ledge(w/2-s,y-.3,.2,.85,.6,.4,0xe3e5e2)
  })
  // Двор на снимках не виден: ровные окна в тех же материалах.
  for(const p of holes??[])eachWall(b,p,(e,w)=>{
    const a=e.at(0,0,Math.PI)
    a.panel(0,-1.6,0,w,h+1.6,rib)
    a.panel(0,.9,.03,w-2,h-2,0xa9aeb0,WINDOWS,Math.round(w/3),7)
  })
  if(plates)mappedDoors(b,f,plates)
}
const cooling=[[2,20.4],[2.1,18.1],[2.3,13.3],[5.8,20.4],[27.9,19.6],[25.8,14.9],[32.2,12.7],[39.7,16],[45.5,22.9],[51.8,15.9]]
/** Северо-западная стена, конец звена eachWall с наименьшими x+z. */
function wallToParking(p:ArrayLike<number>){
  let best=0,m=Infinity
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if(p[i]+p[j]+p[i+1]+p[j+1]<m){
    m=p[i]+p[j]+p[i+1]+p[j+1];best=i
  }
  return best
}

const panel=0xa9ac99,seam=0x8b8d7c,ledge=0x7d7f78,insert=0xc9ccc4
const storey=3.45,rows=13,module=6

/** Пластина: тринадцать рядов окон, четыре тёмных балконных пояса,
 * узкая лента технического этажа и глухой верх. */
function slabWall(a:Elevation,w:number,h:number,near:boolean){
  const n=Math.floor(w/module),x=(i:number)=>(i-(n-1)/2)*module
  a.panel(0,-1.6,0,w,h+1.6,panel,GRAIN,w/6,h/storey)
  if(!near){
    a.panel(0,2.5,.03,n*module-1,storey*rows,0x9ea295,WINDOWS,n*2,rows)
    for(let j=0;j<4;j++)a.panel(0,42.8-storey*j,.9,w+1.8,1.35,ledge)
    a.panel(0,46.9,.03,n*module-1,1.5,0x9ea295,WINDOWS,n*3,1)
    return
  }
  for(let k=0;k<rows;k++){
    const y=2.55+storey*k
    a.panel(0,y-.55,.012,w,.06,seam)
    // В нижних рядах между парами окон стоят светлые вставки.
    if(k<8)a.panel(0,y,.015,n*module-.9,1.75,insert)
    for(let i=0;i<n;i++){
      const groups=k<8?[[-1.55,1.8,2],[1.55,1.8,2]]:[[0,4.9,4]]
      for(const [c,u,s] of groups){
        a.panel(x(i)+c,y-.05,.03,u,1.85,frame)
        a.glass(x(i)+c,y+.03,.045,u-.12,1.69,s,1,glass,PANE)
      }
    }
  }
  for(let i=0;i<n;i++){
    a.panel(x(i),46.9,.03,4.9,1.45,frame)
    a.glass(x(i),46.97,.045,4.78,1.31,5,1,glass,PANE)
  }
  a.panel(0,50.5,.012,w,.07,seam)
  for(let i=0;i<=n;i++)a.panel((i-n/2)*module,48.6,.012,.07,h-48.6,seam)
  for(let j=0;j<4;j++){
    const y=42.8-storey*j
    a.ledge(0,y,.45,w+1.8,1.35,.9,ledge)
    a.box(0,y+2.1,.85,w+1.7,.05,.05,0xd5d8d4)
  }
  a.box(0,h,-.12,w,.12,.34,0x8b8d86)
}

function drum(a:Elevation,x:number,d:number,r:number,from:number,to:number,near:boolean){
  const n=near?20:10,p=(i:number,y:number,k=1)=>a.pt(x+Math.sin(i*Math.PI*2/n)*r*k,y,d+Math.cos(i*Math.PI*2/n)*r*k)
  for(let i=0;i<n;i++){
    a.b.quad(p(i,from),p(i+1,from),p(i+1,to),p(i,to),i%2?0xc3cacd:0xb1b9bd,near?METAL:undefined)
    if(!near)continue
    const [u,,v]=p(i,0,1.02)
    a.b.box(u,to-2.9,v,.22,3.2,.22,0xdfe3e3)
  }
  const [u,,v]=a.pt(x,0,d)
  a.b.disk(u,to,v,r,roof,FELT,9,n)
}

function slab(b:Batch,f:Feature,plates?:Address[]){
  const near=!!plates,h=f.height
  b.plane(f.p,h-.04,roof,FELT)
  eachWall(b,f.p,(a,w)=>{
    slabWall(a,w,h,near)
    if(w<20||Math.cos(a.turn)<0)return
    // Надстройка и два барабана отсчитаны от северо-западного угла.
    a.box(45-w/2,h-.1,-6.7,42,3.6,8,panel,roof)
    drum(a,19.4-w/2,-6.7,5.2,h-.1,60.9,near)
    drum(a,59.1-w/2,-6.7,4.4,h-.1,60.9,near)
    if(near)a.tag(plates!,-w/2+1,3.2,.05,'Нахимовский проспект|36 к1',1.8,.3)
  })
  if(plates)mappedDoors(b,f,plates)
}

/** Институт океанологии по снимку 27 января 2011 года. */
export function oceanInstitute(b:Batch,f:Feature,plates?:Address[]){
  if(isOcean(f))institute(b,f,plates)
  else if(isOceanSlab(f))slab(b,f,plates)
  else return false
  return true
}
