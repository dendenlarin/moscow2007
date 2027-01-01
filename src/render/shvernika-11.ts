import {isTerrace} from '../world/shvernika-11.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {FELT,PANE,WINDOWS,tint,type Batch,type Paint} from './batch.ts'
import type {Address} from './plates.ts'

const white=0xe8e5da,green=0xaec5ae,peach=0xe7c8ac,yellow=0xe9d295,cream=0xe6ddc4,ribbed=0xd9d2c0
const frame=0xf1efe7,seam=0x9c998c,plinth=0x7a3c37,glass=0x4b535a,brown=0x6e4129
const storey=2.8,foot=.9,attic=2.7
const total=(floors:number)=>foot+floors*storey+attic
const level=(k:number)=>foot+(k-1)*storey

type Ctx={a:Elevation;w:number;floors:number;near:boolean}
/** Цвет нижних панелей и эркеров: в 17 этажах зелёный с персиковым. */
type Tone={low:number;bay:number}
const tall:Tone={low:green,bay:peach},middle:Tone={low:peach,bay:peach},south:Tone={low:0xe9dfbb,bay:yellow}

function pane(a:Elevation,x:number,y:number,w:number,h:number,sashes:number,d=0,tone=frame){
  a.panel(x,y-.09,d+.03,w+.18,h+.18,tone)
  a.glass(x,y,d+.045,w,h,sashes,1,glass,PANE)
}
/** Столбец окон с этажа from. */
function windows({a,floors,near}:Ctx,x:number,w:number,from=1,d=0,to=floors){
  if(!near){
    a.panel(x,level(from),d+.03,w+.5,(to-from+1)*storey,0xc9c7bd,WINDOWS,w>1.5?2:1,to-from+1)
    return
  }
  for(let k=from;k<=to;k++)pane(a,x,level(k)+.85,w,1.45,w>1.5?3:w>1?2:1,d)
}
/** Цветные панели второго и следующих этажей. */
const paint=({a}:Ctx,l:number,r:number,to:number,c:number)=>
  a.panel((l+r)/2,level(2),.012,r-l,(to-1)*storey,c)

/** Стена, цоколь, швы панелей и жёлтый фриз под парапетом. */
function shell({a,w,floors,near}:Ctx,frieze:number[]=[],d=0,base:number=white){
  const h=total(floors)
  a.panel(0,-.6,d,w,h+.6,base)
  a.panel(0,-.6,d+.02,w,.6+foot,plinth)
  a.box(0,h,d-.14,w,.12,.4,white)
  if(!near)return
  for(let k=2;k<=floors+1;k++)a.panel(0,level(k)-.03,d+.022,w,.055,seam)
  for(const x of frieze){
    a.panel(x,h-1.35,d+.02,2.3,1.05,yellow)
    a.panel(x,h-2.3,d+.02,1.7,.7,frame)
  }
}
const joint=({a,floors,near}:Ctx,x:number)=>{if(near)a.panel(x,foot,.024,.07,total(floors)-foot-.2,seam)}

/** Лестничная панель: рёбра во всю высоту, зубчики у швов, два окна. */
function stairs({a,floors,near}:Ctx,x:number,w=4.7,arch=false){
  const h=total(floors)
  a.panel(x,foot,.014,w,h-foot,ribbed)
  // Стенка лестницы поднимается над парапетом.
  a.box(x,h-.02,-1.7,w,2.1,3.4,white,0x77736b)
  if(!near){
    for(const s of [-1,1])a.panel(x+s*1.05,level(2),.03,1.5,(floors-1)*storey,0xc3bdae,WINDOWS,1,floors-1)
    return
  }
  for(const u of [-2.1,-1.95,-1.8,-.16,0,.16,1.8,1.95,2.1])a.panel(x+u,level(2),.026,.06,(floors-1)*storey,0xefeadc)
  for(let k=2;k<=floors+1;k++){
    const y=level(k)
    for(const u of [-1.8,-.7,.55,1.65])for(let i=0;i<3;i++)a.panel(x+u+i*.16-.16,y+.06,.034,.09,.09,0x6f6a5e)
    if(k>floors)continue
    for(const s of [-1,1])pane(a,x+s*1.05,y+1.68,1.35,.76,1)
  }
  if(arch){
    a.panel(x,h-attic+.2,.03,w-.5,2.1,yellow)
    a.arc(x,h-.5,.05,1.45,.5,yellow,1.45)
    a.arc(x,h-.5,.05,.55,.35,white,.55)
  }else for(const u of [-1.45,0,1.45])a.panel(x+u,h-attic+.2,.03,.95,4,yellow)
}

