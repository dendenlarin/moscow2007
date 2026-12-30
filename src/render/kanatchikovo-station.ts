import {gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {ASPHALT,BARE_BRICK,Batch,GRAIN,LIT,METAL,PARAPET,SLABS,tint,type P3,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import {clearOfRoads,type Decor} from './streets.ts'

/** Вокзал станции Канатчиково, Канатчиковский проезд, 6. Ось X идёт вдоль
 * путей на север, D от путей к проезду. Контур дома взят из карты, высоты
 * отсчитаны от площадки перед порталом и оценены по снимкам. */
export const station={x:-1776.65,z:5343.1,turn:2.015}
type Block=[x0:number,x1:number,d0:number,d1:number,eave:number]
// Уступы к путям сняты со снимка южной стороны 2011 года: башенка выходит
// вперёд ризалита на 2,3 м, сам ризалит вперёд южного угла на 2,5 м.
const wing:Block=[1.4,6.8,-4.1,5.4,10.5],end:Block=[6.8,10.4,-4.4,5.7,10.5]
const bay:Block=[-8.2,-4.2,-4.6,1.8,10.5],back:Block=[-10.4,-8.2,-2.1,1.5,10.2]
const hall:Block=[-5.6,1.6,-3,6.9,10.5],tower:Block=[-4.4,.6,-6.9,-1,11.2]
const middle=-1.9,floor=4.95

// Осенью 2007 года стены ещё красные с белым декором, летом 2011-го уже голубые.
const white=0xdad5ca,red=0x82423d,frame=0x5f2622,roof=0x565b5d,iron=0x25272a,glass=0x39444a
export const isStation=(f:Feature)=>f.seed===13420&&Math.hypot(f.x-station.x,f.z-station.z)<3
export const isBarn=(f:Feature)=>f.seed===12792&&Math.hypot(f.x+1770.9,f.z-5383.2)<3

const GRIT=1.15
/** Полукруг над проёмом. */
function half(e:Elevation,x:number,y:number,d:number,r:number,c:Paint,n=18){
  for(let i=0;i<n;i++){
    const p=Math.PI*i/n,q=Math.PI*(i+1)/n
    e.b.triangle(e.pt(x,y,d),e.pt(x+Math.cos(p)*r,y+Math.sin(p)*r,d),e.pt(x+Math.cos(q)*r,y+Math.sin(q)*r,d),c)
  }
}
/** Высота и доля света: под карнизом и поясом штукатурка в тени. */
type Shade=[y:number,light:number][]
const upper=(eave:number):Shade=>[[-1,.8],[0,.8],[1.2,1],[floor-.95,1],[floor-.02,.7],
  [floor+.2,.92],[floor+.8,1],[eave-2,1],[eave-.85,.7],[eave,.6],[eave+3,.6]]
const light=(shade:Shade,y:number)=>{
  for(let i=1;i<shade.length;i++)if(y<=shade[i][0]){
    const [a,p]=shade[i-1],[b,q]=shade[i]
    return p+(q-p)*Math.max(0,(y-a)/(b-a))
  }
  return shade[shade.length-1][1]
}
function skin(e:Elevation,l:number,r:number,y0:number,y1:number,c:number,shade:Shade,d=0){
  const cuts=[y0,...shade.map(v=>v[0]).filter(y=>y>y0+.02&&y<y1-.02),y1]
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i]
    e.panel((l+r)/2,a,d,r-l,b-a,tint(c,light(shade,a)),GRAIN,(r-l)/GRIT,(b-a)/GRIT,l/GRIT,a/GRIT,tint(c,light(shade,b)))
  }
}

type Opening={x:number;w:number;y:number;top:number;kind:'window'|'arch'|'half'|'door'|'blind'|'blindArch'}
const curved=(o:Opening)=>o.kind==='arch'||o.kind==='half'||o.kind==='door'||o.kind==='blindArch'
type Row={y0:number;y1:number;c:number;open?:Opening[]}

