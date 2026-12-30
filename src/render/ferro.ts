import {HOUSE,type Feature} from '../world/tiles.ts'
import type {Ring} from '../math.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,FELT,GRAIN,METAL,OFFICE,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'

const red=0xb34a35,steel=0xb0bac1,seam=0x828d95,white=0xe3e5e1,frame=0xa9b1b5,glass=0x46515a,dark=0x33383c
// Отметки по снимку 27 января 2011 года, растянуты до высоты дома в карте.
const step=3.64,first=2.43,brick=18.4,cornice=19.2,roof=24.4,tier=25.5
const rows=[[.67,2],[4.43,2.05],[8.09,2.05],[11.94,1.9],[15.4,1.9]] as const
const floors=[[19.3,1.65],[21.55,2.65]] as const

/** Деловой центр «Ферро», Кржижановского, 14 к3. */
export const isFerro=(f:Feature)=>f.kind===HOUSE&&f.seed===4857&&f.house?.street==='улица Кржижановского'&&
  f.house.no==='14 к3'&&f.p.length===22&&f.volumes?.length===2&&f.volumes[0].p.length===12&&f.holes?.length===1

const quadrat=(a:Elevation,l:number,r:number,y:number,h:number,n=1)=>{
  a.panel((l+r)/2,y-.06,.02,r-l+.12,h+.12,frame)
  const u=(r-l)/n
  for(let i=0;i<n;i++)a.glass(l+u*(i+.5),y,.04,u-.07,h,1,1,glass,OFFICE)
}

function brickwork(a:Elevation,w:number,axes:number[],near:boolean,front:boolean,gaps:number[][]){
  if(!near){
    a.panel(0,-.1,0,w,brick+.1,tint(red,.8),WINDOWS,Math.max(1,axes.length),5,0,0,red)
    a.panel(0,brick,.05,w,cornice-brick,white)
    return
  }
  a.panel(0,-.1,0,w,brick+.1,tint(red,.86),GRAIN,w/5,4,0,0,red)
  a.panel(0,-.1,.03,w,.55,0x55524f)
  a.ledge(0,brick,.06,w+.1,cornice-brick-.16,.16,white)
  a.ledge(0,cornice-.16,.12,w+.3,.16,.4,white)
  a.ledge(0,11.65,.05,w+.05,.2,.16,white)
  a.panel(0,10.82,.03,w,.1,white)
  axes.forEach((x,k)=>rows.forEach(([y,h],i)=>{
    // На месте пятой оси первого этажа дверь банка.
    if(front&&k===4&&i===0||gaps.some(([u,r,n])=>i<n&&Math.abs(x-u)<r))return
    if(front&&i===3&&(k===1||k===2)){
      // Два белых лепных наличника четвёртого этажа.
      a.panel(x,11.85,.025,2.38,2.75,white)
      a.panel(x,11.85,.035,2.04,2.5,tint(white,.84))
      a.panel(x,11.85,.045,1.62,2.24,white)
      a.ledge(x,14.55,.1,2.6,.14,.24,white)
    }
    const d=front&&i===3?.05:.02
    a.panel(x,y-.04,d,1.24,h+.08,frame)
    a.glass(x,y+.04,d+.02,1.08,h-.08,1,1,glass,OFFICE)
    a.ledge(x,y-.1,.06,1.32,.07,.14,0xc9cdcc)
  }))
}

