import {area,type Ring} from '../math.ts'
import {isZelinsky} from '../world/leninsky-47.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {GRAIN,MASONRY,METAL,OFFICE,WINDOWS,tint,type Batch,type P3,type Paint} from './batch.ts'
import type {Address} from './plates.ts'

/** Институт органической химии. Размеры сняты со снимка 29 августа 2009 года.
 * Масштаб задаёт контур карты: 26,5 м между краями карниза портика.
 * X от оси портика, высоты от отметки дома, это порог главного входа. */
const yellow=0xd2b26c,pink=0xcfa391,white=0xe9eae8,cream=0xe6d6ae,granite=0x6b5552,
  pale=0x8d716a,frame=0xe8e8e4,pane=0x59636c,dark=0x24272a,roof=0xa9afb1,wood=0x8a5a35,iron=0x25282b
// Верх гранита, низ антаблемента, модульоны, карниз и конёк фронтона.
const plinth=5.3,capital=18.65,frieze=19.7,cornice=20.65,ridge=27.25,rake=1.15
const over=.8,half=13.26,bay=3.83
const columns=[-11.25,-6.9,-2.55,2.55,6.9,11.25],bays=[-9.1,-4.7,0,4.7,9.1]
/** Плоскости портика: ось колонн, жёлтая стена за ними. */
const axis=-1.55,rear=-5
// Стены карты между узлами e и e+1. Портик 8, по сторонам пониженные 6 и 10.
const portico=8,right=6,left=10,street=new Set([4,6,8,10,12])

/** Сдвиг контура наружу. Углы соединены на ус. */
function outset(p:Ring,by:number){
  const n=p.length,k=area(p)>0?by:-by,out:number[]=[]
  for(let i=0;i<n;i+=2){
    const h=(i+n-2)%n,j=(i+2)%n
    const ax=p[i]-p[h],az=p[i+1]-p[h+1],bx=p[j]-p[i],bz=p[j+1]-p[i+1]
    const a=Math.hypot(ax,az),b=Math.hypot(bx,bz)
    const nx=az/a+bz/b,nz=-ax/a-bx/b,s=2*k/(nx*nx+nz*nz)
    out.push(p[i]+nx*s,p[i+1]+nz*s)
  }
  return out
}
/** На карте у портика отмечен край карниза, стена антаблемента отступает. */
function bodyRing(a:Elevation,p:Ring){
  const ring=[...p],put=(k:number,x:number,d:number)=>{
    const [u,,v]=a.pt(x,0,d)
    ring[k*2]=u;ring[k*2+1]=v
  }
  const depth=(k:number)=>(p[k*2]-a.x)*Math.sin(a.turn)+(p[k*2+1]-a.z)*Math.cos(a.turn)
  put(7,half-over,depth(7));put(8,half-over,-over)
  put(9,over-half,-over);put(10,over-half,depth(10))
  return ring
}

/** Белый переплёт: стойки и поперечины. */
function sash(a:Elevation,x:number,y:number,w:number,h:number,cols:number,bars=[.27,.76]){
  a.panel(x,y-.05,.04,w+.1,h+.1,frame)
  a.glass(x,y+.04,.055,w-.08,h-.08,1,1,pane,OFFICE)
  for(let i=1;i<cols;i++)a.panel(x+w*(i/cols-.5),y,.07,.08,h,frame)
  for(const t of bars)a.panel(x,y+h*t-.035,.07,w,.07,frame)
}
/** Окно стены, которой нет на снимке: рама и стекло без деталей. */
function plain(a:Elevation,x:number,y:number,h:number){
  a.panel(x,y-.06,.04,1.72,h+.12,frame)
  a.glass(x,y+.02,.055,1.6,h-.04,2,2,pane)
}
const rows=[[6.35,2.35],[10.45,3],[15.3,2.3]]
const keystone=(a:Elevation,x:number)=>
  a.b.quad(a.pt(x-.17,13.5,.08),a.pt(x+.17,13.5,.08),a.pt(x+.27,14.2,.08),a.pt(x-.27,14.2,.08),white)

