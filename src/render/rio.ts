import {ShapeUtils,Vector2} from 'three'
import {area,inside,randomSequence,type Ring,type Vec} from '../math.ts'
import {atFront,cellOf,front,isRio,rioLot} from '../world/rio.ts'
import {rioRamp} from './rio-parking.ts'
import {garageBlocked} from '../world/rio-deck.ts'
import {parkingKey} from '../net/protocol.ts'
import {ground} from '../world/relief.ts'
import {CityData,type Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {BARE,Batch,FELT,GLASS,GRAIN,MASONRY,OFFICE,SLABS,tint,type P3,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import {drape} from './surface.ts'
import {clearOfRoads,groundY,paints,type Decor} from './streets.ts'
import {CELL,type Roads} from '../world/roads.ts'

const gold=0xc9a24c,silver=0xb9bdbb,brown=0x5d3528,stone=0xd5c7ab,dark=0x46514f,green=0x2f4d40,red=0xc22f2b
const storey=4.2,roof=24.6,wingRoof=19.2
type Station=Vec&{nx:number;nz:number;lean:number;at:number}

/** Золотистый корпус в плане похож на корабль. Углы носа скругляем, стены
 * к крыше расходятся. У стыка с низким крылом наклон сходит на нет. */
function hull(points:number[],lean:number[],bow:number[],step:number){
  const p:number[]=[],k:number[]=[],n=points.length/2
  for(let i=0;i<n;i++){
    const x=points[2*i],z=points[2*i+1]
    if(!bow.includes(i)){p.push(x,z);k.push(lean[i]);continue}
    const a=(i+n-1)%n,b=(i+1)%n
    const cut=(j:number)=>{
      const dx=points[2*j]-x,dz=points[2*j+1]-z,l=Math.hypot(dx,dz),t=Math.min(12,l*.48)/l
      return [x+dx*t,z+dz*t]
    }
    const [ax,az]=cut(a),[bx,bz]=cut(b)
    for(let q=0;q<=4;q++){
      const t=q/4,u=1-t
      p.push(u*u*ax+2*u*t*x+t*t*bx,u*u*az+2*u*t*z+t*t*bz)
      k.push(lean[i])
    }
  }
  const m=k.length,out:Station[]=[]
  let at=0
  const edge=(i:number)=>{
    const a=(i+m)%m,b=(i+1+m)%m,dx=p[2*b]-p[2*a],dz=p[2*b+1]-p[2*a+1],l=Math.hypot(dx,dz)||1
    return {dx,dz,l,nx:-dz/l,nz:dx/l}
  }
  for(let i=0;i<m;i++){
    const e=edge(i),before=edge(i-1),after=edge(i+1),next=(i+1)%m
    if(e.l<.02)continue
    // У почти прямых стыков нормаль общая, у настоящих углов грань своя.
    const join=(o:typeof e)=>{
      if(o.nx*e.nx+o.nz*e.nz<.55)return [e.nx,e.nz]
      const x=o.nx+e.nx,z=o.nz+e.nz,l=Math.hypot(x,z)
      return [x/l,z/l]
    }
    const [ax,az]=join(before),[bx,bz]=join(after),count=Math.max(1,Math.round(e.l/step))
    for(let q=0;q<=count;q++){
      const t=q/count,x=ax+(bx-ax)*t,z=az+(bz-az)*t,l=Math.hypot(x,z)
      out.push({x:p[2*i]+e.dx*t,z:p[2*i+1]+e.dz*t,nx:x/l,nz:z/l,lean:k[i]+(k[next]-k[i])*t,at:at+e.l*t})
    }
    at+=e.l
  }
  return out
}

const low=(s:Station)=>ground(s.x,s.z)
function on(s:Station,y:number,gap=0):P3{
  const base=low(s)+storey
  const o=s.lean*Math.max(0,Math.min(1,(y-base)/(roof-base)))+gap
  return [s.x+s.nx*o,y,s.z+s.nz*o]
}
const between=(a:Station,b:Station,t:number):Station=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,
  nx:a.nx+(b.nx-a.nx)*t,nz:a.nz+(b.nz-a.nz)*t,lean:a.lean+(b.lean-a.lean)*t,at:a.at+(b.at-a.at)*t})