/** Металлический двухэтажный ярус. Первые 23 м фасада во двор сняты, дальше ритм окон условный. */
function metal(a:Elevation,w:number,axes:number[],near:boolean,front:boolean){
  const at=(s:number)=>s-w/2,l=15.56,r=18.5
  const wall=(from:number,to:number)=>{
    a.panel((from+to)/2,cornice,0,to-from,tier-cornice,steel)
    a.box((from+to)/2,roof-.1,-.18,to-from,tier-roof+.1,.34,steel)
    if(!near)return
    for(const y of [21.25,24.55])a.panel((from+to)/2,y,.012,to-from,.045,seam)
  }
  if(front){
    // Вырез с двумя открытыми ярусами: борт кровли над ним ниже.
    wall(-w/2,at(l));wall(at(r),w/2)
    const x=at((l+r)/2),u=r-l,back=-1.5
    a.panel(x,cornice,back,u,roof-cornice,tint(steel,.8))
    for(const s of [-1,1])a.at(x+s*u/2,back/2,-s*Math.PI/2).panel(0,cornice,0,-back,roof-cornice,tint(steel,.72))
    for(const [y,h] of floors)for(let i=0;i<3;i++)
      a.glass(x+(i-1)*u/3,y+.1,back+.03,u/3-.1,h-.15,1,1,glass,OFFICE)
    a.box(x,cornice-.05,back/2,u,.07,-back,seam)
    a.ledge(x,20.85,back/2,u,.45,-back,steel)
    a.ledge(x,23.9,back/2,u,.5,-back,steel)
  }else wall(-w/2,w/2)
  const rest=front?axes.filter(x=>x>at(r+1)&&x<w/2-.9):axes
  if(!near){
    for(const x of rest)a.panel(x,19.4,.03,1.5,4.7,glass,METAL)
    if(front)for(const [s,t] of [[1.7,3.2],[4.67,11.34],[12.7,14.2]])a.panel(at((s+t)/2),19.4,.03,t-s,4.7,glass,METAL)
    return
  }
  const windows=(s:number,t:number,n=1)=>{for(const [y,h] of floors)quadrat(a,s,t,y,h,n)}
  for(const x of rest){
    windows(x-.75,x+.75)
    a.panel(x+step/2,cornice,.012,.045,tier-cornice,seam)
  }
  if(!front)return
  windows(at(1.7),at(3.2))
  windows(at(4.67),at(5.49))
  windows(at(5.97),at(10),4)
  windows(at(10.56),at(11.34))
  quadrat(a,at(12.7),at(14.2),19.3,4.9)
  for(const s of [1.55,3.35,4.5,11.6,12.5,14.4])a.panel(at(s),cornice,.012,.045,tier-cornice,seam)
}

/** Верхние этажи отступают от края. Глубина отступа оценочная. */
function crown(b:Batch,p:Ring,bottom:number,top:number,near:boolean){
  eachWall(b,p,(a,w)=>{
    a.panel(0,bottom,0,w,top-bottom,steel)
    const n=Math.max(1,Math.round(w/step)),u=w/n
    const levels=Math.max(1,Math.floor((top-bottom-1.4)/3.4))
    for(let k=0;k<levels;k++){
      const y=bottom+1.2+k*3.6
      if(!near){a.panel(0,y,.03,w-1.2,2.3,glass,METAL);continue}
      for(let i=0;i<n;i++)quadrat(a,-w/2+i*u+.35,-w/2+(i+1)*u-.35,y,2.3,2)
      a.panel(0,y+2.75,.012,w,.045,seam)
    }
    a.box(0,top-.06,-.15,w,.16,.34,tint(steel,.86))
  })
  b.plane(p,top-.05,0x77787a,FELT)
}

function bank(a:Elevation,w:number,plates:Address[]){
  // Полоса с названием, вход под навесом и табличка у северного угла.
  const at=(s:number)=>s-w/2
  a.ledge(at(13),2.95,.14,22.2,1.31,.28,0xd3dadb)
  a.sign(plates,at(10.65),3.14,.3,6.06,1.05,'Банк Сосьете','','#25282c')
  a.sign(plates,at(16.15),3.14,.31,6.2,1.05,'Женераль Восток','','#25282c')
  a.panel(at(5.4),3.5,.295,.52,.52,0x25282c)
  a.panel(at(5.4),3.78,.3,.5,.24,0xc5202c)
  a.panel(at(5.4),3.73,.305,.4,.05,0xf4f2ee)
  for(const s of [5.4,21.5])a.sign(plates,at(s),3,.3,3,.45,'BSGV','','#25282c')
  a.ledge(at(17.2),2.42,.65,2.4,.42,1.3,0x9aa4aa)
  a.panel(at(17.1),.05,.02,1.7,2.3,frame)
  a.panel(at(17.1),.05,.035,1.5,2.2,dark)
  a.glass(at(17.3),.15,.05,.95,2,1,1,glass,OFFICE)
  a.panel(at(18.75),1.35,.04,.5,.75,0xe7e9e8)
  a.panel(at(18.75),1.78,.05,.24,.12,0xc5202c)
  a.tag(plates,at(.6),2.2,.05,'улица Кржижановского|14 к3',.95,.32)
}

