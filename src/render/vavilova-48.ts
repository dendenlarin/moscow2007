import type {Opening} from '../world/houses.ts'
import {area,type Ring} from '../math.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eaves,isVavilova48} from '../world/vavilova-48.ts'
import {doorwayOffsets,eachWall,Elevation} from './architecture.ts'
import {BARE_BRICK,BRICK_WINDOWS,FELT,GRAIN,LIT,METAL,PANE,PLAIN,SASH,tint,type Batch,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'

// Снимок ночной. Рисунок и размеры взяты с него, дневные цвета условные.
const brick=0xd9bd93,plaster=0xd8c49c,trimmed=0xcdb48c,frame=0xe4dccb,iron=0x4b4640,
  net=0x57483a,roofing=0x5f5b56,plinth=0x7d7365,green=0x3f9a5a
/** Десять рядов окон. Верх первого ряда, шаг и высота окна. */
const head=35.8,storey=3.54,tall=1.92,rows=10
const mid=22.8,upper=26.5,street=4.5
/** Отрезок высокой части по Ульянова, дальше шесть этажей. */
export const high=63.5,low=23.3

// Оси окон по Вавилова от угла. Левее 51 м фасад за кадром, шаг продолжен.
const seen=[3.2,6.7,10.6,14.3,17.9,21.4,24.8,28.5,31.4,34.8,38,41.2,44.5,47.7]
const twins=[17.9,21.4]
/** Балконы: ось, ряды сверху, остеклённые ряды. */
const balconies:[s:number,open:number[],glazed:number[]][]=[
  [10.6,[1,2,4,5],[6,7]],[28.5,[1,2,4],[5,6,7]],[44.5,[1,2,4,5,7],[6]]]
const arches=[6.4,21.7,37]

/** Уличная арка на Вавилова высотой в два с половиной этажа. Второй проезд
 * того же дома за кадром, он остаётся обычным. */
export const tallArch=(f:Feature,a:Opening)=>isVavilova48(f)&&a===f.arcade?.openings[0]?9.35:0
export const archTone=trimmed

/** Делит контур по линии поперёк крыла вдоль Ульянова. */
export function parts(p:Ring){
  const at=(i:number):[number,number]=>[p[2*i],p[2*i+1]]
  const [c,e,b0,b1]=[at(12),at(13),at(0),at(1)]
  const l=Math.hypot(e[0]-c[0],e[1]-c[1]),u=[(e[0]-c[0])/l,(e[1]-c[1])/l]
  const a=[c[0]+u[0]*high,c[1]+u[1]*high]
  const m=[b1[0]-b0[0],b1[1]-b0[1]]
  const t=((a[0]-b0[0])*u[0]+(a[1]-b0[1])*u[1])/(m[0]*u[0]+m[1]*u[1])
  const b=[b0[0]+m[0]*t,b0[1]+m[1]*t]
  return {main:[...b,...Array.from(p).slice(2,26),...a],wing:[...b0,...b,...a,...e],cut:[...a,...b]}
}

/** Вальма с ровным гребнем: контур сдвинут внутрь на одинаковое расстояние. */
function hip(b:Batch,p:Ring,y:number,inset:number,rise:number){
  const n=p.length/2,s=area(p)>0?1:-1,inner:number[]=[]
  const unit=(i:number)=>{
    const j=(i+1)%n,x=p[2*j]-p[2*i],z=p[2*j+1]-p[2*i+1],l=Math.hypot(x,z)
    return [x/l,z/l]
  }
  for(let i=0;i<n;i++){
    const [a,c]=unit((i+n-1)%n),[u,v]=unit(i),k=inset*s/(1+a*u+c*v)
    inner.push(p[2*i]-(c+v)*k,p[2*i+1]+(a+u)*k)
  }
  const pt=(q:Ring,i:number,h:number):P3=>[q[2*i],h,q[2*i+1]]
  for(let i=0;i<n;i++){
    const j=(i+1)%n,[l,r]=s>0?[j,i]:[i,j]
    b.quad(pt(p,l,y),pt(p,r,y),pt(inner,r,y+rise),pt(inner,l,y+rise),roofing,METAL,
      Math.hypot(p[2*l]-p[2*r],p[2*l+1]-p[2*r+1])/7,1)
  }
  b.plane(inner,y+rise,tint(roofing,.94),FELT)
}

function sash(a:Elevation,x:number,y:number,h=tall,w=1.5){
  a.panel(x,y-.05,.02,w+.12,h+.1,frame)
  a.glass(x,y,.035,w,h,1,1,0x4a4c4d,SASH)
  a.box(x,y-.12,.06,w+.2,.07,.16,0x6b6459)
}
function railing(a:Elevation,x:number,y:number,w:number,glazed=false){
  a.ledge(x,y,.46,w,.16,.92,0x8d8170)
  if(glazed){
    a.box(x,y+.16,.44,w,1,.86,0x8f8270)
    a.box(x,y+1.16,.44,w,1.5,.84,frame,iron)
    a.glass(x,y+1.24,.88,w-.16,1.34,3,1,0x4a4c4d,PANE)
    return
  }
  a.rail(x,y+.16,.88,w,.98,iron,.24)
  for(const s of [-1,1])a.at(x+s*w/2,.46,s*Math.PI/2).rail(0,y+.16,0,.86,.98,iron,.24)
}
/** Арочное окно на два этажа. Над балконом кирпичные полосы вокруг. */
function archWindow(a:Elevation,x:number,y0:number,banded:boolean,near:boolean){
  const r=.76,top=y0+31.35,foot=y0+25.7
  const steps=near?12:6
  if(banded)for(const [q,w,d,c] of [[.95,.3,.06,.9],[1.3,.32,.11,1.04]] as const){
    const tone=tint(brick,c)
    a.arc(x,top,d,q,w,tone,q,0,Math.PI,steps)
    for(const s of [-1,1])a.panel(x+s*(q+w/2),foot,d,w,top-foot,tone,BARE_BRICK,.1,3)
  }else a.arc(x,top,.03,r,.16,tint(brick,.55),r,0,Math.PI,steps)
  a.panel(x,foot+.2,.018,2*r,top-foot-.2,tint(brick,.8))
  a.disk(x,top,.02,r,frame,r,steps)
  a.disk(x,top+.04,.035,r-.09,0x343a40,r-.09,steps)
  if(!near)return
  sash(a,x,y0+30.3,1.05,1.4)
  sash(a,x,y0+25.95,2.7,1.4)
}
/** Сетка на подкосах, которая ловила куски кирпича над тротуаром. */
function catcher(a:Elevation,x0:number,x1:number,y:number,near:boolean){
  const out=1.35,l=Math.min(x0,x1),r=Math.max(x0,x1)
  const p=[a.pt(l,y+.25,.03),a.pt(r,y+.25,.03),a.pt(r,y,out),a.pt(l,y,out)] as const
  a.b.quad(p[3],p[2],p[1],p[0],net)
  a.b.quad(p[0],p[1],p[2],p[3],tint(net,.7))
  if(!near)return
  const n=Math.max(1,Math.round((r-l)/3))
  for(let i=0;i<=n;i++){
    const x=l+(r-l)*i/n
    a.beam(x,y+.22,.03,x,y,out,.06,iron)
    a.beam(x,y-.95,.03,x,y,out*.8,.05,iron)
  }
  a.box((l+r)/2,y-.03,out,r-l,.06,.06,iron)
}
const pipe=(a:Elevation,x:number,from:number,to:number)=>a.box(x,from,.14,.13,to-from,.13,0x9a958c)

/** Лицевая стена: кирпич, штукатуренный низ, цоколь и пояса. */
function skin(a:Elevation,w:number,y0:number,top:number,near:boolean){
  const g=[-.5,0,.5].map(k=>{const [x,,z]=a.pt(k*w,0,.3);return ground(x,z)-a.b.level!})
  const foot=Math.min(...g)-.4
  if(near)a.panel(0,y0+street,0,w,top-y0-street,tint(brick,.93),BARE_BRICK,w/3.1,(top-y0-street)/1.7,0,0,brick)
  else{
    const y=y0+street+.26,count=Math.round((top-y0-street-1)/storey),n=Math.max(1,Math.round(w/3.62))
    a.panel(0,y0+street,0,w,top-y0-street,brick,BARE_BRICK,w/3.1,(top-y0-street)/1.7)
    a.panel(0,y,.015,w,count*storey,brick,BRICK_WINDOWS,n,count)
  }
  a.panel(0,foot,0,w,y0+street-foot,plaster,GRAIN,w/5,1)
  a.b.quad(a.pt(-w/2,foot,.05),a.pt(w/2,foot,.05),a.pt(w/2,g[2]+.65,.05),a.pt(-w/2,g[0]+.65,.05),plinth,GRAIN,w/5,.2)
  a.box(0,y0+street,.05,w,.14,.14,trimmed)
}
function cornice(a:Elevation,w:number,top:number){
  a.panel(0,top-.95,.03,w,.14,trimmed)
  a.ledge(0,top-.36,.22,w+.5,.36,.75,trimmed)
}
const belt=(a:Elevation,x:number,w:number,y:number)=>{
  a.ledge(x,y,.12,w,.17,.32,0x8d7a60)
  a.panel(x,y-.3,.02,w,.18,tint(brick,.78))
}

function vavilova(a:Elevation,w:number,y0:number,from:number,doors:number[],near:boolean){
  const X=(s:number)=>w/2-(s-from),inside=(s:number)=>s>from&&s<=from+w
  const top=y0+eaves
  skin(a,w,y0,top,near)
  cornice(a,w,top)
  const l=Math.max(from,4.8)
  belt(a,(X(l)+X(from+w))/2,from+w-l,y0+mid)
  if(from===0){
    for(const s of twins)archWindow(a,X(s),y0,true,near)
    belt(a,X(2.4),4.8,y0+upper)
    // Угловой балкон с глухим тёмным ограждением.
    a.ledge(X(2.2),y0+22.1,.5,5.2,1.05,1,0x6d6254)
    catcher(a,X(0),X(8.5),y0+8.6,near)
  }
  catcher(a,X(Math.max(from,29.7)),X(Math.min(from+w,42.6)),y0+12.6,near)
  if(!near)return
  for(const s of [8.7,29.7,42.6])if(inside(s))pipe(a,X(s),y0+.6,top-.4)
  const axes=[...seen]
  for(let s=51.3;s<140;s+=3.62)axes.push(s)
  for(const s of axes){
    if(!inside(s))continue
    const x=X(s),arched=twins.includes(s),glazed=balconies.find(o=>o[0]===s)?.[2]
    a.panel(x,top-1.4,.03,.34,.34,0x3a352f)
    for(let k=0;k<rows;k++){
      if(arched&&(k===1||k===2)||glazed?.includes(k))continue
      if((s===34.8||s===38)&&k>6)continue
      if(k===rows-1&&doors.some(d=>Math.abs(d-x)<2.3))continue
      const y=y0+head-k*storey-tall,[u,,v]=a.pt(x,0,.4)
      if(y>ground(u,v)-a.b.level!+.5)sash(a,x,y)
    }
  }
  for(const [s,open,glass] of balconies)if(inside(s)){
    for(const k of open)railing(a,X(s),y0+head-k*storey-3.12,2.5)
    for(const k of glass)railing(a,X(s),y0+head-k*storey-3.12,2.5,true)
  }
  if(from===0)railing(a,X(19.65),y0+25.55,6.5)
}

function ulyanova(a:Elevation,w:number,y0:number,from:number,near:boolean){
  const X=(s:number)=>s-from-w/2,main=from===0,top=y0+(main?eaves:low)
  const level=(s:number,d=.6)=>{const [x,,z]=a.pt(X(s),0,d);return ground(x,z)-a.b.level!}
  skin(a,w,y0,top,near)
  cornice(a,w,top)
  if(main){
    belt(a,0,w,y0+mid)
    belt(a,0,w,y0+upper)
    a.ledge(X(1.2),y0+22.1,.5,2.6,1.05,1,0x6d6254)
    for(const s of arches)archWindow(a,X(s),y0,false,near)
    catcher(a,X(0),X(61.2),y0+8.5,near)
  }
  const axes=main?Array.from({length:16},(_,k)=>2.6+3.82*k).filter((_,k)=>k!==13):
    Array.from({length:8},(_,k)=>65.4+3.55*k)
  if(near)for(const s of main?[1.4,28.8,52.4]:[79.2,91.6])pipe(a,X(s),level(s)+.4,top-.4)
  if(near)axes.forEach((s,i)=>{
    for(let k=main?0:4;k<rows-(main?0:2);k++){
      if(main&&(k===1||k===2)&&[1,5,9].includes(i))continue
      const y=y0+head-k*storey-tall
      if(k===rows-1&&(y<level(s)+.7||[15.5,37,48,55].some(d=>Math.abs(d-s)<2.6)))continue
      sash(a,X(s),y)
    }
  })
  if(!main)return shops(a,X,level,y0,near)
  if(near)entries(a,X,level)
}
/** Входы по снимку. Надписи на нём не читаются, вывески оставлены пустыми. */
function entries(a:Elevation,X:(s:number)=>number,level:(s:number,d?:number)=>number){
  for(const s of [15.5,37,48]){
    const x=X(s),y=level(s)
    a.box(x,y-.3,.6,2.1,.42,1.2,0x8f8a80)
    a.panel(x,y+.12,.06,1.5,2.3,iron)
    a.panel(x,y+.18,.075,1.3,2.15,0x5a4c40)
    a.ledge(x,y+2.6,.65,2.4,.14,1.3,iron)
  }
  a.box(X(37),level(37)+2.85,.1,3,.95,.16,0x7c2f2a)
  // Застеклённый тамбур под зелёной полукруглой крышей.
  const s=55,y=level(s,1.2),l=4,r=1.1
  const p=a.at(X(s),r+.05)
  p.box(0,y-.6,0,l,.75,2*r,0x8f8a80)
  p.box(0,y+.15,0,l,2.1,2*r,0xe9ece4)
  for(const [e,w] of [[p.at(0,r),l],[p.at(-l/2,0,-Math.PI/2),2*r],[p.at(l/2,0,Math.PI/2),2*r]] as const){
    e.glass(0,y+.35,.02,w-.3,1.8,w>3?3:2,1,0x6d7674,PANE)
    if(w<3){
      e.disk(0,y+2.25,.01,r,0xe9ece4,r*.7,12)
      e.arc(0,y+2.25,.03,r-.12,.16,green,(r-.12)*.7,0,Math.PI,12)
    }
  }
  for(let i=0;i<8;i++){
    const q=(k:number,x:number)=>p.pt(x,y+2.25+.77*Math.sin(k*Math.PI/8),r*Math.cos(k*Math.PI/8))
    a.b.quad(q(i,-l/2),q(i,l/2),q(i+1,l/2),q(i+1,-l/2),green)
  }
}
/** Освещённые витрины первого этажа под низкой частью и крест аптеки. */
function shops(a:Elevation,X:(s:number)=>number,level:(s:number,d?:number)=>number,y0:number,near:boolean){
  const end=91.4,start=high+.6,n=7,step=(end-start)/n,fascia=y0+7.1
  a.box((X(start)+X(end))/2,fascia,.12,end-start,.6,.2,0xe9e3d2)
  a.panel((X(start)+X(end))/2,fascia+.1,.235,end-start-.2,.4,0xfff0cf,LIT)
  for(let i=0;i<n;i++){
    const s=start+(i+.5)*step,y=level(s)+(i===3?.62:.75)
    a.panel(X(s),y-.08,.06,step-.5,fascia-y,frame)
    a.glass(X(s),y,.075,step-.7,fascia-y-.14,2,1,0x6e6a5f,PANE)
  }
  if(!near)return
  const s=start+3.5*step,g=level(s,1)
  for(let i=0;i<4;i++)a.box(X(s),g-.4,.3+(4-i)*.2,3.4+(3-i)*.5,.4+.15*(i+1),.6+(3-i)*.4,0x9b9488)
  const t=high+.4,c=level(t)+3.5,d=a.at(X(t),.95,-Math.PI/2)
  a.box(X(t),c-.04,.5,.06,.06,.9,iron)
  for(const e of [d,d.at(0,0,Math.PI)]){
    e.panel(0,c-.5,.06,.34,1,green)
    e.panel(0,c-.17,.065,1,.34,green)
  }
}

export function vavilova48(b:Batch,f:Feature,plates?:Address[]){
  if(!isVavilova48(f))return false
  const near=!!plates,y0=f.height-eaves,{main,wing,cut}=parts(f.p)
  const offsets=doorwayOffsets(b,f)
  const like=(a:Elevation,i:number,j:number)=>{
    const [x,z]=[(f.p[2*i]+f.p[2*j])/2-a.x,(f.p[2*i+1]+f.p[2*j+1])/2-a.z]
    const c=Math.cos(a.turn),s=Math.sin(a.turn)
    return Math.abs(x*s+z*c)<.4&&Math.abs(x*c-z*s)<60
  }
  for(const [ring,top] of [[main,eaves],[wing,low]] as const)eachWall(b,ring,(a,w)=>{
    const t=y0+top,[x,z]=[a.x-(cut[0]+cut[2])/2,a.z-(cut[1]+cut[3])/2]
    if(Math.hypot(x,z)<.1){
      // Глухой торец высокой части над крышей соседней.
      if(ring===main)a.panel(0,y0+low-.3,0,w,eaves-low+.3,brick,BARE_BRICK,w/3.1,8)
      if(ring===main)cornice(a,w,t)
      return
    }
    if(like(a,11,12)&&w<40)return vavilova(a,w,y0,0,offsets(a,w),near)
    if(like(a,10,11)&&w>90)return vavilova(a,w,y0,36.12,offsets(a,w),near)
    if(like(a,12,13)&&(w>60||ring===wing))return ulyanova(a,w,y0,ring===main?0:high,near)
    // Двор и торцы в кадр не попали: те же ряды без балконов и поясов.
    let g=-Infinity
    for(const k of [-.5,0,.5]){const [u,,v]=a.pt(k*w,0,.4);g=Math.max(g,ground(u,v)-b.level!)}
    const count=Math.floor((t-.9-g-.7)/storey),y=t-.9-count*storey,n=Math.round(w/3.62)
    a.panel(0,-5.2,0,w,y+5.2,tint(plaster,.92),GRAIN,w/5,1)
    a.panel(0,y,0,w,t-y,brick,w>5?BRICK_WINDOWS:BARE_BRICK,Math.max(1,n),count+.25)
    cornice(a,w,t)
  })
  hip(b,main,y0+eaves,5,3.4)
  hip(b,wing,y0+low,5,1.6)
  // Две трубы и слуховые окна, видимые над карнизом по Вавилова.
  eachWall(b,main,(a,w)=>{
    if(!like(a,11,12)||w>40)return
    for(const s of [33,34.6])a.box(w/2-s,y0+eaves+1,-4.4,.9,3.6,.8,0x9a7d5d,iron)
    for(const s of [8.9,24.5]){
      a.box(w/2-s,y0+eaves+.4,-2.4,1.5,1.5,1.6,roofing)
      a.panel(w/2-s,y0+eaves+.95,-1.59,1.1,.75,0x2b2b2b,PLAIN)
    }
  })
  if(plates)mappedDoors(b,f,plates)
  return true
}
