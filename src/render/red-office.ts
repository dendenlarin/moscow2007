import {gridKey} from '../math.ts'
import {CELL} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {isRedOffice,redHeight} from '../world/red-office.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,FELT,GLASS,OFFICE,tint,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

const red=0xc3261d,seam=0x8a1c17,joint=0xd2453a,reveal=0xe8391f,frame=0xeeeeea,grey=0x8d8f8e,dark=0x5d6164,steel=0xa3a8a8
/** Проём: от левого края X, низ Y, ширина, высота. */
type Hole=[x:number,y:number,w:number,h:number]
const course=.96

// Большие окна четырёх этажей стоят одной сеткой, шаг 5,93 м.
const storeys=[[5.05,2.9],[10.05,2.8],[14.5,2.8],[19.4,2.8]]
const stairs=[.7,3,5.3,7.6,10,12.4,14.9,17.2,20.35]
const small=[[7.05,1.65],[10.6,1.7],[14,1.7],[17.5,1.7],[21.1,1.15]]

/** Стена с настоящими проёмами. Полосы режутся по верху и низу окон. */
function pierced(a:Elevation,w:number,top:number,holes:Hole[],near:boolean){
  const l=-w/2,r=w/2
  if(!near){
    a.panel(0,-.6,0,w,top+.6,red)
    for(const [x,y,u,h] of holes)a.panel(x+u/2,y,.03,u,h,0xaebcc4,GLASS,.5,.25)
    return
  }
  const cuts=[...new Set([-.6,top,...holes.flatMap(([,y,,h])=>[y,y+h])].map(y=>+y.toFixed(3)))].sort((p,q)=>p-q)
  for(let i=1;i<cuts.length;i++){
    const y=cuts[i-1],h=cuts[i]-y,mid=y+h/2
    let x=l
    const span=(to:number)=>{
      if(to-x<.01)return
      a.panel((x+to)/2,y,0,to-x,h,red)
    }
    for(const q of holes.filter(q=>q[1]<mid&&q[1]+q[3]>mid).sort((p,q)=>p[0]-q[0])){
      span(q[0]);x=q[0]+q[2]
    }
    span(r)
  }
  // Кассеты: тёмная горизонтальная щель и едва заметный вертикальный стык.
  for(let y=top-course;y>.3;y-=course){
    let x=l
    const line=(to:number)=>to-x>.05&&a.panel((x+to)/2,y,.012,to-x,.028,seam)
    for(const q of holes.filter(q=>q[1]<y+.02&&q[1]+q[3]>y).sort((p,q)=>p[0]-q[0])){line(q[0]);x=q[0]+q[2]}
    line(r)
    // Вертикальные стыки идут через полторы кассеты вразбежку с окнами.
    for(let x=l+1.55;x<r-.3;x+=1.55)if(!holes.some(q=>q[0]-.05<x&&q[0]+q[2]+.05>x&&q[1]<y+course&&q[1]+q[3]>y))
      a.panel(x,y+.028,.01,.016,course-.028,joint)
  }
  // Цоколь закрывает общий фундамент, облицовка доходит до тротуара.
  let x=l
  const foot=(to:number)=>{if(to-x>.02)a.panel((x+to)/2,-.6,.03,to-x,1.02,red);x=to}
  foot(r)
}

function pane(a:Elevation,[x,y,w,h]:Hole){
  const d=-.34,m=x+w/2,b=a.b,wide=w>1.2
  const quad=(p:number[],q:number[],r:number[],s:number[],c:Paint)=>
    b.quad(a.pt(p[0],p[1],p[2]),a.pt(q[0],q[1],q[2]),a.pt(r[0],r[1],r[2]),a.pt(s[0],s[1],s[2]),c)
  quad([x,y,0],[x,y,d],[x,y+h,d],[x,y+h,0],reveal)
  quad([x+w,y,d],[x+w,y,0],[x+w,y+h,0],[x+w,y+h,d],reveal)
  quad([x,y+h,d],[x+w,y+h,d],[x+w,y+h,0],[x,y+h,0],tint(reveal,.55))
  quad([x,y,0],[x+w,y,0],[x+w,y,d],[x,y,d],frame)
  a.panel(m,y,d,w,h,frame)
  // Импост на двух третях высоты, у широких окон ещё и средняя стойка.
  const bar=y+h*(wide?.56:.64),e=.1
  const cols=wide?2:1,cw=(w-e*(cols+1))/cols
  // Берём четверть офисной текстуры, чтобы её собственные рамы не дробили окно.
  const light=(c:number,v:number,u:number,t:number)=>
    a.panel(c,v,d+.02,u,t,0x59646b,OFFICE,.45,.45,Math.round(a.x+c*7),Math.round(a.z+v*3))
  for(let i=0;i<cols;i++){
    const c=x+e+cw/2+i*(cw+e)
    light(c,y+e,cw,bar-y-e*1.5)
    light(c,bar+e*.5,cw,y+h-bar-e*1.5)
  }
}

