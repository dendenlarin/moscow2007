import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,FELT,MASONRY,OFFICE,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'

/** Институт горного дела на Вавилова, 32. Размеры сняты с трёх кадров
 * 14 апреля 2012 года: камеры и фасад подобраны совместно по окнам,
 * колоннам и углам, масштаб задаёт контур карты. Высоты отсчитаны от
 * низа колонн, X от оси фасада. Дворовые стены условны. */
export const isInstitute=(f:Feature)=>f.seed===21796&&f.house?.street==='улица Вавилова'&&
  f.house.no==='32'&&f.p.length===16&&Math.hypot(f.x+3010.25,f.z-5719.6)<.2

const wall=0xe0c88e,ochre=0xc8a050,shaft=0xe0cd92,relief=0xcba554,trim=0xb98d3e,
  pink=0xd3c8c9,plinth=0xdccfc0,rose=0xc9a596,frame=0x4a2f33,pane=0x6f7780,stone=0xd9c9a4,metal=0x4f6a62
// Уровни: антаблемент, парапет, стена двух верхних этажей, коньки.
const capital=14.3,cornice=16.1,terrace=17.2,eaves=26.3,ridge=30.4,peak=33.6
const block=46.2,bay=22.4,depth=18.7,wing=58.83
/** Плоскости: стена между колоннами, ось колонн, стена над карнизом. */
const side={wall:-.25,column:.57,upper:.07},middle={wall:.5,column:1.3,upper:.78},loggia=-.42
const risalitBays=[0,5,9.65,14.25,18.85],sideBays=[24.2,28.85,33.45,38.15,42.8]
const risalitColumns=[2.7,7.33,11.95,16.55,21.3],sideColumns=[26.5,31.15,35.8,40.5,45.1]
const loggiaColumns=[45.85,50,54.2,58.1]
const floors:[number,number][]=[[.82,2.9],[5.14,2.37],[9.43,2.3],[13.52,1.78]]
const both=(list:number[])=>list.flatMap(x=>x?[-x,x]:[0])

/** Колонна видна только спереди: шесть граней из десяти. */
function column(a:Elevation,x:number,d:number,round:boolean){
  const n=round?9:10,from=round?0:-.12*Math.PI,span=round?Math.PI*2:1.24*Math.PI,steps=round?9:6
  const ring=(y0:number,y1:number,r0:number,r1:number,c:number|ReturnType<typeof tint>)=>{
    for(let i=0;i<steps;i++){
      const p=(k:number,y:number,r:number)=>{
        const t=from+span*k/steps
        return a.pt(x+Math.cos(t)*r,y,d+Math.sin(t)*r)
      }
      a.b.quad(p(i+1,y0,r0),p(i,y0,r0),p(i,y1,r1),p(i+1,y1,r1),c)
    }
  }
  a.box(x,0,d,2.15,.25,round?2.15:1.9,stone)
  ring(.25,.75,1,.78,stone)
  ring(.75,12.2,.74,.66,shaft)
  // Капитель: два яруса листьев, завитки по углам, плита.
  ring(12.2,13.15,.68,.9,relief)
  ring(13.15,13.95,.72,.98,tint(relief,.92))
  a.box(x,14.02,d,1.95,.28,1.9,relief)
  for(const s of [-1,1])a.disk(x+s*.8,13.75,d+.97,.3,tint(relief,1.08),.3,7)
  if(n===9)for(const s of [-1,1])a.box(x+s*.8,13.5,d,.22,.5,1.9,relief)
}

