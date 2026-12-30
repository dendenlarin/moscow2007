import {gridKey} from '../math.ts'
import {diet,isDiet,isDietTower} from '../world/cheryomushkinskaya-11.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,FELT,GLASS,GRAIN,OFFICE,PANE,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

const panel=0xc6ced1,strip=0xd6dad9,slab=0xc9cdcd,shade=0x5b666c,frame=0xe4e6e3,dark=0x30383d
const storey=2.93,floors=16

function light(a:Elevation,x:number,y:number,w:number,h:number,n:number){
  a.panel(x,y-.05,.02,w+.1,h+.1,shade)
  a.panel(x,y,.035,w,h,frame)
  const u=(w-.06*(n+1))/n
  for(let i=0;i<n;i++)a.glass(x-w/2+.06+u/2+i*(u+.06),y+.06,.05,u,h-.12,1,1,0x46515a,PANE)
}

/** Столбец лоджий в выступающей коробке. Верх на высоту технического
 * этажа выше парапета, задняя стена утоплена. */
function loggias(a:Elevation,l:number,r:number,out:number,back:number,h:number,glazed:boolean,near:boolean){
  const x=(l+r)/2,w=r-l,top=h+2.5,depth=out-back
  const cheek=(s:number,x:number)=>{
    const c=a.at(x,(out+back)/2,s*Math.PI/2)
    c.panel(0,-.6,0,depth,top+.6,panel)
  }
  cheek(-1,l);cheek(1,r)
  if(!near){
    a.panel(x,-.6,out,w,top+.6,panel)
    a.panel(x,.9,out+.03,w-.4,h-3.3,0x9aa6ad,WINDOWS,2,floors)
    return
  }
  // Внутренние щёки, задняя стена и глухой верх.
  cheek(1,l+.16);cheek(-1,r-.16)
  a.panel(x,-.6,back,w,top+.6,tint(panel,.72))
  for(const q of [l+.08,r-.08])a.panel(q,-.6,out,.16,top+.6,strip)
  a.ledge(x,top-.22,(out+back)/2,w,.22,depth,strip)
  for(let k=0;k<floors;k++){
    const y=h-5.25-storey*k
    a.ledge(x,y-.18,(out+back)/2,w-.1,.18,depth-.05,slab)
    a.panel(x,y+.04,out+.05,w-.45,.98,slab)
    a.b.quad(a.pt(r-.22,y+.04,out-.02),a.pt(l+.22,y+.04,out-.02),a.pt(l+.22,y+1.02,out-.02),a.pt(r-.22,y+1.02,out-.02),tint(slab,.7))
    a.box(x,y+1.02,out+.015,w-.4,.05,.09,strip)
    if(glazed&&k!==9){
      // Остекление разное, на пятом сверху этаже бурое.
      const c=k===4?0x8a5534:k%3===1?frame:0x6c7276,n=k%2?7:5,u=(w-.5)/n
      a.panel(x,y+1.07,out-.03,w-.4,1.5,c)
      for(let i=0;i<n;i++)a.glass(x-(w-.5)/2+u*(i+.5),y+1.12,out-.01,u-.08,1.38,1,1,0x46515a,PANE)
      continue
    }
    a.glass(x-w*.2,y+.85,back+.03,1.5,1.35,1,1,0x46515a,PANE)
    a.panel(x+w*.16,y,back+.02,.85,2.2,frame)
    a.glass(x+w*.16,y+.75,back+.04,.65,1.35,1,1,0x46515a,PANE)
  }
}

// Шестнадцать этажей, шаг 2,93 м. Дальние от улицы стороны не видны
// на снимках и повторяют видимые.
function tower(b:Batch,f:Feature,near:boolean){
  const h=f.height
  b.plane(f.p,h-.3,0x74726d,FELT)
  eachWall(b,f.p,(a,w)=>{
    const long=w>25
    // Простенки по сторонам от коробки лоджий.
    const gap=long?[-3.6,3.5]:[w/2-7.6,w/2-.6]
    for(const [l,r] of [[-w/2,gap[0]],[gap[1],w/2]]){
      a.panel((l+r)/2,-.6,0,r-l,h+.6,panel,GRAIN,(r-l)/6,h/6)
      if(!near)continue
      for(let k=0;k<=floors;k++)a.panel((l+r)/2,h-5.4-storey*(k-1),.012,r-l,long?.3:.06,long?strip:0x99a09c)
      const seams=long?[-15.2,-10.4,10.4,15.2]:[w/2-11.5]
      for(const x of seams)if(x>l&&x<r)a.panel(x,-.5,.014,.06,h+.4,strip)
      a.box((l+r)/2,h-.02,-.12,r-l,.1,.34,0x8d9393)
    }
    if(long){
      loggias(a,-3.6,3.5,1.2,-.7,h,false,near)
      for(const [x,u,n] of [[-12.3,1.2,1],[-7,3.6,3],[7,3.6,3],[12.3,1.2,1]]){
        if(near)for(let k=0;k<floors;k++)light(a,x,h-4.3-storey*k,u,1.35,n)
        else a.panel(x,h-2.95-storey*floors,.03,u,storey*floors,0x93a0a8,WINDOWS,n>1?2:1,floors)
      }
    }else loggias(a,w/2-7.6,w/2-.6,.4,-1,h,true,near)
  })
}