/** Свет на стене: внизу тень от свеса, к крыше металл светлеет. */
const glow=(k:number)=>.76+.24*Math.min(1,k/.3)+.09*k
/** Полоса золотистых кассет шириной 2,2 м и высотой около полутора. */
function cassettes(b:Batch,l:Station,r:Station,i:number,from:number,to:number){
  const rows=13,a=low(l)+storey,c=low(r)+storey
  const y=(base:number,k:number)=>base+(roof-base)*k,share=(h:number,base:number)=>(h-base)/(roof-base)
  const start=from?share(from,a):0,end=share(to,a),cuts=[start,...[.12,.3,.65].filter(k=>k>start+.01&&k<end-.01),end]
  for(let j=1;j<cuts.length;j++){
    const p=cuts[j-1],q=cuts[j]
    const h=(base:number,k:number)=>k===start&&from?from:k===end?to:y(base,k)
    b.quad(on(l,h(a,p)),on(r,h(c,p)),on(r,h(c,q)),on(l,h(a,q)),tint(gold,glow(p)),BARE,1,(q-p)*rows,i,p*rows,tint(gold,glow(q)))
  }
}
/** Лента окон лежит в глубине стены, стойки коричневые. */
function band(b:Batch,l:Station,r:Station,wall:number,i:number,y0:number,y1:number){
  const d=-.42
  b.quad(on(l,y0),on(r,y0),on(r,y0,d),on(l,y0,d),tint(gold,1.05))
  b.quad(on(l,y1,d),on(r,y1,d),on(r,y1),on(l,y1),tint(gold,.4))
  b.quad(on(l,y0,d),on(r,y0,d),on(r,y1,d),on(l,y1,d),dark,OFFICE,1,1,i*3,2)
  const w=.05/Math.max(.2,wall),h=(y0+y1)/2
  for(const t of [0,.5]){
    const u=between(l,r,t),v=between(l,r,t+w*2)
    b.quad(on(u,y0,d+.12),on(v,y0,d+.12),on(v,y1,d+.12),on(u,y1,d+.12),brown)
  }
  b.quad(on(l,h-.03,d+.08),on(r,h-.03,d+.08),on(r,h+.03,d+.08),on(l,h+.03,d+.08),brown)
}
/** Боковая стенка там, где лента окон начинается или кончается. */
function cheek(b:Batch,s:Station,bands:[number,number][],end:boolean){
  for(const [y0,y1] of bands){
    const q=[on(s,y0),on(s,y0,-.42),on(s,y1,-.42),on(s,y1)] as const,c=tint(gold,.66)
    if(end)b.quad(q[1],q[0],q[3],q[2],c)
    else b.quad(q[0],q[1],q[2],q[3],c)
  }
}
/** Низ: золотистый цоколь, витрины в глубине и коричневые стойки. */
function base(b:Batch,l:Station,r:Station,wall:number,i:number,shop:boolean){
  const p=(s:Station,h:number,d=0):P3=>[s.x+s.nx*d,low(s)+h,s.z+s.nz*d]
  const strip=(u:Station,v:Station,y0:number,y1:number,d:number,c:Paint,tile?:number)=>
    b.quad(p(u,y0,d),p(v,y0,d),p(v,y1,d),p(u,y1,d),c,tile,wall/2.4,(y1-y0)/2.4)
  if(!shop){
    // Глухие части облицованы светлой плиткой.
    strip(l,r,-1.2,.5,0,tint(stone,.72),GRAIN)
    b.quad(p(l,.5),p(r,.5),p(r,storey),p(l,storey),stone,BARE,Math.max(1,Math.round(wall/.8)),5,i,0,tint(stone,.72))
    return
  }
  const d=-.34,top=storey-.06
  strip(l,r,-1.2,.46,0,tint(gold,.8),GRAIN)
  b.quad(p(l,.46),p(r,.46),p(r,.46,d),p(l,.46,d),gold)
  b.quad(p(l,storey,d),p(r,storey,d),p(r,storey),p(l,storey),tint(gold,.34))
  strip(l,r,.46,storey,d,brown)
  const n=Math.max(1,Math.round(wall/1.15))
  for(let k=0;k<n;k++){
    const u=between(l,r,(k+.07)/n),v=between(l,r,(k+.93)/n)
    b.quad(p(u,.56,d+.03),p(v,.56,d+.03),p(v,3.12,d+.03),p(u,3.12,d+.03),0x59605d,OFFICE,.5,1,(i*2+k)*.5,0)
    b.quad(p(u,3.24,d+.03),p(v,3.24,d+.03),p(v,top-.06,d+.03),p(u,top-.06,d+.03),0x4d5553,OFFICE,.5,.35,(i*2+k)*.5,.6)
    // Стойка выступает из витрины почти до плоскости стены.
    const s=between(l,r,(k-.06)/n),e=between(l,r,(k+.06)/n)
    b.quad(p(s,.46,-.06),p(e,.46,-.06),p(e,storey,-.06),p(s,storey,-.06),brown)
    b.quad(p(s,.46,d),p(s,.46,-.06),p(s,storey,-.06),p(s,storey,d),tint(brown,.7))
    b.quad(p(e,.46,-.06),p(e,.46,d),p(e,storey,d),p(e,storey,-.06),tint(brown,.7))
  }
}

type Stroke=[number,number][]
const oval=(x:number,y:number,rx:number,ry:number):Stroke=>
  Array.from({length:13},(_,i)=>[x+rx*Math.sin(i*Math.PI/6),y+ry*Math.cos(i*Math.PI/6)])