/** Издали у колонны три грани и капитель. */
function prism(a:Elevation,x:number,d:number){
  const side=(y:number,h:number,r:number,c:number)=>{
    const p=[[-r,-r],[-r*.5,r],[r*.5,r],[r,-r]]
    for(let i=0;i<3;i++){
      const [l,m]=p[i],[n,o]=p[i+1]
      a.b.quad(a.pt(x+l,y,d+m),a.pt(x+n,y,d+o),a.pt(x+n,y+h,d+o),a.pt(x+l,y+h,d+m),c)
    }
  }
  side(0,12.2,.7,shaft)
  a.panel(x,12.2,d+.92,1.85,2.1,relief)
}
/** Переплёт: две стойки и поперечные бруски на всю ширину. */
function bars(a:Elevation,x:number,y:number,d:number,w:number,step:number,h:number,rows:number,c:number){
  for(const k of [-1,1])a.panel(x+k*step/2,y,d,.07,h,c)
  for(let i=1;i<rows;i++)a.panel(x,y+h*i/rows-.035,d,w,.07,c)
}
/** Трёхчастное окно нижних этажей с тонкими колонками. */
function triple(a:Elevation,x:number,y:number,h:number,d:number,wide:number){
  a.panel(x,y-.08,d+.02,wide+.12,h+.14,frame)
  const m=wide*.41,s=wide*.22
  a.glass(x,y+.02,d+.04,m-.08,h-.04,1,1,pane,OFFICE)
  for(const k of [-1,1]){
    a.glass(x+k*(wide-s)/2,y+.02,d+.04,s-.06,h-.04,1,1,pane,OFFICE)
    a.panel(x+k*(m/2+.1),y-.05,d+.07,.17,h+.12,ochre)
  }
  bars(a,x,y,d+.055,wide,m/3,h,h>2.5?4:3,frame)
}
function upperWindow(a:Elevation,x:number,y:number,d:number,h=1.85,w=2,rim:number=ochre,sash:number=frame){
  a.panel(x,y-.3,d+.02,w+.66,h+.62,rim)
  a.panel(x,y,d+.035,w,h,sash)
  a.glass(x,y+.05,d+.05,w-.1,h-.1,1,1,pane,OFFICE)
  bars(a,x,y,d+.065,w,w/3,h,3,sash)
}

function swag(a:Elevation,l:number,r:number,y:number,d:number,sag:number,w:number){
  a.arc((l+r)/2,y,d,(r-l)/2-w/2,w,relief,sag,Math.PI,Math.PI*2,6)
}
/** Лепная доска над окнами: гирлянды, две таблицы и медальон. */
function panelRelief(a:Elevation,x:number,d:number){
  const at=d+.04
  for(const s of [-1,1]){
    swag(a,x+s*4.05-1.12,x+s*4.05+1.12,25.8,at,.55,.34)
    swag(a,x+s*1.75-1.12,x+s*1.75+1.12,25.8,at,.55,.34)
    // Подвес с кольцом у внешнего края.
    for(const [y,h] of [[23.5,2.1],[20.6,1.95]])a.panel(x+s*5.25,y,at,.32,h,relief)
    a.arc(x+s*5.25,23,at,.3,.17,relief,.32,0,Math.PI*2,8)
    // Таблица под карнизом, шнур к гвоздю.
    const c=x+s*3
    a.panel(c,22.35,at,3.25,1.75,relief)
    a.panel(c,22.5,at+.02,2.85,1.4,tint(wall,1.06))
    a.ledge(c,24.08,d+.12,3.55,.2,.26,trim)
    for(const k of [-1,1])a.beam(c,25.3,at,c+k*1.45,24.35,at,.09,relief)
    swag(a,c-.95,c+.95,22.1,at,.4,.2)
    a.panel(x+s*.95,24.45,at,.2,.95,relief)
  }
  a.star(x,25.05,d+.02,.42,relief)
  a.disk(x,23.25,at,1.1,relief,1.13,12)
  a.disk(x,23.25,at+.02,.8,tint(wall,.98),.83,12)
  // Профиль намечен головой и плечами.
  a.disk(x,23.4,at+.05,.36,relief,.46,8)
  a.panel(x,22.5,at+.04,.95,.45,relief)
  a.panel(x,21.2,at,1.3,.55,relief)
  a.panel(x,20.55,at,.4,.65,relief)
}
function pedimentRelief(a:Elevation,d:number){
  const at=d+.05
  const nails=[-9,-5.75,-1.92,1.85,5.6,9]
  nails.forEach((x,i)=>{
    if(i)swag(a,nails[i-1]+.15,x-.15,28.75,at,.85,.36)
    a.disk(x,28.85,at+.02,.36,relief,.36,8)
  })
  for(const s of [-1,1]){
    a.panel(s*9.1,27.75,at,.45,1.2,relief)
    a.panel(s*3.75,29,at,2.2,1.2,relief)
    a.panel(s*3.75,29.13,at+.02,1.8,.9,tint(wall,1.04))
    a.arc(s*1.75,31,at,.45,.2,relief,.45,0,Math.PI*1.4,7)
  }
  // Щит с молотками.
  const b=a.b,p=(x:number,y:number)=>a.pt(x,y,at+.16)
  b.quad(p(-.75,28.7),p(.75,28.7),p(1.25,31),p(-1.25,31),relief)
  b.triangle(p(-.75,28.7),p(0,28.25),p(.75,28.7),relief)
  b.triangle(p(-1.25,31),p(1.25,31),p(0,31.7),relief)
  a.beam(-.6,29.3,at+.2,.6,30.6,at+.2,.13,trim)
  a.beam(.6,29.3,at+.2,-.6,30.6,at+.2,.13,trim)
  a.star(0,31.75,at+.02,.55,relief)
}

