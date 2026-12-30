import {gridKey} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {annex,fence,garage,isGarage,isVent,spot} from '../world/vavilova-21.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,FELT,GRAIN,MASONRY,METAL,PANE,PLAIN,WINDOWS,tint,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

type Point=[u:number,v:number]
const wall=0xd2c299,trim=0xdccfab,ochre=0xcfae72,plinth=0x8b8d89,roof=0xc4bfb6
const block=0x59666b,patch=0xaeb4b3,frame=0x74363a,metal=0x8d9aa4,green=0x3f6b45
const lip=15.15,sill=.95,head=14.15,turn=-Math.PI*.75

/** Стена от левого края к правому, если смотреть с улицы. */
function face(b:Batch,l:Point,r:Point){
  const [x,z]=spot(...l),[u,v]=spot(...r)
  return {a:new Elevation(b,(x+u)/2,(z+v)/2,Math.atan2(z-v,u-x)),w:Math.hypot(u-x,v-z)}
}
const flat=(points:Point[])=>points.flatMap(p=>spot(...p))

// Башни идут по контуру карты от крыла к залу. Первые отрезки прямые.
interface Tower {side:1|-1;straight:number;centre:Point;r:number;p:Point[]}
const towers:Tower[]=[
  {side:1,straight:1,centre:[33.8,22.5],r:11.9,p:[[45.8,15.1],[45.9,17.6],[45.7,23.7],[43.9,28.8],[40.9,32],
    [34.9,34.4],[31.3,34.2],[27.6,32.7],[24.7,30.2],[23.4,27.2]]},
  {side:-1,straight:2,centre:[-36.3,23.9],r:10.6,p:[[-47.5,15.7],[-47.4,17.5],[-46.4,27],[-44.9,30.1],[-42.7,32.4],
    [-39.7,34],[-36.3,34.5],[-32.9,34],[-29.7,32.2],[-27.4,29.8],[-26.1,27.1]]}
]
/** Точка на сглаженном контуре в s метрах от угла крыла. */
function along({p,straight}:Tower){
  const line:Point[]=[]
  for(let i=0;i<p.length-1;i++){
    const o=p[Math.max(0,i-1)],a=p[i],c=p[i+1],e=p[Math.min(p.length-1,i+2)]
    const bent=i>=straight
    for(let k=0;k<8;k++){
      const t=k/8
      line.push([0,1].map(d=>bent?.5*(2*a[d]+(c[d]-o[d])*t+(2*o[d]-5*a[d]+4*c[d]-e[d])*t*t+(3*a[d]-o[d]-3*c[d]+e[d])*t**3):
        a[d]+(c[d]-a[d])*t) as Point)
    }
  }
  line.push(p[p.length-1])
  const sums=[0]
  for(let i=1;i<line.length;i++)sums.push(sums[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]))
  const at=(s:number):Point=>{
    let i=1
    while(i<line.length-1&&sums[i]<s)i++
    const t=(s-sums[i-1])/(sums[i]-sums[i-1])
    return [0,1].map(d=>line[i-1][d]+(line[i][d]-line[i-1][d])*t) as Point
  }
  return {at,length:sums[sums.length-1]}
}

/** Пояс постоянного выноса с видимой снизу полкой. */
function belt(b:Batch,points:Point[],c:Point,y:number,h:number,out:number,near:boolean,color=trim){
  const far=points.map(([u,v]):Point=>{const l=Math.hypot(u-c[0],v-c[1]);return [u+(u-c[0])/l*out,v+(v-c[1])/l*out]})
  const at=(p:Point,k:number):P3=>{const [x,z]=spot(...p);return [x,k,z]}
  for(let i=1;i<points.length;i++){
    const [l,r,m,n]=[points[i-1],points[i],far[i-1],far[i]]
    b.quad(at(m,y),at(n,y),at(n,y+h),at(m,y+h),color)
    if(!near)continue
    b.quad(at(l,y),at(r,y),at(n,y),at(m,y),tint(color,.6))
    b.quad(at(m,y+h),at(n,y+h),at(r,y+h),at(l,y+h),tint(color,.9))
  }
}