/** Стена с настоящими проёмами: простенки, перемычки, откосы и рама в глубине. */
function wall(e:Elevation,l:number,r:number,rows:Row[],shade:Shade,near:boolean){
  for(const {y0,y1,c,open=[]} of rows){
    if(!near){
      skin(e,l,r,y0,y1,c,shade)
      for(const o of open){
        const flat=o.kind==='blind'||o.kind==='blindArch'
        e.panel(o.x,o.y,.03,o.w,o.top-o.y,flat?tint(red,.9):o.kind==='door'?0x4c211d:glass)
        if(curved(o))half(e,o.x,o.top,.03,o.w/2,o.kind==='arch'?glass:flat?tint(red,.9):white,8)
      }
      continue
    }
    let x=l
    for(const o of [...open].sort((a,b)=>a.x-b.x)){
      const a=o.x-o.w/2,b=o.x+o.w/2
      if(a-x>.01)skin(e,x,a,y0,y1,c,shade)
      if(o.y-y0>.01)skin(e,a,b,y0,o.y,c,shade)
      if(curved(o)){
        const n=14,R=o.w/2
        for(let i=0;i<n;i++){
          const p=Math.PI*i/n,q=Math.PI*(i+1)/n
          const u=o.x+Math.cos(p)*R,v=o.x+Math.cos(q)*R,h=o.top+Math.sin(p)*R,k=o.top+Math.sin(q)*R
          const low=tint(c,light(shade,Math.max(h,k)))
          e.b.quad(e.pt(v,k,0),e.pt(u,h,0),e.pt(u,y1,0),e.pt(v,y1,0),low,GRAIN,(u-v)/GRIT,.3,0,0,tint(c,light(shade,y1)))
        }
      }else skin(e,a,b,o.top,y1,c,shade)
      recess(e,o)
      x=b
    }
    if(r-x>.01)skin(e,x,r,y0,y1,c,shade)
  }
}
const depth=.32
function recess(e:Elevation,o:Opening){
  const l=o.x-o.w/2,r=o.x+o.w/2,R=o.w/2,flat=o.kind==='blind'||o.kind==='blindArch',D=flat?.14:depth
  const side=tint(white,.66),deep=tint(white,.45)
  e.b.quad(e.pt(l,o.y,0),e.pt(l,o.y,-D),e.pt(l,o.top,-D),e.pt(l,o.top,0),side)
  e.b.quad(e.pt(r,o.y,-D),e.pt(r,o.y,0),e.pt(r,o.top,0),e.pt(r,o.top,-D),side)
  e.b.quad(e.pt(l,o.y,0),e.pt(r,o.y,0),e.pt(r,o.y,-D),e.pt(l,o.y,-D),tint(white,.9))
  if(curved(o))for(let i=0;i<14;i++){
    const p=Math.PI*i/14,q=Math.PI*(i+1)/14
    const u=o.x+Math.cos(p)*R,v=o.x+Math.cos(q)*R,h=o.top+Math.sin(p)*R,k=o.top+Math.sin(q)*R
    e.b.quad(e.pt(v,k,-D),e.pt(u,h,-D),e.pt(u,h,0),e.pt(v,k,0),deep)
  }else e.b.quad(e.pt(l,o.top,-D),e.pt(r,o.top,-D),e.pt(r,o.top,0),e.pt(l,o.top,0),deep)
  if(flat){
    e.panel(o.x,o.y,-D,o.w,o.top-o.y,tint(red,1.1),GRAIN,o.w/GRIT,(o.top-o.y)/GRIT)
    if(curved(o))half(e,o.x,o.top,-D,R,tint(red,1.05))
    return
  }
  if(o.kind==='door')return leaves(e,o)
  const h=o.top-o.y,wide=o.w>1.5
  e.glass(o.x,o.y,-D,o.w,h)
  if(o.kind==='arch')half(e,o.x,o.top,-D,R,0x2c363c)
  // Верх арок над путями зашит белым, окно под ними прямоугольное.
  if(o.kind==='half'){
    half(e,o.x,o.top,-.13,R,tint(white,.93))
    e.b.quad(e.pt(l,o.top,-D),e.pt(r,o.top,-D),e.pt(r,o.top,-.13),e.pt(l,o.top,-.13),deep)
  }
  const bars=wide?[0,.25,.5,.75,1]:[0,.5,1],levels=wide?[0,.33,.66,1]:[0,.38,.69,1]
  for(const t of bars){
    const w=t===.5?.1:t%1?.045:.09
    e.box(l+.045+(o.w-.09)*t,o.y,-D+.03,w,h,.06,frame)
  }
  for(const t of levels)e.box(o.x,o.y+(h-.07)*t,-D+.03,o.w,t%1?.055:.08,.055,frame)
  if(o.kind==='arch'){
    e.arc(o.x,o.top,-D+.05,R-.08,.08,frame)
    for(const a of wide?[-.5,0,.5]:[0])e.beam(o.x,o.top,-D+.04,o.x+Math.sin(a*1.4)*R*.95,o.top+Math.cos(a*1.4)*R*.95,-D+.04,.045,frame)
  }
}
/** Двустворчатая дверь с филёнками под глухим полукругом. */
function leaves(e:Elevation,o:Opening){
  const h=o.top-o.y,R=o.w/2,leaf=0x4b1f1c
  half(e,o.x,o.top,-.14,R,tint(white,.95))
  e.b.quad(e.pt(o.x-R,o.top,-depth),e.pt(o.x+R,o.top,-depth),e.pt(o.x+R,o.top,-.14),e.pt(o.x-R,o.top,-.14),tint(white,.45))
  e.panel(o.x,o.y,-depth,o.w,h,leaf)
  for(const s of [-1,1]){
    const x=o.x+s*o.w/4
    for(const [y,k] of [[.16,.62],[.92,.5],[1.56,.8]]){
      e.panel(x,o.y+y,-depth+.02,o.w*.38,k,tint(leaf,.62))
      e.box(x,o.y+y+.07,-depth+.03,o.w*.28,k-.14,.04,tint(leaf,1.22))
    }
    e.box(o.x+s*.06,o.y+1.12,-depth+.06,.04,.2,.06,0x9a8a62)
  }
  e.box(o.x,o.y,-depth+.03,.035,h,.05,tint(leaf,.5))
}