function strokes(a:Elevation,lines:Stroke[],x:number,y:number,w:number,h:number,t:number,c:Paint,d=0){
  for(const l of lines)for(let i=1;i<l.length;i++)
    a.beam(x+l[i-1][0]*w,y+l[i-1][1]*h,d,x+l[i][0]*w,y+l[i][1]*h,d,t,c)
}
/** Опоры вывески стоят на крыше за буквами. */
function frame(a:Elevation,x0:number,x1:number,h:number){
  const n=Math.max(1,Math.round((x1-x0)/3))
  for(let i=0;i<=n;i++){
    const x=x0+(x1-x0)*i/n
    a.beam(x,roof-.1,-.4,x,roof+h,-.35,.09,0x7d8385)
    a.beam(x,roof-.1,-2,x,roof+h*.8,-.35,.07,0x7d8385)
  }
}
/** «РИО» с синей волной. Цвета и рисунок взяты со снимка 24 мая 2006 года. */
function rioSign(a:Elevation){
  const y=roof+2.1,h=3.5,ochre=0xb59a4a
  const letters:[Stroke[],number,number,number][]=[
    [[[[.05,0],[.2,1]],[[0,.92],[.3,1.02],[.75,.95],[.8,.72],[.55,.52],[.17,.46]]],-3.4,2,0x47745a],
    [[[[.12,1.02],[0,.06],[.85,.9],[.72,.02],[1,0]]],-1.1,2,0x6e7f45],
    [[oval(.5,.46,.44,.48)],1.7,1.9,0x3d6b5c]]
  for(const [lines,x,w,c] of letters){
    strokes(a,lines,x+.09,y-.05,w,h,.42,ochre,-.12)
    strokes(a,lines,x,y,w,h,.34,c)
  }
  const wave=(x0:number,x1:number,y0:number,rise:number,fall:number,t:number)=>{
    const p=(k:number)=>[x0+(x1-x0)*k,y0+rise*Math.sin(Math.PI*Math.min(1,k*1.35))-fall*k*k] as const
    for(let k=0;k<8;k++){const [x,v]=p(k/8),[u,w]=p((k+1)/8);a.beam(x,v,.05,u,w,.05,t*(1-Math.abs(k-3)/7),0x3560b5)}
  }
  wave(-3.7,3.8,roof+1.15,.75,.6,.62)
  wave(-2.6,2.4,roof+.6,.5,.35,.42)
  frame(a,-3,3,4.6)
}
// Рубленые буквы гипермаркета собраны из прямых линий.
const block:Record<string,[number,Stroke[]]>={
  Н:[1,[[[0,0],[0,1]],[[1,0],[1,1]],[[0,.5],[1,.5]]]],
  А:[1,[[[0,0],[0,1],[1,1],[1,0]],[[0,.42],[1,.42]]]],
  Ш:[1.25,[[[0,1],[0,0],[1,0],[1,1]],[[.5,0],[.5,1]]]],
  Г:[.8,[[[0,0],[0,1],[1,1]]]],
  И:[1,[[[0,1],[0,0],[1,1],[1,0]]]],
  П:[1,[[[0,0],[0,1],[1,1],[1,0]]]],
  Е:[.8,[[[1,1],[0,1],[0,0],[1,0]],[[0,.5],[.85,.5]]]],
  Р:[.9,[[[0,0],[0,1],[1,1],[1,.42],[0,.42]]]],
  М:[1.15,[[[0,0],[0,1],[1,1],[1,0]],[[.5,1],[.5,.1]]]],
  К:[.85,[[[0,0],[0,1]],[[0,.5],[.45,.5],[1,1]],[[.45,.5],[1,0]]]],
  Т:[.9,[[[0,1],[1,1]],[[.5,1],[.5,0]]]]
}
function wordSign(a:Elevation,text:string,x0:number,width:number,y:number,h:number,t:number){
  const total=[...text].reduce((q,c)=>q+block[c][0],0),gap=.5,k=(width-t)/(total+gap*(text.length-1))
  let x=x0+t/2
  for(const c of text){strokes(a,block[c][1],x,y+t/2,block[c][0]*k,h-t,t,red);x+=(block[c][0]+gap)*k}
}
/** Вывески на носу. Места найдены по снимку от путей, 24 мая 2006 года. */
function noseSigns(b:Batch){
  // Стена к крыше выступает на 3 м, буквы стоят у самой кромки.
  const line=(x:number,z:number,u:number,v:number,out:number)=>new Elevation(b,x,z,Math.atan2(-(v-z),u-x)).at(0,out)
  const shop=line(-1177.3,6598.4,-1196.4,6603.6,3.2)
  wordSign(shop,'НАШ',0,14,roof+1.9,2.3,.5)
  wordSign(shop,'ГИПЕРМАРКЕТ',0,20,roof+.35,1.2,.24)
  frame(shop,.5,19.5,1.6)
  rioSign(line(-1198.6,6606,-1202,6612.8,2.6).at(3.8,0))
  const m=line(-1169.4,6598.2,-1172.2,6597.9,3)
  strokes(m,[[[0,0],[.06,.6],[.25,1],[.43,.62],[.5,.12],[.57,.62],[.75,1],[.94,.6],[1,0]]],0,roof+.3,2.6,2.2,.4,0xe2b730)
  frame(m,.4,2.2,1.6)
}

