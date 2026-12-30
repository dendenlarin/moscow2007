import {ground} from '../world/relief.ts'
import {cellOf} from '../world/rio.ts'
import {Elevation} from './architecture.ts'
import {Batch,GRAIN,LIT,tint,type P3,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

/** Памятник водителям у ворот бывшего автокомбината № 23, открыт
 * 5 ноября 1988 года. X направлен вперёд по ходу машины, поэтому
 * левый борт смотрит к улице. Вид взят со снимка 25 марта 2013 года. */
export const zis={x:-1238.5,z:6586.5,turn:.601}
const green=0x3a3a2b,shade=0x25261d,rubber=0x1f1f1d,stone=0xa3a5a6,band=0x43474b,deck=2.62
// База ЗиС-5 3,81 м. Передние колёса стоят у самого края постамента.
const front=1.95,back=front-3.81,radius=.45

/** Точка профиля постамента: перед скошен, зад с изломом внутрь. */
const nose=(t:number)=>front-.3+.97*t
const tail=(t:number)=>back-.73+(t<.46?.3*t/.46:.3-.37*(t-.46)/.54)
const half=(t:number)=>.98+.09*t
function pedestal(a:Elevation,near:boolean){
  const p=(x:number,y:number,d:number)=>a.pt(x,y,d)
  // Низ уходит в землю, чтобы на склоне не было щели.
  a.box((nose(0)+tail(0))/2,-.5,0,nose(0)-tail(0),.52,half(0)*2,tint(stone,.6))
  // Шесть рядов гранита. Верхний узкий, нижний высокий, между ними пять тёмных поясов.
  const rows=[0,.73,1.14,1.55,1.96,2.37,deck],dark=.066
  const belt=(y0:number,y1:number,c:Paint,seams:number)=>{
    const s=y0/deck,t=y1/deck,n0=nose(s),n1=nose(t),b0=tail(s),b1=tail(t),w0=half(s),w1=half(t)
    const u=(n0-b0)/1.1,h=(y1-y0)/1.1
    a.b.quad(p(b0,y0,w0),p(n0,y0,w0),p(n1,y1,w1),p(b1,y1,w1),c,GRAIN,u,h,y0)
    a.b.quad(p(n0,y0,-w0),p(b0,y0,-w0),p(b1,y1,-w1),p(n1,y1,-w1),c,GRAIN,u,h,y0)
    a.b.quad(p(n0,y0,w0),p(n0,y0,-w0),p(n1,y1,-w1),p(n1,y1,w1),tint(c,1.06),GRAIN,1.8,h,y0)
    a.b.quad(p(b0,y0,-w0),p(b0,y0,w0),p(b1,y1,w1),p(b1,y1,-w1),tint(c,.94),GRAIN,1.8,h,y0)
    if(!near||!seams)return
    // Швы облицовки идут вразбежку.
    const line=tint(c,.55),k=.009
    for(let i=0;i<7;i++){
      const f=(i+(seams%2?.35:.8))/7,x0=b0+(n0-b0)*f,x1=b1+(n1-b1)*f
      for(const m of [1,-1]){
        const q=[p(x0-m*k,y0,m*(w0+.004)),p(x0+m*k,y0,m*(w0+.004)),p(x1+m*k,y1,m*(w1+.004)),p(x1-m*k,y1,m*(w1+.004))] as const
        a.b.quad(...q,line)
      }
    }
    for(const f of seams%2?[-.3,.35]:[0]){
      const w=f*w0*2
      a.b.quad(p(n0+.004,y0,w+k),p(n0+.004,y0,w-k),p(n1+.004,y1,w-k),p(n1+.004,y1,w+k),line)
      a.b.quad(p(b0-.004,y0,w-k),p(b0-.004,y0,w+k),p(b1-.004,y1,w+k),p(b1-.004,y1,w-k),line)
    }
  }
  for(let i=1;i<rows.length;i++){
    const top=rows[i]-(i<rows.length-1?dark:0)
    belt(rows[i-1],top,tint(stone,.97+.03*(i%2)),i)
    if(top<rows[i])belt(top,rows[i],band,0)
  }
  a.b.quad(p(tail(1),deck,half(1)),p(nose(1),deck,half(1)),p(nose(1),deck,-half(1)),p(tail(1),deck,-half(1)),tint(stone,1.05),GRAIN,3,1.2)
}

/** Колесо со ступицей, белым кольцом и шестью окнами в диске. */
function wheel(a:Elevation,x:number,d:number,w:number,near:boolean){
  const n=near?22:10,y=deck+radius
  const p=(i:number,k:number,r:number):P3=>a.pt(x+Math.cos(i*Math.PI*2/n)*r,y+Math.sin(i*Math.PI*2/n)*r,d+k)
  const ring=(k:number,r0:number,r1:number,c:number,s:number)=>{
    for(let i=0;i<n;i++){
      if(s>0)a.b.quad(p(i,k,r1),p(i+1,k,r1),p(i+1,k,r0),p(i,k,r0),c)
      else a.b.quad(p(i+1,k,r1),p(i,k,r1),p(i,k,r0),p(i+1,k,r0),c)
    }
  }
  for(let i=0;i<n;i++)a.b.quad(p(i,w/2,radius),p(i,-w/2,radius),p(i+1,-w/2,radius),p(i+1,w/2,radius),i%2?rubber:tint(rubber,1.5))
  for(const s of [1,-1]){
    const k=s*w/2
    ring(k,.25,radius,rubber,s)
    ring(k+s*.004,.235,.27,0xc9c8c0,s)
    ring(k-s*.03,.001,.25,0x2b2d2b,s)
    if(!near)continue
    const e=s>0?a:a.at(0,0,Math.PI),u=s*x,q=s*d+w/2
    for(let i=0;i<6;i++){
      const t=i*Math.PI/3
      e.disk(u+Math.cos(t)*.17,y+Math.sin(t)*.17,q-.026,.035,0x0c0d0c,.035,8)
      e.disk(u+Math.cos(t+.5)*.085,y+Math.sin(t+.5)*.085,q+.02,.014,0x767a74,.014,6)
    }
    e.disk(u,y,q,.075,0x3a3f39,.075,12);e.disk(u,y,q+.03,.045,0x565c54,.045,10)
  }
}

/** Садовый фонарь с тёмной стойкой и гранёным плафоном под крышкой. */
function lantern(a:Elevation){
  a.column(0,-.3,0,.085,1.2,0x25272a,8);a.column(0,.9,0,.045,1.9,0x25272a,8)
  const p=(i:number,r:number,y:number):P3=>a.pt(Math.cos(i*Math.PI/3)*r,y,Math.sin(i*Math.PI/3)*r)
  for(let i=0;i<6;i++){
    a.b.quad(p(i+1,.13,2.8),p(i,.13,2.8),p(i,.21,3),p(i+1,.21,3),0xb9b7ae,LIT)
    a.b.quad(p(i+1,.24,3),p(i,.24,3),p(i,.02,3.13),p(i+1,.02,3.13),0x85888a)
    a.b.quad(p(i,.24,3),p(i+1,.24,3),p(i+1,.13,2.99),p(i,.13,2.99),0x55585a)
  }
}

function truck(a:Elevation,near:boolean){
  const y=deck+radius
  a.box(-.2,y+.1,0,5.7,.16,.76,shade)
  for(const s of [-1,1]){
    wheel(a,front,s*.76,.19,near)
    if(near){wheel(a,back,s*.72,.18,near);wheel(a,back,s*.95,.18,near)}
    else wheel(a,back,s*.84,.4,near)
  }
  if(near){
    // Мосты, рессоры, кардан и бак видны снизу с тротуара.
    a.box(front,y-.07,0,.12,.14,1.4,shade);a.box(back,y-.1,0,.2,.2,1.4,shade);a.box(back,y-.17,0,.42,.36,.4,shade)
    a.beam(front-.6,y+.05,0,back,y,0,.08,0x1c2219)
    for(const s of [-1,1])for(const x of [front,back])for(const k of [0,1])a.beam(x-.62+k*.62,y+.12-k*.12,s*.46,x+k*.62,y+k*.12,s*.46,.07,shade)
  }
  // Капот сужается к радиатору, на боковинах жалюзи.
  const x0=front+.32,x1=.98,h0=y+.92,h1=y+1.02,w0=.33,w1=.5,l=y+.2
  const q=(x:number,h:number,d:number)=>a.pt(x,h,d)
  for(const s of [1,-1]){
    const side=[q(x1,l,s*w1),q(x0,l,s*w0),q(x0,h0-.12,s*w0),q(x1,h1-.12,s*w1)] as const
    const cap=[q(x1,h1-.12,s*w1),q(x0,h0-.12,s*w0),q(x0,h0,s*w0*.55),q(x1,h1,s*w1*.6)] as const
    for(const [v,c] of [[side,green],[cap,tint(green,1.12)]] as const)
      if(s>0)a.b.quad(v[0],v[1],v[2],v[3],c)
      else a.b.quad(v[1],v[0],v[3],v[2],c)
    if(near)for(let i=0;i<11;i++){
      const x=x1+.2+i*.075,d=w1+(w0-w1)*(x-x1)/(x0-x1)
      a.beam(x,l+.2,s*(d+.008),x,l+.5,s*(d+.008),.022,shade)
    }
  }
  a.b.quad(q(x1,h1,w1*.6),q(x0,h0,w0*.55),q(x0,h0,-w0*.55),q(x1,h1,-w1*.6),tint(green,1.18))
  a.box(x0+.04,y+.08,0,.1,.86,.72,green);a.box(x0+.095,y+.16,0,.02,.68,.58,0x15181a)
  if(near)for(let i=-6;i<=6;i++)a.box(x0+.11,y+.16,i*.044,.015,.68,.01,0x3c423b)
  // Крыло плоское сверху и двумя скосами спускается к подножке.
  for(const s of [-1,1]){
    const d=s*.84,points=[[2.66,y+.1],[2.5,y+.5],[1.72,y+.56],[.98,y-.02],[.02,y-.02]] as const
    for(let i=1;i<points.length;i++){
      const [u,h]=points[i-1],[v,k]=points[i],w=.21,t=.035
      for(const m of [0,-t]){
        const f=[q(v,k+m,d+w),q(u,h+m,d+w),q(u,h+m,d-w),q(v,k+m,d-w)] as const
        if(m)a.b.quad(f[1],f[0],f[3],f[2],shade)
        else a.b.quad(f[0],f[1],f[2],f[3],i>3?shade:tint(green,1.06))
      }
      const e=d+s*w,r=[q(v,k-.07,e),q(u,h-.07,e),q(u,h,e),q(v,k,e)] as const
      if(s>0)a.b.quad(r[0],r[1],r[2],r[3],green);else a.b.quad(r[1],r[0],r[3],r[2],green)
    }
    // Щиток между крылом и рамой.
    const v=[q(1.05,y,s*.56),q(2.5,y+.1,s*.56),q(2.4,y+.5,s*.56),q(1.72,y+.55,s*.56)] as const
    if(s>0)a.b.quad(v[0],v[1],v[2],v[3],shade);else a.b.quad(v[1],v[0],v[3],v[2],shade)
  }
  a.box(2.82,y+.02,0,.09,.13,1.7,shade)
  for(const s of [-1,1]){a.box(2.62,y+.05,s*.38,.42,.09,.07,shade);if(near)a.beam(2.84,y+.02,s*.38,3,y+.12,s*.38,.05,0x20261d)}
  // Обе фары видны на снимках 1988 и 2013 годов.
  const lamp=a.at(0,0,Math.PI/2),along=x0+.3
  for(const s of [-1,1]){
    a.box(along-.09,y+.46,s*.52,.18,.22,.22,0x2b2c25);a.beam(along-.08,y+.2,s*.52,along-.08,y+.48,s*.52,.05,shade)
    lamp.disk(s*.52,y+.57,along+.005,.1,0xaeb4ae,.1,14)
  }
  cab(a,y,near)
  body(a,y,near)
}
/** Деревянная кабина из вертикальных досок с плоской крышей. */
function cab(a:Elevation,y:number,near:boolean){
  const l=-.02,r=.98,w=.75,low=y+.12,sill=y+.86,top=y+1.6
  for(const s of [1,-1]){
    const e=s>0?a:a.at(0,0,Math.PI),x=(l+r)/2*s,W=r-l
    e.panel(x,low,w,W,sill-low,green)
    // Окно утоплено, стойки и рама выступают.
    e.panel(x+s*.12,sill,w-.05,W-.28,top-sill,0x5d6b70)
    e.box(x+s*(-W/2+.13),sill,w-.02,.26,top-sill,.05,green);e.box(x+s*(W/2-.04),sill,w-.02,.08,top-sill,.05,green)
    e.box(x,top-.08,w-.02,W,.1,.05,green);e.box(x+s*.1,sill-.03,w+.005,W-.2,.05,.04,tint(green,1.15))
    if(near){
      for(let i=1;i<12;i++)e.panel(x-W/2+W*i/12,low,w+.003,.01,sill-low,tint(green,.6))
      for(let i=1;i<3;i++)e.panel(x+s*(-W/2+.26*i/3),sill,w+.008,.01,top-sill,tint(green,.6))
      e.box(x+s*.12,low+.04,w+.006,W-.2,.02,.02,shade);e.box(x+s*(-W/2+.27),low,w+.006,.02,top-low,.02,shade)
      e.box(x+s*(-W/2+.36),sill-.16,w+.03,.1,.025,.03,0x20261d)
    }
    // Круглый светлый знак с тёмной звездой, на обеих дверях.
    const u=x+s*.02
    e.disk(u,low+.38,w+.012,.125,0xb98468,.125,18);e.disk(u,low+.38,w+.016,.095,0xd6cfc0,.095,18)
    e.star(u,low+.38,w+.02,.055,0x4a2622)
  }
  // Лобовое стекло наклонное, из двух половин.
  a.b.quad(a.pt(r,low,w),a.pt(r,low,-w),a.pt(r,sill-.06,-w),a.pt(r,sill-.06,w),green)
  a.b.quad(a.pt(r,sill-.06,w),a.pt(r,sill-.06,-w),a.pt(r-.12,top,-w),a.pt(r-.12,top,w),green)
  for(const s of [-1,1])a.b.quad(a.pt(r+.006,sill,s*.36+.31),a.pt(r+.006,sill,s*.36-.31),a.pt(r-.1,top-.08,s*.36-.31),a.pt(r-.1,top-.08,s*.36+.31),0x66757a)
  const e=a.at(0,0,-Math.PI/2)
  e.panel(0,low,-l,w*2,top-low,tint(green,.9));e.panel(0,sill+.12,-l+.006,.7,.34,0x2a3235)
  a.box((l+r)/2-.02,top,0,1.12,.06,1.6,tint(green,1.1));a.box((l+r)/2-.02,top+.06,0,1,.05,1.44,tint(green,1.18))
}
/** Кузов из трёх досок с железными стойками, снизу поперечины. */
function body(a:Elevation,y:number,near:boolean){
  const x=-1.72,L=3.08,W=2.08,f=y+.5,h=.6
  a.box(x,f-.07,0,L,.07,W,tint(green,.8))
  for(let i=0;i<5;i++)a.box(x-L/2+.2+i*.67,f-.18,0,.09,.12,W-.1,shade)
  for(const s of [-1,1])a.box(x,f-.3,s*.36,L-.1,.14,.09,shade)
  for(const s of [-1,1]){a.box(x,f,s*(W/2-.02),L,h-.02,.02,tint(green,.5));a.box(x+s*(L/2-.02),f,0,.02,h-.02,W,tint(green,.5))}
  for(let k=0;k<3;k++){
    const c=tint(green,.94+.06*k),b=f+k*h/3,t=h/3-(near?.012:0)
    for(const s of [-1,1]){
      a.box(x,b,s*W/2,L,t,.045,c)
      a.box(x+s*L/2,b,0,.045,t,W,c)
    }
  }
  if(!near)return
  for(const s of [-1,1]){
    for(let i=0;i<4;i++)a.box(x-L/2+.05+i*(L-.1)/3,f-.12,s*(W/2+.03),.06,h+.13,.02,shade)
    for(const d of [-.7,0,.7])a.box(x+s*(L/2+.03),f-.12,d,.02,h+.13,.06,shade)
  }
}

export function zisMonument(b:Batch,key:number,decor?:Decor,plates?:Address[]){
  if(cellOf(zis)!==key)return
  const a=new Elevation(b,zis.x,zis.z,zis.turn),near=!!decor
  b.level=null
  const base=b.level=ground(zis.x,zis.z)
  pedestal(a,near)
  truck(a,near)
  const street=a.at(0,0,Math.PI)
  if(near){
    // Доска из красного гранита со стороны улицы, буквы почти в тон камню.
    const t=.62,d=half(t)+.02,x=.07,gold='#b08c55',metal=0xb08c55
    street.box(x,1.39,d-.01,1.1,.54,.06,0x5f3426)
    street.panel(x,1.41,d+.022,1.06,.5,0x6f4030,GRAIN,1,.5)
    for(const s of [-1,1])street.panel(x+s*.425,1.43,d+.026,.2,.07,0x9a7647)
    if(plates){
      const own:Address[]=[]
      street.sign(own,x,1.83,d+.03,1,.1,'ВОДИТЕЛЯМ-ВОИНАМ','',gold,'bold 30px Arial')
      street.sign(own,x,1.54,d+.03,.6,.09,'ВОДИТЕЛЯМ-','',gold,'bold 30px Arial')
      street.sign(own,x,1.45,d+.03,.6,.09,'ТРУЖЕНИКАМ','',gold,'bold 30px Arial')
      for(const p of own)plates.push({...p,y:p.y+base})
    }
    street.star(x-.07,1.69,d+.03,.045,metal)
    street.arc(x+.07,1.69,d+.03,.026,.011,metal,.026,-1.9,Math.PI*1.3,10);street.beam(x+.04,1.655,d+.034,x+.1,1.72,d+.034,.01,metal)
    // Низкий цветник под доской. Что в нём росло, на снимке под снегом не видно.
    street.box(x,-.3,1.4,1.6,.6,.62,0x8b8d8c);street.box(x,.28,1.4,1.46,.04,.48,0x3b3227)
  }
  const post=[1.35,2.5] as const
  lantern(street.at(...post))
  b.level=null
  if(!decor)return
  decor.obstacles.push({x:zis.x,z:zis.z,w:5.7,d:2.4,heading:-zis.turn})
  const [u,,v]=street.pt(post[0],0,post[1])
  decor.obstacles.push({x:u,z:v,w:.3,d:.3,heading:0})
}