/** Гранёный эркер с шестого этажа. Снизу белая скошенная подушка. */
function bay({a,floors,near}:Ctx,x:number,tone:Tone){
  const y=level(6),h=(floors-5)*storey,out=.95,l=1.55,f=.85
  const plan=[[-l,0],[-f,out],[f,out],[l,0]]
  const faces=[0,1,2].map(i=>{
    const [u,v]=plan[i],[s,t]=plan[i+1]
    return {w:Math.hypot(s-u,t-v),e:a.at(x+(u+s)/2,(v+t)/2,-Math.atan2(t-v,s-u))}
  })
  for(const [i,{e,w}] of faces.entries()){
    if(!near){e.panel(0,y,0,w,h,tint(tone.bay,.85),WINDOWS,1,floors-5,0,0,tone.bay);continue}
    e.panel(0,y,0,w,h,tone.bay)
    for(const s of [-1,1])e.panel(s*(w/2-.07),y,.015,.14,h,frame)
    const g=i===1?1.05:.5
    for(let k=6;k<=floors;k++){
      const q=level(k)
      e.panel(0,q-.03,.02,w,.06,seam)
      pane(e,0,q+.9,g,1.4,i===1?2:1)
      e.panel(0,q+.25,.025,g,.42,frame)
    }
    e.panel(0,y-.3,.03,w+.05,.3,frame)
  }
  const at=(k:number,y:number,m=1)=>a.pt(x+plan[k][0]*m,y,plan[k][1]*m)
  a.b.quad(at(0,y-.3),at(3,y-.3),at(2,y-.3),at(1,y-.3),tint(white,.62))
  a.b.quad(at(0,y+h),at(1,y+h),at(2,y+h),at(3,y+h),0x8b8880)
  if(near)for(const {e,w} of faces){
    e.panel(0,y+h,0,w,.22,frame)
    e.rail(0,y+h+.2,0,w,.55,0x8f9290,.5)
  }
}

// Балкон в плане: прямая середина и круглые углы.
const curve=[[-2,0],[-1.95,.6],[-1.5,1.12],[-.65,1.35],[.65,1.35],[1.5,1.12],[1.95,.6],[2,0]]
function balconies({a,floors,near}:Ctx,x:number,id:number){
  const sides=near?curve:[curve[0],curve[2],curve[5],curve[7]]
  const ring=(i:number,y:number)=>a.pt(x+sides[i][0],y,sides[i][1])
  const strip=(y:number,h:number,c:Paint)=>{
    for(let i=1;i<sides.length;i++)a.b.quad(ring(i-1,y),ring(i,y),ring(i,y+h),ring(i-1,y+h),c)
  }
  const lid=(y:number,c:Paint,up:boolean)=>{
    for(let i=2;i<sides.length;i++)a.b.triangle(ring(0,y),ring(up?i-1:i,y),ring(up?i:i-1,y),c)
  }
  const top=level(floors+1)
  if(!near){
    for(let k=2;k<=floors;k++){
      strip(level(k)-.2,1.25,peach)
      strip(level(k)+1.05,storey-1.25,0x747b7e)
    }
  }else for(let k=2;k<=floors;k++){
    const y=level(k),kind=(id*31+k*17+k*k*7)%23
    strip(y-.2,.2,white)
    strip(y,.85,peach)
    strip(y+.85,.2,white)
    lid(y-.2,tint(white,.6),false)
    if(kind===5){
      // Незастеклённый балкон: видны задняя стена и окно.
      lid(y+.02,0x8d8a82,true)
      continue
    }
    const tone=kind===3||kind===11?brown:frame
    for(let i=1;i<sides.length;i++){
      const [u,v]=sides[i-1],[s,t]=sides[i],w=Math.hypot(s-u,t-v)
      const e=a.at(x+(u+s)/2,(v+t)/2,-Math.atan2(t-v,s-u))
      e.panel(0,y+1.05,-.03,w,storey-1.25,tone)
      e.glass(0,y+1.12,-.015,w-.1,storey-1.4,w>1?2:1,1,glass,PANE)
    }
  }
  strip(top-.2,.2,white)
  strip(top,.55,peach)
  strip(top+.55,.2,white)
  lid(top-.2,tint(white,.6),false)
  lid(top+.75,0xaaa69c,true)
}