function skylight(b:Batch,x:number,z:number,ux:number,uz:number,length:number,r:number,y:number,near:boolean){
  const count=near?20:5,sides=6
  const p=(i:number,j:number):P3=>{
    const t=length*i/count,q=Math.PI*j/sides,o=Math.cos(q)*r
    return [x+ux*t-uz*o,y+Math.sin(q)*r*.42,z+uz*t+ux*o]
  }
  for(let i=0;i<count;i++)for(let j=0;j<sides;j++)
    b.quad(p(i,j+1),p(i,j),p(i+1,j),p(i+1,j+1),j%2?0x8fa3ad:0x9db1b9,GLASS,.25,.25)
  if(near)for(let i=0;i<=count;i++)for(let j=0;j<sides;j++){
    b.beam(p(i,j),p(i,j+1),.12,0x5e666a)
    if(i<count)b.beam(p(i,j),p(i+1,j),.08,0x5e666a)
  }
  for(let j=0;j<sides;j++){
    b.triangle([x,y,z],p(0,j),p(0,j+1),0x9db1b9)
    b.triangle([x+ux*length,y,z+uz*length],p(count,j+1),p(count,j),0x9db1b9)
  }
}
function dome(b:Batch,x:number,z:number,r:number,y:number,near:boolean){
  const n=near?20:10,rows=near?4:2
  const p=(i:number,j:number):P3=>{
    const a=i*Math.PI*2/n,q=j*Math.PI/2/rows
    return [x+Math.cos(a)*Math.cos(q)*r,y+Math.sin(q)*r*.38,z+Math.sin(a)*Math.cos(q)*r]
  }
  for(let i=0;i<n;i++)for(let j=0;j<rows;j++)
    b.quad(p(i+1,j),p(i,j),p(i,j+1),p(i+1,j+1),(i+j)%2?0x8fa3ad:0xa6b9c0,GLASS,.25,.25)
}

/** Основной вход в скруглённом торце. Козырёк держат тяги. */
function entrance(a:Elevation,width:number,near:boolean,canopy=true){
  const y=ground(a.x,a.z)
  a.panel(0,y-.3,.16,width+1.1,storey,brown)
  const n=Math.round(width/1.9)
  for(let i=0;i<n;i++){
    const x=width*((i+.5)/n-.5)
    a.glass(x,y+.1,.2,width/n-.16,2.42,1,1,0x4c4742,OFFICE)
    a.glass(x,y+2.64,.2,width/n-.16,.96,1,1,0x4c4742,OFFICE)
    if(near)a.box(x+(i%2?-.62:.62),y+1.02,.3,.05,.6,.08,0xc9c6bd)
  }
  if(!canopy){
    for(const s of [-1,1])a.box(s*(width/2+.35),y-.3,.3,.7,storey+.3,.6,stone)
    return
  }
  a.ledge(0,y+3.72,1.7,width+2.2,.2,3.3,0xa9adac)
  if(!near)return
  for(let x=-width/2;x<=width/2+.1;x+=width/4)a.beam(x,y+3.9,3.2,x,y+7.1,.35,.055,0x757a7a)
}

