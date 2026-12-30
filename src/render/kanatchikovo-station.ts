import {gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {Batch,GRAIN,METAL,SLABS,tint,type P3,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import {clearOfRoads,type Decor} from './streets.ts'

/** Вокзал станции Канатчиково, Канатчиковский проезд, 6. Ось X идёт вдоль
 * путей на север, D от путей к проезду. Контур дома взят из карты,
 * высоты и ширина простенков оценены по снимкам. */
export const station={x:-1776.65,z:5343.1,turn:2.015}
type Block=[x0:number,x1:number,d0:number,d1:number,h:number]
const wing:Block=[1.4,6.8,-5.6,5.4,8.8],end:Block=[6.6,10.4,-5.9,5.7,8.8]
const bay:Block=[-8.2,-4.2,-6.1,1.8,8.8],back:Block=[-10.4,-8,-5,1.5,8.5]
const hall:Block=[-5.6,1.6,-3,6.9,8.8],tower:Block=[-4.4,.6,-6.9,-1,9.7]
const floor=3.4,middle=-1.9

// Осенью 2007 года стены ещё красные с белым декором, летом 2011-го уже голубые.
const white=0xe9e5dc,red=0x8a3f3a,frame=0x6e2c28,roof=0x5b5f60,iron=0x26282a,glass=0x39444a
export const isStation=(f:Feature)=>f.seed===13420&&Math.hypot(f.x-station.x,f.z-station.z)<3

function body(a:Elevation,[x0,x1,d0,d1,h]:Block){
  const x=(x0+x1)/2,d=(d0+d1)/2,w=x1-x0,l=d1-d0
  a.box(x,-.12,d,w,h+.12,l,white)
  a.box(x,-.4,d,w+.16,.95,l+.16,tint(red,.8))
  a.box(x,floor,d,w+.3,.34,l+.3,white)
  a.box(x,h-.95,d,w+.2,.14,l+.2,white)
  a.box(x,h-.3,d,w+.9,.3,l+.9,white,roof)
}
/** Пологая вальмовая крыша, конёк вдоль длинной стороны. */
function hip(a:Elevation,[x0,x1,d0,d1,h]:Block){
  const o=.5,l=x0-o,r=x1+o,p=d0-o,q=d1+o,half=Math.min(r-l,q-p)/2,top=h+half*.32
  const x=(l+r)/2,d=(p+q)/2,along=r-l>q-p
  const m:P3=along?a.pt(l+half,top,d):a.pt(x,top,p+half),n:P3=along?a.pt(r-half,top,d):a.pt(x,top,q-half)
  const c=a.pt(l,h,q),u=a.pt(r,h,q),v=a.pt(r,h,p),w=a.pt(l,h,p),s=half/6
  if(along){
    a.b.quad(c,u,n,m,roof,METAL,2,s);a.b.quad(v,w,m,n,roof,METAL,2,s)
    a.b.triangle(u,v,n,roof,METAL,2,s);a.b.triangle(w,c,m,roof,METAL,2,s)
  }else{
    a.b.quad(u,v,m,n,roof,METAL,2,s);a.b.quad(w,c,n,m,roof,METAL,2,s)
    a.b.triangle(c,u,n,roof,METAL,2,s);a.b.triangle(v,w,m,roof,METAL,2,s)
  }
}
const field=(e:Elevation,l:number,r:number,y:number,top:number,d=0)=>
  e.panel((l+r)/2,y,d+.03,r-l,top-y,red,GRAIN,(r-l)/4,(top-y)/4)
function brackets(e:Elevation,l:number,r:number,y:number,d=0){
  const n=Math.max(2,Math.round((r-l)/.72))
  for(let i=0;i<=n;i++)e.box(l+(r-l)*i/n,y,d+.2,.17,.34,.38,white)
}
function sash(e:Elevation,x:number,y:number,d:number,w:number,h:number,near:boolean,rows=3){
  e.panel(x,y,d,w,h,glass)
  if(!near)return
  e.glass(x,y,d+.01,w,h)
  for(let i=0;i<=2;i++)e.panel(x+(i-1)*(w-.07)/2,y,d+.03,.07,h,frame)
  for(let i=0;i<=rows;i++)e.panel(x,y+(h-.07)*i/rows,d+.03,w,.07,frame)
}
function pediment(e:Elevation,x:number,y:number,w:number,h:number,d:number){
  e.box(x,y,d+.12,w,.12,.24,white)
  e.b.triangle(e.pt(x-w/2,y+.12,d+.1),e.pt(x+w/2,y+.12,d+.1),e.pt(x,y+h,d+.1),white)
  for(const s of [-1,1])e.beam(x+s*w/2,y+.14,d+.15,x,y+h,d+.15,.12,white)
}
/** Арка на пилястрах с замковым камнем. Слепая закрашена, у пролётов
 * над путями верх белый, а окно прямоугольное. */
function arch(e:Elevation,x:number,y:number,w:number,spring:number,near:boolean,kind:'open'|'blind'|'half'='open',d=0){
  const r=w/2
  if(kind==='blind'){
    e.panel(x,y,d+.05,w,spring-y,tint(red,1.12))
    e.disk(x,spring,d+.05,r,tint(red,1.12))
  }else{
    e.disk(x,spring,d+.05,r,kind==='half'?tint(white,.9):glass)
    sash(e,x,y,d+.06,w,spring-y,near,kind==='half'?3:4)
    if(near&&kind==='open'){
      e.arc(x,spring,d+.09,r-.08,.08,frame)
      e.panel(x,spring,d+.09,.07,r-.04,frame)
    }
  }
  e.arc(x,spring,d+.12,r,.24,white,r,0,Math.PI,near?16:8)
  for(const s of [-1,1]){
    e.box(x+s*(r+.13),y,d+.06,.26,spring-y,.14,white)
    if(near)e.box(x+s*(r+.13),spring-.12,d+.1,.4,.14,.24,white)
  }
  if(near)e.box(x,spring+r-.06,d+.16,.26,.5,.26,white)
}
/** Верхнее окно в наличнике: сандрик у ризалита, филёнка над окнами торца. */
function framed(e:Elevation,x:number,near:boolean,peak:boolean,blind=false,d=0){
  const y=floor+.75,w=peak?1.1:.88,h=peak?1.85:1.6
  e.panel(x,y-.12,d+.06,w+.4,h+.3,white)
  if(blind)e.panel(x,floor+.35,d+.08,w,h+.4,red)
  else sash(e,x,y,d+.08,w,h,near)
  if(peak)return pediment(e,x,y+h+.18,w+.75,.62,d)
  e.box(x,y+h+.16,d+.12,w+.55,.14,.26,white)
  e.panel(x,y+h+.42,d+.06,w+.25,.85,white)
  if(near)e.panel(x,y+h+.6,d+.08,w-.2,.45,tint(white,.86))
}
function lower(e:Elevation,x:number,near:boolean,d=0){
  e.panel(x,.7,d+.05,1.15,1.65,white)
  sash(e,x,.85,d+.07,.75,1.25,near)
  pediment(e,x,2.36,1.4,.5,d)
}
/** Рустованные белые лопатки первого этажа. */
function rusticated(e:Elevation,x:number,w:number,d=0){
  for(let i=0;i<6;i++)e.box(x,.6+i*.46,d+.03,w,.4,.12,white)
}

function trackside(a:Elevation,near:boolean,plates?:Address[]){
  const e=a.at(0,0,Math.PI)
  // Вид с путей: слева северный торец, справа отступающий южный.
  field(e,-10,-7,floor+.5,7.8,5.9);field(e,-10,-7,.6,3.2,5.9)
  field(e,-6.5,-.7,.6,3.2,5.6);field(e,-6.5,-.7,floor+.5,7.8,5.6)
  field(e,4.5,7.8,.6,3.2,6.1);field(e,4.5,7.6,floor+.4,7.8,6.1)
  field(e,8.4,10.1,.6,3.2,5);field(e,8.4,10.1,floor+.4,7.5,5)
  for(const x of [-9.35,-7.75])framed(e,x,near,false,false,5.9)
  for(const x of [-5.6,-3.72,-1.84]){
    arch(e,x,floor+.45,1.24,6.35,near,'half',5.6)
    lower(e,x,near,5.6)
  }
  for(const x of [-9.35,-7.75])lower(e,x,near,5.9)
  framed(e,6.1,near,true,false,6.1)
  framed(e,9.2,near,false,false,5)
  e.panel(6.1,.1,6.15,1.5,2.3,white);e.panel(6.1,.1,6.17,1.1,2.1,red)
  pediment(e,6.1,2.42,1.85,.6,6.1)

  const t=e.at(-middle,6.9)
  field(t,-1.75,1.75,floor+.45,8.25)
  arch(t,0,floor+.5,1.7,6.75,near)
  field(t,-1.75,1.75,.6,3.2)
  for(const s of [-1,1])rusticated(t,s*2.08,.72)
  // Портал под разорванной аркой. Львиные маски сведены к белым консолям.
  t.panel(0,-.1,.06,2,2.75,white)
  t.disk(0,2.2,.07,1,white)
  t.arc(0,2.2,.2,.94,.22,white,.86,0,Math.PI,near?16:8)
  t.panel(0,.02,.09,1.6,2.1,0x4c211d)
  t.box(0,-.3,.6,2.6,.36,1.2,0x9b9890)
  if(near){
    t.panel(0,.02,.11,.05,2.1,iron)
    for(const s of [-1,1]){
      for(const y of [.3,1.25])t.panel(s*.4,y,.105,.5,.7,0x62302a)
      t.box(s*1.22,.1,.1,.26,1.85,.2,white)
      t.box(s*1.22,1.95,.2,.4,.4,.4,white)
      t.panel(s*1.6,1.3,.1,.42,.42,0x6d6250)
      t.b.quad(t.pt(s*.16-.13,2.95,.3),t.pt(s*.16+.13,2.95,.3),t.pt(s*.26+.16,3.32,.3),t.pt(s*.26-.16,3.32,.3),white)
    }
    t.panel(0,2.52,.09,.92,.17,iron)
  }
  t.box(0,9.7,-.35,4.2,1.4,.5,white,roof)
  t.box(0,11.1,-.35,4.4,.1,.66,roof)
  if(plates){
    t.sign(plates,0,10.38,-.07,3.8,.8,'КАНАТЧИКОВО','','#7c2f2b','bold 34px Arial Narrow, Arial')
    t.sign(plates,0,2.6,.11,.9,.15,'НАДЪ УРОВНЕМЪ МОРЯ 66,30 САЖ.','#26282a','#e9e5dc','bold 24px Arial Narrow, Arial')
  }
  if(!near)return
  brackets(e,-10.2,-6.9,8.12,5.9);brackets(e,-6.4,-.8,8.12,5.6)
  brackets(e,4.6,8,8.12,6.1);brackets(e,8.4,10.2,7.82,5)
  brackets(t,-2.3,2.3,9.02)
  for(const x of [-6.72,4.42])e.beam(x,.3,6.25,x,8.4,6.25,.12,white)
}

function streetside(a:Elevation,near:boolean,plates?:Address[]){
  // Фронтон над двумя арками выходит торцом к проезду.
  const g=a.at(-2,6.9),peak=2.3
  field(g,-3.1,3.1,floor+.5,7.85)
  arch(g,-1.6,floor+.35,1.75,6.5,near,'blind')
  arch(g,1.6,floor+.6,1.6,6.5,near)
  const h=hall[4],eave=4.15
  g.b.triangle(g.pt(-3.6,h,0),g.pt(3.6,h,0),g.pt(0,h+peak-.25,0),red,GRAIN,2,.7)
  for(const s of [-1,1]){
    g.beam(s*eave,h+.02,.2,0,h+peak,.2,.34,white)
    const p:P3[]=[g.pt(s*eave,h,.55),g.pt(s*eave,h,-9.4),g.pt(0,h+peak+.14,-9.4),g.pt(0,h+peak+.14,.55)]
    if(s>0)g.b.quad(p[0],p[1],p[2],p[3],roof,METAL,2,1)
    else g.b.quad(p[1],p[0],p[3],p[2],roof,METAL,2,1)
  }
  g.b.triangle(g.pt(eave,h,-9.4),g.pt(-eave,h,-9.4),g.pt(0,h+peak+.14,-9.4),white)
  g.disk(0,h+.85,.05,.55,white,.62);g.disk(0,h+.85,.07,.33,glass,.4)

  field(a,1.9,6.5,floor+.5,7.8,5.4)
  for(const x of [2.55,4.2,5.85])arch(a,x,floor+.6,1.08,6.5,near,'open',5.4)
  field(a,7,10,floor+.5,7.8,5.7)
  field(a,-7.9,-5.8,floor+.4,7.8,1.8);field(a,-10.1,-8.3,floor+.4,7.5,1.5)
  // Южная стена зала: арочное окно и заложенная дверь под сандриком.
  const s=a.at(-5.6,4.35,-Math.PI/2)
  field(s,-2.35,2.1,floor+.5,7.8)
  arch(s,-1.1,floor+.6,1.15,6.5,near)
  framed(s,1.2,near,true,true)
  const south=a.at(-10.4,-1.75,-Math.PI/2),north=a.at(10.4,-.1,Math.PI/2)
  field(south,-2.9,2.9,floor+.4,7.5);field(north,-5.4,5.4,floor+.5,7.8)
  for(const x of [-1.6,1.6])framed(south,x,near,false)
  for(const x of [-3.6,0,3.6])framed(north,x,near,false)
  // Нижний этаж на самом деле закрыт откосом: проезд идёт выше путей.
  // Рельеф игры здесь ровный, поэтому стена остаётся глухой и рустованной.
  field(g,-3.1,3.1,.6,3.2);field(a,1.7,6.5,.6,3.2,5.4);field(a,7,10,.6,3.2,5.7)
  field(s,-2.5,2.1,.6,3.2);field(a,-10.1,-5.8,.6,3.2,1.8)
  field(south,-2.9,2.9,.6,3.2);field(north,-5.4,5.4,.6,3.2)
  if(near){
    for(const x of [-3.3,3.3])rusticated(g,x,.62)
    for(const x of [6.85,10.05])rusticated(a,x,.55,5.7)
    rusticated(s,2.25,.6);rusticated(north,5.45,.6);rusticated(north,-5.45,.6)
  }
  if(near){
    brackets(g,-3.4,3.4,8.12);brackets(a,2,6.5,8.12,5.4);brackets(a,6.9,10.2,8.12,5.7)
    brackets(s,-2.2,2.2,8.12);brackets(south,-3,3,7.82);brackets(north,-5.5,5.5,8.12)
    g.box(0,h+1.45,.12,.24,.36,.2,white)
  }
  if(plates)g.tag(plates,3.3,6.1,.16,'Канатчиковский пр.|6',1.25,.3)
}

/** Вызывается, когда уже собран фундамент и задан уровень дома. */
export function kanatchikovoStation(b:Batch,f:Feature,plates?:Address[]){
  if(!isStation(f))return false
  const a=new Elevation(b,station.x,station.z,station.turn),near=!!plates
  for(const block of [wing,end,bay,back,hall,tower])body(a,block)
  hip(a,[wing[0]-3,end[1],end[2],end[3],end[4]]);hip(a,bay);hip(a,back)
  trackside(a,near,plates)
  streetside(a,near,plates)
  if(near)for(const [x,d] of [[4,-1],[-6.6,-2.4]]){
    a.box(x,8.8,d,.8,2.5,.8,red)
    a.box(x,11.2,d,1,.18,1,white)
  }
  return true
}

/** Точка у вокзала в его собственных осях. */
export const atStationHouse=(x:number,d:number):Vec=>({
  x:station.x+Math.cos(station.turn)*x+Math.sin(station.turn)*d,
  z:station.z-Math.sin(station.turn)*x+Math.cos(station.turn)*d})
const cellOf=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const keys=new Set<number>()
for(let x=-14;x<=12;x+=2)for(let d=-32;d<=10;d+=2)keys.add(cellOf(atStationHouse(x,d)))

/** Мощёная площадка перед порталом, фонари и сетка у южного угла. */
export function stationYard(b:Batch,key:number,{decor,roads:g}:{decor:Decor;roads:Roads}){
  if(!keys.has(key))return
  // Берёзы с откоса вставали прямо перед порталом.
  decor.plants=decor.plants.filter(p=>{
    const dx=p.x-station.x,dz=p.z-station.z,c=Math.cos(station.turn),s=Math.sin(station.turn)
    const d=dx*s+dz*c
    return Math.abs(dx*c-dz*s-middle)>6.5||d>-6||d<-31
  })
  const place=(x:number,d:number)=>{
    const p=atStationHouse(x,d)
    return cellOf(p)===key&&clearOfRoads(g,p.x,p.z,.5)?p:undefined
  }
  const block=(p:Vec,w:number,d:number)=>decor.obstacles.push({...p,w,d,heading:-station.turn})
  b.level=null
  for(let i=0;i<5;i++){
    const p=atStationHouse(middle,-7.6-i*2.2),q=atStationHouse(middle,-9.8-i*2.2)
    if(cellOf(atStationHouse(middle,-8.7-i*2.2))===key)b.strip(p.x,p.z,q.x,q.z,.03,.03,4.6,0xd8d3c8,SLABS,1.5,.75)
  }
  const at=(p:Vec,draw:(a:Elevation)=>void)=>{
    b.level=ground(p.x,p.z)
    draw(new Elevation(b,p.x,p.z,station.turn))
    b.level=null
  }
  for(const x of [middle-3.1,middle+3.1]){
    const lamp=place(x,-12.6),urn=place(x+(x<middle?.75:-.75),-8.4)
    if(lamp){
      at(lamp,a=>{
        a.box(0,0,0,.46,.5,.46,iron);a.column(0,.5,0,.1,2.6,iron,6)
        a.box(0,3.1,0,.32,.46,.32,0xe6dcb8);a.box(0,3.56,0,.5,.1,.5,iron);a.box(0,3.66,0,.2,.16,.2,iron)
      })
      block(lamp,.46,.46)
    }
    if(urn){
      at(urn,a=>{
        a.box(0,0,0,.36,.3,.36,white);a.box(0,.3,0,.72,.3,.72,white,0x4b5a35);a.box(0,.6,0,.46,.16,.46,0xb8413c)
      })
      block(urn,.72,.72)
    }
  }
  // Кусты по сторонам площадки видны на снимках 2004 и 2011 годов.
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const p=place(middle+s*4.5,-8.6-i*1.7)
    if(p)decor.plants.push({...p,r:1.05+(i*7%3)*.1,seed:2004+i*13+s,type:8})
  }
  // Кустарник вдоль глухого низа стены со стороны проезда.
  for(const [x,d] of [[2.6,6.7],[4.2,6.8],[5.8,6.7],[7.6,7],[9.3,7],[-4.6,8],[-2.9,8.1],[-1.2,8],[.5,8.1]]){
    const p=place(x,d)
    if(p)decor.plants.push({...p,r:.95+Math.abs(x*3%1)*.2,seed:Math.round(3100+x*17),type:8})
  }
  // Угол между залом и южным крылом был отгорожен сеткой.
  const fence=(x:number,d:number,w:number,side:boolean)=>{
    const p=place(x,d)
    if(!p)return
    at(p,a=>{
      const e=side?a.at(0,0,-Math.PI/2):a
      for(const s of [-1,1])e.box(s*w/2,0,0,.07,1.7,.07,0x73776f)
      for(const y of [.15,.9,1.62])e.beam(-w/2,y,0,w/2,y,0,.04,0x868b84)
      const n=Math.round(w/.3)
      for(let i=0;i<=n;i++)e.beam(-w/2+w*i/n,.15,0,-w/2+w*i/n,1.62,0,.022,0x868b84)
    })
    block(p,side?.12:w,side?w:.12)
  }
  fence(-9.2,6.85,2.4,false);fence(-6.8,6.85,2.4,false);fence(-10.35,4.2,5.3,true)
  for(const [x,d,r] of [[-8.6,4.4,2.6],[13.2,-7.5,3.4],[-13.8,-3,3.6]]){
    const p=place(x,d)
    if(p)decor.plants.push({...p,r,seed:Math.round(2007+x*11+d*5)})
  }
}
