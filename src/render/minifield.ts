import {inside,TAU} from '../math.ts'
import {PITCH,type Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {GRAIN,type Batch,type P3} from './batch.ts'
import type {Decor} from './streets.ts'
import {projected} from './surface.ts'

// Для площадок без указанного покрытия — приглушённый зелёный ворс.
const turf=0x65956a,tartan=0x689384,rubber=0x789688
const fields=new Map([
  [7507,turf],[25477,turf],[18163,turf],[51426,0x579064],[5078,turf],
  [21832,tartan],[40280,tartan],[33982,turf],[32711,tartan],[61010,turf],
  [51574,rubber],[4369,tartan],[60198,tartan],[51618,tartan],[47862,0x819657],
  [61057,turf],[61055,rubber]
])
const sides=[-1,1],surface=-.033,chalk=0xfaf8e8
const bar=.09,post=1.5+bar/2

// Двусторонние ленты вместо отдельных брусков на каждую нить.
function net(b:Batch,cols:number,rows:number,at:(u:number,v:number)=>P3){
  const cord=(a:P3,c:P3,d:P3,e:P3)=>{
    b.quad(a,c,d,e,0xbabeb0)
    b.quad(e,d,c,a,0xbabeb0)
  }
  for(let i=1;i<cols;i++){
    const l=(i-.035)/cols,r=(i+.035)/cols
    cord(at(l,0),at(r,0),at(r,1),at(l,1))
  }
  for(let i=1;i<rows;i++){
    const l=(i-.035)/rows,r=(i+.035)/rows
    cord(at(0,l),at(1,l),at(1,r),at(0,r))
  }
}

function goal(g:Elevation,d:Decor){
  const enamel=0xedece0,steel=0x98a39c,top=surface+2+bar/2,foot=surface+.0275,back=1.04,roof=.44
  const depth=(v:number)=>back+(roof-back)*v,height=(v:number)=>foot+(top-foot)*v
  for(const s of sides){
    const x=s*post
    g.box(x,surface,0,bar,2+bar,bar,enamel)
    g.beam(x,top,0,x,top,roof,.055,enamel)
    g.beam(x,top,roof,x,foot,back,.055,steel)
    g.beam(x,foot,0,x,foot,back,.055,steel)
    net(g.b,4,9,(u,v)=>g.pt(x,height(v),u*depth(v)))
  }
  g.beam(-1.5,top,0,1.5,top,0,bar,enamel)
  g.beam(-post,top,roof,post,top,roof,.045,steel)
  g.beam(-post,foot,back,post,foot,back,.055,steel)
  net(g.b,14,9,(u,v)=>g.pt((2*u-1)*post,height(v),depth(v)))
  net(g.b,14,2,(u,v)=>g.pt((2*u-1)*post,top,roof*v))
  const center=g.at(0,.51)
  d.obstacles.push({x:center.x,z:center.z,w:3+2*bar,d:1.12,heading:-g.turn})
}

function markings(a:Elevation,w:number,l:number,d:Decor){
  const b=a.b,y=surface+.012,h=.05
  const line=(e:Elevation,x:number,z:number,u:number,v:number)=>{
    projected(b,e.pt(x-u,y,z+v),e.pt(x+u,y,z+v),e.pt(x+u,y,z-v),e.pt(x-u,y,z-v),chalk,GRAIN,4)
  }
  // Общие радиальные стыки, без зазоров между хордами на поворотах.
  const arc=(e:Elevation,x:number,z:number,r:number,start:number,count:number,angle=TAU/4)=>{
    const p=(i:number,radius:number)=>{
      const t=start+angle*i/count
      return e.pt(x+radius*Math.cos(t),y,z+radius*Math.sin(t))
    }
    for(let i=0;i<count;i++)
      projected(b,p(i,r-h),p(i+1,r-h),p(i+1,r+h),p(i,r+h),chalk,GRAIN,4)
  }
  const spot=(e:Elevation,z:number)=>{
    const [x,,v]=e.pt(0,0,z)
    b.disk(x,y+.002,v,.135,chalk,GRAIN,4,10)
  }
  line(a,0,0,w-h,h)
  arc(a,0,0,Math.min(3,w*.37),0,32,TAU)
  spot(a,0)
  const r=Math.min(6,w-post-.7,l*.48)
  for(const s of sides){
    const g=a.at(0,s*l,s>0?0:Math.PI)
    line(a,s*w,0,h,l+h)
    line(g,0,0,w-h,h)
    line(g,0,-r,post,h)
    arc(g,-post,0,r,Math.PI,12)
    arc(g,post,0,r,TAU*.75,12)
    arc(g,-w,0,.3,TAU*.75,4)
    arc(g,w,0,.3,Math.PI,4)
    spot(g,-r)
    goal(g,d)
  }
}

export function miniField(b:Batch,f:Feature,d:Decor):boolean{
  const {p,x,z}=f,color=fields.get(f.seed)
  if(f.kind!==PITCH||f.style!==2||!color||x< -3850||x> -1200||z<5400||z>8500)return false
  let turn=0,longest=0
  eachWall(b,p,(edge,len)=>{if(len>longest){longest=len;turn=edge.turn+Math.PI/2}})
  const c=Math.cos(turn),s=Math.sin(turn),u=[],v=[]
  for(let i=0;i<p.length;i+=2){
    u.push(c*p[i]-s*p[i+1])
    v.push(s*p[i]+c*p[i+1])
  }
  const left=Math.min(...u),right=Math.max(...u),top=Math.min(...v),bottom=Math.max(...v)
  const a=new Elevation(b,0,0,turn).at((left+right)/2,(top+bottom)/2)
  const l=(bottom-top)/2-1.75
  // Проверяем углы каждой стороны отдельно из-за бокового выступа
  // у 33982 и скруглённых торцов у 5078 и 32711.
  const edge=(side:number)=>{
    let w=(right-left)/2-.65
    while(w>0&&sides.some(end=>{
      const [x,,z]=a.pt(side*(w+.25),0,end*(l+.25))
      return !inside(x,z,p)
    }))w-=.2
    return side*w
  }
  const lo=edge(-1),hi=edge(1)
  if(hi-lo<8||l<6)return false
  const {level,profile}=b
  b.level=null;b.profile=undefined
  try{
    b.plane(p,surface,color,GRAIN,4)
    markings(a.at((hi+lo)/2,0),(hi-lo)/2,l,d)
  }finally{b.level=level;b.profile=profile}
  return true
}