/** Прямоугольный пояс вокруг всего блока, снизу тёмный. */
function slab(a:Elevation,[x0,x1,d0,d1]:Block,y:number,h:number,p:number,c:number,k=1){
  const x=(x0+x1)/2,d=(d0+d1)/2,l=x0-p,r=x1+p,f=d1+p,b=d0-p
  a.box(x,y,d,r-l,h,f-b,tint(c,k),tint(c,.95))
  if(p>.12)a.b.quad(a.pt(l,y,b),a.pt(r,y,b),a.pt(r,y,f),a.pt(l,y,f),tint(c,.5))
}
function mouldings(a:Elevation,b:Block){
  const e=b[4]
  slab(a,b,-.4,1.02,.12,red,.62);slab(a,b,.62,.09,.16,red,.8)
  slab(a,b,floor-.62,.07,.05,white,.9)
  slab(a,b,floor-.16,.1,.13,white,.92);slab(a,b,floor-.06,.13,.24,white);slab(a,b,floor+.07,.03,.27,roof)
  slab(a,b,e-.98,.1,.07,white,.86)
  slab(a,b,e-.36,.12,.42,white,.92);slab(a,b,e-.24,.13,.5,white);slab(a,b,e-.11,.08,.57,white,.97)
  slab(a,b,e-.03,.05,.6,roof)
}
/** Вальмовая крыша из кровельного листа, конёк вдоль длинной стороны. */
function hip(a:Elevation,[x0,x1,d0,d1,h]:Block){
  const o=.58,l=x0-o,r=x1+o,p=d0-o,q=d1+o,half=Math.min(r-l,q-p)/2,top=h+half*.32
  const x=(l+r)/2,d=(p+q)/2,along=r-l>q-p
  const m:P3=along?a.pt(l+half,top,d):a.pt(x,top,p+half),n:P3=along?a.pt(r-half,top,d):a.pt(x,top,q-half)
  const c=a.pt(l,h,q),u=a.pt(r,h,q),v=a.pt(r,h,p),w=a.pt(l,h,p),s=half/6,k=(r-l)/6,t=(q-p)/6
  if(along){
    a.b.quad(c,u,n,m,roof,METAL,k,s);a.b.quad(v,w,m,n,roof,METAL,k,s)
    a.b.triangle(u,v,n,roof,METAL,t,s);a.b.triangle(w,c,m,roof,METAL,t,s)
  }else{
    a.b.quad(u,v,m,n,roof,METAL,t,s);a.b.quad(w,c,n,m,roof,METAL,t,s)
    a.b.triangle(c,u,n,roof,METAL,k,s);a.b.triangle(v,w,m,roof,METAL,k,s)
  }
}
/** Резные кронштейны: вынос вверху, завиток внизу. */
function brackets(e:Elevation,l:number,r:number,eave:number){
  const n=Math.max(2,Math.round((r-l)/.62))
  for(let i=0;i<=n;i++){
    const x=l+(r-l)*i/n
    e.box(x,eave-.52,.2,.15,.16,.4,tint(white,.9))
    e.box(x,eave-.72,.11,.13,.2,.2,tint(white,.8))
    e.box(x,eave-.8,.06,.09,.08,.1,tint(white,.72))
  }
}
function pediment(e:Elevation,x:number,y:number,w:number,h:number){
  e.ledge(x,y,.12,w,.1,.3,white)
  e.b.triangle(e.pt(x-w/2+.1,y+.1,.06),e.pt(x+w/2-.1,y+.1,.06),e.pt(x,y+h-.06,.06),tint(white,.78))
  for(const s of [-1,1]){
    e.beam(x+s*w/2,y+.14,.16,x,y+h,.16,.13,white)
    e.beam(x+s*(w/2+.04),y+.22,.2,x,y+h+.08,.2,.07,tint(white,.9))
  }
}
function keystone(e:Elevation,x:number,y:number,h:number,s=1,mid=red){
  // Средний камень красный, крайние расходятся веером.
  for(const [k,c] of [[-1,white],[0,mid],[1,white]]){
    const u=x+k*.21*s,v=x+k*.33*s,w=.1*s,z=k?.12:.09
    e.b.quad(e.pt(u-w,y,z),e.pt(u+w,y,z),e.pt(v+w*1.35,y+h,z),e.pt(v-w*1.35,y+h,z),k?white:tint(c,1.15))
  }
}
/** Архивольт, пилястры с базой и импостом, замковый камень с завитком. */
function order(e:Elevation,o:Opening){
  const R=o.w/2
  e.arc(o.x,o.top,.07,R,.2,white,R,0,Math.PI,20)
  e.arc(o.x,o.top,.12,R+.13,.09,white,R+.13,0,Math.PI,20)
  for(const s of [-1,1]){
    const x=o.x+s*(R+.16)
    e.box(x,o.y,.05,.3,o.top-o.y,.12,white)
    e.box(x,o.y,.08,.36,.2,.18,white)
    if(o.w>1.5)e.panel(x,o.y+.34,.12,.15,o.top-o.y-.6,tint(white,.88))
    e.ledge(x,o.top-.2,.1,.4,.08,.24,white);e.ledge(x,o.top-.1,.13,.5,.1,.32,white)
  }
  e.box(o.x,o.top+R-.08,.12,.24,.46,.26,white)
  e.box(o.x,o.top+R+.3,.17,.32,.1,.36,white)
  e.box(o.x,o.top+R+.06,.27,.15,.17,.08,tint(white,.82))
}
/** Белые филёнки над арками. Между ними и архивольтом остаётся красная линия. */
function spandrels(e:Elevation,l:number,r:number,y1:number,open:Opening[]){
  const n=Math.ceil((r-l)/.09)
  const low=(x:number)=>{
    let y=open[0].top+.12
    for(const o of open){
      const R=o.w/2+.3,q=R*R-(x-o.x)**2
      if(q>0)y=Math.max(y,o.top+Math.sqrt(q))
    }
    return y
  }
  for(let i=0;i<n;i++){
    const u=l+(r-l)*i/n,v=l+(r-l)*(i+1)/n,a=low(u),b=low(v)
    if(Math.min(a,b)<y1-.03)e.b.quad(e.pt(u,Math.min(a,y1),.022),e.pt(v,Math.min(b,y1),.022),e.pt(v,y1,.022),e.pt(u,y1,.022),tint(white,.95),GRAIN,.05,.4,0,0,tint(white,.76))
  }
  for(let i=1;i<open.length;i++){
    const x=(open[i-1].x+open[i].x)/2,y=y1-.42
    e.disk(x,y,.04,.17,red,.17,8);e.disk(x,y-.17,.04,.09,red,.13,6);e.disk(x,y,.06,.07,tint(white,.9),.07,8)
  }
}
/** Наличник верхнего этажа. У ризалита сандрик, у торца пустая филёнка. */
function casing(e:Elevation,o:Opening,peak:boolean){
  const h=o.top-o.y
  for(const s of [-1,1]){
    e.box(o.x+s*(o.w/2+.11),o.y-.05,.05,.22,h+.2,.12,white)
    e.box(o.x+s*(o.w/2+.14),o.top+.02,.13,.13,.24,.22,tint(white,.9))
  }
  e.box(o.x,o.top,.05,o.w+.44,.17,.12,white)
  e.ledge(o.x,o.y-.12,.1,o.w+.6,.1,.28,white)
  if(peak)return pediment(e,o.x,o.top+.24,o.w+.86,.66)
  e.ledge(o.x,o.top+.24,.14,o.w+.66,.12,.34,white)
  e.box(o.x,o.top+.42,.04,o.w+.24,.78,.1,white)
  e.panel(o.x,o.top+.56,.095,o.w-.12,.5,tint(white,.7))
  e.panel(o.x,o.top+.59,.1,o.w-.2,.42,tint(white,.94))
}
/** Нижние окна и заложенная дверь: рустованные стойки, веер и сандрик. */
function heavy(e:Elevation,o:Opening){
  const h=o.top-o.y,n=Math.round(h/.29)
  for(const s of [-1,1])for(let i=0;i<n;i++)
    e.box(o.x+s*(o.w/2+.13),o.y+h*i/n+.02,.05,.26-(i%2)*.05,h/n-.04,.13,white)
  e.box(o.x,o.top,.05,o.w+.5,.46,.1,white)
  keystone(e,o.x,o.top,.46)
  pediment(e,o.x,o.top+.48,o.w+.86,.5)
  if(o.y>.7)e.ledge(o.x,o.y-.1,.1,o.w+.6,.1,.26,white)
}
/** Руст на углу охватывает обе стены. */
function quoins(a:Elevation,x:number,d:number,w:number,y0:number,y1:number){
  const n=Math.round((y1-y0)/.4),h=(y1-y0)/n
  a.box(x,y0,d,w-.1,y1-y0,w-.1,tint(white,.62))
  for(let i=0;i<n;i++)a.box(x,y0+h*i+.03,d,w,h-.06,w,tint(white,.86+.14*Math.min(1,(y1-y0-h*i)/1.2)))
}
function pipe(a:Elevation,x:number,d:number,eave:number,out:number){
  const c=0x8d8f8c
  a.beam(x,eave-.2,d+out*.5,x,eave-.95,d,.12,c)
  a.beam(x,eave-.95,d,x,.35,d,.12,c)
  a.beam(x,.35,d,x,.12,d+out*.4,.12,c)
  a.box(x,eave-.34,d+out*.5,.26,.2,.26,c)
  for(const y of [1.6,3.6,6.4,8.6])a.box(x,y,d,.17,.05,.17,tint(c,.7))
}

