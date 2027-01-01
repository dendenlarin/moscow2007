import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE_BRICK,BRICK_WINDOWS,FELT,OFFICE,tint,type Batch} from './batch.ts'
import type {Address} from './plates.ts'

// Кирпичный корпус без номера за отстоем автобусов на Новочерёмушкинской,
// между домами 57 и 59 к1. Снимок 3 апреля 2010 года. Видны первые
// 30 метров уличной стены от северного угла, пять этажей.
const wall=0x9a7f60,stone=0x857a69,frame=0xe4e3dc,dark=0x33383b,metal=0x55504a
const step=5.74,width=3.35,high=2.35,storey=3.7
/** Верх окон пятого этажа, м от земли. */
const lintel=18

// Наружные блоки на снимке: метры от северного угла и высота середины.
const units=[[9.9,17.4],[15.4,17.4],[4.4,13.2],[4.4,13.9],[9.8,13.9],[9.9,10.7],
  [19.2,11.6],[21,10.5],[22.5,8],[26.7,10.3],[26.2,2.7]]

export const isBrickOffice=(f:Feature)=>f.seed===4719&&!f.house&&f.p.length===16&&
  Math.hypot(f.x+3400,f.z-9077)<3

function pane(a:Elevation,x:number,y:number,full:boolean){
  // К северному углу земля в игре поднимается выше подоконников первого
  // этажа. Там проём короче, верх окна остаётся на линии этажа.
  const [u,,v]=a.pt(x,0,.4),cut=Math.max(0,ground(u,v)-a.b.level!+.3-y),h=high-cut
  if(h<.9)return
  y+=cut
  a.panel(x,y+h,.02,width+.3,.16,stone)
  a.panel(x,y,.03,width,h,frame)
  if(!full){
    a.glass(x,y+.08,.045,width-.16,h-.16,3,1,0x565e62,OFFICE)
    return
  }
  // Три створки, над ними фрамуги в треть высоты.
  a.panel(x,y-.1,.06,width+.2,.1,frame)
  const w=(width-.4)/3,low=h-.98
  for(let i=-1;i<2;i++)for(const [from,t] of [[.1,low],[low+.2,.68]])
    a.panel(x+i*(w+.1),y+from,.045,w,t,0x59646b,OFFICE,.45,.45,Math.round(a.x+x+i),Math.round(a.z+y))
}

function unit(a:Elevation,x:number,y:number){
  a.ledge(x,y-.28,.24,.82,.56,.32,0xdddcd4)
  a.disk(x-.1,y,.41,.2,0x8f908c,.2,8)
}

function street(a:Elevation,w:number,h:number){
  const at=(s:number)=>s-w/2
  for(let i=0;i<5;i++)a.panel(at(6.95+step*i),h-3,.02,.34,.44,dark)
  // Белый козырёк над третьим окном верхнего этажа.
  a.ledge(at(18.85),lintel+.02,.2,5.7,.1,.4,0xd6d4cb)
  for(const [s,y] of units)unit(a,at(s),y)
  // Перила кровли.
  for(const y of [.55,1.05])a.beam(-w/2,h+y,-.25,w/2,h+y,-.25,.045,metal)
  const n=Math.round(w/step*2)
  for(let i=0;i<=n;i++)a.panel(w*(i/n-.5),h,-.25,.05,1.05,metal)
}

export function brickOffice(b:Batch,f:Feature,plates?:Address[]){
  if(!isBrickOffice(f))return false
  const h=f.height,near=!!plates
  b.plane(f.p,h-.04,0xb5b0a8,FELT)
  eachWall(b,f.p,(a,w)=>{
    const n=Math.max(1,Math.round((w-8.2)/step))
    if(!near){
      a.panel(0,-.1,0,w,h+.1,wall,BRICK_WINDOWS,n+1,5)
      return
    }
    a.panel(0,-.1,0,w,h+.1,tint(wall,.86),BARE_BRICK,Math.round(w/3.1),7,0,0,wall)
    a.box(0,-.1,.03,w,.4,.12,stone)
    // Три ступени карниза.
    for(const [y,t,d] of [[1.2,.2,.12],[.78,.2,.24],[.34,.34,.4]])a.ledge(0,h-y,d/2,w+d,t,d,tint(wall,.72))
    // Улица к западу от длинной стены, левый край у зрителя северный.
    const west=w>120
    for(let i=0;i<n;i++)for(let k=0;k<5;k++)
      pane(a,(i-(n-1)/2)*step,lintel-high-storey*k,west)
    if(west)street(a,w,h)
  })
  return true
}
