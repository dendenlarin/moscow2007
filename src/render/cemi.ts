import type {Ring} from '../math.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {CURTAIN,FELT,GRAIN,OFFICE,tint,type Batch,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'

const concrete=0xb9b5a2,seam=0x8a877b,metal=0x8f9294,spandrel=0x343a42,glass=0xaab2b5,
  louvre=0x2c2723,red=0xb02c38,gold=0x9a7a3e,mosaic=0xa39e90,dark=0x3b3e42,wine=0x6b2a29
// Этаж 3 м. Западная пластина на 5,3 м ниже восточной, перемычка ещё ниже.
const storey=3,drop=5.3,link=3.4,slit=1

/** ЦЭМИ, Нахимовский проспект, 47: две сдвинутые пластины. */
export const isCemi=(f:Feature)=>f.seed===27138&&f.p.length===16&&
  f.house?.street==='Нахимовский проспект'&&f.house.no==='47'

type Point=[number,number]
const mix=(a:Point,b:Point,k:number):Point=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]
/** Контур карты режется по общей стене. Между пластинами щель с перемычкой. */
export function plates47(f:Feature){
  const q=(i:number):Point=>[f.p[i*2],f.p[i*2+1]]
  const near=slit/Math.hypot(q(3)[0]-q(2)[0],q(3)[1]-q(2)[1])
  const far=slit/Math.hypot(q(4)[0]-q(5)[0],q(4)[1]-q(5)[1])
  const a=mix(q(2),q(3),near),b=mix(q(5),q(4),far),c=mix(q(6),b,slit/Math.hypot(b[0]-q(6)[0],b[1]-q(6)[1]))
  const ring=(...p:Point[]):Ring=>p.flat()
  return {west:ring(q(0),q(1),q(6),q(7)),east:ring(a,q(3),q(4),b),
    link:ring(mix(q(2),q(6),.012),mix(a,b,.012),mix(a,c,.985),mix(q(2),q(6),.985))}
}

type Stroke=Point[]
// Линии в квадрате 1 на 1, без точек над Ё, как на стене.
const glyphs:Record<string,Stroke[]>={
  Р:[[[.1,0],[.1,.9],[.68,.9],[.88,.78],[.88,.55],[.68,.43],[.1,.43]]],
  А:[[[.02,0],[.42,.9],[.58,.9],[.98,0]],[[.2,.27],[.8,.27]]],
  Й:[[[.1,.95],[.1,.05],[.9,.95],[.9,0]],[[.3,1.2],[.5,1.1],[.7,1.2]]],
  И:[[[.1,.95],[.1,.05],[.9,.95],[.9,0]]],
  О:[[[.3,.08],[.09,.3],[.09,.7],[.3,.92],[.7,.92],[.91,.7],[.91,.3],[.7,.08],[.3,.08]]],
  Н:[[[.1,0],[.1,1]],[[.9,0],[.9,1]],[[.1,.5],[.9,.5]]],
  Ч:[[[.1,1],[.1,.58],[.25,.42],[.88,.42]],[[.88,0],[.88,1]]],
  Е:[[[.95,.91],[.12,.91],[.12,.09],[.95,.09]],[[.12,.5],[.85,.5]]],
  М:[[[.08,0],[.08,.95],[.5,.3],[.92,.95],[.92,0]]],
  У:[[[.06,1],[.5,.36]],[[.94,1],[.42,.08],[.12,.08]]],
  Ш:[[[.07,1],[.07,.09],[.93,.09],[.93,1]],[[.5,.09],[.5,1]]],
  К:[[[.12,0],[.12,1]],[[.92,1],[.18,.48],[.95,0]]]
}
const widths:Record<string,number>={Ш:1.35,М:1.25,А:1.08}
function letter(a:Elevation,c:string,x:number,y:number,h:number,near:boolean){
  const w=h*.8*(widths[c]??1),t=h*.2
  for(const s of glyphs[c])for(let i=1;i<s.length;i++){
    let [u,v]=s[i-1],[m,n]=s[i]
    u=x+(u-.5)*w;m=x+(m-.5)*w;v=y+v*h;n=y+n*h
    const l=Math.hypot(m-u,n-v),p=(m-u)/l*t/2,q=(n-v)/l*t/2
    // Концы заходят друг за друга, поэтому в углах нет просвета.
    u-=p*.55;v-=q*.55;m+=p*.55;n+=q*.55
    a.b.quad(a.pt(u+q,v-p,.2),a.pt(m+q,n-p,.2),a.pt(m-q,n+p,.2),a.pt(u-q,v+p,.2),red)
    if(near)a.b.quad(a.pt(u+q,v-p,.03),a.pt(m+q,n-p,.03),a.pt(m+q,n-p,.2),a.pt(u+q,v-p,.2),tint(red,.55))
  }
}
/** «РАЙОН» под кровлей и по букве на этаж вниз у правого угла. */
function district(a:Elevation,w:number,h:number,near:boolean){
  for(const [c,k] of [['Р',.215],['А',.375],['Й',.52],['О',.66],['Н',.83]] as const)letter(a,c,w*(k-.5),h-2.55,1.35,near)
  ;[...'ЧЕРЕМУШКИ'].forEach((c,i)=>letter(a,c,w/2-2.45,h-6.3-storey*i,1.55,near))
}