const arches=(xs:number[],y:number,top:number,w:number,kind:Opening['kind']):Opening[]=>xs.map(x=>({x,y,top,w,kind}))
function trackside(a:Elevation,near:boolean,plates?:Address[]){
  const e=a.at(0,0,Math.PI),low=.7,mid=floor-.62,sill=floor+.75
  const plane=(l:number,r:number,d:number,eave:number,down:Opening[],up:Opening[])=>{
    const q=e.at((l+r)/2,d),c=(l+r)/2,own=(v:Opening[])=>v.map(o=>({...o,x:o.x-c})),w=(r-l)/2
    const lower=own(down),higher=own(up)
    wall(q,-w,w,[{y0:-.2,y1:mid,c:red,open:lower},{y0:mid,y1:floor+.1,c:white},
      {y0:floor+.1,y1:eave-.98,c:red,open:higher},{y0:eave-.98,y1:eave,c:white}],upper(eave),near)
    return {q,w,lower,higher}
  }
  const small=(x:number):Opening=>({x,w:.92,y:1.3,top:2.95,kind:'window'})
  const plain=(x:number):Opening=>({x,w:.88,y:sill,top:sill+1.75,kind:'window'})
  const north=plane(-10.4,-6.8,4.4,10.5,[small(-9.35),small(-7.8)],[plain(-9.35),plain(-7.8)])
  const three=plane(-6.8,-.6,4.1,10.5,[-5.6,-3.7,-1.8].map(small),arches([-5.6,-3.7,-1.8],floor+.6,8.05,1.26,'half'))
  const front=plane(-.6,4.4,6.9,11.2,[{x:-middle,w:1.86,y:.02,top:2.62,kind:'door'}],[{x:-middle,w:1.74,y:floor+.6,top:8.4,kind:'arch'}])
  const side=plane(4.4,8.2,4.6,10.5,[{x:6.2,w:1.3,y:.1,top:2.75,kind:'blind'}],[{x:6.2,w:1.08,y:sill,top:sill+2,kind:'window'}])
  const last=plane(8.2,10.4,2.1,10.2,[],[{...plain(9.35),top:sill+1.6}])
  // Боковые стенки уступов.
  const steps=([[.6,-6.9,-4.1,11.2,1],[-4.4,-6.9,-4.6,11.2,-1],[-8.2,-4.6,-2.1,10.5,-1],[6.8,-4.4,-4.1,10.5,-1]] as const).map(([x,d0,d1,eave,dir])=>{
    const q=a.at(x,(d0+d1)/2,dir*Math.PI/2),w=(d1-d0)/2,open=x===-8.2
    const lower=open?[small(.12)]:[],higher:Opening[]=open?[{x:.12,w:1.08,y:sill,top:sill+2,kind:'window'}]:[]
    wall(q,-w,w,[{y0:-.2,y1:mid,c:red,open:lower},{y0:mid,y1:floor+.1,c:white},
      {y0:floor+.1,y1:eave-.98,c:red,open:higher},{y0:eave-.98,y1:eave,c:white}],upper(eave),near)
    return {q,w,eave,dir,lower,higher}
  })
  // Башенка поднимается над кровлей соседних частей.
  const [x0,x1,d0,d1,top]=tower
  a.box((x0+x1)/2,10.2,(d0+d1)/2,x1-x0,top-10.2,d1-d0,tint(white,.7))
  const attic=front.q
  attic.box(0,top,-.4,4.3,1.3,.5,white,roof)
  attic.box(0,top,-.36,4.5,.16,.56,white)
  attic.ledge(0,top+1.22,-.38,4.56,.12,.74,white)
  attic.box(0,top+1.34,-.38,4.7,.05,.86,roof)
  attic.panel(0,top+.26,-.145,3.96,.88,tint(white,1.04))
  if(plates){
    attic.sign(plates,0,top+.33,-.11,3.7,.72,'КАНАТЧИКОВО','','#6b2320','bold 34px Arial Narrow, Arial')
    attic.sign(plates,0,2.825,-.1,.88,.15,'НАДЪ УРОВНЕМЪ МОРЯ 66,30 САЖ.','#1f2022','#d9d2c0','bold 24px Arial Narrow, Arial')
  }
  if(!near){
    front.q.arc(0,8.4,.05,.87,.3,white,.87,0,Math.PI,8)
    for(const o of [...three.higher])three.q.arc(o.x,o.top,.05,.63,.25,white,.63,0,Math.PI,6)
    return
  }
  for(const v of [north,three])for(const o of v.lower)heavy(v.q,o)
  heavy(side.q,side.lower[0])
  for(const v of steps){
    for(const o of v.lower)heavy(v.q,o)
    for(const o of v.higher)casing(v.q,o,true)
  }
  for(const o of north.higher)casing(north.q,o,false)
  casing(side.q,side.higher[0],true);casing(last.q,last.higher[0],false)
  for(const v of [three,front]){
    spandrels(v.q,-v.w+(v===front?.72:.12),v.w-(v===front?.72:.12),v===front?10.05:9.38,v.higher)
    for(const o of v.higher)order(v.q,o)
    for(const o of v.higher)v.q.ledge(o.x,o.y-.1,.1,o.w+.75,.1,.3,white)
  }
  for(const o of three.higher)lattice(three.q,o)
  // Белые пилястры верхнего этажа.
  const pier=(q:Elevation,x:number,w:number,eave:number)=>{
    skin(q,x-w/2,x+w/2,floor+.1,eave-.98,white,upper(eave),.09)
    for(const s of [-1,1])q.panel(x+s*w/2,floor+.1,.045,.001,.01,white)
    q.box(x,floor+.1,.06,w+.08,.24,.14,white);q.box(x,eave-1.12,.06,w+.06,.12,.14,white)
  }
  pier(front.q,-2.12,.72,11.2);pier(front.q,2.12,.72,11.2)
  pier(north.q,-1.6,.4,10.5);pier(north.q,1.6,.4,10.5);pier(side.q,1.55,.66,10.5);pier(last.q,.88,.4,10.2)
  for(const v of steps)if(v.w>1){
    pier(v.q,v.dir*(v.w-.3),.6,v.eave);brackets(v.q,-v.w+.18,v.w-.18,v.eave)
  }
  for(const [v,eave] of [[north,10.5],[three,10.5],[front,11.2],[side,10.5],[last,10.2]] as const)brackets(v.q,-v.w+.18,v.w-.18,eave)
  for(const [x,d,w] of [[-4.12,-6.62,.74],[.32,-6.62,.74],[-7.95,-4.36,.62],[10.2,-4.2,.5],[7,-4.2,.5]])quoins(a,x,d,w,.72,mid)
  portal(front.q)
  for(const [x,d,eave] of [[.78,-4.28,10.5],[-4.58,-4.78,10.5],[-8.38,-2.28,10.2],[10.52,-4.52,10.5]])pipe(a,x,d,eave,-.55)
  // Снегозадержатель над северным крылом.
  for(const y of [10.86,11.1])e.beam(-9.9,y,3.7,-.9,y,3.7,.035,0x3f4446)
  for(let x=-9.9;x<=-.8;x+=1.5)e.beam(x,10.5,3.8,x,11.12,3.7,.04,0x3f4446)
}
/** Ромбическая решётка в арочных окнах над путями. */
function lattice(e:Elevation,o:Opening){
  const h=o.top-o.y,w=o.w-.06,step=.29
  for(const s of [-1,1])for(let c=-h;c<w;c+=step){
    const t0=Math.max(0,-c),t1=Math.min(h,w-c)
    if(t1-t0<.08)continue
    const x=(t:number)=>o.x+s*(c+t-w/2)
    e.beam(x(t0),o.y+t0,-.12,x(t1),o.y+t1,-.12,.02,0xb9b6ad)
  }
}
/** Портал: красный руст, полуколонки с масками, разорванный лучковый фронтон. */
function portal(t:Elevation){
  const r=.93,y=2.62,seam=tint(red,.55)
  for(let i=0;i<9;i++)for(const s of [-1,1])t.box(s*1.62,.75+i*.4,.012,.3,.035,.03,seam)
  for(let i=1;i<8;i++){
    const a=Math.PI*i/8,c=Math.cos(a),q=Math.sin(a)
    if(Math.abs(c)>.12)t.beam(c*(r+.24),y+q*(r+.24),.02,c*1.52,y+q*1.42,.02,.035,seam)
  }
  t.arc(0,y,.06,r,.17,white,r,0,Math.PI,24);t.arc(0,y,.11,r+.1,.09,white,r+.1,0,Math.PI,24)
  for(const s of [-1,1]){
    const x=s*1.24
    t.box(s*(r+.08),.02,.05,.15,y,.12,white)
    t.box(x,-.1,.12,.44,.78,.3,tint(red,.8));t.box(x,.68,.13,.48,.08,.34,white)
    t.box(x,.76,.1,.3,1.84,.2,white)
    for(const k of [-.075,0,.075])t.box(x+k,.9,.205,.03,1.5,.02,tint(white,.7))
    t.ledge(x,2.56,.13,.42,.1,.32,white)
    // Маска льва под полкой: грива, морда и тёмная пасть.
    t.box(x,2.68,.12,.24,.42,.24,white)
    t.disk(x,2.92,.25,.15,tint(white,.84),.17,12);t.disk(x,2.93,.28,.1,white,.12,10)
    t.box(x,2.85,.3,.08,.07,.07,white);t.disk(x,2.81,.31,.035,iron,.025,8)
    for(const k of [-.045,.045])t.disk(x+k,2.96,.3,.016,iron,.014,6)
    t.ledge(x,3.1,.2,.52,.13,.46,white)
    // Завиток и дуга до замкового камня.
    t.disk(s*1.13,3.42,.42,.17,white,.17,16);t.arc(s*1.13,3.42,.43,.07,.035,tint(white,.6),.07,0,Math.PI*2,14)
    const n=7,p=(i:number,k:number,d:number)=>{
      const a=(s>0?.5:Math.PI-.5)+(s>0?1:-1)*(Math.PI/2-.5-.28)*i/n
      return t.pt(Math.cos(a)*(1.47+k),2.74+Math.sin(a)*(1.27+k),d)
    }
    for(let i=0;i<n;i++){
      const f:[P3,P3,P3,P3]=[p(i,0,.4),p(i,.2,.4),p(i+1,.2,.4),p(i+1,0,.4)]
      const g:[P3,P3,P3,P3]=[p(i,.2,.4),p(i,.2,0),p(i+1,.2,0),p(i+1,.2,.4)]
      const u:[P3,P3,P3,P3]=[p(i,0,0),p(i,0,.4),p(i+1,0,.4),p(i+1,0,0)]
      for(const [q,c] of [[f,white],[g,tint(white,.95)],[u,tint(white,.5)]] as const)
        if(s>0)t.b.quad(...q,c)
        else t.b.quad(q[1],q[0],q[3],q[2],c)
    }
    t.panel(s*1.86,1.72,.14,.52,.4,0x5b5140);t.panel(s*1.86,1.75,.15,.46,.34,0x7a6d55)
    for(let i=-2;i<=2;i++)t.beam(s*2.1,4.02,.12,s*2.1+i*.07,4.24-Math.abs(i)*.02,.2,.03,iron)
  }
  keystone(t.at(0,.22),0,3.5,.68,1.12)
  t.box(0,2.8,-.13,.94,.2,.05,iron)
  t.box(0,-.4,.5,2.7,.42,1.05,0x9a9488)
}