function wing(a:Elevation,x:number,n:number){
  for(const [y,h] of rows){
    sash(a,x,y,n?1.7:1.4,h,n?3:2)
    a.ledge(x,y-.2,.08,2,.13,.2,white)
  }
  // Прямые сандрики через окно, над остальными замковый камень.
  if(n%2===0)return keystone(a,x)
  a.ledge(x,14.35,.2,2.75,.22,.42,white)
  for(const s of [-1,1])a.panel(x+s*1.15,13.4,.1,.26,.95,white)
}

/** Модульоны фриза и тёмные продухи чердака между ними. */
function brackets(a:Elevation,x:number,w:number){
  const n=Math.round(w/1.07),b=a.b,y=frieze+.05
  for(let i=0;i<n;i++){
    const u=x+w*((i+.5)/n-.5),l=u-.19,r=u+.19
    b.quad(a.pt(l,y,.12),a.pt(r,y,.12),a.pt(r,cornice,.62),a.pt(l,cornice,.62),white)
    b.quad(a.pt(l,y,0),a.pt(l,y,.12),a.pt(l,cornice,.62),a.pt(l,cornice,0),tint(white,.86))
    b.quad(a.pt(r,y,.12),a.pt(r,y,0),a.pt(r,cornice,0),a.pt(r,cornice,.62),tint(white,.8))
    if(i&&(i%5===0||i%5===3))a.panel(u-w/n/2,frieze+.28,.02,.42,.45,dark)
  }
}

/** Коринфская колонна: база, ствол, два яруса листьев, завитки. */
function column(a:Elevation,x:number,near:boolean){
  const n=near?9:4,from=-.1*Math.PI,span=1.2*Math.PI
  const ring=(y0:number,y1:number,r0:number,r1:number,c:Paint)=>{
    const p=(i:number,y:number,r:number)=>{
      const t=from+span*i/n
      return a.pt(x+Math.cos(t)*r,y,axis+Math.sin(t)*r)
    }
    for(let i=0;i<n;i++)a.b.quad(p(i+1,y0,r0),p(i,y0,r0),p(i,y1,r1),p(i+1,y1,r1),c)
  }
  if(!near){
    ring(plinth,17,.75,.62,white)
    ring(17,capital,.66,.98,tint(white,.85))
    return
  }
  a.box(x,plinth,axis,1.95,.28,1.9,white)
  ring(plinth+.28,plinth+.75,.94,.74,white)
  ring(plinth+.75,16.9,.73,.61,white)
  ring(16.9,17.05,.7,.7,tint(white,.8))
  ring(17.05,17.7,.62,.86,tint(white,.9))
  ring(17.7,18.35,.68,.98,tint(white,.84))
  a.ledge(x,18.38,axis,2,.27,1.9,white)
  for(const s of [-1,1])a.disk(x+s*.78,18.12,axis+.9,.27,white,.27,7)
}

function balcony(a:Elevation,x:number){
  a.ledge(x,9.1,.5,2.75,.3,1.1,white)
  a.box(x,10.2,.9,2.5,.13,.24,white)
  for(let i=0;i<8;i++)a.panel(x-.84+i*.24,9.4,.9,.12,.8,white)
  for(const s of [-1,1]){
    a.box(x+s*1.12,9.4,.9,.3,.82,.26,white)
    a.panel(x+s*1.05,8.1,.25,.26,1,tint(white,.9))
  }
}