export function rioMall(b:Batch,f:Feature,plates?:Address[]){
  if(!isRio(f))return false
  const near=!!plates,q=[...f.p]
  if(area(f.p)>0){
    // Обход задаёт направление наружной нормали.
    q.length=0
    for(let i=f.p.length-2;i>=0;i-=2)q.push(f.p[i],f.p[i+1])
  }
  const index=(x:number,z:number)=>{
    let best=0
    for(let i=0;i<q.length;i+=2)if((q[i]-x)**2+(q[i+1]-z)**2<(q[best]-x)**2+(q[best+1]-z)**2)best=i
    return [q[best],q[best+1]]
  }
  const A=index(-1221,6766),B=index(-1163,6827),C=index(-1021,6740),D=index(-1018,6729),E=index(-1022,6715)
  const F=index(-1170,6596),G=index(-1181,6596),H=index(-1199,6603),I=index(-1204,6612),J=index(-1203,6623),K=index(-1119,6697)
  // Продолжаем золотистую стену внутрь до задней границы. Это условный стык крыльев.
  const ux=(K[0]-J[0]),uz=(K[1]-J[1]),vx=C[0]-B[0],vz=C[1]-B[1]
  const t=((B[0]-K[0])*vz-(B[1]-K[1])*vx)/(ux*vz-uz*vx),M=[K[0]+ux*t,K[1]+uz*t]
  const ship=[F,G,H,I,J,K,M,C,D,E],wing=[K,A,B,M]
  const turn=(p:number[][],values:number[],bow:number[])=>{
    if(area(p.flat())<0)return {p:p.flat(),values,bow}
    return {p:[...p].reverse().flat(),values:[...values].reverse(),bow:bow.map(i=>p.length-1-i)}
  }
  const s=turn(ship,[3,3.2,3.2,3.2,3,.35,0,0,.2,.4],[0,1,2,3,4])
  const outer=hull(s.p,s.values,s.bow,near?2.2:16)
  b.level=0
  let open:[number,number][]|undefined
  const nose={x:(F[0]+J[0])/2-12,z:(F[1]+J[1])/2-8}
  const side=(p:Station)=>{
    const x=(p.x-front.x)*front.c+(p.z-front.z)*front.s,z=-(p.x-front.x)*front.s+(p.z-front.z)*front.c
    return Math.abs(z)<1.4&&x>9&&x<112?x:-1
  }
  for(let i=1;i<outer.length;i++){
    const l=outer[i-1],r=outer[i]
    if(Math.abs(l.at-r.at)<.01)continue
    const a=low(l),c=low(r),wall=Math.hypot(r.x-l.x,r.z-l.z)
    const facade=side(between(l,r,.5))
    const shop=facade>0||Math.hypot(l.x-nose.x,l.z-nose.z)<19
    // Лента окон обходит нос и заходит на обе стороны, дальше отдельные группы.
    const distance=Math.hypot((l.x+r.x)/2-nose.x,(l.z+r.z)/2-nose.z)
    // Со стороны путей лента кончается за углом, последние метры вдвое ниже.
    const rail=(l.nx+r.nx)/2>.3,full=distance<(rail?31:56),ribbon=full||rail&&distance<41
    const group=facade>66&&facade<79
    // Ниже ленты у носа есть ещё короткие окна, на снимке 2006 года они у путей.
    const slot=distance<24&&distance>13&&facade>0||!rail&&l.nz<-.8&&distance>9&&distance<21
    // Одиночное окно за концом ленты.
    const single=rail&&distance>50&&distance<52.5
    if(!near){
      b.quad([l.x,a-1.2,l.z],[r.x,c-1.2,r.z],[r.x,c+storey+.1,r.z],[l.x,a+storey+.1,l.z],shop?brown:stone,GRAIN,wall/5,1)
      b.quad(on(l,a+storey),on(r,c+storey),on(r,roof),on(l,roof),tint(gold,.86),undefined,1,1,0,0,tint(gold,1.06))
      if(shop)b.quad([l.x+l.nx*.06,a+.45,l.z+l.nz*.06],[r.x+r.nx*.06,c+.45,r.z+r.nz*.06],
        [r.x+r.nx*.06,c+storey-.2,r.z+r.nz*.06],[l.x+l.nx*.06,a+storey-.2,l.z+l.nz*.06],0x59605d,OFFICE,2,1,i,0)
      if(ribbon||group){
        const y=ribbon?18.4:17.4
        b.quad(on(l,y,.05),on(r,y,.05),on(r,y+(ribbon?3:2.3),.05),on(l,y+(ribbon?3:2.3),.05),dark,OFFICE,4,1,i*3,2)
      }
      continue
    }
    base(b,l,r,wall,i,shop)
    const bands:[number,number][]=slot?[[12.6,14]]:[]
    if(ribbon)bands.push([full?18.1:19.7,21.4])
    else if(single)bands.push([19.8,21.3])
    else if(group)bands.push([17.4,19.7])
    let from=0
    if(String(bands)!==String(open??'')){
      if(open)cheek(b,l,open,true)
      if(bands.length)cheek(b,l,bands,false)
    }
    open=bands.length?bands:undefined
    for(const [y0,y1] of bands){
      cassettes(b,l,r,i,from,y0)
      band(b,l,r,wall,i,y0,y1)
      from=y1
    }
    cassettes(b,l,r,i,from,roof)
  }
  const top=(level:number):Ring=>outer.filter((p,i)=>!i||Math.hypot(p.x-outer[i-1].x,p.z-outer[i-1].z)>.05)
    .flatMap(p=>{const [x,,z]=on(p,level);return [x,z]})
  b.plane(top(roof),roof-.05,0xc4c3ba,FELT)
  const lx=front.c,lz=front.s
  // От путей купол за вывесками не виден, поэтому он стоит дальше от кромки.
  dome(b,nose.x+15*lx,nose.z+15*lz,9.5,roof-.05,near)
  skylight(b,nose.x+25*lx,nose.z+25*lz,lx,lz,94,5.6,roof-.05,near)

  // Золотистая надстройка на снимке 2006 года левее вывесок, ближе к путям.
  const plant=new Elevation(b,nose.x+20*lx,nose.z+20*lz,Math.atan2(-lz,lx))
  plant.box(20,roof-.1,-17,8.8,3.2,7,gold,0x85857e)
  if(near)for(const [x,d,w,h,l,c] of [[104,-9,5,2.4,4,0x8b9092],[110,-7,3,1.7,3,0x6d7375],[96,-10,2.4,1.3,2.4,0xa4a8a6],[58,-13,3.2,1.6,2.6,0x8b9092]]){
    plant.box(x,roof-.1,d,w,h,l,c)
    for(let k=1;k<6;k++)plant.box(x,roof+h*k/6-.1,d,w+.05,.05,l+.05,tint(c,.6))
  }

  // Низкое крыло гипермаркета. Панели длинные, над ними тёмный карниз.
  const w=turn(wing,[0,0,0,0],[]).p
  for(let j=0;j<w.length;j+=2){
    const n=(j+2)%w.length,x=w[j],z=w[j+1],dx=w[n]-x,dz=w[n+1]-z,l=Math.hypot(dx,dz)
    const inner=Math.hypot(x-K[0],z-K[1])<.1&&Math.hypot(w[n]-M[0],w[n+1]-M[1])<.1||
      Math.hypot(x-M[0],z-M[1])<.1&&Math.hypot(w[n]-K[0],w[n+1]-K[1])<.1
    if(inner)continue
    const count=Math.max(1,Math.round(l/(near?12:30)))
    for(let i=0;i<count;i++){
      const p=(m:number):[number,number]=>[x+dx*m/count,z+dz*m/count]
      const [u,v]=p(i),[c,d]=p(i+1),g=ground(u,v),h=ground(c,d),cells=Math.max(1,Math.round(l/count/3))
      b.quad([u,g-1.2,v],[c,h-1.2,d],[c,h+.8,d],[u,g+.8,v],tint(silver,.68),GRAIN,l/count/3,.7)
      b.quad([u,g+.8,v],[c,h+.8,d],[c,wingRoof,d],[u,wingRoof,v],tint(silver,.94),near?BARE:undefined,cells,11,i*cells,0,tint(silver,1.04))
    }
    const a=new Elevation(b,x+dx/2,z+dz/2,Math.atan2(-dz,dx))
    a.box(0,wingRoof-.5,.12,l+.2,.95,.5,green)
    if(near){
      // По зелёному карнизу идёт низкое трубчатое ограждение.
      a.beam(-l/2,wingRoof+1.1,.1,l/2,wingRoof+1.1,.1,.07,0x8f9694)
      const n=Math.max(1,Math.round(l/3))
      for(let k=0;k<=n;k++)a.box(-l/2+l*k/n,wingRoof+.4,.1,.06,.7,.06,0x8f9694)
    }
    const parking=Math.hypot(x-A[0],z-A[1])<.1&&Math.hypot(w[n]-K[0],w[n+1]-K[1])<.1||
      Math.hypot(x-K[0],z-K[1])<.1&&Math.hypot(w[n]-A[0],w[n+1]-A[1])<.1
    if(parking){
      // Знак оси зависит от направления обхода. Вход остаётся у внутреннего угла.
      const end=Math.sign((K[0]-a.x)*Math.cos(a.turn)-(K[1]-a.z)*Math.sin(a.turn))
      entrance(a.at(end*(l/2-13),0),9.4,near)
    }
  }
  b.plane(w,wingRoof-.1,0xbfc1ba,FELT)

  // Торец смотрит на перекрёсток с Загородным шоссе.
  const bow=outer.reduce((best,p)=>{
    const score=(o:Station)=>-(o.nx*lx+o.nz*lz)
    return score(p)>score(best)?p:best
  },outer[0])
  const door=new Elevation(b,bow.x,bow.z,Math.atan2(bow.nx,bow.nz))
  entrance(door,8.6,near,false)
  noseSigns(b)
  const facade=new Elevation(b,front.x+lx*60,front.z+lz*60,Math.atan2(-lz,lx))
  // Изнанка второй такой же вывески видна на том же снимке над надстройкой.
  rioSign(facade.at(22,-2.2))
  entrance(facade.at(-22,0),9.4,near)
  b.level=null
  return true
}