/** Глухой торец: две плиты на этаж и стык посередине. */
function blind(a:Elevation,w:number,h:number,base:number,near:boolean){
  a.panel(0,base,.012,w,h-base,concrete,GRAIN,w/3,h/3)
  if(near){
    for(let y=h-storey/2;y>base+1;y-=storey/2)a.panel(0,y,.026,w,.045,seam)
    a.panel(0,base,.03,w,.75,0x6a6a66)
    if(w>10)a.panel(0,base,.026,.05,h-base,seam)
  }
  for(const s of [-1,1])a.panel(s*(w/2-.17),base,.045,.34,h-base,w>10?metal:tint(concrete,1.05))
}

// Решётки вместо стёкол: этаж сверху и панели от северного угла.
const grilles:[number,number[]][]=[[8,[0,1]],[9,[0,1,2,3,4,7]],[10,[0,1,2,3,4,7,8,9]],[11,[3,4,7,8,9,10]]]
/** Навесная стена: тёмная вставка, узкое и широкое окно в каждой панели. */
function curtain(a:Elevation,w:number,h:number,base:number,near:boolean,main:boolean){
  const n=Math.max(1,Math.round(w/5.9)),bay=w/n,rows=20
  a.panel(0,base,.012,w,h-base,spandrel)
  if(!near){
    for(let i=0;i<n;i++)a.panel((i+.59)*bay-w/2,h-.7-rows*storey,.03,bay*.8,rows*storey,0x737d83,CURTAIN,2,rows)
    return
  }
  for(let k=0;k<rows;k++){
    const y=h-.75-storey*(k+1)
    for(let i=0;i<n;i++){
      const x=i*bay-w/2,hidden=main&&grilles.some(([r,b])=>r===k&&b.includes(i))
      for(const [u,v,c] of [[.2,.5,1],[.525,.985,3]] as const){
        const m=x+(u+v)/2*bay,s=(v-u)*bay
        if(hidden)a.panel(m,y+.85,.03,s,2.05,louvre)
        else a.glass(m,y+.85,.03,s,2.05,c,1,glass,OFFICE)
      }
    }
    a.panel(0,y+2.3,.045,w,.06,metal)
    a.panel(0,y+.79,.045,w,.07,metal)
  }
  for(let i=0;i<=n;i++){
    a.panel(Math.min(w/2-.05,Math.max(.05-w/2,i*bay-w/2)),base,.06,.1,h-base,metal)
    if(i<n)for(const k of [.19,.512])a.panel((i+k)*bay-w/2,base,.06,.08,h-base,metal)
  }
  a.box(0,h-.34,.02,w,.4,.2,metal)
}

/** Бетонная решётка восточной пластины: рёбра, плиты и утопленные окна. */
function lattice(a:Elevation,w:number,h:number,base:number,near:boolean){
  const n=Math.round(w/3),step=w/n,rows=21
  a.panel(0,base,.012,w,h-base,concrete,GRAIN,w/3,h/3)
  if(!near)return a.panel(0,h-1.2-rows*storey,.03,w-.6,rows*storey,tint(concrete,.72),CURTAIN,n,rows)
  for(let k=0;k<rows;k++){
    const y=h-1.2-storey*(k+1)
    a.panel(0,y+.25,.03,w-.4,2.45,0x35383a)
    a.glass(0,y+.85,.05,w-.4,1.8,n,1,glass,OFFICE)
    a.ledge(0,y+.02,.25,w,.2,.5,concrete)
  }
  for(let i=0;i<=n;i++)a.box(Math.min(w/2-.2,Math.max(.2-w/2,i*step-w/2)),h-1.2-rows*storey,.24,.4,rows*storey+.2,.48,concrete)
}