/** Точки входов по карте: номер стены и дециметры от её конца. */
const doors=(f:Feature)=>{
  const e=f.entrances??[],p=f.p,out:number[][]=[]
  for(let k=0;k<e.length;k+=2){
    const i=e[k]*2,j=(i+p.length-2)%p.length,w=Math.hypot(p[i]-p[j],p[i+1]-p[j+1]),t=e[k+1]*.1/w
    out.push([p[j]+(p[i]-p[j])*t,p[j+1]+(p[i+1]-p[j+1])*t])
  }
  return out
}

export function ferro(b:Batch,f:Feature,plates?:Address[]){
  if(isRound(f))return round(b,f,plates)
  if(!isFerro(f))return false
  const near=!!plates,[base,wing]=f.volumes!,hole=f.holes![0],high=f.height
  b.plane(f.p,roof,0x77787a,FELT,12,0,0,f.holes)
  eachWall(b,base.p,(a,w)=>{
    // Во двор с камерой смотрит самая длинная стена, левый её край — северный угол.
    const front=w>60&&Math.sin(a.turn)<0,n=Math.max(1,Math.round((w-2*first)/step)+1)
    const axes=front?Array.from({length:18},(_,i)=>first+step*i-w/2):
      Array.from({length:n},(_,i)=>n===1?0:(w-2*first)*(i/(n-1)-.5))
    // Ворота двора занимают два этажа, входы по карте один. Окна туда не ставим.
    const local=(x:number,z:number)=>{
      const [ox,,oz]=a.pt(0,0,0),u=Math.cos(a.turn),v=Math.sin(a.turn)
      return [(x-ox)*u-(z-oz)*v,(x-ox)*v+(z-oz)*u]
    }
    const gaps=f.arcade?.openings.map(o=>[...local(o.x,o.z),o.length/2+1])
      .filter(([,d,r])=>Math.abs(d)<r).map(([u])=>[u,3.7,2])??[]
    for(const [x,z] of doors(f)){
      const [u,d]=local(x,z)
      if(Math.abs(d)<.5)gaps.push([u,2,1])
    }
    brickwork(a,w,axes,near,front,gaps)
    metal(a,w,axes,near,front)
    if(front&&plates)bank(a,w,plates)
  })
  // Стены внутреннего двора не сняты, материалы те же.
  eachWall(b,hole,(e,w)=>{
    const a=e.at(0,0,Math.PI),n=Math.max(1,Math.round(w/step))
    a.panel(0,-.1,0,w,brick+.1,tint(red,.7),WINDOWS,n,5,0,0,tint(red,.9))
    a.panel(0,brick,0,w,tier-brick,tint(steel,.8),WINDOWS,n,2,0,0,steel)
  })
  // Оси от северного угла: вдоль стены с банком и внутрь дома.
  const [nx,nz]=[base.p[10],base.p[11]],l=Math.hypot(base.p[0]-nx,base.p[1]-nz)
  const ux=(base.p[0]-nx)/l,uz=(base.p[1]-nz)/l
  const spot=(u:number,v:number)=>[nx+ux*u+uz*v,nz+uz*u-ux*v]
  const ring=(...q:number[][])=>new Float32Array(q.flatMap(([u,v])=>spot(u,v)))
  const r=l-3,back=33
  crown(b,ring([3.8,3],[r,3],[r,back],[53.4,back],[53.4,11.6],[15,11.6],[15,back],[3.8,back]),roof,high,near)
  crown(b,ring([.8,2],[3.8,2],[3.8,back],[.8,back]),roof,high-1.4,near)
  // Юго-восточное крыло выше остальных по данным карты.
  crown(b,wing.p,roof,wing.top,near)
  if(plates)mappedDoors(b,f,plates)
  return true
}