/** Глухой торец: зелёные края, две кремовые полосы в белых рамках. */
function gable(c:Ctx,edge:number,from=0){
  const {a,w,floors,near}=c,h=total(floors),side=w*.29,u=(w-2*side)/2
  a.panel(0,from-(from?0:.6),0,w,h-from+(from?0:.6),white)
  if(!from)a.panel(0,-.6,.02,w,.6+foot,plinth)
  const y=Math.max(from,level(2)),top=level(floors+1)
  for(const s of [-1,1]){
    a.panel(s*(w-side)/2,y,.012,side-.3,top-y,edge)
    a.panel(s*u/2,y,.012,u-.35,top-y,cream)
    a.panel(s*(w-side)/2,h-1.35,.02,side-.5,1.05,yellow)
    a.panel(s*u/2,h-1.35,.02,u-.4,1.05,yellow)
    if(!near)continue
    // Два верхних этажа торца ребристые.
    for(let i=-3;i<=3;i++)a.panel(s*u/2+i*.36,top-2*storey,.03,.1,2*storey+1,frame)
    for(const t of [-1,1])a.panel(s*u/2+t*(u/2-.3),y,.026,.09,top-y,frame)
  }
  if(near)for(let k=Math.ceil((y-foot)/storey)+1;k<=floors+1;k++)a.panel(0,level(k)-.03,.034,w,.055,seam)
  a.box(0,h,-.14,w,.12,.4,white)
}

/** Двор 17-этажной части. Столбцы от левого края стены. */
function yard(c:Ctx,mid:number[],wide:number[],loggia:number[],round:number[],joints:number[]){
  const at=(x:number)=>x-c.w/2,{near}=c
  shell(c,[...mid,...wide].map(at))
  for(const x of mid){paint(c,at(x)-1.6,at(x)+1.6,5,green);windows(c,at(x),1.25)}
  for(const x of wide){paint(c,at(x)-1.55,at(x)+1.45,12,green);windows(c,at(x),1.75)}
  loggia.forEach((x,i)=>windows(c,at(x),i?1.3:near?1.9:1.3,2))
  for(const x of joints)joint(c,at(x))
  round.forEach((x,i)=>balconies(c,at(x),i+Math.round(c.w)))
}

type Side={wins:number[];bays:number[];stair:number[];niches?:number[];high?:number[];tone:Tone;arch?:boolean}
/** Лестничная сторона секции: ниша, эркер, окно, лестница и зеркально. */
function entry(c:Ctx,{wins,bays,stair,niches=[],high=[],tone,arch}:Side){
  const at=(x:number)=>x-c.w/2,{a,near}=c
  shell(c,[...wins,...bays].map(at))
  for(const x of wins){paint(c,at(x)-1.65,at(x)+1.65,high.includes(x)?12:5,tone.low);windows(c,at(x),1.75)}
  for(const x of bays){
    paint(c,at(x)-1.65,at(x)+1.65,5,tone.low)
    windows(c,at(x),1.75,1,0,5)
    bay(c,at(x),tone)
  }
  for(const x of niches){
    paint(c,at(x)-1.35,at(x)+1.35,c.floors-1,tone.low)
    windows(c,at(x),1.2)
    // Ниша между выступающими рёбрами.
    if(near)for(const s of [-1,1])a.panel(at(x)+s*1.42,foot,.026,.14,total(c.floors)-foot,tint(white,.7))
  }
  for(const x of stair)stairs(c,at(x),4.7,arch)
}
/** Стена, которой нет на снимках: белые панели и окна, без балконов и цвета. */
function plain(c:Ctx){
  const n=Math.max(1,Math.round(c.w/3.3)),step=c.w/n
  const xs=Array.from({length:n},(_,i)=>(i+.5-n/2)*step)
  shell(c,c.w>3?xs:[])
  if(c.w>3)for(const x of xs)windows(c,x,1.25)
}

