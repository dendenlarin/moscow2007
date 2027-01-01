import {area} from '../math.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE_BRICK,BRICK_WINDOWS,FELT,GRAIN,LOGGIA,METAL,OFFICE,WINDOWS,tint,type Batch,type Paint} from './batch.ts'
import type {Address} from './plates.ts'

// Новочерёмушкинская, 57, дом П44Т. Снимок 3 апреля 2010 года показывает
// уличную стену и ступенчатый южный торец. Двор и северный торец не видны,
// там только те же материалы и ровные окна.
const wall=0xcf8752,white=0xefece4,cover=0x74402f,glass=0x4e5a61,metal=0x5d3c33
const base=1,floors=17,step=2.8,cornice=base+floors*step,rows=floors*step
/** Номера рёбер контура: улица, двор и пять граней южного торца. */
const STREET=5,YARD=13,SOUTH=0,STAIR=2,TOWER=3
const sections=6

export const isNovo57=(f:Feature)=>f.seed===4717&&f.house?.no==='57'&&f.p.length===32&&
  Math.hypot(f.x+3295,f.z-8909)<3

function edgeOf(p:ArrayLike<number>,a:Elevation){
  let best=0,near=Infinity
  for(let i=0;i<p.length;i+=2){
    const j=(i+2)%p.length,d=Math.hypot((p[i]+p[j])/2-a.x,(p[i+1]+p[j+1])/2-a.z)
    if(d<near){near=d;best=i/2}
  }
  return best
}

/** Контур, сдвинутый внутрь на d метров. */
function inset(p:ArrayLike<number>,d:number){
  const n=p.length,s=area(Array.from(p))>0?1:-1,out:number[]=[]
  for(let i=0;i<n;i+=2){
    const h=(i+n-2)%n,j=(i+2)%n
    const ax=p[i]-p[h],az=p[i+1]-p[h+1],bx=p[j]-p[i],bz=p[j+1]-p[i+1]
    const l=Math.hypot(ax,az),m=Math.hypot(bx,bz)
    const nx=-az/l*s,nz=ax/l*s,mx=-bz/m*s,mz=bx/m*s,k=d/(1+nx*mx+nz*mz)
    out.push(p[i]+(nx+mx)*k,p[i+1]+(nz+mz)*k)
  }
  return out
}

const windows=(a:Elevation,x:number,w=2.6)=>
  a.panel(x,base,.03,w,rows,tint(wall,.9),BRICK_WINDOWS,1,floors,Math.round(a.x+x)&63,7,wall)

/** Остеклённый эркер на всю высоту: одна призма, этажи в материале. */
function bay(a:Elevation,x:number,w:number,depth:number,c:Paint){
  const e=w*.32,lines=[[-w/2,0],[-e,depth],[e,depth],[w/2,0]]
  for(let i=1;i<4;i++){
    const [x0,d0]=lines[i-1],[x1,d1]=lines[i],l=Math.hypot(x1-x0,d1-d0)
    const s=a.at(x+(x0+x1)/2,(d0+d1)/2,Math.atan2(d0-d1,x1-x0))
    s.panel(0,base,0,l,rows,tint(c,.8),LOGGIA,1,floors,(x&31)+i,5,c)
    for(const k of [-1,1])s.panel(k*(l/2-.05),base,.02,.1,rows,white)
  }
  const p=(i:number,y:number)=>a.pt(x+lines[i][0],y,lines[i][1])
  a.b.quad(p(0,cornice),p(1,cornice),p(2,cornice),p(3,cornice),white)
  a.b.quad(p(3,base),p(2,base),p(1,base),p(0,base),tint(white,.6))
}

function dormer(a:Elevation,x:number){
  a.box(x,cornice,-.75,1.25,1,.9,white)
  a.disk(x,cornice+1,-.29,.62,white,.42,10)
  a.panel(x,cornice+.2,-.28,.8,.9,glass,OFFICE,.4,.4)
}

function street(a:Elevation,w:number){
  const s=w/sections
  // Правый край стены у зрителя южный, отсчёт на снимке идёт от него.
  for(let k=0;k<sections;k++){
    const at=(t:number)=>w/2-s*(k+t)
    windows(a,at(.13))
    bay(a,at(.3),3.8,1,wall)
    a.panel(at(.5),base,.04,3,rows,tint(wall,.75),LOGGIA,1,floors,k*7,3,wall)
    bay(a,at(.69),3.3,.9,white)
    windows(a,at(.87))
    for(const t of [.36,.5,.87])dormer(a,at(t))
    if(!k)continue
    a.box(at(0),base,.12,2.3,rows+.25,.5,white)
    a.panel(at(0),base,.385,2.3,rows,tint(white,.9),WINDOWS,1,floors,k*5,2,white)
  }
}