/** Балясины плоские, столбики объёмные. */
function balustrade(a:Elevation,l:number,r:number,y:number,h:number,d:number,c:number,posts:number,step=.34){
  const w=r-l,x=(l+r)/2
  a.box(x,y,d,w,.14,.3,c)
  a.box(x,y+h-.16,d,w,.16,.34,c)
  for(let i=0;i<=posts;i++)a.box(l+w*i/posts,y,d,.55,h+.04,.42,c)
  const n=Math.round(w/step)
  for(let i=0;i<n;i++)a.panel(l+w*(i+.5)/n,y+.14,d,.17,h-.3,tint(c,.93))
}

function entablature(a:Elevation,columns:number[],l:number,r:number,p:typeof side,near:boolean){
  const x=(l+r)/2,w=r-l,front=p.column+.3
  // Карниз раскрепован над каждой колонной.
  a.ledge(x,cornice+.25,(p.wall+front)/2,w,.85,front-p.wall+.3,ochre)
  a.b.quad(a.pt(l,terrace-.05,front+.15),a.pt(r,terrace-.05,front+.15),
    a.pt(r,terrace-.05,p.wall),a.pt(l,terrace-.05,p.wall),stone)
  if(near)for(const c of columns){
    a.box(c,capital,p.column-.1,1.45,cornice-capital,1.5,ochre)
    a.ledge(c,cornice,p.column+.2,2.5,1.05,2,ochre)
    a.box(c,terrace-.05,p.column+.1,1.9,1.3,.6,stone)
  }
  if(!near)return a.box(x,terrace,p.column+.1,w,1.2,.3,stone)
  a.panel(x,15.55,p.wall+.05,w,.75,ochre)
  const n=Math.round(w/.95)
  for(let i=0;i<n;i++){
    const m=l+w*(i+.5)/n,e=front+.05
    a.panel(m,cornice-.1,e,.34,.36,relief)
    a.b.quad(a.pt(m-.17,cornice-.1,p.wall),a.pt(m+.17,cornice-.1,p.wall),
      a.pt(m+.17,cornice-.1,e),a.pt(m-.17,cornice-.1,e),trim)
  }
  balustrade(a,l,r,terrace,1.2,p.column+.1,stone,1)
}

/** Полоса главного фасада: стена, окна и ордер. */
function order(a:Elevation,l:number,r:number,bays:number[],columns:number[],p:typeof side,low:number,near:boolean){
  const x=(l+r)/2,w=r-l,front=p.column+1.08
  a.panel(x,low,front,w,-low,plinth,MASONRY,w/1.26,-low/.64)
  a.b.quad(a.pt(l,0,front),a.pt(r,0,front),a.pt(r,0,p.wall),a.pt(l,0,p.wall),stone)
  a.panel(x,0,p.wall,w,terrace,ochre)
  a.panel(x,terrace-.1,p.upper,w,eaves-terrace+.1,wall)
  for(const c of bays){
    const wide=c?2.54:3.2
    if(near)floors.forEach(([y,h],i)=>{if(c||i>1)triple(a,c,y,h,p.wall,wide)})
    else a.panel(c,.4,p.wall+.04,wide,15.2,ochre,WINDOWS,1,4)
  }
  for(const c of columns){
    if(near)column(a,c,p.column,false)
    else prism(a,c,p.column)
  }
  entablature(a,columns,l,r,p,near)
  if(!near)return
  a.ledge(x,-.2,front,w,.2,.2,stone)
  for(const c of bays){
    const d=p.wall+.03,wide=c?2.6:3.2
    if(c){
      // Каннелюры под вторым этажом и продух цоколя.
      a.panel(c,4.15,d,wide,.85,trim)
      for(let i=0;i<7;i++)a.panel(c+(i-3)*.35,4.25,d+.02,.2,.62,relief)
      a.panel(c,-1,front+.02,1.5,.6,0x35302e)
    }
    // Рельеф под третьим этажом и гирлянда под четвёртым.
    a.panel(c,7.95,d,wide,1.32,trim)
    a.disk(c,8.6,d+.03,.42,relief,.42,7)
    for(const s of [-1,1])a.disk(c+s*.85,8.6,d+.03,.3,relief,.34,6)
    for(const s of [-1,1])swag(a,c+s*.62-.6,c+s*.62+.6,12.95,d,.35,.2)
  }
}