/** Рельеф с лентой Мёбиуса на раскосах перед западной стеной. */
function moebius(a:Elevation,x:number,bottom:number,near:boolean){
  const s=6,cy=bottom+s,back=1.3,face=2.5,n=near?28:12
  const at=(u:number,v:number,d:number)=>a.pt(x+u,cy+v,d)
  type Section=[number,number,number,number,number]
  // Полуоси, сдвиг центра и вынос каждого сечения петли.
  const loop:Section[]=[[3.7,4.95,.25,.35,face],[3.6,4.8,.25,.35,face+1.1],[3,4.2,.25,.35,face+1.2],[1.65,2.45,.2,-.2,back]]
  const point=(p:Section,t:number)=>at(p[2]+Math.cos(t)*p[0],p[3]+Math.sin(t)*p[1],p[4])
  // Передняя грань рамы вокруг петли и до квадратного края.
  const edge=(t:number)=>{const c=Math.cos(t),v=Math.sin(t),k=s/Math.max(Math.abs(c),Math.abs(v));return at(c*k,v*k,face)}
  const rim=(t:number):Paint=>t<20?mosaic:t<62?dark:t<140?gold:t<215?0x75736d:t<262?mosaic:t<300?gold:t<345?dark:mosaic
  const throat=(t:number):Paint=>t<30?gold:t<135?wine:t<250?gold:t<300?mosaic:gold
  for(let i=0;i<n;i++){
    const t=i*2*Math.PI/n,u=(i+1)*2*Math.PI/n,g=(i+.5)*360/n
    a.b.quad(point(loop[0],t),edge(t),edge(u),point(loop[0],u),mosaic,GRAIN)
    const colors=[0x75736d,rim(g),throat(g)]
    for(let k=1;k<4;k++)a.b.quad(point(loop[k],t),point(loop[k-1],t),point(loop[k-1],u),point(loop[k],u),colors[k-1],GRAIN)
  }
  // Углы, которые отсёк многоугольник, и торцы плиты.
  for(const [u,v] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
    const t=Math.atan2(v,u),i=Math.floor((t+Math.PI*2)%(Math.PI*2)/(2*Math.PI/n))
    a.b.triangle(edge(i*2*Math.PI/n),at(u*s,v*s,face),edge((i+1)*2*Math.PI/n),mosaic,GRAIN)
  }
  const corner:Point[]=[[-s,-s],[s,-s],[s,s],[-s,s]]
  corner.forEach(([u,v],i)=>{
    const [m,q]=corner[(i+1)%4]
    a.b.quad(at(u,v,back),at(m,q,back),at(m,q,face),at(u,v,face),tint(mosaic,.86),GRAIN)
  })
  if(!near)return
  // Проём слева внизу, выступы слева вверху и справа внизу.
  a.panel(x-4.45,cy-4.1,face+.02,1.35,4.6,0x24272a)
  a.box(x-4.7,cy+1.1,face+.3,1.5,3.5,.6,mosaic)
  a.panel(x-3.7,cy+1.2,face+.32,.7,3.1,wine)
  a.panel(x+4.1,cy-5.3,face+.03,2.1,3.2,wine)
  for(const u of [-4.6,4.6])for(const v of [-4,.6,4])a.beam(x+u*.75,cy+v-1.1,.05,x+u,cy+v,back+.05,.28,0x8b8f91)
}

export function cemi(b:Batch,f:Feature,plates?:Address[]){
  if(!isCemi(f))return false
  const near=!!plates,{west,east,link:joint}=plates47(f),top=f.height,low=top-drop
  // Участок поднимается к югу, у проспекта цоколь длиннее.
  const foot=(a:Elevation,w:number)=>{
    let y=0
    for(const k of [-.5,.5]){const [u,,v]=a.pt(w*k,0,.3);y=Math.min(y,ground(u,v)-b.level!-.15)}
    return y
  }
  b.plane(west,low,0x5f5e5a,FELT)
  b.plane(east,top,0x5f5e5a,FELT)
  b.plane(joint,low-link,0x5f5e5a,FELT)
  eachWall(b,west,(a,w)=>{
    const base=foot(a,w),north=Math.cos(a.turn)<0
    if(w<20){
      blind(a,w,low,base,near)
      if(north)district(a,w,low,near)
    }else if(Math.sin(a.turn)<0){
      curtain(a,w,low,base,near,true)
      // Центр третьей панели от проспекта.
      moebius(a,2.5*w/11-w/2,9.4,near)
    }else{
      // Снаружи видны только 8,7 м у северного угла, дальше щель.
      a.panel(0,base,.012,w,low-base,concrete)
      curtain(a.at(w/2-4.35,.01),8.7,low,base,near,false)
    }
    if(near){
      a.panel(0,low+.95,-.12,w,.05,metal)
      a.panel(0,low+.5,-.12,w,.04,metal)
      for(let x=-w/2;x<=w/2+.01;x+=w/Math.ceil(w/2.6))a.panel(x,low,-.12,.05,1,metal)
    }
  })
  eachWall(b,east,(a,w)=>{
    const base=foot(a,w)
    if(w<20)blind(a,w,top,base,near)
    else if(Math.sin(a.turn)>0)lattice(a,w,top,base,near)
    else{
      // Стена над соседней кровлей и открытый южный конец.
      a.panel(0,base,.012,w,top-base,concrete,GRAIN,w/3,top/3)
      const open=w-Math.hypot(west[4]-joint[0],west[5]-joint[1])-.8
      // Южный конец оказывается справа от того, кто смотрит с запада.
      lattice(a.at(w/2-open/2,.01),open,top,base,near)
    }
    a.box(0,top-.05,-.16,w,.3,.34,tint(concrete,.9))
  })
  eachWall(b,joint,(a,w)=>{
    if(w>4)return
    const base=foot(a,w),h=low-link
    a.panel(0,base,.012,w,h-base,0x242a31)
    if(near)for(let y=h-storey;y>1;y-=storey)a.glass(0,y+.85,.03,w-.16,2,1,1,glass,OFFICE)
  })
  if(plates)mappedDoors(b,f,plates)
  return true
}