function colonnade(a:Elevation,near:boolean){
  const wide=half*2-2.1,b=a.b,tall=capital-plinth,e=a.at(0,rear)
  e.panel(0,plinth,0,wide,tall,tint(yellow,.9),near?MASONRY:GRAIN,wide/1.3,tall/.66,0,0,yellow)
  // Потолок между стеной и антаблементом.
  b.quad(a.pt(over-half,capital,-6.3),a.pt(half-over,capital,-6.3),a.pt(half-over,capital,-over),a.pt(over-half,capital,-over),tint(white,.72))
  // Терраса над цоколем.
  b.quad(a.pt(-half,plinth,0),a.pt(half,plinth,0),a.pt(half,plinth,-6.3),a.pt(-half,plinth,-6.3),0x8b857d)
  for(const x of columns){
    column(a,x,near)
    if(near){
      e.box(x,plinth,.15,1.15,11.7,.3,white)
      e.box(x,17,.2,1.35,1.65,.45,tint(white,.88))
    }else e.panel(x,plinth,.05,1.15,tall,white)
  }
  for(const x of bays){
    if(!near){
      for(const [y,h] of rows)e.panel(x,y,.04,1.6,h,0x8b959b)
      continue
    }
    sash(e,x,6.35,1.6,2.3,2,[.68])
    sash(e,x,10.45,1.6,3,2,[.24,.72])
    sash(e,x,15.3,1.6,2.35,2)
    e.ledge(x,15.1,.08,1.95,.13,.2,white)
    // Треугольный сандрик на кронштейнах и замковый камень.
    e.ledge(x,14.3,.2,2.85,.17,.4,white)
    for(const s of [-1,1]){
      e.panel(x+s*.98,6.2,.05,.24,2.9,tint(white,.95))
      e.panel(x+s*1.1,13.45,.12,.25,.9,white)
      e.beam(x+s*1.42,14.5,.2,x,15.15,.2,.2,white)
    }
    keystone(e,x)
    balcony(e,x)
  }
  if(near)for(let i=1;i<columns.length;i++){
    // Кремовый парапет между колоннами.
    const w=columns[i]-columns[i-1]-1.95,x=(columns[i]+columns[i-1])/2
    a.box(x,plinth,axis,w,.62,.4,cream)
    a.box(x,plinth+.62,axis,w+.1,.13,.55,white)
  }
}

/** Герб в венке, знамёна по сторонам и год римскими цифрами. */
function emblem(a:Elevation){
  const d=.05,b=a.b,p=(x:number,y:number)=>a.pt(x,y,d)
  const top=(x:number)=>22.62+1.05*Math.max(0,1-Math.abs(x)/2.95)**1.15
  for(let i=-6;i<6;i++){
    const l=i*.48,r=l+.48
    b.quad(p(l,22.5),p(r,22.5),p(r,top(r)),p(l,top(l)),tint(white,i%2?.82:.98))
  }
  a.disk(0,23.23,d+.05,.72,white,.8,12)
  a.disk(0,23.26,d+.08,.5,tint(white,.78),.57,12)
  a.disk(0,23.2,d+.1,.27,white,.3,8)
  const y=21.88,t=22.33
  const stroke=(u:number,v:number,w=.09)=>b.quad(p(u-w/2,y),p(u+w/2,y),p(v+w/2,t),p(v-w/2,t),white)
  for(const x of [-1.16,-.08]){
    stroke(x-.2,x-.18);stroke(x+.2,x+.18);stroke(x,x-.17);stroke(x,x+.17)
  }
  stroke(-.76,-.76)
  for(const k of [y,t-.08])a.panel(-.61,k,d,.26,.08,white)
  stroke(.36,.36);a.panel(.5,y,d,.26,.08,white)
  stroke(.82,.82);stroke(1.22,1.05);stroke(1.22,1.39)
}

function gable(a:Elevation,h:number,near:boolean){
  const b=a.b,slope=(ridge-h)/half,foot=half-rake/slope,low=ridge-rake
  b.triangle(a.pt(-foot,h,-over),a.pt(foot,h,-over),a.pt(0,low,-over),yellow,GRAIN,6,2)
  // Скаты фронтона уходят за корпус, глубина условная.
  const back=-13,hip=-19
  for(const s of [-1,1]){
    const face=(p:P3[],c:Paint,tile?:number)=>{
      const [k,l,m,n]=s>0?p:[p[1],p[0],p[3],p[2]]
      b.quad(k,l,m,n,c,tile,3,4)
    }
    face([a.pt(s*foot,h,0),a.pt(s*half,h,0),a.pt(0,ridge,0),a.pt(0,low,0)],white)
    face([a.pt(s*foot,h,-over),a.pt(s*foot,h,0),a.pt(0,low,0),a.pt(0,low,-over)],tint(white,.62))
    face([a.pt(s*half,h,0),a.pt(s*half,h,hip),a.pt(0,ridge,back),a.pt(0,ridge,0)],roof,METAL)
    if(!near)continue
    // Ограждение по краю кровли и модульоны под скатом.
    a.beam(s*half,h+.62,-.3,0,ridge+.62,-.3,.05,iron)
    for(let i=1;i<8;i++)a.panel(s*half*i/8,h+half*(1-i/8)*slope,-.3,.05,.62,iron)
    for(let i=1;i<10;i++)a.panel(s*i*1.08,low-i*1.08*slope-.45,-over+.4,.36,.6,white)
  }
  b.triangle(a.pt(half,h,hip),a.pt(-half,h,hip),a.pt(0,ridge,back),roof,METAL,8,3)
  if(near)emblem(a.at(0,-over))
}