type Pt=[number,number]
export function terrace(b:Batch,f:Feature,plates?:Address[]){
  if(!isTerrace(f)||f.p.length!==48)return false
  const near=!!plates,v=(i:number):Pt=>[f.p[2*i],f.p[2*i+1]]
  const wall=(p:Pt,q:Pt,floors:number):Ctx=>{
    const dx=q[0]-p[0],dz=q[1]-p[1]
    return {a:new Elevation(b,p[0]+dx/2,p[1]+dz/2,Math.atan2(-dz,dx)),w:Math.hypot(dx,dz),floors,near}
  }
  const edge=(i:number,floors:number)=>wall(v(i),v((i+1)%24),floors)
  const split=(p:Pt,q:Pt,s:number):Pt=>{
    const l=Math.hypot(q[0]-p[0],q[1]-p[1])
    return [p[0]+(q[0]-p[0])*s/l,p[1]+(q[1]-p[1])*s/l]
  }
  // Ступени высоты: излом контура и стык секций в 25,6 м за ним.
  const west=split(v(18),v(19),25.6),east=split(v(7),v(6),25.9)
  const roof=(ring:Pt[],floors:number)=>b.plane(ring.flat(),total(floors)-.12,0x6f6c66,FELT)
  const span=(i:number,j:number)=>Array.from({length:j-i+1},(_,k)=>v(i+k))
  roof(span(7,18),17)
  roof([east,v(7),v(18),west],12)
  roof([...span(0,6),east,west,...span(19,23)],10)
  // Верх высокой части над соседней крышей.
  gable(wall(v(18),v(7),17),green,total(12)-.15)
  gable(wall(west,east,12),peach,total(10)-.15)

  // Двор: северное крыло, угол, ступени 12 и 10 этажей, южное крыло.
  const n=edge(16,17),o=n.w-48.1
  yard(n,[11.4,14.6,35.4,38.6].map(x=>x+o),[7.9,17.9,31.9].map(x=>x+o),[o+.5,o+25],
    [o+4.2,o+21.7,o+28.2,o+45],[9.4,16.4,24.95,33.5,40.4].map(x=>x+o))
  yard(edge(17,17),[7,10.2],[13.4],[20.9],[3.2,17.8],[5.3,12.1])
  entry(wall(v(18),west,12),{niches:[1.45],bays:[4.8,20.4],wins:[8.2,17.2],stair:[13],tone:middle})
  entry(wall(west,v(19),10),{niches:[1.5,26.3],bays:[4.6,20.2],wins:[7.9,16.9,23.5],stair:[12.5],tone:middle})
  plain(edge(19,10))
  entry(edge(20,10),{wins:[1.9,5.2,13.4],bays:[16.8],stair:[9.4],tone:south,arch:true})
  const recess=(i:number,floors:number,tone:Tone)=>{
    const c=edge(i,floors)
    shell(c,[0])
    paint(c,-c.w/2,c.w/2,floors-1,tone.low)
    windows(c,0,1.4)
  }
  shell(edge(21,10));recess(22,10,south);gable(edge(23,10),cream);recess(0,10,south);shell(edge(1,10))
  // Внешняя сторона северного крыла, снимок 8 сентября 2010 года.
  const r=edge(12,17)
  entry(r,{bays:[r.w-1.8,r.w-17,r.w-25.2,r.w-40.4],wins:[r.w-5.1,r.w-13.7,r.w-28.5,r.w-37.1],
    high:[r.w-13.7,r.w-37.1],stair:[r.w-9.4,r.w-32.8],niches:[r.w-20.2,r.w-43.6],tone:tall})
  shell(edge(13,17));recess(14,17,tall);gable(edge(15,17),green)
  for(const i of [2,3,4,5])plain(edge(i,10))
  plain(wall(v(6),east,10))
  plain(wall(east,v(7),12))
  for(const i of [7,8,9,10,11])plain(edge(i,17))
  return true
}