/** Скатная крыша главного объёма. Щипцы боковых стен и фронтон на месте. */
function roofs(a:Elevation,near:boolean){
  const b=a.b,front=side.upper+.75,back=-depth-.6,mid=(front+back)/2,l=block+.6,top=eaves+.9
  b.quad(a.pt(-l,top,front),a.pt(l,top,front),a.pt(l,ridge,mid),a.pt(-l,ridge,mid),metal)
  b.quad(a.pt(l,top,back),a.pt(-l,top,back),a.pt(-l,ridge,mid),a.pt(l,ridge,mid),metal)
  const f=middle.upper+.8,w=bay+.5
  b.quad(a.pt(-w,top,back),a.pt(-w,top,f),a.pt(0,peak,f),a.pt(0,peak,mid),metal)
  b.quad(a.pt(w,top,f),a.pt(w,top,back),a.pt(0,peak,mid),a.pt(0,peak,f),metal)
  b.triangle(a.pt(w,top,back),a.pt(-w,top,back),a.pt(0,peak,mid),metal)
  // Фронтон: поле и наклонный карниз.
  b.triangle(a.pt(-bay,eaves,middle.upper),a.pt(bay,eaves,middle.upper),a.pt(0,peak-.35,middle.upper),wall)
  for(const s of [-1,1]){
    a.beam(s*w,top-.45,middle.upper+.35,0,peak-.45,middle.upper+.35,.85,ochre)
    if(near)a.beam(s*(w-1),top-.85,middle.upper+.12,0,peak-1.05,middle.upper+.12,.3,trim)
    // Горизонтальный карниз фронтона есть только у краёв.
    a.ledge(s*18.7,eaves-.05,middle.upper+.35,7.9,.9,.8,ochre)
    a.ledge(s*(bay+l)/2,eaves-.05,side.upper+.35,l-bay,.95,.8,ochre)
    if(near)a.ledge(s*(bay+l)/2,eaves-.3,side.upper+.1,l-bay-.7,.26,.3,trim)
    // Вентиляционная шахта у щипца видна с обоих концов.
    if(near){
      a.box(s*44.2,28.4,-6,1.25,2.3,1.25,0x9aa3a5,0x5b5552)
      a.box(s*44.2,30.9,-6,1.7,.12,1.7,0x5b5552)
    }
    const e=a.at(s*block,0,s*Math.PI/2),q=(d:number,y:number)=>e.pt(-s*d,y,0)
    const u=side.upper
    e.panel(-s*(u-depth)/2,terrace,0,depth+u,eaves-terrace,pink)
    const m=(u-depth)/2,o=[q(s>0?u:-depth,eaves),q(s>0?-depth:u,eaves),q(m,ridge-.25)] as const
    b.triangle(o[0],o[1],o[2],pink)
    e.ledge(-s*m,eaves-.05,.3,depth+1,.75,.65,tint(pink,.93))
    if(near)for(const t of [-1,1])e.beam(-s*m+t*(depth/2+1),top-.25,.3,-s*m,ridge-.18,.3,.34,tint(pink,.9))
    // Окно щипца, у шахты снято на обоих торцах.
    if(near)upperWindow(e,s*2.3,22.05,0,1.5,1.25,0xe8e0e0)
  }
}