/** Круглое окно в сером металлическом барабане, выступает на 45 см. */
function porthole(a:Elevation,x:number,y:number,near:boolean){
  const n=near?20:10,p=(i:number,r:number,d:number)=>{
    const t=Math.PI*2*i/n
    return a.pt(x+Math.cos(t)*r,y+Math.sin(t)*r,d)
  }
  const tube=(r:number,d:number,e:number,c:number,inner=false)=>{
    for(let i=0;i<n;i++)inner
      ?a.b.quad(p(i,r,d),p(i+1,r,d),p(i+1,r,e),p(i,r,e),c)
      :a.b.quad(p(i+1,r,d),p(i,r,d),p(i,r,e),p(i+1,r,e),c)
  }
  const ring=(r:number,s:number,d:number,c:number)=>{
    for(let i=0;i<n;i++)a.b.quad(p(i,r,d),p(i,s,d),p(i+1,s,d),p(i+1,r,d),c)
  }
  tube(.95,0,.45,steel);ring(.66,.95,.45,grey)
  if(near){tube(.66,.45,.56,steel);ring(.52,.66,.56,grey);tube(.52,.05,.56,dark,true)}
  a.disk(x,y,near?.05:.47,.53,0x2c3338,.53,n)
  if(near)a.panel(x,y-.5,.07,.05,1,frame)
}

function lamp(a:Elevation,x:number,y:number){
  a.box(x,y,.1,.17,.3,.18,0xe4e3dc)
}

// Остеклённый тамбур кафе. Прозрачный свод на серых дугах.
function cafe(a:Elevation,x:number,plates:Address[]){
  const half=3.1,rise=1.5,eave=2.7,out=1.5,n=12
  const p=(i:number,d:number,k=0)=>{
    const t=Math.PI*i/n
    return a.pt(x-Math.cos(t)*(half+k),eave+Math.sin(t)*(rise+k),d)
  }
  for(let i=0;i<n;i++){
    a.b.quad(p(i,out),p(i+1,out),p(i+1,0),p(i,0),0x776d5f)
    a.b.quad(p(i,out,.06),p(i+1,out,.06),p(i+1,0,.06),p(i,0,.06),0x776d5f)
    a.b.quad(p(i,out,-.16),p(i+1,out,-.16),p(i+1,out,.1),p(i,out,.1),steel)
    a.b.triangle(a.pt(x,eave,out-.05),p(i+1,out-.05),p(i,out-.05),0xa32018)
    for(const d of [.05,out/2,out])a.b.beam(p(i,d,.08),p(i+1,d,.08),.07,steel)
  }
  for(const s of [-1,1]){
    const side=a.at(x+s*half,out/2,s*Math.PI/2)
    side.panel(0,0,0,out,eave,steel)
    for(const q of [-1,1])side.glass(q*out*.24,.35,.02,out*.42,eave-.75,1,1,0x4a4640,OFFICE)
  }
  a.panel(x,0,out,half*2,eave,steel)
  for(const q of [-1,1])a.glass(x+q*2.05,.35,out+.02,1.75,eave-.7,1,1,0x4a4640,OFFICE)
  a.panel(x,.06,out+.02,2.1,eave-.35,frame)
  for(const q of [-1,1])a.glass(x+q*.5,.2,out+.04,.82,eave-.62,1,1,0x3b3833,OFFICE)
  // Из названия на снимке читается только «КАФЕ».
  a.sign(plates,x,eave+.12,out+.03,1.9,.54,'КАФЕ','#8c1c15','#f6d233')
  a.box(x,-.3,out*.5+.3,half*2,.36,out+.6,0x8c8a85)
}

// Решётчатая вышка связи на надстройке, снимок обрезан над площадкой.
function pylon(a:Elevation,y:number,near:boolean){
  const foot=2.6,waist=.83,neck=31.1,deck=34.9,top=37.5,c=steel
  const corner=(i:number,r:number,h:number):[number,number,number]=>
    [(i===0||i===3?-1:1)*r,h,(i<2?-1:1)*r]
  const levels=near?[neck,32.4,33.65,deck,top]:[neck,deck,top]
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    a.beam(...corner(i,foot,y),...corner(i,waist,neck),.16,c)
    a.beam(...corner(i,waist,neck),...corner(i,waist,top),.13,c)
    a.beam(...corner(i,foot*.62+waist*.38,y+(neck-y)*.38),...corner(j,foot*.62+waist*.38,y+(neck-y)*.38),.09,c)
    a.beam(...corner(i,foot,y),...corner(j,waist,neck),.08,c)
    for(let k=0;k<levels.length;k++){
      a.beam(...corner(i,waist,levels[k]),...corner(j,waist,levels[k]),.08,c)
      if(!k)continue
      a.beam(...corner(i,waist,levels[k-1]),...corner(j,waist,levels[k]),.07,c)
      if(near)a.beam(...corner(j,waist,levels[k-1]),...corner(i,waist,levels[k]),.07,c)
    }
    // Секторные антенны на стойках по углам.
    const [u,,v]=corner(i,waist+.12,0)
    a.beam(u,top-.4,v,u,top+1.9,v,.07,dark)
    if(i<3)a.box(u*1.35,top+.2,v*1.35,.26,1.5,.18,0xf1f1ec)
  }
  a.box(0,deck,0,waist*2,.06,waist*2,dark)
  if(near)for(let h=y+.4;h<deck;h+=.4)a.beam(-.2,h,.3,.2,h,.3,.03,c)
  for(const s of [-1,1])a.beam(s*.2,y,.3,s*.2,deck,.3,.05,c)
}