/** Узкая лента из стеклоблоков со светлыми заплатами. */
function blocks(a:Elevation,x:number,y:number,d:number,w:number,h:number,near:boolean,seed:number){
  a.panel(x,y,d,w,h,block,MASONRY,near?Math.round(w/.4):2,near?Math.round(h/.4):8,seed*7,seed*3)
  if(!near)return
  const cols=Math.round(w/.4),rows=Math.round(h/.4)
  for(let k=0;k<7;k++){
    const i=(seed*5+k*3)%cols,j=(seed*11+k*k*5+k*2)%rows
    a.panel(x-w/2+(i+.5)*w/cols,y+j*h/rows+.03,d+.012,w/cols*(k%3?1:1.9)-.05,h/rows-.05,patch)
  }
}

function tower(b:Batch,t:Tower,near:boolean){
  const {at,length}=along(t)
  // Семь лент, между ними плоские лопатки. Ближе к залу стена глухая.
  const pitch=2.95,first=9.1,w=1.65
  const cuts=[0,t.side>0?2.5:1.8,4.8,first-w/2-.65]
  for(let k=0;k<7;k++)cuts.push(first+k*pitch-w/2,first+k*pitch+w/2)
  const end=cuts[cuts.length-1]
  for(let s=end+1.6;s<length-.8;s+=2)cuts.push(s)
  cuts.push(length)
  const side=(s0:number,s1:number)=>t.side>0?face(b,at(s0),at(s1)):face(b,at(s1),at(s0))
  for(let i=1;i<cuts.length;i++){
    const {a,w:l}=side(cuts[i-1],cuts[i]),n=i-4,ribbon=n>=0&&n<14&&n%2===0
    if(near)a.panel(0,-.7,.02,l,sill+.7,plinth)
    a.panel(0,near?sill:-.7,0,l,lip-(near?sill:-.7),wall,GRAIN,l/2.6,5)
    if(ribbon)blocks(a,0,sill,.03,l,head-sill,near,n+2+t.side)
    else if(near&&n>0&&n<14)a.box(0,sill,.06,l-.3,lip-sill,.36,trim)
    else if(near&&n>=14&&n<17)a.box(l/2,sill,0,.12,lip-sill,.2,trim)
  }
  const ring:Point[]=[]
  const parts=near?14:8
  for(let i=0;i<=parts;i++)ring.push(at(length*i/parts))
  if(t.side<0)ring.reverse()
  belt(b,ring,t.centre,lip,.6,.6,near)
  // Барабан замкнут по кругу над кровлей крыла и зала.
  const from=ring[ring.length-1],to=ring[0],angle=(p:Point)=>Math.atan2(p[1]-t.centre[1],p[0]-t.centre[0])
  let a0=angle(from),a1=angle(to)
  while(a1<a0)a1+=Math.PI*2
  if(a1-a0>Math.PI*1.6)a1-=Math.PI*2
  const back:Point[]=[]
  for(let i=1;i<6;i++){
    const q=a0+(a1-a0)*i/6
    back.push([t.centre[0]+Math.cos(q)*t.r,t.centre[1]+Math.sin(q)*t.r])
  }
  const loop=[...ring,...back]
  b.walls(flat(loop),lip+.6,garage.tower-lip-.6,wall,GRAIN,2.6,2)
  b.plane(flat(loop),garage.tower,roof,FELT)
  belt(b,[...loop,loop[0]],t.centre,garage.tower-.18,.24,.16,near,0x9a937d)
}

/** Окно крыла: тёмно-красный переплёт, фрамуга и две створки. */
function sash(a:Elevation,x:number,y:number,sill=true){
  a.panel(x,y-.05,.02,1.2,2.2,frame)
  for(const s of [-1,1])a.glass(x+s*.27,y+.05,.04,.46,1.32,1,1,0x5a6064,PANE)
  a.glass(x,y+1.45,.04,1,.56,1,1,0x5a6064,PANE)
  if(sill)a.ledge(x,y-.12,.06,1.3,.07,.16,trim)
}
const rows=[1.55,5.05,8.55,12.05]
/** Издали четыре ряда окон лежат одной плоскостью и светятся ночью. */
const distant=(a:Elevation,w:number,cols:number)=>
  a.panel(0,.9,.03,w-.6,14,tint(wall,.8),WINDOWS,cols,4,0,0,wall)
// Окна крыла от внешнего угла: одно и четыре пары.
const columns=[2.98,5.27,6.76,9.1,10.6,12.97,14.5,16.8,18.4]