function streetside(a:Elevation,near:boolean,plates?:Address[]){
  const h=hall[4],peak=2.45,eave=4.18,mid=floor-.62,sill=floor+.65,spring=8.05
  const plane=(q:Elevation,w:number,e:number,open:Opening[],c=red,down?:Opening[])=>wall(q,-w,w,[{y0:-.2,y1:mid,c:down?red:0x77504a,open:down},
    {y0:mid,y1:floor+.1,c:white},{y0:floor+.1,y1:e-.98,c,open},{y0:e-.98,y1:e,c:white}],upper(e),near)
  // Фронтон над двумя арками выходит торцом к проезду.
  const g=a.at(-2,6.9)
  const pair:Opening[]=[{x:-1.6,w:1.78,y:floor+.12,top:spring,kind:'blindArch'},{x:1.6,w:1.64,y:sill,top:spring,kind:'arch'}]
  plane(g,3.6,h,pair)
  const n=a.at(4.2,5.4),trio=arches([-1.62,0,1.62],sill,spring,1.12,'arch');plane(n,2.6,h,trio)
  const c=a.at(8.6,5.7);plane(c,1.8,h,[])
  const b1=a.at(-6.9,1.8),b2=a.at(-9.3,1.5);plane(b1,1.3,h,[]);plane(b2,1.1,10.2,[])
  const s=a.at(-5.6,4.35,-Math.PI/2)
  const hidden:Opening[]=[{x:-1.15,w:1.14,y:sill,top:spring,kind:'arch'},{x:1.2,w:1.1,y:floor+.12,top:7.75,kind:'blind'}]
  plane(s,2.55,h,hidden)
  plane(a.at(1.6,6.15,Math.PI/2),.75,h,[]);plane(a.at(6.8,5.55,-Math.PI/2),.15,h,[])
  const small=(x:number):Opening=>({x,w:.88,y:sill+.1,top:sill+1.8,kind:'window'})
  // Внизу торец смотрит в сад, к проезду его постепенно закрывает откос.
  const cellar:Opening={x:-.85,w:.92,y:1.3,top:2.95,kind:'window'}
  const south=a.at(-10.4,-.3,-Math.PI/2),sw=[small(-.85),small(.85)];plane(south,1.8,10.2,sw,red,[cellar])
  const north=a.at(10.4,.65,Math.PI/2),nw=[-3.6,-1.2,1.2,3.6].map(small);plane(north,5.05,h,nw)

  g.b.triangle(g.pt(-3.7,h,0),g.pt(3.7,h,0),g.pt(0,h+peak-.2,0),tint(red,1.05),GRAIN,2.8,1)
  for(const k of [-1,1]){
    g.beam(k*(eave-.5),h+.08,.12,0,h+peak-.28,.12,.18,tint(white,.8))
    g.beam(k*(eave-.12),h+.06,.34,0,h+peak-.06,.34,.26,white)
    const p:P3[]=[g.pt(k*eave,h,.62),g.pt(k*eave,h,-9.4),g.pt(0,h+peak+.12,-9.4),g.pt(0,h+peak+.12,.62)]
    if(k>0)g.b.quad(p[0],p[1],p[2],p[3],roof,METAL,1.7,.8)
    else g.b.quad(p[1],p[0],p[3],p[2],roof,METAL,1.7,.8)
    // Подшивка свеса видна с тротуара.
    const q:P3[]=[g.pt(k*eave,h-.03,.62),g.pt(0,h+peak+.08,.62),g.pt(0,h+peak+.08,0),g.pt(k*eave,h-.03,0)]
    if(k>0)g.b.quad(q[0],q[1],q[2],q[3],tint(white,.5))
    else g.b.quad(q[1],q[0],q[3],q[2],tint(white,.5))
  }
  g.b.triangle(g.pt(eave,h,-9.4),g.pt(-eave,h,-9.4),g.pt(0,h+peak+.12,-9.4),white)
  g.disk(0,h+.9,.05,.5,white,.56,24);g.disk(0,h+.9,.08,.3,0x2c363c,.36,20)
  if(plates){
    g.box(3.32,7.02,.12,.44,.34,.04,0x1d3f86)
    g.sign(plates,3.32,7.035,.15,1.9,.3,'6','','#f4f6fa','bold 36px Arial')
  }
  if(!near)return
  g.arc(0,h+.9,.11,.31,.09,tint(white,.9),.37,0,Math.PI*2,22)
  for(const [x,y,w,k] of [[0,.56,.24,.3],[0,-.72,.24,.24],[.62,-.1,.22,.22],[-.62,-.1,.22,.22]])g.box(x,h+.9+y-.04,.12,w,k,.2,white)
  for(const k of [-1,1])for(let i=1;i<7;i++){
    const t=i/7,x=k*(eave-.75)*(1-t),y=h+(peak-.5)*t
    g.box(x,y-.02,.2,.14,.2,.34,tint(white,.82))
  }
  heavy(south,cellar);quoins(a,-10.18,-1.88,.5,.72,mid);quoins(a,-10.18,1.28,.5,.72,mid)
  spandrels(g,-2.95,2.95,9.38,pair)
  for(const o of pair)order(g,o)
  spandrels(n,-2.5,2.5,9.38,trio)
  for(const o of trio)order(n,o)
  spandrels(s,-2.3,-.05,9.38,[hidden[0]]);order(s,hidden[0]);casing(s,hidden[1],true)
  for(const o of sw)casing(south,o,false)
  for(const o of nw)casing(north,o,false)
  for(const [q,x,w,e] of [[g,-3.27,.62,h],[g,3.27,.62,h],[s,2.24,.6,h],[c,-1.55,.42,h],[c,1.55,.42,h],[south,-1.6,.36,10.2],[south,1.6,.36,10.2],[north,-4.8,.44,h],[north,4.8,.44,h],[b2,-.86,.42,10.2]] as const){
    skin(q,x-w/2,x+w/2,mid,e-.98,white,upper(e),.09)
    q.box(x,floor+.1,.06,w+.08,.24,.14,white);q.box(x,e-1.12,.06,w+.06,.12,.14,white)
  }
  for(const [q,w,e] of [[g,3.45,h],[n,2.4,h],[c,1.65,h],[s,2.35,h],[b1,1.1,h],[b2,.95,10.2],[south,1.62,10.2],[north,4.85,h]] as const)brackets(q,-w,w,e)
  pipe(a,1.82,5.6,h,.55);pipe(a,-5.78,2,h,.55);pipe(a,10.5,5.86,h,.55)
}