/** Угловая лоджия: колонны на улицу, арка и проём в торце. */
function corner(a:Elevation,s:number,low:number,near:boolean){
  const b=a.b,inner=s*block,outer=s*wing,x=(inner+outer)/2,w=wing-block,back=-7,front=loggia+1.08
  a.panel(x,low,front,w,-low,plinth,MASONRY,w/1.26,-low/.64)
  const flat=(y:number,d0:number,d1:number,c:number,up=true)=>{
    const l=Math.min(inner,outer),r=Math.max(inner,outer)
    if(up)b.quad(a.pt(l,y,d1),a.pt(r,y,d1),a.pt(r,y,d0),a.pt(l,y,d0),c)
    else b.quad(a.pt(l,y,d0),a.pt(r,y,d0),a.pt(r,y,d1),a.pt(l,y,d1),c)
  }
  flat(0,back,front,stone)
  a.panel(x,0,back,w,capital,0xb48f49)
  const i=a.at(inner,0,s*Math.PI/2)
  i.panel(-s*(back+side.column+1)/2,low,0,side.column+1-back,capital-low,ochre)
  flat(capital,back,front-1.6,0x9c8049,false)
  // Плита второго яруса с балюстрадой.
  a.ledge(x,7.35,loggia-.55,w,1.05,.7,ochre)
  flat(8.35,back,loggia-.5,stone)
  flat(7.4,back,loggia-.5,0x9c8049,false)
  // Антаблемент лежит прямо на колоннах.
  a.ledge(x,capital,loggia,w,1.45,1.35,wall)
  a.ledge(x+s*.3,cornice,loggia+.25,w+.6,1.15,2.1,ochre)
  flat(terrace+.02,back,loggia,0x9a9489)
  if(!near){
    for(const c of loggiaColumns)prism(a,s*c,loggia)
    a.box(x,terrace,loggia+.1,w,1.45,.25,pink)
    return
  }
  for(const c of loggiaColumns)column(a,s*c,loggia,true)
  for(const c of [48,52.1,56.1]){
    a.panel(s*c,.05,back+.03,1.5,2.6,frame)
    a.glass(s*c,.15,back+.05,1.35,2.4,1,1,0x4c5257,OFFICE)
    for(const y of [5.1,9.5]){
      a.panel(s*c,y,back+.03,1.6,2.4,frame)
      a.glass(s*c,y+.06,back+.05,1.48,2.28,1,1,0x4c5257,OFFICE)
      bars(a,s*c,y,back+.06,1.6,.52,2.4,3,frame)
    }
  }
  for(let k=1;k<loggiaColumns.length;k++){
    const l=s*loggiaColumns[k-1],r=s*loggiaColumns[k]
    balustrade(a,Math.min(l,r),Math.max(l,r),0,.82,loggia,stone,1)
    balustrade(a,Math.min(l,r),Math.max(l,r),8.35,1.05,loggia-.55,stone,1)
  }
  const n=Math.round(w/.85)
  for(let k=0;k<n;k++)a.box(inner+s*w*(k+.5)/n,cornice-.38,loggia+.75,.36,.4,.55,stone)
  balustrade(a,Math.min(inner,outer),Math.max(inner,outer),terrace+.1,1.35,loggia+.1,pink,5)
}

