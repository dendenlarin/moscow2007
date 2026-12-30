import {gridKey} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {novyeHouse} from '../world/profsoyuznaya-58.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {ASPHALT,FELT,OFFICE,PANE,PARAPET,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'
import type {Decor} from './streets.ts'

const wall=0xdcddd8,seam=0xa9aaa4,smooth=0xc9ccce,frame=0xeeeeea,pane=0x454b50,plinth=0x85857f
const olive=0x8d8862,concrete=0xb5b3aa,cover=0x4c4b4a
const floors=5,step=2.8,sill=1.2,tall=1.42,eave=15.15,edge=15.35
const sills=[0,1,2,3,4].map(k=>sill+step*k)

// Столбцы к2 в метрах контура от угла у стыка корпусов. От первой трубы
// семь столбцов повторяются по секциям, в каждой две линии балконов.
const corner=[1.6,3.56,5.76],pipe=7.06,section=14.2
const rhythm:[at:number,balcony:boolean][]=[[.9,false],[3.35,true],[5.15,false],[7,false],[9.35,true],[11.2,false],[13.25,false]]
function columns(w:number){
  const out:[number,boolean][]=corner.map(s=>[s,false])
  for(let from=pipe;from<w;from+=section)for(const [s,t] of rhythm)if(from+s<w-(t?2:1.2))out.push([from+s,t])
  return out
}

function window(a:Elevation,x:number,y:number,w=1.15,sashes=2){
  a.panel(x,y-.06,.03,w+.1,tall+.1,frame)
  a.glass(x,y+.03,.045,w-.08,tall-.08,sashes,1,pane,PANE)
}

type Screen='open'|'light'|'glazed'
/** Плита, экран из волнистого листа и дверь с окном за ним. */
function balcony(a:Elevation,x:number,y:number,w:number,door:number,kind:Screen='open'){
  const floor=y-.85,out=.85,rail=1.02
  a.ledge(x,floor-.14,out/2,w,.14,out,concrete)
  a.panel(door,floor+.05,.03,1.6,tall+.86,frame)
  a.glass(door,y+.03,.045,1.45,tall-.08,3,1,pane,PANE)
  const face=kind==='light'?0xc3c6c4:olive
  a.panel(x,floor,out,w,rail,face,PARAPET,Math.round(w/.18),1)
  for(const s of [-1,1]){
    const e=a.at(x+s*w/2,out/2,s*Math.PI/2)
    e.panel(0,floor,0,out,rail,tint(face,.8),PARAPET,5,1)
    if(kind==='glazed')e.glass(0,floor+rail,0,out,step-rail-.2,1,1,pane,OFFICE)
  }
  if(kind!=='glazed')return
  a.panel(x,floor+rail,out,w,step-rail-.14,frame)
  a.glass(x,floor+rail+.08,out+.015,w-.12,step-rail-.32,4,1,pane,OFFICE)
  a.ledge(x,floor+step-.16,out/2,w+.06,.05,out+.06,concrete)
}

function belts(a:Elevation,w:number){
  a.panel(0,-3,.012,w,3.45,plinth)
  for(const y of sills)for(const t of [-.42,tall+.22])a.panel(0,y+t,.012,w,.055,seam)
}

/** Продольная стена. Балконы только на стене, где они сняты. */
function long(a:Elevation,w:number,near:boolean,flip:boolean,street:boolean){
  const x=(s:number)=>flip?w/2-s:s-w/2,row=columns(w)
  a.panel(0,-.3,0,w,eave+.3,wall)
  if(!near){
    a.panel(0,sill-.6,.03,w-1,step*floors,wall,WINDOWS,row.length,floors)
    if(street)for(const [s,t] of row)if(t)a.panel(x(s),sill+step-.85,.06,2.9,step*4-.4,tint(olive,1.15),PARAPET,8,4)
    a.panel(0,eave,.5,w,.22,cover)
    return
  }
  belts(a,w)
  row.forEach(([s,t],i)=>{
    if(i)a.panel((x(s)+x(row[i-1][0]))/2,.45,.012,.05,eave-.45,seam)
    // Под карнизом продухи чердака, через один шире.
    a.panel(x(s),eave-.5,.02,i%2?.42:.2,.16,0x3a3a38)
    sills.forEach((y,k)=>{
      if(street&&i===0&&k===floors-1)return
      if(street&&t&&k)balcony(a,x(s),y,2.95,x(s))
      else window(a,x(s),y)
    })
  })
  if(street)for(let s=pipe;s<w-2;s+=section)a.box(x(s),.2,.16,.12,eave-.2,.12,0xa9aeb0)
  a.ledge(0,eave,.22,w,.14,.56,0xe6e5de)
  a.panel(0,eave+.1,.52,w,.12,cover)
  // Ограждение кровли.
  a.panel(0,eave+.8,.42,w,.035,0x5b5148)
  for(let s=1;s<w;s+=2.4)a.panel(x(s),eave+.2,.42,.035,.62,0x5b5148)
}