function wing(b:Batch,side:1|-1,near:boolean){
  const {a,w}=side>0?face(b,[65.4,15],[45.8,15.1]):face(b,[-47.5,15.7],[-66.5,15.9])
  const h=garage.wing,x=(s:number)=>side*(s*w/19.6-w/2)
  a.panel(0,.75,0,w,h-.75,wall,GRAIN,w/2.6,7)
  a.panel(0,-.7,.03,w,1.45,plinth)
  if(near)for(const s of columns)for(const y of rows)sash(a,x(s),y)
  else distant(a,w,columns.length)
  if(near)for(const s of [5.5,6.55])a.panel(x(s),15.35,.02,.5,.55,0x35383a)
  a.box(0,h-.12,.05,w+.2,.2,.3,0x9a937d)
}

/** Высокий зал между башнями: семь окон из стеклоблоков между пилонами. */
function hall(b:Batch,near:boolean){
  const {a,w}=face(b,[23.4,27.2],[-26.1,27.1]),step=6.85,glass=3.5,mid=-.95
  a.panel(0,annex.h-.1,-1,w,lip-annex.h+.1,wall,GRAIN,w/2.6,4)
  for(let k=0;k<7;k++){
    const x=mid+(k-3)*step
    blocks(a,x,annex.h+.15,-.97,glass,head-annex.h-.15,near,k*2+3)
    if(near)a.panel(x,16.05,.02,.95,.95,trim)
    a.panel(x,16.2,.03,.6,.65,0x35383a)
  }
  for(let k=0;k<8;k++){
    const x=mid+(k-3.5)*step
    if(!near){a.panel(x,annex.h,0,2,lip-annex.h,trim);continue}
    a.box(x,annex.h,-.5,2,lip-annex.h,1,trim)
    a.box(x,annex.h,-.77,2.8,lip-annex.h,.46,wall)
  }
  a.ledge(0,lip,-.2,w,.6,1.7,trim)
  a.box(0,garage.hall-.25,0,w,.3,.5,0x9a937d)
}

function lowBlock(b:Batch,near:boolean){
  const {a,w}=face(b,[annex.from,annex.v],[annex.to,annex.v]),h=annex.h,x=(u:number)=>annex.from-w/2-u
  const back=27.2-1
  b.plane(flat([[annex.from,annex.v],[annex.to,annex.v],[-26,back],[24,back]]),h,roof,FELT)
  a.panel(0,.5,0,w,h-.5,ochre,GRAIN,w/2.6,2)
  a.panel(0,-.7,.03,w,1.2,plinth)
  a.box(0,h-.12,.06,w,.2,.34,0x8f8d86)
  const panes=(u:number,l:number,y=1.55,t=2.05)=>{
    a.panel(x(u),y-.07,.02,l+.14,t+.14,0xe4e1d6)
    a.glass(x(u),y,.035,l,t,Math.max(2,Math.round(l/.8)),1,0x5a6064,PANE)
  }
  panes(19,2.9);panes(-9.7,2.4);panes(-17,3)
  if(!near)return
  // Навес и ворота под ним, правее дверь и окно под козырьком.
  for(const [u,l] of [[12.6,3.6],[1,2],[-4.4,1.8]])a.panel(x(u),.05,.03,l,3.4,0x5e6a72)
  a.panel(x(-1.6),.05,.03,3.1,3.2,0x2f3331)
  for(const u of [7.8,5.6])panes(u,1.4)
  const l=x(16.9),r=x(-5.3)
  b.quad(a.pt(l,3.75,1.7),a.pt(r,3.75,1.7),a.pt(r,4.3,0),a.pt(l,4.3,0),metal,METAL,8,1)
  b.quad(a.pt(l,3.74,0),a.pt(r,3.74,0),a.pt(r,3.74,1.7),a.pt(l,3.74,1.7),tint(metal,.5))
  for(const s of [l,r])b.quad(a.pt(s,3.74,0),a.pt(s,3.75,1.7),a.pt(s,4.3,0),a.pt(s,4.3,0),metal)
  a.panel(x(-20.4),.05,.03,1.1,2.4,metal)
  a.panel(x(-19),.05,.03,1.4,2,0x7d8b93)
  panes(-24.2,4)
  a.box(x(-24.4),3.05,.45,5.4,.1,.9,0x5f6365)
}