function penthouse(a:Elevation,x:number,d:number,w:number,depth:number,h:number){
  a.box(x,redHeight-.5,d,w,h-redHeight+.5,depth,red,0x77736d)
  a.box(x,h,d,w+.16,.12,depth+.16,dark)
}

// 13 с1. Красные кассеты, окна в глубоких откосах, пять высоких этажей.
export function redOffice(b:Batch,f:Feature,plates?:Address[]){
  if(!isRedOffice(f))return false
  const near=!!plates,h=redHeight
  b.plane(f.p,h-.5,0x6f6d69,FELT)
  eachWall(b,f.p,(a,w)=>{
    const holes:Hole[]=[],long=w>50
    // Улица к западу от корпуса, торец с окнами смотрит на юг.
    const street=long&&Math.sin(a.turn)<0,south=!long&&Math.cos(a.turn)>0
    if(long){
      // v отсчитан от южного угла. На улице он справа, со двора слева.
      const at=(v:number,u:number)=>street?w/2-v-u:v-w/2
      for(let i=0;i<12;i++){
        const v=14.09+i*5.93
        for(const [y,q] of storeys)holes.push([at(v,3.83),y,3.83,q])
        if(!street||i!==3)holes.push([at(v,3.83),.45,3.83,1.95])
      }
      if(street){
        for(const v of [9,84.9])for(const y of stairs)holes.push([at(v,1.95),y,1.95,1.9])
        for(const v of [5.55,88.9])for(const [y,q] of [[.9,1.5],[7.1,1.8],[14.3,1.8],[20.9,1.3]])holes.push([at(v,1),y,1,q])
        for(const v of [6.1,89.2])for(const y of [5.15,11.85,18.8])porthole(a,w/2-v,y,near)
      }
    }else if(south)for(let i=0;i<7;i++)for(const [y,q] of small)holes.push([1.5+i*2.39-w/2,y,.9,q])
    pierced(a,w,h,holes,near)
    // Над углами парапет на полметра выше.
    for(const [x,u,top] of long?[[0,w-2.4,h],[-w/2+.6,1.2,h+.5],[w/2-.6,1.2,h+.5]]:[[0,w,h+.5]]){
      a.box(x,h-.5,-.16,u,top-h+.5,.3,red,0xb5302a)
      if(near)a.box(x,top,-.14,u,.05,.42,0xb23a34)
    }
    if(!near)return
    for(const q of holes)pane(a,q)
    if(street){
      for(const y of [6.75,16.1]){
        for(let i=0;i<13;i++)lamp(a,w/2-(13.05+i*5.93-(i?0:.4)),y)
        for(const v of [3.2,7.9,88,91.2])lamp(a,w/2-v,y)
      }
      cafe(a,w/2-33.8,plates!)
      a.tag(plates!,w/2-91.3,5.2,.03,'Большая Черёмушкинская|13 с1',1.7,.32)
    }else if(south)for(const y of [6.75,15.8])for(const u of [3.15,5.55,12.7,15.1])lamp(a,u-w/2,y)
  })
  // Надстройки и вышка. Оси торца: X на восток, глубина на север.
  eachWall(b,f.p,(a,w)=>{
    if(w>50||Math.cos(a.turn)<=0)return
    penthouse(a,7.1-w/2,-10.2,7.8,7.4,27.9)
    penthouse(a,7.1-w/2,-77.4,7.8,5.4,26.6)
    pylon(a.at(5.9-w/2,-9.7),28,near)
  })
  return true
}

// Южный угол и направления: вдоль торца на восток, вдоль улицы на север.
const corner=[-1639.7,7114.1],east=[.8524,.5229],north=[.5229,-.8524]
const cells=new Set<number>()
for(let u=-30;u<=22;u+=6)for(let v=-28;v<=100;v+=6)
  cells.add(gridKey(Math.floor((corner[0]+east[0]*u+north[0]*v)/CELL),Math.floor((corner[1]+east[1]*u+north[1]*v)/CELL)))

/** На снимке 23 февраля 2009 года перед уличной стеной и у южного угла
 * нет деревьев. Убираем расставленные игрой, остальной двор не трогаем. */
export function redOfficeTrees(key:number,decor:Decor){
  if(!cells.has(key))return
  decor.plants=decor.plants.filter(p=>{
    const x=p.x-corner[0],z=p.z-corner[1],u=x*east[0]+z*east[1],v=x*north[0]+z*north[1]
    // Сектор снимка: от точки съёмки до северного и юго-восточного углов.
    const a=u+27.5,b=v+26.1,open=a*120-b*27.5<=0||a*26.1-b*46.6>=0
    return !(u>-14&&u<1&&v>-14&&v<95||u>-1&&u<20&&v>-14&&v<1||!open&&u<1+Math.max(0,-v)*2&&v<95)
  })
}