const beige=0xd9ceb6,brown=0x6f463f
/** Круглый корпус 16 к3 с того же снимка. */
export const isRound=(f:Feature)=>f.kind===HOUSE&&f.seed===56262&&f.house?.street==='улица Кржижановского'&&
  f.house.no==='16 к3'&&f.p.length===54&&f.volumes?.length===6

// Низ и высота лент остекления, отметки белых поясов под ними.
const ribbons=[[29.5,1],[25.6,1.5],[22.6,1],[18.2,1.9]] as const
const belts=[32.4,28.9,25.1,22]

function drum(a:Elevation,w:number,near:boolean){
  a.panel(0,7.5,0,w,30.4,tint(beige,.92),GRAIN,w/6,5,0,0,beige)
  a.panel(0,33.1,.03,w,2.8,glass,OFFICE,Math.max(1,Math.round(w/3)),1)
  for(const [y,h] of ribbons)a.panel(0,y,.03,w,h,glass,near?OFFICE:METAL,Math.max(1,Math.round(w/2)),1)
  const n=Math.max(1,Math.round(w/3.4)),u=w/n
  if(!near){
    a.panel(0,36,.05,w,1.9,white)
    for(const y of belts)a.panel(0,y,.05,w,.35,white)
    a.panel(0,11,.03,w,5.4,beige,WINDOWS,n,2)
    return
  }
  a.ledge(0,36,.12,w+.2,1.9,.5,white)
  for(const y of belts)a.ledge(0,y,.1,w+.15,.35,.34,white)
  for(let i=0;i<n;i++){
    const x=-w/2+u*(i+.5)
    // Белые столбики верхней галереи и короткие лопатки на поясах.
    a.box(x-u/2,32.4,.1,.36,3.7,.34,white)
    for(const y of belts)a.box(x-u/2,y-1.3,.14,.3,1.65,.3,white)
    for(const y of [11,14.7]){
      a.panel(x,y-.05,.02,1.5,1.8,frame)
      a.glass(x,y,.04,1.4,1.7,1,1,glass,OFFICE)
    }
  }
}

function round(b:Batch,f:Feature,plates?:Address[]){
  const near=!!plates,[low,stairs,,main]=f.volumes!,top=37.9
  b.plane(low.p,low.top,0x77787a,FELT)
  eachWall(b,low.p,(a,w)=>{
    a.panel(0,-.1,0,w,low.top-2,beige,WINDOWS,Math.max(1,Math.round(w/3.4)),2)
    a.panel(0,low.top-2.2,.03,w,2.25,brown)
  })
  b.plane(stairs.p,stairs.top,0x77787a,FELT)
  eachWall(b,stairs.p,(a,w)=>{
    a.panel(0,low.top,0,w,stairs.top-low.top,beige)
    for(let k=0;k<6;k++)a.panel(0,9+k*3.6,.03,w-.8,1.5,glass,near?OFFICE:METAL,Math.max(1,Math.round(w/2)),1)
  })
  eachWall(b,main.p,(a,w)=>drum(a,w,near))
  b.plane(main.p,top,0x77787a,FELT)
  // Пологий купол над стеклянной лентой. Радиус и подъём оценены по снимку.
  const cx=-3234,cz=7811,n=near?28:14
  const profile=[[16.5,top],[16.5,top+1.2],[12.6,top+3.7],[7.5,top+5.5],[0,top+6.2]]
  for(let k=1;k<profile.length;k++)for(let i=0;i<n;i++){
    const p=(j:number,[r,y]:number[]):[number,number,number]=>{
      const t=j*Math.PI*2/n
      return [cx+Math.cos(t)*r,y,cz-Math.sin(t)*r]
    }
    const [l,h]=[profile[k-1],profile[k]],c=k===1?0x7f9298:tint(0xc3cccd,1-.03*k)
    if(h[0])b.quad(p(i,l),p(i+1,l),p(i+1,h),p(i,h),c,k===1?METAL:undefined)
    else b.triangle(p(i,l),p(i+1,l),p(i,h),c)
  }
  // Коричневая надстройка слева от купола, если смотреть со двора «Ферро».
  b.box(-3240,top-.1,7798.7,9.5,4.9,5,brown,1.79,0x77787a)
  if(plates)mappedDoors(b,f,plates)
  return true
}