/** Стык башни с крылом, где на снимке видны тёмно-красные ворота. */
function gate(b:Batch){
  const {a}=face(b,[-46.4,27],[-47.4,17.5]),x=(s:number)=>4.78-(s-1.8)
  a.panel(x(4.8),0,.03,4.6,4.05,trim)
  a.panel(x(5.4),0,.05,2.7,3.05,0x7d3a35)
  a.panel(x(5.4),2.2,.06,2.4,.6,0x3c4043)
  a.panel(x(2.9),0,.05,.75,3.3,0x7d3a35)
}

function plain(a:Elevation,w:number,h:number,near:boolean,end:boolean){
  // Стены вне кадра: те же материалы и окна крыла парами, условно.
  a.panel(0,.75,0,w,h-.75,wall,GRAIN,w/2.6,7)
  a.panel(0,-.7,.03,w,1.45,plinth)
  a.box(0,h-.12,.05,w,.2,.3,0x9a937d)
  if(end){
    // В торце южного крыла видны два узких окна верхнего ряда, ниже его закрывает соседний дом.
    for(const s of [4.5,9.5])a.panel(s-w/2,rows[3],.03,.5,2.1,0x4b4c4e)
    return
  }
  if(w<9)return
  const n=Math.floor(w/5.6),step=w/n
  if(!near)return distant(a,w,2*n)
  for(let i=0;i<n;i++)for(const y of rows)for(const s of [-.75,.75])sash(a,(i+.5)*step-w/2+s,y,false)
}

function vent(b:Batch,f:Feature,near:boolean){
  // Будка с жалюзи по кругу и шатровой крышей.
  const a=new Elevation(b,f.x,f.z,turn),r=1.62,n=8,l=2*r*Math.tan(Math.PI/n)
  for(let i=0;i<n;i++){
    const c=a.at(0,0,i*Math.PI*2/n)
    c.panel(0,-.7,r+.02,l,1.2,plinth)
    c.panel(0,.5,r,l,3.4,ochre)
    if(near)c.panel(0,2.85,r+.02,l-.28,.95,0x5f625c)
    if(near)for(let k=0;k<4;k++)c.panel(0,2.95+k*.22,r+.03,l-.28,.07,0x96978d)
    const q=(r+.22)*Math.tan(Math.PI/n)
    b.quad(c.pt(-l/2,3.85,r),c.pt(l/2,3.85,r),c.pt(q,3.85,r+.22),c.pt(-q,3.85,r+.22),tint(trim,.6))
    c.panel(0,3.85,r+.22,2*q,.2,trim)
    b.triangle(c.pt(-q,4.05,r+.22),c.pt(q,4.05,r+.22),c.pt(0,garage.vent,0),0x7b6f63)
  }
}

export function academyGarage(b:Batch,f:Feature,plates?:Address[]){
  const near=!!plates
  if(isVent(f)){vent(b,f,near);return true}
  if(!isGarage(f))return false
  for(const t of towers)tower(b,t,near)
  hall(b,near)
  lowBlock(b,near)
  wing(b,1,near);wing(b,-1,near)
  gate(b)
  // Остальные стены идут по карте, фасад к улице уже собран выше.
  eachWall(b,f.p,(a,w,i)=>{
    const k=i/2
    if(k>=18&&k<=27)plain(a,w,k>=20&&k<=22?garage.hall:garage.wing,near,k===18)
  })
  const crown:Point[]=[[23.4,27.2],[-26.1,27.1],[-47.4,17.5],[-44.5,.6],[-43.3,-37.1],[46.7,-35.8],[46.2,2],[45.9,17.6]]
  b.walls(flat(crown),lip,garage.hall-lip,wall,GRAIN,2.6,2)
  b.plane(flat(crown),garage.hall,roof,FELT)
  b.plane(flat([[65.4,15],[45.8,15.1],[46.2,2],[65.7,2.3]]),garage.wing,roof,FELT)
  b.plane(flat([[-47.5,15.7],[-66.5,15.9],[-66.5,-.1],[-44.5,.6]]),garage.wing,roof,FELT)
  return true
}

/** Ограда из слоя карты: серые столбы с острым верхом и зелёная сетка.
 * Шаг, ворота и растяжка сняты с кадров, линия взята с карты. */
const row=(u:number):Point=>[u,fence.v0+(fence.v1-fence.v0)*(u-fence.to)/(fence.from-fence.to)]
const gateFrom=-52.8,gateTo=-56,count=46
export const posts=[...Array.from({length:count+1},(_,i)=>fence.from+(gateFrom-fence.from)*i/count),
  ...[0,1,2,3].map(i=>gateTo+(fence.to-gateTo)*i/3)]