/** Торцевая стена крыла. P отсчитан от переднего угла вглубь. */
function end(a:Elevation,s:number,length:number,near:boolean,earth:(p:number)=>number){
  const e=a.at(s*(wing+.03),0,s*Math.PI/2),b=a.b,start=1.05
  const strip=(l:number,r:number,y:number,h:number,c:number=pink,d=0)=>e.panel(s*(l+r)/2,y,d,r-l,h,c)
  const low=Math.min(...[0,.5,1].map(t=>earth(t*length)))-.5,top=terrace
  // Розовый цоколь, выше светлая стена с двумя проёмами лоджии.
  strip(-.6,length,low,-.15-low,rose,.05)
  const [al,ar,ol,or]=[3.03,6.75,3.24,5.65],r=(ar-al)/2,m=(al+ar)/2,spring=5.6
  if(near){
    strip(start,al,-.15,top+.15);strip(ar,length,-.15,top+.15)
    strip(al,ar,7.6,1.8);strip(al,ol,9.4,4.55);strip(or,ar,9.4,4.55);strip(al,ar,13.95,top-13.95)
    for(let i=0;i<8;i++){
      const p=(k:number)=>{const t=Math.PI*k/8;return [s*m-Math.cos(t)*r,spring+Math.sin(t)*r] as const}
      const [x0,y0]=p(i),[x1,y1]=p(i+1)
      b.quad(e.pt(x0,y0,0),e.pt(x1,y1,0),e.pt(x1,7.6,0),e.pt(x0,7.6,0),pink)
      b.quad(e.pt(x0,y0,-.6),e.pt(x1,y1,-.6),e.pt(x1,y1,0),e.pt(x0,y0,0),ochre)
    }
    // Толщина стены в проёмах и её внутренняя сторона.
    for(const [l,q,y,h] of [[al,ar,0,spring],[ol,or,9.4,4.55]])for(const k of [-1,1]){
      const x=s*m+k*(q-l)/2
      const c=[e.pt(x,y,k>0?0:-.6),e.pt(x,y,k>0?-.6:0),e.pt(x,y+h,k>0?-.6:0),e.pt(x,y+h,k>0?0:-.6)] as const
      b.quad(c[1],c[0],c[3],c[2],ochre)
    }
    const back=e.at(0,-.6,Math.PI),hide=(l:number,q:number,y:number,h:number)=>back.panel(-s*(l+q)/2,y,0,q-l,h,ochre)
    hide(start,al,0,capital);hide(ar,8.6,0,capital);hide(al,ar,7.6,1.8);hide(al,ar,13.95,.4)
    e.arc(s*m,spring,.04,r,.36,0xe9e1e1,r,0,Math.PI,8)
    for(const k of [-1,1])e.ledge(s*m+k*(r+.3),spring-.7,.08,.95,.7,.24,0xe3dada)
    balustrade(e,s*m-r,s*m+r,0,.82,-.3,0xe3dada,1)
  }else{
    strip(start,length,-.15,top+.15)
    strip(al,ar,.8,6.2,0x7d6a45,.03);strip(ol,or,9.4,4.55,0x7d6a45,.03)
  }
  const line=(l:number,q:number,y:number,h:number,d:number)=>e.ledge(s*(l+q)/2,y,d/2,q-l,h,d,0xe3dada)
  line(-.6,length,-.3,.28,.18)
  line(1,length+.3,16.75,.55,.7)
  if(near){
    line(start,length,14.2,.16,.14);line(start,length,15.2,.22,.2)
    line(-.4,8.9,16.35,.85,.95)
    for(let i=0;i<10;i++)e.box(s*(.2+i*.88),15.95,.3,.36,.42,.55,0xe3dada)
    const n=Math.round((length-1)/2.62)
    balustrade(e,Math.min(s,s*length),Math.max(s,s*length),terrace+.1,1.35,.05,0xe3dada,n)
  }else e.box(s*length/2,terrace,.05,length,1.4,.22,pink)
  // На короткой стене переплёты белые, на длинной тёмные.
  const north=s>0,sash=north?0xeeeae8:frame
  const glass=(p:number,w:number,y:number,h:number,cols:number,rows:number)=>{
    if(y<earth(p+w/2)+.25)return
    const x=s*(p+w/2)
    e.panel(x,y,.03,w,h,near?sash:pane)
    if(!near)return
    e.glass(x,y+.05,.05,w-.1,h-.1,1,1,pane,OFFICE)
    bars(e,x,y,.065,w,w/cols*(cols>3?2:1),h,rows,sash)
    e.ledge(x,y-.12,.06,w+.2,.12,.16,0xe3dada)
  }
  const first=north?7.95:12.4,pitch=north?4.54:4.5
  if(!north)for(const [y,h] of [[.8,2.4],[5.1,2.48],[9.55,2.45],[13.95,1.9]])glass(8.15,1.78,y,h,3,3)
  for(let p=first;p+2.2<length;p+=pitch){
    glass(p,2.12,north?9.38:9.5,north?4.5:3.45,4,north?7:6)
    glass(p+.15,1.8,5.12,2.45,3,3)
    glass(p+.15,1.8,.8,2.4,3,3)
  }
  if(near)glass(5.2,1.5,-2.2,1.6,3,3)
}

function portal(a:Elevation,low:number,near:boolean){
  const d=middle.column+1.25,back=middle.wall,b=a.b,sill=-.95
  a.box(0,sill,(d+back)/2,5.94,5.7-sill,d-back,ochre)
  a.ledge(0,5.7,(d+back)/2+.15,6.9,.75,d-back+.5,ochre)
  const n=near?10:4
  const p=(k:number,z:number)=>{const t=Math.PI*k/n;return a.pt(-Math.cos(t)*2.4,6.45+Math.sin(t)*1.5,z)}
  for(let i=0;i<n;i++){
    b.triangle(a.pt(0,6.45,d),p(i+1,d),p(i,d),ochre)
    b.quad(p(i,d+.15),p(i+1,d+.15),p(i+1,back),p(i,back),0xb9b4a6)
  }
  // Крыльцо из пяти ступеней, нижняя уходит в землю.
  for(let i=near?0:4;i<6;i++){
    const w=9+i*1.02,z=d+.75+i*.34
    a.box(0,i===5?low-.4:sill-.2*(i+1),(back+z)/2,w,i===5?sill-1-low+.4:.2,z-back,i%2?0xb58f7e:0xbd9886)
  }
  if(!near){
    a.panel(0,sill,d+.03,1.86,3.58,0x5a2024)
    return
  }
  a.arc(0,6.5,d+.05,2.15,.22,relief,1.25,0,Math.PI,10)
  a.ledge(0,5.3,d+.05,6.1,.2,.2,trim)
  // Светлая арка с замками, глубокая ниша, красная дверь.
  a.arc(0,2.7,d+.03,1.35,.95,stone,1.35,0,Math.PI,10)
  for(const s of [-1,1]){
    a.panel(s*1.82,sill,d+.03,.95,2.7-sill,stone)
    for(let i=0;i<5;i++)a.panel(s*1.82,sill+.6*(i+1),d+.045,.95,.045,trim)
    a.disk(s*2.55,6.75,d+.2,.3,relief,.3,8)
    // Поручни крыльца.
    a.beam(s*4.2,0,d+.7,s*6.2,-1,d+2.3,.06,0xb9bcbc)
    a.box(s*4.2,sill-.1,d+.7,.06,1.05,.06,0xb9bcbc)
  }
  a.panel(0,sill,d+.035,2.7,2.7-sill,trim)
  a.disk(0,2.7,d+.035,1.35,trim,1.35,12)
  a.panel(0,sill,d+.05,1.86,3.58,0x6e1f24)
  a.glass(0,1.7,d+.07,1.7,.85,1,1,0xaeb4b6,OFFICE)
  for(const s of [-1,1])a.glass(s*.44,sill+.15,d+.07,.72,2.3,1,1,0x4b3638,OFFICE)
  a.panel(-2.05,1.05,d+.08,1.1,1,0xe9e7e0)
}