type Detail={decor:Decor;plates:Address[];roads:Roads;world:CityData}
const corners:Vec[]=[]
for(let i=0;i<rioLot.length;i+=2)corners.push({x:rioLot[i],z:rioLot[i+1]})
const contains=(p:Vec,margin:number)=>[[0,0],[1,1],[1,-1],[-1,1],[-1,-1]]
  .every(([x,z])=>inside(p.x+x*margin,p.z+z*margin,rioLot))
// Ряд прямо у фасада, дальше пары рядов с проездами между ними.
const rowsAt=[7.4,21.2,26.2,39.8,44.8,58.4,63.4,77,82,95.6]
// Стоянка вымощена брусчаткой. Делим её на треугольники один раз.
const tiles=ShapeUtils.triangulateShape(corners.map(p=>new Vector2(p.x,p.z)),[]).map(t=>t.map(i=>corners[i]))
function paving(b:Batch,key:number){
  const i0=Math.floor(-1310/CELL),i1=Math.floor(-1110/CELL),j0=Math.floor(6590/CELL),j1=Math.floor(6775/CELL)
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
    if(cellOf({x:(i+.5)*CELL,z:(j+.5)*CELL})!==key)continue
    for(const t of tiles){
      let p:Vec[]=t
      // Каждый треугольник обрезаем по границам ячейки.
      for(const f of [(v:Vec)=>v.x-i*CELL,(v:Vec)=>(i+1)*CELL-v.x,(v:Vec)=>v.z-j*CELL,(v:Vec)=>(j+1)*CELL-v.z]){
        const out:Vec[]=[]
        for(let k=0;k<p.length;k++){
          const a=p[k],c=p[(k+1)%p.length],u=f(a),v=f(c)
          if(u>=0)out.push(a)
          if(u*v<0){const m=u/(u-v);out.push({x:a.x+(c.x-a.x)*m,z:a.z+(c.z-a.z)*m})}
        }
        p=out
      }
      if(p.length<3)continue
      if(area(p.flatMap(v=>[v.x,v.z]))>0)p.reverse()
      drape(b,p.map(v=>{
        const x=v.x-front.x,z=v.z-front.z
        return [v.x,-.032,v.z,(x*front.c+z*front.s)/3,(z*front.c-x*front.s)/3]
      }),0xeeebe0,SLABS)
    }
  }
}
const keys=new Set<number>()
for(let x=-1310;x<=-1110;x+=8)for(let z=6590;z<=6775;z+=8)keys.add(cellOf({x,z}))