function gable(a:Elevation,w:number,h:number){
  a.panel(0,-.3,0,w,edge+.3,wall)
  const p=(x:number,y:number):P3=>a.pt(x,y,0)
  a.b.triangle(p(-w/2,edge),p(w/2,edge),p(0,h),wall)
}

// Торец к2, метры от его угла на улице.
function second(a:Elevation,w:number){
  const x=(s:number)=>s-w/2
  belts(a,w)
  for(const s of [.35,5.4,8.3])a.panel(x(s),.45,.012,.05,edge-.45,seam)
  sills.forEach((y,k)=>{
    if(k)balcony(a,x(2.45),y,3.4,x(1.95),k===2?'glazed':'open')
    else window(a,x(1.95),y,1.5,3)
    if(k)window(a,x(4.55),y,.8,1)
    window(a,x(6.75),y,1.55,3)
  })
}
// Торец к1, метры от стыка с к2. Между балконами гладкие серые плиты.
function first(a:Elevation,w:number,plates:Address[]){
  const x=(s:number)=>s-w/2
  belts(a,w)
  for(let k=0;k<3;k++)a.panel(x(4.1+k*1.03),.5,.02,.98,sills[4]+tall-.4,smooth)
  for(const y of sills.slice(1))a.panel(x(5.13),y-.42,.026,3.1,.055,seam)
  sills.forEach((y,k)=>{
    if(k){
      balcony(a,x(1.62),y,2.9,x(1.85),k===4?'light':k===1?'glazed':'open')
      balcony(a,x(8.17),y,2.9,x(8.35),k===2?'glazed':'open')
    }else for(const s of [1.8,8.22])window(a,x(s),y,1.5,3)
  })
  // Кривой козырёк над верхним левым балконом.
  a.ledge(x(1.62),sills[4]+tall+.12,.45,3,.05,.9,0x6d6a52)
  a.tag(plates,x(5.85),3.05,.05,'Профсоюзная|58 к1',1.5,.32)
}

/** Вход в «Продукты» под первым окном у угла, дверь стоит на тротуаре. */
function grocery(a:Elevation,w:number,plates:Address[]){
  const x=1.25-w/2,[u,,v]=a.pt(x,0,1),y=ground(u,v)-a.b.level!
  a.panel(x,y,.03,1.7,2.12,frame)
  a.panel(x+.3,y+.04,.045,.95,2,0x35383a)
  a.panel(x-.5,y+.06,.045,.5,.75,wall)
  a.glass(x-.5,y+.9,.045,.5,1.1,1,1,pane,OFFICE)
  a.box(x,y+2.16,.2,2.2,.5,.3,0x8f2a22)
  a.sign(plates,x,y+2.41,.37,2.1,.42,'ПРОДУКТЫ','#8f2a22','#f3dfa6')
  a.box(x,3,.12,1.9,.5,.16,0x2b3478)
  a.sign(plates,x,3.25,.22,1.8,.42,'ПРОДУКТЫ','#2b3478','#dfe3f2')
}

function roof(b:Batch,f:Feature,h:number,near:boolean){
  // Два пологих ската, конёк между серединами торцов.
  const p=f.p,n=[0,1,2,3].map(i=>[p[2*i],p[2*i+1]])
  const d=Math.hypot(n[0][0]-n[1][0],n[0][1]-n[1][1])<20?0:1
  const [q,r,s,t]=[0,1,2,3].map(i=>n[(i+d)%4])
  const mid=(k:number[],l:number[]):P3=>[(k[0]+l[0])/2,h-.12,(k[1]+l[1])/2]
  const low=(k:number[]):P3=>[k[0],eave+.14,k[1]]
  const c=mid(q,r),e=mid(s,t)
  for(const [k,l,m,o] of [[low(r),low(s),e,c],[low(t),low(q),c,e]] as P3[][]){
    const up=(l[2]-k[2])*(m[0]-k[0])-(l[0]-k[0])*(m[2]-k[2])>0
    if(up)b.quad(k,l,m,o,cover,FELT,5,.6);else b.quad(l,k,o,m,cover,FELT,5,.6)
  }
  return near
}

export function novyeHomes(b:Batch,f:Feature,plates?:Address[]){
  const n=novyeHouse(f)
  if(!n)return false
  const h=f.height,near=!!plates
  roof(b,f,h,near)
  eachWall(b,f.p,(a,w,i)=>{
    const side=i/2
    if(w<20){
      gable(a,w,h)
      if(near&&n===1&&side===0)first(a,w,plates!)
      else if(near&&n===2&&side===3)second(a,w)
      // Дальние торцы не сняты, поэтому гладкие.
      else if(near)belts(a,w)
      return
    }
    const street=n===2&&side===0
    long(a,w,near,n===1?side===1:side===0,street)
    if(!near)return
    if(street)a.tag(plates!,w/2-.8,2.9,.05,'Профсоюзная|58 к2',.9,.3)
    if(n===1&&side===3)grocery(a,w,plates!)
  })
  if(plates)mappedDoors(b,f,plates)
  return true
}