const blue=0x5d9cc0,pale=0x92bfd6,wing=0x7fb2d3,cap=0x9c9f9e
// Стык высокого зала и северного крыла: продолжение стены у входа.
const seam=[-1440.25,6869.58]

function stall(w:Elevation,near:boolean,plates?:Address[]){
  const [x,,z]=w.pt(0,0,1.8),y=ground(x,z)-w.b.level!,a=w
  const l=4.8,d=2.4,c=1.8,front=c+d/2,white=0xe9e8e2
  a.box(0,y-.4,c,l,3,d,white,0x9b9c98)
  if(!near)return
  a.box(0,y+2.24,c,l+.08,.42,d+.08,0xf0e4b4,0x9b9c98)
  a.sign(plates!,0,y+2.27,front+.06,l-.2,.36,'КУРЫ-ГРИЛЬ · ШАУРМА · ЧЕБУРЕКИ','#f0e4b4','#a92a22')
  a.panel(-1.65,y+1.05,front+.02,1.3,1.1,0xd58b25)
  a.panel(.75,y+1,front+.02,3,1.15,frame)
  for(let i=0;i<4;i++)a.glass(-.36+i*.74,y+1.05,front+.04,.66,1.05,1,1,0x3c3a35,OFFICE)
  a.box(.75,y+.92,front+.14,3,.06,.32,0x6d6a64)
  a.b.quad(a.pt(-.8,y+2.02,front+1),a.pt(2.5,y+2.02,front+1),a.pt(2.4,y+2.22,front),a.pt(-.8,y+2.22,front),0xd9dbd8)
  a.b.quad(a.pt(2.5,y+2.02,front+1),a.pt(-.8,y+2.02,front+1),a.pt(-.8,y+2.22,front),a.pt(2.4,y+2.22,front),0xaaa9a4)
  const side=a.at(-l/2,c,-Math.PI/2)
  side.panel(0,y,.02,.75,2,dark)
  for(const s of [-1,1])side.panel(s*.78,y+1.05,.02,.42,1.05,0xd58b25)
}

// Проёмы и вывески отсчитаны от северного угла, где вход.
function street(a:Elevation,w:number,near:boolean,plates?:Address[]){
  const h=diet.height,low=2.75,inset=-.35,x=(s:number)=>s-w/2,entry=3.6
  a.panel(0,low,0,w,h-low,pale)
  a.box(0,h,-.1,w,.14,.34,cap)
  const signs=(n:Elevation)=>{
    n.box(x(6),3.8,.09,5.15,1.55,.18,0xa42a28)
    n.box(x(14.1),3.55,.12,5.4,1.75,.24,0x272c45)
  }
  signs(a)
  const first=4,pitch=1.87,u=1.3,count=9
  if(!near){
    a.panel(0,-.6,0,w,low+.6,blue)
    for(let i=0;i<count;i++)a.panel(x(first+i*pitch+u/2),.55,.03,u,2.1,0x6b767b,GLASS,.5,.25)
    a.panel(x(entry/2),0,.03,entry,low,dark)
    return
  }
  a.b.quad(a.pt(-w/2,low,inset),a.pt(w/2,low,inset),a.pt(w/2,low,0),a.pt(-w/2,low,0),tint(pale,.55))
  // Стена под фризом стоит чуть глубже, окна утоплены ещё на 25 см.
  const wall=(p:number,q:number,y=-.6,t=low)=>q>p&&a.panel(x((p+q)/2),y,inset,q-p,t-y,blue)
  wall(entry,first);wall(first+(count-1)*pitch+u,w)
  for(let i=0;i<count;i++){
    const s=first+i*pitch,c=x(s+u/2),d=inset-.25
    wall(s,s+u,-.6,.55);if(i<count-1)wall(s+u,s+pitch)
    for(const q of [-1,1]){
      const p=[a.pt(c+q*u/2,.55,q<0?inset:d),a.pt(c+q*u/2,.55,q<0?d:inset),a.pt(c+q*u/2,low,q<0?d:inset),a.pt(c+q*u/2,low,q<0?inset:d)] as const
      a.b.quad(p[0],p[1],p[2],p[3],tint(blue,.7))
    }
    a.panel(c,.55,d,u,low-.55,dark)
    a.glass(c,.62,d+.02,u-.12,1.5,1,1,0x4a4c46,OFFICE)
    a.panel(c,2.2,d+.02,u-.12,.4,0x4b3734)
    a.box(c,.5,inset-.05,u+.06,.07,.4,0xb9b4a6)
  }
  // Угловой вход под нависающим фризом.
  const back=-3.2
  a.box(x(entry/2),-.5,(back+.3)/2,entry,.52,.3-back,0x8f8f89)
  a.panel(x(entry/2),-.6,back,entry,low+.6,tint(blue,.75))
  const side=a.at(x(entry),(back+inset)/2,-Math.PI/2)
  side.panel(0,-.6,0,inset-back,low+.6,tint(blue,.85))
  a.b.quad(a.pt(x(0),low,back),a.pt(x(entry),low,back),a.pt(x(entry),low,inset),a.pt(x(0),low,inset),0x59686f)
  a.panel(x(1.9),0,back+.03,1.7,2.15,frame)
  for(const q of [-1,1])a.glass(x(1.9)+q*.41,.12,back+.05,.72,1.95,1,1,0x3b3d3a,OFFICE)
  a.panel(x(1.9),2.25,back+.05,2.3,.4,0xc9a92c)
  // Вывески 2005 года. Мелкие строки на снимках не читаются.
  a.sign(plates!,x(6),4.2,.19,4.85,1.02,'САМОХВАЛ','#a42a28','#ece7dc')
  a.panel(x(6),3.88,.19,4.7,.24,0xd9d3c8)
  a.panel(x(14.1),4.45,.245,5.25,.78,0x4f86b4)
  a.sign(plates!,x(14.75),4.05,.255,3.9,1.12,'ДИЕТА','#34506f','#f4dc4a')
  a.sign(plates!,x(14.75),3.64,.255,3.9,.32,'МАГАЗИН ПРОДУКТЫ','#272c45','#e9cf52')
  a.tag(plates!,x(21.5),3.3,.03,'Большая Черёмушкинская|11 к3',1.6,.3)
}