function stair(a:Elevation,w:number){
  // Белая вставка лестницы: средний ряд окон и две узкие щели по краям.
  const x=-w*.07
  a.box(x,base,.04,3.2,rows,.2,white)
  a.box(w/2-.45,base,.02,.9,rows,.1,white)
  for(let i=0;i<floors;i++){
    const y=base+i*step
    a.panel(x,y+.3,.16,.85,2.2,glass,OFFICE,.4,.8)
    for(const s of [-1,1])a.panel(x+s*1.05,y+.3,.16,.3,2.1,glass)
    a.panel(w/2-.45,y+.9,.09,.65,1.2,glass,OFFICE,.4,.4)
  }
  // Белая башенка над лестницей выше красного ската.
  const top=cornice+3.3,low=cornice-1.1
  a.box(-.4,low,-4,w-.7,top-low,8.2,white,0xa9a49c)
  a.ledge(-.4,low,.16,w-.7,.3,.3,white)
  a.panel(x,cornice-.2,.13,.8,1.7,glass)
  a.disk(x,cornice+1.5,.13,.4,glass,.4,10)
  a.box(-.4,top,-4,w-.4,.2,8.5,white,0xa9a49c)
}

function south(a:Elevation,w:number){
  windows(a,w*(.17-.5),2.4)
  bay(a,w*(.56-.5),3.4,.6,wall)
  a.panel(w*(.85-.5),base,.05,1.4,rows,tint(wall,.8),LOGGIA,1,floors,11,3,wall)
}

function yard(a:Elevation,w:number,f:Feature,plates:Address[]){
  // Подъезды со снимка не видны, стоят по одному на секцию, как и раньше.
  for(let k=0;k<sections;k++){
    const x=w*((k+.5)/sections-.5),[u,,v]=a.pt(x,0,.7),y=ground(u,v)-a.b.level!
    a.panel(x,y,.06,3,3.2,white)
    a.box(x,y-.1,.5,2.6,.2,1,0x8a8881)
    a.panel(x,y+.1,.09,1.5,2.2,0x4b3a35)
    a.ledge(x,y+2.5,.8,2.9,.2,1.6,white)
    if(!k)a.tag(plates,x,y+2.95,.2,f.house!.street+'|'+f.house!.no,2.2,.36)
  }
}

export function novo57(b:Batch,f:Feature,plates?:Address[]){
  if(!isNovo57(f))return false
  const low=inset(f.p,.55),high=inset(f.p,1.7),n=f.p.length
  b.walls(f.p,-.16,base+.16,0x8d7f74,GRAIN)
  b.plane(f.p,cornice,0xb9b3a8,FELT)
  b.plane(high,f.height,0x77706a,FELT)
  const forward=area(f.p)>0
  for(let i=0;i<n;i+=2){
    const j=(i+2)%n,[l,r]=forward?[j,i]:[i,j]
    b.quad([low[l],cornice,low[l+1]],[low[r],cornice,low[r+1]],[high[r],f.height,high[r+1]],
      [high[l],f.height,high[l+1]],cover,METAL,Math.hypot(f.p[l]-f.p[r],f.p[l+1]-f.p[r+1])/3,1)
    // Перила по верхней кромке ската.
    if(plates)for(const y of [.35,.75])
      b.beam([high[l],f.height+y,high[l+1]],[high[r],f.height+y,high[r+1]],.05,metal)
  }
  eachWall(b,f.p,(a,w)=>{
    const k=edgeOf(f.p,a),blind=k>=1&&k<=4||w<5
    const cols=Math.max(1,Math.round(w/3))
    if(!plates){
      a.panel(0,base,0,w,rows,tint(wall,.8),blind?BARE_BRICK:BRICK_WINDOWS,cols,floors,0,0,wall)
      a.panel(0,cornice-.6,.05,w,.6,white)
      if(k===STREET)for(let i=1;i<sections;i++)a.panel(w*(i/sections-.5),base,.08,2.3,rows,white,WINDOWS,1,floors)
      if(k===STAIR){
        a.panel(-w*.07,base,.08,3.2,rows,white,WINDOWS,1,floors)
        a.box(-.4,cornice-1.1,-4,w-.7,4.4,8.2,white)
      }
      return
    }
    const plain=blind||k===STREET||k===SOUTH
    a.panel(0,base,0,w,rows,tint(wall,.86),plain?BARE_BRICK:BRICK_WINDOWS,cols,floors,k,0,wall)
    // Белые швы между панелями глухих граней, карниз в две ступени.
    if(k===1||k===4)for(let i=2;i<floors;i+=2)a.panel(0,base+i*step,.02,w,.06,white)
    if(k!==STAIR&&k!==TOWER){
      a.ledge(0,cornice-.75,.08,w+.16,.4,.16,white)
      a.ledge(0,cornice-.35,.2,w+.4,.4,.4,white)
    }
    if(k===STREET)street(a,w)
    else if(k===STAIR)stair(a,w)
    else if(k===SOUTH)south(a,w)
    else if(k===YARD)yard(a,w,f,plates)
  })
  return true
}