/** Дворовая сторона не снята: гладкая штукатурка и ровный ряд окон. */
function yard(a:Elevation,w:number,low:number,top:number,rows:number[],near:boolean,earth=(_:number)=>-9){
  const n=Math.max(2,Math.round(w/4.6))
  if(!near)return a.panel(0,low,0,w,top-low,0xcfc4ba,WINDOWS,n,Math.round((top-low)/4))
  a.panel(0,low,0,w,top-low,0xcfc4ba)
  for(let i=0;i<n;i++)for(const y of rows){
    const x=w*((i+.5)/n-.5)
    if(y<earth(x)+.25)continue
    a.panel(x,y,.03,1.8,1.95,frame)
    a.glass(x,y+.07,.05,1.66,1.81,1,1,pane,OFFICE)
  }
}

/** Наружные блоки там, где их видно на фронтальном и северном кадрах. */
const units:[number,number][]=[[-6.2,12.7],[-3.55,12.7],[-1.6,12.9],[4.2,12.75],[8.6,12.75],[-3.4,8.6],
  [5.1,8.5],[9.6,8.5],[-3.6,4.4],[5,4.45],[-8.7,8.6],[27.7,12.5],[32.6,12.6],[37.3,12.6],[41.7,12.7],
  [24.9,8.6],[28,8.6],[32.3,8.6],[37.1,8.6],[24.9,4.4],[36.9,4.5],[41.7,4.6]]

function signs(a:Elevation,own:Address[]){
  // Синяя табличка с номером читается на северном торце.
  a.at(wing+.03,0,Math.PI/2).sign(own,1.85,1.35,.06,.62,.62,'32','#24407c','#f2f4f8','bold 34px Arial')
  const d=middle.upper+.05,ink='#80602c'
  const word=(x:number,y:number,w:number,h:number,text:string,at=d,size=36)=>
    // Буквы растянуты по промеру, поля холста не в счёт.
    a.sign(own,x,y,at,w*256/Math.min(243,size*.72*text.length),h,text,'',ink,`${size}px Arial`)
  for(const [l,r,text] of [[-14.3,-9.35,'ИНСТИТУТ'],[-8.25,-3.7,'ГОРНОГО'],[-2.7,-.1,'ДЕЛА'],
    [.85,6.5,'АКАДЕМИИ'],[7.4,9.95,'НАУК'],[10.85,14.3,'С·С·С·Р']] as const)word((l+r)/2,26.65,r-l,.95,text)
  word(-3.75,29.58,1.7,.75,'1951',d+.06);word(3.75,29.58,1.7,.75,'1954',d+.06)
  for(const [x,at,name,last] of [[-8.9,d,'МИХАИЛ ВАСИЛЬЕВИЧ','ЛОМОНОСОВ'],
    [8.9,d,'АЛЕКСАНДР ПЕТРОВИЧ','КАРПИНСКИЙ'],[-32.7,side.upper+.05,'БОРИС ИВАНОВИЧ','БОКИЙ']] as const){
    word(x,23.55,2.7,.42,name,at+.05,30)
    word(x,23.1,2.2,.5,last,at+.05)
  }
}