/** Площадка перед порталом. По ней отсчитаны все высоты вокзала. */
const yardLevel=()=>{const p=atStationHouse(middle,-9);return ground(p.x,p.z)}

/** Вызывается вместо общего фундамента: дом стоит на двух уровнях. */
export function kanatchikovoStation(b:Batch,f:Feature,plates?:Address[]){
  if(isBarn(f))return barn(b,f,!!plates)
  if(!isStation(f))return false
  const a=new Elevation(b,station.x,station.z,station.turn),near=!!plates,own:Address[]=[]
  const level=b.level=yardLevel()
  for(const block of [wing,end,bay,back,hall,tower])mouldings(a,block)
  hip(a,[wing[0]-3,end[1],end[2],end[3],end[4]]);hip(a,bay);hip(a,back)
  trackside(a,near,near?own:undefined)
  streetside(a,near,near?own:undefined)
  for(const p of own)plates!.push({...p,y:p.y+level})
  b.level=null
  return true
}

/** Старый сарай под откосом: крашеный кирпич внизу, белые лопатки, шиферная
 * крыша. Цвет со снимка 2011 года, более ранних не нашлось. */
function barn(b:Batch,f:Feature,near:boolean){
  const a=new Elevation(b,f.x,f.z,1.9933),l=6,w=2.8,h=2.7,rise=1.75
  b.level=yardLevel()
  const slate=0xaaa9a2,mint=0x9dbcb1,base=0x7fae9f
  for(const [x,d,k,half] of [[0,w,0,l],[0,-w,Math.PI,l],[l,0,Math.PI/2,w],[-l,0,-Math.PI/2,w]]){
    const e=a.at(x,d,k),gable=half===w
    e.panel(0,-.3,0,half*2,.8,base,BARE_BRICK,half/1.56,.29)
    e.panel(0,.5,0,half*2,.95,tint(mint,1.12),BARE_BRICK,half/1.56,.34)
    e.panel(0,1.45,0,half*2,h-1.45,mint,GRAIN,half/1.3,.5,0,0,tint(mint,.75))
    if(gable){
      e.b.triangle(e.pt(-half,h,0),e.pt(half,h,0),e.pt(0,h+rise,0),tint(white,.86))
      if(near)for(let y=.18;y<rise-.2;y+=.19)e.panel(0,h+y,.012,(1-y/rise)*half*2-.05,.018,tint(white,.55))
      e.ledge(0,h-.06,.08,half*2+.1,.08,.26,0x77766f)
    }
    if(!near)continue
    for(const s of gable?[-1,1]:[-1,-.34,.34,1])e.box(s*(half-.26),-.3,.03,.52,h+.24,.12,tint(white,.92))
    if(gable){
      e.panel(0,1.45,.05,.96,.62,tint(white,.95));e.panel(0,1.5,.07,.84,.5,tint(white,.8))
      keystone(e,0,2.06,.36,1.3,0xb9bdb6);e.ledge(0,1.37,.08,1.15,.08,.2,white)
    }
  }
  const o=.42,top=h+rise+.1,low=h-.13
  for(const s of [-1,1]){
    const p=[a.pt(-l-o,low,s*(w+o)),a.pt(l+o,low,s*(w+o)),a.pt(l+o,top,0),a.pt(-l-o,top,0)] as const
    if(s>0){b.quad(p[0],p[1],p[2],p[3],slate,METAL,4,1);b.quad(p[1],p[0],p[3],p[2],0x5e5a52)}
    else{b.quad(p[1],p[0],p[3],p[2],slate,METAL,4,1);b.quad(p[0],p[1],p[2],p[3],0x5e5a52)}
  }
  a.box(0,top-.03,0,2*(l+o),.07,.3,tint(slate,.85))
  b.level=null
  return true
}