/** Верхняя площадка парковки, ограда, свет и пешеходы. Каждая деталь
 * принадлежит только своей ячейке, чтобы соседние кварталы её не повторяли. */
export function rioParking(b:Batch,key:number,detail?:Detail){
  if(!detail||!keys.has(key))return
  const {decor:d,plates,roads:g,world}=detail
  rioRamp(b,key,plates)
  const own=(p:Vec)=>cellOf(p)===key
  const heading=Math.atan2(front.c,-front.s)
  b.level=null
  paving(b,key)
  // Жёлтые и красные полосы плитки отделяют ряды от проездов.
  const free=(p:Vec)=>own(p)&&contains(p,1.6)&&!world.blocked(p.x,p.z,1)&&clearOfRoads(g,p.x,p.z,1.6)
  const bar=(x:number,z:number,u:number,v:number,w:number,c:number,y=-.027)=>{
    const p=atFront(x,z),q=atFront(u,v),l=Math.hypot(u-x,v-z)
    b.strip(p.x,p.z,q.x,q.z,y,y,w,c,SLABS,w/3,l/3)
  }
  for(let r=0;r<rowsAt.length;r++)for(let i=-18;i<44;i++){
    const x=i*2.7,z=rowsAt[r]
    if(Math.abs(x-38)<3.6||!free(atFront(x,z)))continue
    // У фасада весь ряд жёлтый.
    if(!r)bar(x-1.35,z,x+1.35,z,4.8,0xd9b266)
    const s=r===0?1:r%2?-1:1
    for(let k=0;k<3;k++)bar(x-1.35+k*.9,z+s*2.75,x-.45+k*.9,z+s*2.75,.7,(i*3+k)%2?0xd9b266:0xa4685a)
  }
  for(let r=0;r<rowsAt.length;r++){
    const rnd=randomSequence(43043+r*97)
    for(let i=-18;i<44;i++){
      const chance=rnd(),model=rnd(),paint=rnd(),shift=rnd()-.5
      const x=i*2.7,z=rowsAt[r],p=atFront(x,z)
      if(Math.abs(x-38)<5.7&&r===0)continue
      // Поперечный проезд ведёт от въезда к середине фасада.
      if(Math.abs(x-38)<3.6||!contains(p,3.6)||world.blocked(p.x,p.z,3)||garageBlocked(p.x,p.z,0,3)||!clearOfRoads(g,p.x,p.z,2.6))continue
      if(own(p)){
        for(const s of [-1,1]){
          const a=atFront(x+s*1.35,z-2.4),c=atFront(x+s*1.35,z+2.4)
          if(s===-1||!own(atFront(x+2.7,z)))b.strip(a.x,a.z,c.x,c.z,-.022,-.022,.2,r?0xd3ad66:0x8d4a40,SLABS,.07,1.6)
        }
      }
      // У фасада занято почти всё, у дальнего края остаются места.
      if(chance>.62-r*.05||!own(p))continue
      const spot=atFront(x+shift*.22,z+shift*.5)
      d.cars.push({...spot,key:parkingKey(spot.x,spot.z),kind:(['sedan','hatch','classic','wagon','suv','compact','sedan','trail'] as const)[Math.floor(model*8)],
        color:paints[Math.floor(paint*paints.length)],heading:heading+(paint>.5?Math.PI:0),y:groundY-.08})
    }
  }
  // Мощёная полоса между стоянкой и витринами. В слое карты здесь был газон.
  for(let x=1;x<112;x+=3){
    const p=atFront(x,3)
    if(!own(p))continue
    const u=atFront(x-1.5,3),v=atFront(x+1.5,3)
    b.strip(u.x,u.z,v.x,v.z,-.024,-.024,6.4,0xd6b98e,SLABS,1.6,.75)
  }
  for(const z of [23.7,42.3,60.9,79.5])for(const x of [-14,14,50,74]){
    const p=atFront(x+1.35,z)
    if(own(p)&&contains(p,2)&&!world.blocked(p.x,p.z,2)&&clearOfRoads(g,p.x,p.z,1))
      d.props.push({...p,kind:'lamp',heading:heading+Math.PI/2,y:-.03})
  }
  // Бетонный борт со стороны проезда и перила у спуска к торцу.
  // У въездов с дорог оставлены разрывы.
  const fence=(a:Vec,c:Vec,solid:boolean)=>{
    const dx=c.x-a.x,dz=c.z-a.z,l=Math.hypot(dx,dz),n=Math.round(l/4),turn=Math.atan2(-dz,dx)
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,p={x:a.x+dx*t,z:a.z+dz*t}
      if(!own(p)||!clearOfRoads(g,p.x,p.z,3.4)||world.onPath(p.x,p.z,2.9)||garageBlocked(p.x,p.z,0,2.2))continue
      const e=new Elevation(b,p.x,p.z,turn),w=l/n
      b.level=ground(p.x,p.z)
      if(solid){
        e.panel(0,-.5,.17,w+.05,1.68,0xaeaca4,MASONRY,w/2.4,.7);e.at(0,0,Math.PI).panel(0,-.5,.17,w+.05,1.68,0xaeaca4,MASONRY,w/2.4,.7)
        for(const s of [-1,1])e.at(s*w/2,0,s*Math.PI/2).panel(0,-.5,0,.34,1.68,0x9c9a93)
        e.box(0,1.17,0,w+.05,.1,.46,0xc6c4bc)
        // Барбарис и светлые кусты вдоль борта посажены через один.
        for(const k of [-1,1]){
          const [u,,v]=e.pt(k,0,1.1),[m,,o]=e.pt(k,0,-1.1),q=contains({x:u,z:v},0)?{x:m,z:o}:{x:u,z:v}
          if(clearOfRoads(g,q.x,q.z,.9)&&!world.onPath(q.x,q.z,.8))d.plants.push({...q,r:.46+((i*2+k)%3)*.05,seed:43100+i*2+k,type:8})
        }
      }else{
        e.box(0,-.4,0,w+.05,.62,.3,0xa9a69e)
        for(const h of [.62,.98])e.box(0,h,0,w,.05,.05,0xb9bebf)
        e.box(-w/2,.2,0,.06,.84,.06,0xb9bebf)
      }
      d.obstacles.push({...p,w,d:.4,heading:-turn})
    }
    b.level=null
  }
  fence({x:-1303,z:6674},{x:-1226,z:6762.5},true)
  fence({x:-1295,z:6666.5},{x:-1243,z:6632.5},false)
  // Флагштоки у въезда со стороны Загородного шоссе.
  for(let i=0;i<4;i++){
    const p=atFront(-12+i*.4,33+i*4.2)
    if(!own(p)||!contains(p,.6)||!clearOfRoads(g,p.x,p.z,.6))continue
    b.level=ground(p.x,p.z)
    b.box(p.x,-.2,p.z,.8,.5,.8,0xa9a69e)
    b.beam([p.x,.2,p.z],[p.x,11.5,p.z],.11,0xd4d7d6)
    d.obstacles.push({...p,w:.6,d:.6,heading:0})
    b.level=null
  }
  // Подход от угла проезда к дверям в скруглённом торце.
  const porch={x:-1189.5,z:6598.6},corner={x:-1207.2,z:6587.4}
  const count=Math.ceil(Math.hypot(corner.x-porch.x,corner.z-porch.z)/3)
  for(let i=0;i<count;i++){
    const at=(t:number)=>({x:porch.x+(corner.x-porch.x)*t,z:porch.z+(corner.z-porch.z)*t})
    const u=at(i/count),v=at((i+1)/count)
    if(own(at((i+.5)/count)))b.strip(u.x,u.z,v.x,v.z,-.03,-.03,9.6,0xd6b98e,SLABS,2.4,.75)
  }
  // Двери торца стоят на носу корпуса, от них плитка идёт до кромки проезда.
  const door={x:-1200.2,z:6605.1,nx:-.733,nz:-.681}
  for(let i=0;i<8;i++){
    const at=(t:number)=>({x:door.x+door.nx*t,z:door.z+door.nz*t}),u=at(i),v=at(i+1)
    if(!clearOfRoads(g,v.x,v.z,.9))break
    if(own(at(i+.5)))b.strip(u.x,u.z,v.x,v.z,-.027,-.027,10.4,0xd6b98e,SLABS,2.6,.25)
  }
  const walk=(x:number,z:number,u:number,v:number,style:number)=>{
    const a=atFront(x,z),c=atFront(u,v)
    if(own(a))d.walks.push({a,b:c,style,phase:(style*.317)%1})
  }
  walk(4,2.3,34,2.3,1)
  walk(96,2.7,44,2.7,4)
  walk(48,1.5,78,1.5,6)
  walk(35.8,8,35.8,34,2)
  walk(40.2,50,40.2,12,5)
}