function shop(b:Batch,f:Feature,plates?:Address[]){
  const near=!!plates,h=diet.height,p=f.p,pt=(i:number)=>[p[i*2],p[i*2+1]]
  // Порядок вершин контура: 0 двор, 1 юг, 2 вход, 3 стык с крылом.
  const main=new Float32Array([0,1,2,3].flatMap(pt).concat(seam))
  const north=new Float32Array([3,4,5,6,7,8,9].flatMap(pt).concat(seam))
  b.plane(main,h-.05,0x77736b,FELT)
  b.plane(north,diet.wing-.05,0x77736b,FELT)
  const mid=(i:number,j:number)=>{const [x,z]=pt(i),[u,v]=pt(j);return [(x+u)/2,(z+v)/2]}
  const is=(a:Elevation,m:number[])=>Math.hypot(a.x-m[0],a.z-m[1])<.1
  eachWall(b,main,(a,w)=>{
    if(is(a,mid(1,2)))return street(a,w,near,plates)
    if(is(a,mid(2,3))){
      // Слева глухая часть, справа сквозной угол входа.
      const open=near?3.2:0,s=w-open
      a.panel(-open/2,-.6,0,s,3.35,blue)
      a.panel(0,2.75,0,w,h-2.75,blue)
      if(near){
        const inner=a.at(w/2-open,-1.8,Math.PI/2)
        inner.panel(0,-.6,0,3.6,3.35,tint(blue,.8))
      }
    }else a.panel(0,-.6,0,w,h+.6,blue)
    a.box(0,h,-.1,w,.14,.34,cap)
  })
  eachWall(b,north,(a,w)=>{
    if(w>30)return // стык с залом
    a.panel(0,-.6,0,w,diet.wing+.6,wing)
    if(near){
      a.panel(0,-.6,.015,w,1.2,0x2f3f4d)
      a.panel(0,2.95,.012,w,.035,0x5f8fae)
      a.box(0,diet.wing,-.1,w,.14,.34,cap)
    }
    if(is(a,mid(3,4)))stall(a.at(w/2-3.8,0),near,plates)
  })
}

export function dietBlock(b:Batch,f:Feature,plates?:Address[]){
  if(isDietTower(f))tower(b,f,!!plates)
  else if(isDiet(f))shop(b,f,plates)
  else return false
  return true
}

// Оси уличной стены: от входа на юг и от стены к проезжей части.
const entry=[-1472.1,6848.1],south=[-.5435,.8394],out=[-.8394,-.5435]
const booth={x:-1467.6,z:6846.5}
const cells=new Set([[0,0],[0,8],[10,0],[10,8],[20,0],[20,8],[-8,0]].map(([s,d])=>
  gridKey(Math.floor((entry[0]+south[0]*s+out[0]*d)/CELL),Math.floor((entry[1]+south[1]*s+out[1]*d)/CELL))))

/** Ларёк получает столкновения, перед витринами и у ларька нет деревьев. */
export function dietYard(key:number,decor:Decor){
  if(!cells.has(key))return
  decor.plants=decor.plants.filter(p=>{
    const x=p.x-entry[0],z=p.z-entry[1],s=x*south[0]+z*south[1],d=x*out[0]+z*out[1]
    return !(s>3.5&&s<19&&d>-1&&d<8)&&Math.hypot(p.x-booth.x,p.z-booth.z)>4.5
  })
  if(gridKey(Math.floor(booth.x/CELL),Math.floor(booth.z/CELL))===key)
    decor.obstacles.push({...booth,w:4.8,d:2.4,heading:Math.atan2(south[1],south[0])})
}