/** Точка у вокзала в его собственных осях. */
export const atStationHouse=(x:number,d:number):Vec=>({
  x:station.x+Math.cos(station.turn)*x+Math.sin(station.turn)*d,
  z:station.z-Math.sin(station.turn)*x+Math.cos(station.turn)*d})
const cellOf=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const keys=new Set<number>()
for(let x=-56;x<=12;x+=4)for(let d=-32;d<=12;d+=4)keys.add(cellOf(atStationHouse(x,d)))

/** Сад и площадка перед порталом, откос с перилами у проезда. */
export function stationYard(b:Batch,key:number,{decor,roads:g}:{decor:Decor;roads:Roads}){
  if(!keys.has(key))return
  // Берёзы с откоса вставали прямо перед порталом.
  decor.plants=decor.plants.filter(p=>{
    const dx=p.x-station.x,dz=p.z-station.z,c=Math.cos(station.turn),s=Math.sin(station.turn)
    const x=dx*c-dz*s,d=dx*s+dz*c
    return (Math.abs(x-middle)>6.5||d>-6||d<-31)&&!(x>-34&&x<-8&&d>-24&&d<-5)
  })
  const own=(p:Vec)=>cellOf(p)===key
  const place=(x:number,d:number)=>{
    const p=atStationHouse(x,d)
    return own(p)&&clearOfRoads(g,p.x,p.z,.5)?p:undefined
  }
  const block=(p:Vec,w:number,d:number)=>decor.obstacles.push({...p,w,d,heading:-station.turn})
  b.level=null
  const lane=(x:number,d:number,u:number,v:number,w:number,color:number,y=.03,kind=SLABS)=>{
    const n=Math.ceil(Math.hypot(u-x,v-d)/2.2)
    for(let i=0;i<n;i++){
      const at=(t:number)=>atStationHouse(x+(u-x)*t,d+(v-d)*t),p=at(i/n),q=at((i+1)/n)
      if(own(at((i+.5)/n)))b.strip(p.x,p.z,q.x,q.z,y,y,w,color,kind,w/3,Math.hypot(u-x,v-d)/n/3)
    }
  }
  // Перед порталом асфальт (2004, 2011), он выходит на перрон вдоль путей (2011).
  lane(middle,-7.6,middle,-20.6,5.4,0xf2ebe2,.03,ASPHALT);lane(-36,-23,15,-23,4.8,0xf2ebe2,.028,ASPHALT)
  // Дорожка из розоватой плитки к сараю, белый бордюр по краям.
  const path=[[middle-2,-10.6],[-13,-10.4],[-19,-12.4],[-31.5,-12.2]]
  for(let i=1;i<path.length;i++){
    const [x,d]=path[i-1],[u,v]=path[i]
    lane(x,d,u,v,1.75,0xd9d6ce,.026);lane(x,d,u,v,1.5,0xc79a8b,.036)
  }
  const at=(p:Vec,draw:(a:Elevation)=>void)=>{
    b.level=ground(p.x,p.z)
    draw(new Elevation(b,p.x,p.z,station.turn))
    b.level=null
  }
  // Чугунные фонари: две пары у площадки (2004) и ряд вдоль перрона (2011).
  for(const [x,d] of [[middle-3.2,-11.6],[middle+3.2,-11.6],[middle-3.2,-18.6],[middle+3.2,-18.6],[-16,-20.2],[-27,-20.2],[6,-20.2],[14,-20.2]]){
    const p=place(x,d)
    if(!p)continue
    at(p,a=>{
      a.box(0,0,0,.44,.22,.44,iron);a.box(0,.22,0,.3,.6,.3,iron);a.box(0,.82,0,.36,.07,.36,iron)
      a.column(0,.89,0,.075,2.3,iron,8);a.box(0,2.1,0,.2,.06,.2,iron);a.box(0,3.19,0,.34,.06,.34,iron)
      const q=(s:number,t:number,y:number,r:number)=>a.pt(s*r,y,t*r)
      for(const [s,t,u,v] of [[-1,1,1,1],[1,1,1,-1],[1,-1,-1,-1],[-1,-1,-1,1]]){
        a.b.quad(q(s,t,3.25,.13),q(u,v,3.25,.13),q(u,v,3.72,.23),q(s,t,3.72,.23),0x9a8f70,LIT)
        a.b.quad(q(s,t,3.72,.3),q(u,v,3.72,.3),q(u,v,3.94,.08),q(s,t,3.94,.08),iron)
        a.beam(s*.13,3.25,t*.13,s*.23,3.72,t*.23,.03,iron)
      }
      a.box(0,3.94,0,.08,.16,.08,iron)
    })
    block(p,.44,.44)
  }
  for(const x of [middle-2.35,middle+2.35]){
    const p=place(x,-8.3)
    if(!p)continue
    at(p,a=>{
      a.box(0,0,0,.4,.1,.4,white);a.column(0,.08,0,.11,.3,white,8)
      const n=12,q=(i:number,y:number,r:number)=>a.pt(Math.cos(i*Math.PI*2/n)*r,y,Math.sin(i*Math.PI*2/n)*r)
      for(const [y,r,h,k] of [[.36,.14,.18,.34],[.54,.34,.1,.38]])for(let i=0;i<n;i++)a.b.quad(q(i+1,y,r),q(i,y,r),q(i,y+h,k),q(i+1,y+h,k),white)
      for(let i=0;i<n;i++)a.b.triangle(a.pt(0,.6,0),q(i+1,.6,.37),q(i,.6,.37),0x3b3326)
      for(let i=0;i<11;i++){
        const r=.08+(i*.37%1)*.24,t=i*2.4,x=Math.cos(t)*r,z=Math.sin(t)*r
        a.box(x,.58,z,.13,.12,.13,0x3f5a2c);a.box(x,.7,z,.09,.07,.09,i%3?0xb5432f:0xd9a03a)
      }
    })
    block(p,.72,.72)
  }
  // Низкая ограда площадки со светлыми шариками на стойках.
  const rail=(x:number,d:number,turn:number)=>{
    const p=place(x,d)
    if(p)at(p,a=>{
      const e=a.at(0,0,turn)
      for(const y of [.12,.5])e.beam(-1.05,y,0,1.05,y,0,.03,iron)
      for(let k=0;k<3;k++){const x=-1.05+k*.7;e.beam(x,.12,0,x+.35,.5,0,.02,iron);e.beam(x+.35,.5,0,x+.7,.12,0,.02,iron)}
      e.box(-1.05,0,0,.05,.6,.05,iron);e.box(-1.05,.6,0,.09,.09,.09,0xdeddd8)
    })
  }
  for(const s of [-1,1]){
    for(let i=0;i<5;i++)rail(middle+s*2.95,-10.2-i*2.1,Math.PI/2)
    for(let i=0;i<(s<0?14:6);i++)rail(middle+s*(4+i*2.1),-20.5,0)
  }
  const shrub=(x:number,d:number,r:number,seed:number)=>{
    const p=place(x,d)
    if(p)decor.plants.push({...p,r,seed,type:8})
  }
  for(const s of [-1,1])for(let i=0;i<7;i++)shrub(middle+s*4.3,-9.2-i*1.35,1.1+(i*7%3)*.12,2004+i*13+s)
  for(let i=0;i<17;i++)shrub(-7.9-i*1.5,-18.9-(i%2)*.3,1.15+(i*5%3)*.14,2110+i*17)
  for(let i=0;i<8;i++)shrub(3.6+i*1.5,-18.9-(i%2)*.3,1.15+(i*5%3)*.14,2410+i*17)
  // Клумбы между дорожкой и живой изгородью: приземистые кусты с красными и белыми цветами.
  for(let i=0;i<26;i++){
    const x=-15-(i*4.13%14),d=-14.4-(i*2.71%2.4),p=place(x,d)
    if(!p)continue
    decor.plants.push({...p,r:.34+(i%4)*.05,seed:3300+i*7,type:8})
    at(p,a=>{
      for(let k=0;k<7;k++){
        const t=k*2.4+i,r=.1+k*.03,x=Math.cos(t)*r,z=Math.sin(t)*r,y=.52+(k*.37%1)*.2
        for(const h of [0,Math.PI/2])a.at(x,z,h).disk(0,y,0,.045,[0xb83a2e,0xe2ddd2,0xc9708f][(i+k)%3],.04,5)
      }
    })
  }
  // Перила идут по верху откоса вдоль тротуара.
  for(let i=0;i<10;i++){
    const p=place(-51.8+i*4,7.7)
    if(!p)continue
    at(p,a=>{
      for(const t of [0,Math.PI])a.at(0,0,t).panel(0,.05,.03,3.9,.95,0xd8d8d2,PARAPET,20,1,0,1)
      a.box(-1.98,-.3,0,.14,1.4,.14,0xcfcfc8)
    })
    block(p,4,.12)
  }
  // Угол между залом и южным крылом был отгорожен сеткой.
  const fence=(x:number,d:number,w:number,side:boolean)=>{
    const p=place(x,d)
    if(!p)return
    at(p,a=>{
      const e=side?a.at(0,0,-Math.PI/2):a
      for(const s of [-1,1])e.box(s*w/2,-.8,0,.07,2.5,.07,0x73776f)
      for(const y of [.1,1.62])e.beam(-w/2,y,0,w/2,y,0,.035,0x868b84)
      for(const k of [-1,1])for(let c=-1.5;c<w;c+=.24){
        const t0=Math.max(0,-c),t1=Math.min(1.5,w-c)
        if(t1-t0>.1)e.beam(k*(c+t0-w/2),.1+t0,0,k*(c+t1-w/2),.1+t1,0,.012,0x9a9e97)
      }
    })
    block(p,side?.12:w,side?w:.12)
  }
  fence(-9.2,6.85,2.4,false);fence(-6.8,6.85,2.4,false)
  // Яблони в саду и деревья у проезда есть на снимках, точки подобраны.
  for(const [x,d,r] of [[-8.6,4.4,2.6],[-26,-16.4,1.9],[-32,-17,1.8],[13.2,-19,3.2]]){
    const p=place(x,d)
    if(p)decor.plants.push({...p,r,seed:Math.round(2007+x*11+d*5)})
  }
}