export const panels=posts.slice(1).map((u,i)=>{
  const l=posts[i]-u,[x,z]=spot(...row(u+l/2))
  return {x,z,w:l,d:.2,heading:-turn,gate:i===count}
})
const cell=(x:number,z:number)=>gridKey(Math.floor(x/CELL),Math.floor(z/CELL))

function mesh(a:Elevation,w:number,gate:boolean){
  const l=w/2-.16,y0=.12,y1=1.92
  // Тонкие полосы видны с обеих сторон.
  const strip=(x:number,y:number,u:number,v:number,t:number)=>{
    const k=Math.hypot(u-x,v-y),m=(y-v)/k*t/2,n=(u-x)/k*t/2
    const q=[a.pt(x-m,y-n,0),a.pt(u-m,v-n,0),a.pt(u+m,v+n,0),a.pt(x+m,y+n,0)]
    a.b.quad(q[0],q[1],q[2],q[3],green);a.b.quad(q[1],q[0],q[3],q[2],green)
  }
  for(const y of [y0,y1])strip(-l,y,l,y,.05)
  for(const x of gate?[-l,-.03,.03,l]:[-l,l])strip(x,y0,x,y1,.05)
  if(gate){
    for(const s of [-1,1])strip(s*l,y0,0,y1,.05)
    for(let i=1;i<14;i++)strip(-l+i*l/7,y0,-l+i*l/7,y1,.018)
    return
  }
  strip(-l,.86,l,.86,.035)
  const h=y1-y0,n=5
  for(let i=1-Math.ceil(h/(2*l/n));i<n;i++)for(const s of [-1,1]){
    const x=-l+i*2*l/n,from=Math.max(x,-l),to=Math.min(x+h,l)
    if(to-from>.1)strip(s*from,y0+from-x,s*to,y0+to-x,.022)
  }
}

/** Растяжка со снимка. Телефоны не воспроизводим, их полоса пустая. */
function banner(b:Batch,plates:Address[]){
  const [l,r]=[57.2,48.8].map(u=>{const [x,v]=row(u);return [x,v+.13] as Point}),{a,w}=face(b,l,r)
  const y=b.level!
  for(const s of [-1,1])a.box(s*w/2,0,-.03,.06,3.1,.06,0x5b4a42)
  a.panel(0,2.4,0,w,.66,0x2b4a9b)
  a.at(0,0,Math.PI).panel(0,2.4,0,w,.66,0x9aa0a8)
  const own:Address[]=[],left=3.1,right=4.75,x=-w/2+left+right/2
  a.sign(own,-w/2+left/2,2.42,.02,left-.1,.62,'ТОНИРОВКА','#2b4a9b','#f5e02c')
  a.sign(own,x,2.73,.02,right,.32,'КУЗОВНОЙ РЕМОНТ БЕЗ ОЧЕРЕДИ','#cf2f2b','#f5e02c')
  a.panel(x,2.41,.015,right,.32,0x35a6cf)
  b.triangle(a.pt(w/2-.4,2.46,.02),a.pt(w/2-.06,2.73,.02),a.pt(w/2-.4,3,.02),0xf5e02c,PLAIN)
  for(const p of own)plates.push({...p,y:p.y+y})
}

export function garageFence(b:Batch,key:number,d:Decor,plates:Address[]){
  const mine=panels.filter(p=>cell(p.x,p.z)===key),before=b.level
  b.level=null
  for(const p of mine){
    mesh(new Elevation(b,p.x,p.z,turn),p.w,p.gate)
    d.obstacles.push({x:p.x,z:p.z,w:p.w,d:p.d,heading:p.heading})
  }
  for(const u of posts){
    const [x,z]=spot(...row(u))
    if(cell(x,z)!==key)continue
    b.level=null
    const a=new Elevation(b,x,z,turn)
    a.box(0,-.4,0,.18,2.35,.18,0x9fa3a8)
    for(let i=0;i<4;i++){
      const c=a.at(0,0,i*Math.PI/2)
      b.triangle(c.pt(-.09,1.95,.09),c.pt(.09,1.95,.09),c.pt(0,2.1,0),0xb4b7ba)
    }
  }
  const [x,z]=spot(...row(53))
  if(cell(x,z)===key){
    b.level=ground(x,z)
    banner(b,plates)
  }
  b.level=before
}