function entry(a:Elevation){
  for(const s of [-1,1])a.box(s*1.5,-.05,.15,.8,4.5,.36,pale)
  a.box(0,4.15,.15,2.2,.4,.36,pale)
  a.ledge(0,4.55,.3,4.1,.45,.7,pale)
  a.panel(0,-.05,.04,2.25,4.2,wood)
  a.panel(0,-.05,.055,.05,4.2,tint(wood,.5))
  for(const s of [-1,1])for(const [y,h] of [[.2,.55],[.95,1.7],[3.05,.85]])a.panel(s*.53,y,.06,.72,h,tint(wood,.82))
  // Лестница к двери, широкий нижний марш.
  for(let i=0;i<4;i++)a.box(0,-1.1,1+i*.19,i<2?7.4:11.4,1.05-i*.17,2+i*.38,tint(0x77736f,1-i*.04))
}

/** Главный корпус. near рисует детали, дальняя модель оставляет силуэт. */
export function zelinsky(b:Batch,f:Feature,plates?:Address[]){
  if(!isZelinsky(f))return false
  const h=f.height,near=!!plates,n=f.p.length/2,walls:[Elevation,number,number][]=[]
  eachWall(b,f.p,(a,w,i)=>walls.push([a,w,(i/2+n-1)%n]))
  const p=walls.find(w=>w[2]===portico)![0]
  const body=bodyRing(p,f.p),outer=outset(body,over),inner=outset(body,-3)
  // Общий антаблемент, карниз с нижней гранью и пологий скат кровли.
  b.walls(body,capital,cornice-capital,white)
  b.walls(outer,cornice,h-cornice,white)
  for(let i=0,j=outer.length-2;i<outer.length;j=i,i+=2){
    const at=(r:Ring,k:number,y:number):P3=>[r[k],y,r[k+1]]
    const [l,r]=area(f.p)>0?[i,j]:[j,i]
    b.quad(at(body,l,cornice),at(body,r,cornice),at(outer,r,cornice),at(outer,l,cornice),tint(white,.62))
    b.quad(at(outer,l,h),at(outer,r,h),at(inner,r,h+1.7),at(inner,l,h+1.7),roof,METAL,4,.5)
  }
  b.plane(inner,h+1.7,roof,METAL,10)
  for(const [a,w,e] of walls){
    a.panel(0,-1.7,.03,w,plinth+1.7,tint(granite,.85),MASONRY,w/1.7,7/.95,0,0,granite)
    if(e>=7&&e<=9)continue
    // Розовая стена заходит за край портика.
    const s=e===right?-1:e===left?1:0,add=s?1.15:0,wide=w+add,x=s*add/2,tall=capital-plinth
    a.panel(x,plinth,0,wide,tall,tint(pink,.92),near&&street.has(e)?MASONRY:GRAIN,wide/1.3,tall/.66,0,0,pink)
    const k=Math.round(w/bay)
    if(!near){
      if(k>1)for(const [y,t] of rows)a.panel(0,y-.4,.03,w-1,t+.8,pink,WINDOWS,k,1)
      continue
    }
    a.panel(x,plinth,.05,wide,.28,white)
    if(s)for(let j=0;j<6;j++){
      const u=s*(w/2+half-13.2-j*bay)
      wing(a,u,j)
      if(j)sash(a,u,2.45,1.7,1.55,2,[.7])
    }else if(w>3)for(let j=0;j<k;j++){
      const u=w*((j+.5)/k-.5)
      for(const [y,t] of rows)plain(a,u,y,t)
      plain(a,u,2.45,1.5)
    }
    if(street.has(e))brackets(a,x,wide)
  }
  colonnade(p,near)
  gable(p,h,near)
  if(!near)return true
  brackets(p.at(0,-over),0,(half-over)*2)
  for(const x of [-9.2,-4.75,4.75,9.2])sash(p,x,2.45,1.9,1.55,2,[.7])
  entry(p)
  return true
}