export function institute(b:Batch,f:Feature,plates?:Address[]){
  if(!isInstitute(f))return false
  const near=!!plates,level=b.level??0
  eachWall(b,f.p,(a,_,i)=>{
    if(i)return
    const door=a.at(0,3)
    // Верх цоколя на два метра выше земли у крыльца.
    const zero=ground(door.x,door.z)+2.15
    const earth=(x:number,d:number)=>{const p=a.at(x,d);return ground(p.x,p.z)-zero}
    b.level=zero
    const low=Math.min(earth(-wing,2),earth(0,4),earth(wing,2))-.6
    b.plane(f.p,terrace+.03,0x85827b,FELT)
    for(const s of [-1,1]){
      const l=Math.min(s*bay,s*block),r=Math.max(s*bay,s*block)
      order(a,l,r,sideBays.map(x=>s*x),sideColumns.map(x=>s*x),side,low,near)
      for(const [x,ys] of [[24.2,[18.55,22.3]],[28.85,[18.55,22.3]],[33.45,[18.55]],[38.15,[18.55]],[42.8,[18.55,22.3]]] as const)
        for(const y of ys)if(near)upperWindow(a,s*x,y,side.upper);else a.panel(s*x,y,side.upper+.03,2,1.85,frame)
      // Уступ среднего ризалита.
      const step=a.at(s*bay,0,s*Math.PI/2),t=middle.column+1.08
      step.panel(-s*(t+side.wall)/2,low,0,t-side.wall,-low,plinth)
      step.panel(-s*(middle.wall+side.wall)/2,0,0,middle.wall-side.wall,terrace,ochre)
      step.panel(-s*(middle.upper+side.wall)/2,terrace,0,middle.upper-side.wall,eaves-terrace,wall)
      const out=a.at(s*block,0,s*Math.PI/2),g=side.column+1.08
      out.panel(-s*(g+loggia)/2,low,0,g-loggia,-low,plinth)
      if(near){
        panelRelief(a,s*35.75,side.upper)
        a.box(s*(bay+.2),low,side.upper+.75,.17,eaves-low,.17,0xaab0b2)
      }else a.panel(s*35.75,22.3,side.upper+.04,9.5,2.9,relief)
      corner(a,s,low,near)
      const length=Math.hypot(f.p[s<0?2:12]-f.p[s<0?0:14],f.p[s<0?3:13]-f.p[s<0?1:15])
      end(a,s,length,near,p=>earth(s*wing,-p))
    }
    order(a,-bay,bay,both(risalitBays),both(risalitColumns),middle,low,near)
    for(const x of both(risalitBays)){
      const tall=x===0||Math.abs(x)===5||Math.abs(x)===18.85
      for(const y of tall?[18.55,22.3]:[18.55])if(near)upperWindow(a,x,y,middle.upper);else a.panel(x,y,middle.upper+.03,2,1.85,frame)
    }
    roofs(a,near)
    portal(a,low,near)
    // Задняя стена верхних этажей не снята, окна условны.
    const rear=a.at(0,-depth,Math.PI)
    yard(rear,block*2,terrace,eaves+.9,[18.55,22.3],near)
    if(near){
      for(const s of [-1,1])panelRelief(a,s*11.95,middle.upper)
      pedimentRelief(a,middle.upper)
      a.panel(0,26.2,middle.upper+.03,29.5,.07,trim)
      for(const [x,y] of units){
        const d=(Math.abs(x)<bay?middle:side).wall+.3
        a.box(x,y,d,.85,.6,.36,0xe4e4df)
        a.disk(x-.12,y+.3,d+.19,.22,0x4a4d50,.22,7)
      }
    }else for(const [x,y,w1,h] of [[-11.95,22.3,9.5,2.9],[11.95,22.3,9.5,2.9],[0,28.2,17,1.6]])
      a.panel(x,y,middle.upper+.04,w1,h,relief)
    if(plates){
      const own:Address[]=[]
      signs(a,own)
      // Общий код поднимет таблички на отметку земли в центре дома.
      for(const t of own)plates.push({...t,y:t.y+zero-level})
    }
  })
  // Дворовые стены крыльев на снимки не попали.
  eachWall(b,f.p,(a,w,i)=>{
    if(i<4||i>12)return
    yard(a,w,-3,terrace,floors.map(([y])=>y).slice(0,i===8?4:3),near,
      x=>{const p=a.at(x,.5);return ground(p.x,p.z)-b.level!})
  })
  b.level=level
  return true
}
