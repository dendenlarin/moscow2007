import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {BARE,Batch,FELT,GRAIN,LOGGIA,PANE,WINDOWS,tint,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'

// «Вектор-Хаус», Ивана Бабушкина, 10. Облик по снимку 24 апреля 2009 года.
// Точка съёмки (-3578,5; 7058) восстановлена по углам этого дома и 12 к1,
// с неё сняты размеры в плоскости каждой стены. Видны южный торец, белая
// южная стена и бок северного крыла. Остальные стены условные.
type Spot=[x:number,z:number]
const ring:Spot[]=[[-3639.4,6973.4],[-3647,6986.4],[-3617.9,6989.1],[-3614.1,7000.4],[-3599.5,6994.5],
  [-3607.9,6971.2],[-3609.2,6967.5],[-3601.1,6953],[-3616.8,6944.4],[-3627.6,6965.4]]

export const isVector=(f:Feature)=>f.seed===40299&&f.house?.street==='улица Ивана Бабушкина'&&
  f.house.no==='10'&&f.house.levels===29&&Math.abs(f.height-86.7)<.05&&f.p.length===20&&
  ring.every(([x,z],i)=>Math.abs(f.p[i*2]-x)<.06&&Math.abs(f.p[i*2+1]-z)<.06)

const white=0xf1f2f0,cap=0xe3e7ea,slope=0xbfc7d1,beige=0xb99a79,orange=0xe39a62,concrete=0x7d7872
const glass=0x46505f,spandrel=0x8a8c9e,bare=0xf3f4f3,film=0xc9dde6,roof=0x74716b
const storey=2.98
/** Высоты частей: ядро и западное крыло, южное, западный край, северное. */
export const levels={core:86.7,south:57.6,west:70.5,north:66.3}
// Технический этаж с белым поясом делит дом на две части.
const belt=46.2
const sill=(k:number)=>k<15?7.25+storey*(k-2):48.7+storey*(k-16)

const between=([x,z]:Spot,[u,v]:Spot,t:number):Spot=>{
  const l=Math.hypot(u-x,v-z)
  return [x+(u-x)*t/l,z+(v-z)*t/l]
}
/** Стена слева направо, если смотреть снаружи. */
const wall=(b:Batch,p:Spot,q:Spot):[Elevation,number]=>[
  new Elevation(b,(p[0]+q[0])/2,(p[1]+q[1])/2,Math.atan2(p[1]-q[1],q[0]-p[0])),Math.hypot(q[0]-p[0],q[1]-p[1])]

const [v0,v1,v2,v3,v4,v5,v6,v7,v8,v9]=ring
const west=between(v1,v2,11.2),inner=between(v1,v2,40.75),side=between(v4,v5,6.7),back:Spot=[-3634.2,6969.87]
const core:Spot[]=[west,inner,side,v5,v6,v9,back]

/** Плиты облицовки 1,2 на 0,6 м, швы считаются в материале. */
const clad=(a:Elevation,x:number,y:number,d:number,w:number,h:number,c:Paint)=>
  a.panel(x,y,d,w,h,c,BARE,w/1.2,h/.596)

function belts(a:Elevation,x:number,w:number,near:boolean,d=0){
  a.panel(x,belt,d+.03,w,1.6,cap)
  if(near)a.ledge(x,belt+1.6,d+.3,w+.5,.28,.7,cap)
  else a.panel(x,belt+1.6,d+.05,w,.28,slope)
}
/** Венец крыльев: три уступа, каждый следующий выносится дальше. */
function crown(a:Elevation,x:number,w:number,y:number,near:boolean){
  if(!near)return a.panel(x,y,.25,w,4.2,cap)
  a.ledge(x,y,.2,w+.5,.3,.6,cap)
  a.panel(x,y+.3,.06,w,.85,white)
  for(let i=0;i<3;i++){
    const u=y+1.1+i*.95,d=.2+i*.3,e=w/2+d
    a.b.quad(a.pt(x-e,u,d),a.pt(x+e,u,d),a.pt(x+e+.25,u+.62,d+.28),a.pt(x-e-.25,u+.62,d+.28),slope)
    a.ledge(x,u+.62,d/2+.2,w+2*d+.7,.33,d+.5,cap)
  }
}

function light(a:Elevation,x:number,y:number,d:number,w:number,n:number){
  a.panel(x,y-.05,d+.02,w,1.55,0xf6f7f6)
  const u=(w-.1*(n+1))/n
  for(let i=0;i<n;i++)a.glass(x-w/2+.1+u/2+i*(u+.1),y+.05,d+.035,u,1.35,1,1,glass,PANE)
}

/** Стопка лоджий: белые пояса, глухой низ, стекло и сквозные стойки. */
function loggias(a:Elevation,w:number,from:number,to:number,n:number,near:boolean){
  const low=sill(from)-1.3,high=sill(to)+2.15,count=to-from+1
  a.panel(0,low,0,w,high-low,white)
  if(!near){
    for(const [k,m] of from<15&&to>15?[[from,14],[16,to]]:[[from,to]])
      a.panel(0,sill(k)-.88,.03,w-.5,storey*(m-k+1),0xb4bac6,LOGGIA,Math.max(1,Math.round(w/3)),m-k+1)
    return
  }
  const u=w-.55
  for(let i=0;i<count;i++){
    const k=from+i
    if(k===15)continue
    const y=sill(k)-.55,top=k===14&&to>15?belt-.15:y+2.4
    a.panel(0,y,.02,u,.95,spandrel)
    a.glass(0,y+1,.02,u,top-y-1,2,1,glass,PANE)
    for(const t of [.95,1.36])a.panel(0,y+t,.045,u,.06,white)
  }
  for(let i=0;i<=n;i++)a.panel((i/n-.5)*u,low,.05,.08,high-low,white)
}
/** Белая плита над стопкой лоджий. */
function slab(b:Batch,p:Spot[],y:number,h:number){
  const r=p.flat()
  b.walls(r,y,h,white)
  b.plane(r,y+h,cap)
  for(let i=1;i<p.length-1;i++)b.triangle([p[0][0],y,p[0][1]],[p[i][0],y,p[i][1]],[p[i+1][0],y,p[i+1][1]],concrete)
}

/** Условная стена: материал крыла и ровная сетка окон без балконов. */
function plain(a:Elevation,w:number,h:number,c:Paint){
  clad(a,0,-.6,0,w,h+.6,c)
  const n=Math.max(1,Math.round(w/3.1)),u=w-.8
  const rows=(k:number,m:number)=>m>0&&a.panel(0,sill(k)-.88,.02,u,storey*m,c,WINDOWS,n,m)
  rows(3,12)
  rows(16,Math.floor((h-1.2-sill(16)+.88)/storey))
  belts(a,0,w,false)
}

// Отвалившаяся плитка: столбцы от лоджий влево, ряд от земли, рядов.
const gone=[4,2,55,1,1,1,55,1,3,3,54,1,2,1,53,1,4,3,50,1,1,1,50,1,3,3,49,1,4,4,47,2,2,1,49,1,1,1,47,1,4,1,45,1,
  3,3,42,2,4,1,40,1,2,2,41,1,4,4,38,1,2,2,38,2,4,4,35,3,3,1,35,1,4,4,33,1,1,1,37,4,3,3,30,2,2,2,29,2,4,4,28,1,
  1,1,27,2,3,3,25,1,1,1,25,1,4,3,24,1,2,2,23,1,4,4,22,1,2,1,22,1,4,2,20,1,4,3,18,1,2,1,12,1]

function south(b:Batch,near:boolean){
  const [a,w]=wall(b,v3,v4),x=(s:number)=>s-w/2,edge=10.2,top=53.4
  clad(a,0,-.6,0,w,top+.6,beige)
  a.panel(x((edge+w)/2),top,0,w-edge,3.7,concrete)
  if(near){
    light(a,x(12.9),7.25,0,1.75,3)
    for(let i=0;i<gone.length;i+=4){
      const [l,r,row,n]=gone.slice(i,i+4)
      a.panel(x(edge-1.2*(l+r+1)/2),row*.596,.012,1.2*(l-r+1),n*.596,bare)
    }
    a.panel(x(edge-.6),12.9,.012,1.2,14.9,film)
    a.panel(x(5.25),50.1,.012,1.2,2.4,bare)
    a.panel(x(6.45),50.4,.012,1.2,1.5,bare)
  }
  belts(a,x(edge/2),edge,near)
  crown(a,x(edge/2-.3),edge-.6,top,near)
  // Лоджии треугольником выходят из торца, глубина у правого края 3,9 м.
  const p=a.pt(x(edge),0,0),q=a.pt(x(15.5),0,3.9),r=a.pt(x(w),0,0)
  const l:Spot=[p[0],p[2]],m:Spot=[q[0],q[2]],n:Spot=[r[0],r[2]],low=sill(3)-1.3,high=sill(17)+2.15
  const [face,u]=wall(b,l,m),[cheek,d]=wall(b,m,n)
  loggias(face,u,3,17,6,near)
  clad(cheek,0,low,0,d,high-low,white)
  b.triangle([p[0],low,p[2]],[r[0],low,r[2]],[q[0],low,q[2]],tint(white,.62))
  b.triangle([p[0],high,p[2]],[q[0],high,q[2]],[r[0],high,r[2]],concrete)
  belts(face,0,u,false,.06)
  const s=a.pt(x(8.6),0,.4),t=a.pt(x(8.6),0,-4),e=a.pt(x(w),0,-4)
  slab(b,[[s[0],s[2]],m,n,[e[0],e[2]],[t[0],t[2]]],57.1,.9)
}

/** Белая южная стена, ядро над южным крылом и лоджии западного края. */
function front(b:Batch,near:boolean){
  const [a,w]=wall(b,v1,v2),h=levels.core,x=(s:number)=>s-w/2
  const wing=11.2,step=22.3,out=.9
  // Левая часть выступает, правая уходит за южный торец.
  const l=x((wing+step)/2),lw=step-wing
  clad(a,l,-.6,out,lw,h+.6,white)
  clad(a,x((step+w)/2),-.6,0,w-step,h+.6,white)
  const turn=(s:number,sign:number,y:number)=>a.at(x(s),out/2,sign*Math.PI/2).panel(0,y,0,out,h-y,tint(white,.93))
  turn(step,1,-.6);turn(wing,-1,-.6)
  a.b.quad(a.pt(x(wing),h,out),a.pt(x(step),h,out),a.pt(x(step),h,0),a.pt(x(wing),h,0),cap)
  const cols:[number,number,number,number][]=[[12.7,1.25,2,out],[15.45,1.25,2,out],[17.3,1.25,2,out],[20.1,1.25,2,out],[25.3,1.9,3,0]]
  if(near)for(const [s,u,n,d] of cols)for(let k=2;k<28;k++)if(k!==15)light(a,x(s),sill(k),d,u,n)
  if(!near)for(const [s,u,n,d] of [[14.9,6.6,3,out],[20.1,2.8,1,out],[25.3,3,1,0]])
    for(const [k,m] of [[2,13],[16,12]])a.panel(x(s),sill(k)-.88,d+.02,u,storey*m,white,WINDOWS,n,m)
  belts(a,l,lw,near,out)
  belts(a,x((step+w)/2),w-step,near)
  if(near)a.ledge(l,9.35,out+.2,lw+.3,.22,.5,cap)

  // Ядро над южным крылом: продолжение стены и глухой белый угол.
  const y=levels.south-1.2,[c,cw]=wall(b,v2,inner),[e,ew]=wall(b,inner,side)
  clad(c,0,y,0,cw,h-y,white)
  clad(e,0,y,0,ew,h-y,white)
  // Верхние лоджии выступают коробкой, 11 стёкол спереди и 2 сбоку.
  const from=26.6,to=35.6,box=1.3,mid=x((from+to)/2),low=sill(19)-1.3,high=sill(27)+2.15
  loggias(a.at(mid,box),to-from,19,27,11,near)
  loggias(a.at(x(to),box/2,Math.PI/2),box,19,27,2,near)
  a.at(x(from),box/2,-Math.PI/2).panel(0,low,0,box,high-low,white)
  a.b.quad(a.pt(x(from),high,box),a.pt(x(to),high,box),a.pt(x(to),high,0),a.pt(x(from),high,0),cap)

  // Западный край ниже ядра. Лоджии на всю его ширину, над ними плита.
  const ww=wing-1,wx=x(1+ww/2),deep=1.6
  clad(a,x(wing/2),-.6,0,wing,levels.west+.6,white)
  a.panel(wx,sill(21)+2.15,.02,ww,levels.west-sill(21)-2.15,concrete)
  loggias(a.at(wx,deep),ww,3,21,8,near)
  const bottom=sill(3)-1.3,lid=sill(21)+2.15
  for(const s of [-1,1])a.at(wx+s*ww/2,deep/2,s*Math.PI/2).panel(0,bottom,0,deep,lid-bottom,white)
  a.b.quad(a.pt(wx-ww/2,bottom,0),a.pt(wx+ww/2,bottom,0),a.pt(wx+ww/2,bottom,deep),a.pt(wx-ww/2,bottom,deep),tint(white,.62))
  a.b.quad(a.pt(wx-ww/2,lid,deep),a.pt(wx+ww/2,lid,deep),a.pt(wx+ww/2,lid,0),a.pt(wx-ww/2,lid,0),concrete)
  a.ledge(wx,levels.west-.6,1,ww+.6,.6,2.2,white)
}

function north(b:Batch,near:boolean){
  const h=levels.north,[a,w]=wall(b,v6,v7),x=(s:number)=>s-w/2,top=h-4.1
  clad(a,0,-.6,0,w,top+.6,orange)
  const cols=[3.55,7.45,13.3]
  if(near)for(const s of cols){
    for(let k=3;k<21;k++)if(k!==15)light(a,x(s),sill(k),0,1.75,3)
  }else for(const [k,m] of [[3,12],[16,5]])a.panel(x(8.4),sill(k)-.88,.02,14.4,storey*m,orange,WINDOWS,4,m)
  belts(a,0,w,near)
  // Продухи технического этажа в белом поясе.
  if(near)for(const s of cols)a.panel(x(s),belt+.75,.045,.8,.5,0x4b5058)
  crown(a,0,w,top,near)
  for(const [p,q] of [[v7,v8],[v8,v9]]){
    const [e,u]=wall(b,p,q)
    plain(e,u,top,orange)
    crown(e,0,u,top,near)
  }
}

export function vectorHouse(b:Batch,f:Feature,plates?:Address[]){
  if(!isVector(f))return false
  const near=!!plates,{core:h}=levels
  south(b,near)
  front(b,near)
  north(b,near)
  // Условные стены: бок южного крыла, восточная сторона ядра, двор.
  const [lee,lw]=wall(b,v2,v3)
  plain(lee,lw,53.4,white)
  crown(lee,0,lw,53.4,near)
  for(const [p,q,y] of [[v4,side,levels.south],[side,v5,h],[v5,v6,h],[v9,back,h],[back,v0,levels.west],[v0,v1,levels.west]] as [Spot,Spot,number][]){
    const [a,w]=wall(b,p,q)
    if(w>5)plain(a,w,y,white)
    else clad(a,0,-.6,0,w,y+.6,white)
  }
  // Ядро над крыльями и четыре кровли.
  for(const [p,q,y] of [[v6,v9,levels.north-1],[back,west,levels.west-1]] as [Spot,Spot,number][]){
    const [a,w]=wall(b,p,q)
    clad(a,0,y,0,w,h-y,white)
  }
  b.plane(core.flat(),h,roof,FELT)
  b.plane([v2,v3,v4,side,inner].flat(),levels.south-.2,roof,FELT)
  b.plane([v6,v7,v8,v9].flat(),levels.north-.2,roof,FELT)
  b.plane([v0,v1,west,back].flat(),levels.west,roof,FELT)
  b.walls(ring.flat(),-.13,1,0x8b8a86,GRAIN)
  if(plates)mappedDoors(b,f,plates)
  return true
}
