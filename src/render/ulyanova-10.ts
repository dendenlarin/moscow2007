import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {doorwayOffsets,eachWall,type Elevation} from './architecture.ts'
import {Batch,FELT,OFFICE,PANE,WINDOWS,tint,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'

/** Дмитрия Ульянова, 10/1 к1. Четыре этажа 1951 года на углу с Бабушкина.
 * Уличный фасад собран по снимкам 15 ноября и 30 декабря 2008 года. */
export const isUlyanova10=(f:Feature)=>f.seed===54618&&f.p.length===26&&
  f.house?.street==='улица Дмитрия Ульянова'&&f.house.no==='10/1 к1'

const plaster=0xd9ccc0,plinth=0x77504e,deep=0x57282a,terracotta=0x89594c,jamb=0x6a4238
const white=0xe4e6e6,trim=0xd9cfc2,wood=0x5f3d31,rust=0x6f4a37,iron=0x46302a
const gas=0xc99a2c,pipe=0x9c9d9c,metal=0x35322f,door=0x5d666d

// Отметки от уровня дома. Тротуар у фасада ниже его на 0,75–1,4 м.
const red=.98,stone=1.75,spring=2.4,apex=2.95,upper=3.7
const storey=3.47,floor=4.4,sill=.72,tall=1.85
const level=(k:number)=>floor+storey*(k-2)
// Шестнадцать осей от угла с Бабушкина. Крайние от углов на 2,35 м.
const axes=16,edge=2.35,arch=2.3
const wide=[3,7,11,15],shelves=[5,9],boxes=[4,6,10]
// Ось, этаж, остекление.
const balconies:[number,number,number?][]=[[3,2],[3,4],[7,2],[7,4],[11,2,0x5a5148],[11,4,0xa8742f],[15,3],[15,4]]
const bend=1.15,rise=apex-spring,radius=(bend*bend+rise*rise)/(2*rise),swing=Math.asin(bend/radius)

/** Откосы проёма глубиной r. */
function reveal(a:Elevation,x:number,y:number,w:number,h:number,r:number,c:Paint,top=true){
  const l=x-w/2,q=x+w/2,b=a.b
  b.quad(a.pt(l,y,0),a.pt(l,y,-r),a.pt(l,y+h,-r),a.pt(l,y+h,0),c)
  b.quad(a.pt(q,y,-r),a.pt(q,y,0),a.pt(q,y+h,0),a.pt(q,y+h,-r),c)
  b.quad(a.pt(l,y,0),a.pt(q,y,0),a.pt(q,y,-r),a.pt(l,y,-r),c)
  if(top)b.quad(a.pt(l,y+h,-r),a.pt(q,y+h,-r),a.pt(q,y+h,0),a.pt(l,y+h,0),tint(c,.7))
}

/** Простенки одного ряда. Проёмы перечислены слева направо. */
function piers(a:Elevation,w:number,y:number,h:number,holes:[x:number,w:number][],c:Paint){
  let from=-w/2
  for(const [x,u] of [...holes,[w/2,0] as [number,number]]){
    const to=x-u/2
    if(to-from>.02)a.panel((from+to)/2,y,0,to-from,h,c)
    from=x+u/2
  }
}

function sash(a:Elevation,x:number,y:number,d:number,w:number,h:number,cols:number){
  a.panel(x,y,d,w,h,wood)
  a.glass(x,y+.06,d+.015,w-.12,h-.12,cols,1,0x4a5055,PANE)
  a.panel(x,y+h*.68,d+.03,w,.07,wood)
}

function archway(a:Elevation,x:number,k:number){
  const r=.42,cy=apex-radius,entry=wide.includes(k),bottom=entry?-1.4:-.1,b=a.b
  const p=(i:number,d:number)=>{
    const t=Math.PI/2-swing+2*swing*i/8
    return a.pt(x+Math.cos(t)*radius,cy+Math.sin(t)*radius,d)
  }
  // Стена между дугой и прямой кромкой ряда, затем свод ниши.
  for(let i=0;i<8;i++){
    const u=p(i,0),v=p(i+1,0)
    b.quad(v,u,[u[0],apex,u[2]],[v[0],apex,v[2]],plaster)
    b.quad(p(i+1,-r),p(i,-r),u,v,tint(jamb,.65))
  }
  if(!entry)a.panel(x,-1.8,0,arch,1.8+bottom,plinth)
  reveal(a,x,bottom,arch,red-bottom,r,deep,false)
  reveal(a,x,red,arch,spring-red,r,jamb,false)
  // Клинчатое обрамление с замковым камнем.
  const fan=(t:number,d:number,out:boolean)=>out?a.pt(x+1.47*t,apex-.17+Math.sqrt(.7569-.4*t*t),d):
    a.pt(x+1.15*t,cy+Math.sqrt(radius*radius-1.3225*t*t),d)
  for(let i=0;i<8;i++){
    const l=i/4-1,q=l+.25
    b.quad(fan(l,.04,false),fan(q,.04,false),fan(q,.04,true),fan(l,.04,true),tint(terracotta,i%2?1:.92))
  }
  if(!entry)a.arc(x,cy,.05,radius,.09,trim,undefined,Math.PI/2-swing,Math.PI/2+swing,8)
  a.box(x,apex+.06,.06,.3,.95,.13,terracotta)
  // Заполнение: стекло на всю нишу, верх за дугой закрывает стена.
  a.panel(x,bottom,-r,arch,apex-bottom,wood)
  if(k===3||k===7){
    const c=k===3?door:0xb9bcb9
    a.glass(x,1.75,-r+.02,arch-.16,apex-1.8,3,1,0x4a4f50,OFFICE)
    a.panel(x,1.55,-r+.05,arch,.14,jamb)
    a.panel(x,-.85,-r+.03,1.5,2.4,c)
    a.panel(x,-.85,-r+.04,.03,2.4,tint(c,.45))
    a.box(x+.14,.05,-r+.06,.05,.24,.05,0xb8b6ac)
    return
  }
  a.glass(x,bottom+.07,-r+.02,arch-.16,1.6-bottom,1,1,0x4a4f50,OFFICE)
  a.glass(x,1.75,-r+.02,arch-.16,apex-1.8,1,1,0x4a4f50,OFFICE)
}

function balcony(a:Elevation,x:number,y:number,frame?:number){
  a.ledge(x,y-.07,.56,3.04,.07,1.12,metal)
  a.ledge(x,y-.24,.52,2.94,.17,1.04,white)
  a.ledge(x,y-.4,.46,2.7,.16,.92,tint(white,.94))
  // Две боковые щеки сужаются к стене.
  for(const s of [-1,1]){
    a.ledge(x+s*1.18,y-.72,.42,.26,.32,.84,tint(white,.92))
    a.ledge(x+s*1.18,y-.94,.2,.26,.22,.4,tint(white,.88))
  }
  a.box(x,y,1.02,2.86,1,.04,rust)
  a.rail(x,y,1.05,2.86,1,iron,.26)
  for(const s of [-1,1]){
    a.box(x+s*1.41,y,.51,.04,1,1.02,rust)
    const e=a.at(x+s*1.435,.51,s*Math.PI/2)
    for(const u of [-.44,-.2,0,.2,.44])e.panel(u,y,.01,.035,1,iron)
    for(const u of [-.33,.33])for(let i=0;i<3;i++)e.disk(u,y+.2+i*.3,.015,.1,iron,.1,5)
  }
  if(!frame)return
  a.panel(x,y+1,1.04,2.9,1.42,frame)
  a.glass(x,y+1.07,1.055,2.76,1.27,4,1,0x4a5055,PANE)
  for(const s of [-1,1]){
    const e=a.at(x+s*1.45,.52,s*Math.PI/2)
    e.panel(0,y+1,0,1.04,1.42,frame)
    e.glass(0,y+1.07,.015,.9,1.27,2,1,0x4a5055,PANE)
  }
  a.ledge(x,y+2.42,.62,3.1,.05,1.26,0x77787a)
}

/** Сандрик или полка того же профиля. */
function hood(a:Elevation,x:number,y:number,w:number,d=.42){
  a.ledge(x,y+.5,d/2,w,.05,d,metal)
  a.ledge(x,y+.3,d*.42,w-.1,.2,d*.84,trim)
  a.ledge(x,y,d*.25,w-.36,.3,d*.5,tint(trim,.94))
}

function cornice(a:Elevation,w:number,h:number){
  a.ledge(0,h-.72,.1,w+.2,.2,.2,trim)
  a.ledge(0,h-.52,.22,w+.44,.26,.44,plaster)
  a.ledge(0,h-.26,.38,w+.76,.24,.76,trim)
  a.ledge(0,h-.02,.42,w+.84,.07,.84,metal)
}

function street(a:Elevation,w:number,h:number,plates?:Address[]){
  const step=(w-2*edge)/(axes-1),at=(k:number)=>w/2-edge-step*k
  const order=[...Array(axes).keys()].reverse()
  if(!plates){
    a.panel(0,-1.8,.03,w,1.8+red,plinth)
    a.panel(0,red,0,w,stone-red,white)
    a.panel(0,stone,0,w,floor-stone,plaster)
    a.panel(0,floor,0,w,h-floor,plaster,WINDOWS,axes,3)
    for(let k=1;k<14;k++){
      a.panel(at(k),-.1,.02,arch,apex-.1,0x4a3733)
      a.panel(at(k),apex-.12,.03,arch+.5,.8,terracotta)
    }
    for(const [k,n] of balconies){
      a.ledge(at(k),level(n)-.55,.5,2.9,.5,1,white)
      a.box(at(k),level(n)-.05,.5,2.86,1.05,1.02,rust)
    }
    a.ledge(0,h-.5,.36,w+.72,.5,.72,trim)
    return
  }
  // Первый этаж: цоколь, белая полоса и ниши тринадцати арок.
  const holes=order.filter(k=>k>0&&k<14).map(k=>[at(k),arch] as [number,number])
  piers(a,w,-1.8,1.8+red,holes,plinth)
  piers(a,w,red,stone-red,holes,white)
  piers(a,w,stone,apex-stone,holes,plaster)
  a.panel(0,apex,0,w,level(2)+sill-apex,plaster)
  let from=-w/2
  for(const [x,u] of [...holes,[w/2,0] as [number,number]]){
    const to=x-u/2
    a.ledge((from+to)/2,stone,.05,to-from+(u?.06:0),.13,.14,trim)
    from=x+u/2
  }
  for(let k=1;k<14;k++)archway(a,at(k),k)
  for(let n=2;n<=4;n++){
    const y=level(n)+sill,top=n===4?h:level(n+1)+sill
    const size=(k:number)=>wide.includes(k)?2:1.4
    piers(a,w,y,tall,order.map(k=>[at(k),size(k)]),plaster)
    a.panel(0,y+tall,0,w,top-y-tall,plaster)
    for(let k=0;k<axes;k++){
      const x=at(k),u=size(k)
      reveal(a,x,y,u,tall,.24,trim)
      sash(a,x,y,-.24,u,tall,u>1.5?3:2)
      a.panel(x,y-.06,.03,u+.16,.07,iron)
    }
  }
  for(const [k,n,frame] of balconies)balcony(a,at(k),level(n),frame)
  for(const k of [3,7,11])hood(a,at(k),level(2)+sill+tall+.35,2.7)
  const under=level(4)+sill-.62
  for(const k of shelves)hood(a,at(k),under,1.9)
  for(const k of boxes){
    hood(a,at(k),under,1.9,.6)
    a.rail(at(k),under+.55,.56,1.8,.28,iron,.36)
  }
  cornice(a,w,h)
  // Водостоки через пять осей, у земли в цвет цоколя.
  for(const k of [-.5,4.5,9.5,14.5]){
    const x=at(k)
    a.beam(x,h-.3,.7,x,h-1,.2,.15,pipe)
    a.box(x,red,.2,.15,h-1-red,.15,pipe)
    a.box(x,-1,.2,.16,1+red,.16,plinth)
  }
  // Газовая труба над арками, у угла спускается к белой полосе.
  const l=at(13.45),q=at(.55)
  a.beam(l,upper,.24,q,upper,.24,.08,gas)
  a.beam(q,upper,.24,q,stone,.24,.08,gas)
  a.beam(q,stone,.24,w/2-.1,stone,.24,.08,gas)
  for(let k=1;k<14;k++)a.box(at(k+.5),upper-.09,.12,.05,.05,.26,iron)
  for(const k of [1.75,4.4])a.box(at(k),upper,.14,.05,3.3,.05,gas)
  // Красные поручни перед витринами.
  for(const [i,j] of [[.6,2.5],[3.7,6.5]]){
    a.beam(at(j),.02,.34,at(i),.02,.34,.06,plinth)
    for(let k=Math.ceil(i);k<=j;k++)a.box(at(k)+.4,-.12,.17,.05,.14,.36,plinth)
  }
  // Низкая плита у двери, на ладонь выше тротуара.
  const [u,,v]=a.pt(at(3),0,1.2),top=ground(u,v)-a.b.level!+.13
  a.box(at(3),top-.5,.6,2.7,.5,1.2,0x8b8a86)
  // Лист в крайней витрине, прочитано одно слово.
  a.panel(at(1),0,-.37,1.9,1.55,0xe9edf0)
  a.sign(plates,at(1),.95,-.35,1.5,.4,'Продажа','','#b3363c')
  a.tag(plates,w/2-1.95,2.95,.12,'Дмитрия Ульянова|10/1 к1',2,.42)
}

/** Стены вне снимков. Окна по этажам условны, балконов и вывесок нет. */
function quiet(a:Elevation,w:number,h:number,near:boolean,entries:number[]){
  const count=Math.floor((w-1)/3.2)
  if(!near){
    a.panel(0,-.3,0,w,floor+.3,plaster)
    if(count)a.panel(0,floor,0,w,h-floor,plaster,WINDOWS,count,3)
    else a.panel(0,floor,0,w,h-floor,plaster)
    a.ledge(0,h-.4,.15,w,.4,.3,trim)
    return
  }
  a.panel(0,-.075,0,w,h+.075,plaster)
  a.ledge(0,h-.4,.15,w,.38,.3,trim)
  a.box(0,h-.02,.17,w,.07,.36,metal)
  for(let i=0;i<count;i++){
    const x=((i+.5)/count-.5)*w,[u,,v]=a.pt(x,0,.4)
    for(let n=1;n<=4;n++){
      const y=n===1?2.05:level(n)+sill,t=n===1?1.6:tall
      if(n===1&&(entries.some(e=>Math.abs(e-x)<2.3)||ground(u,v)-a.b.level!>y-.35))continue
      sash(a,x,y,.02,1.4,t,2)
      a.panel(x,y-.07,.05,1.56,.07,iron)
    }
  }
}

export function ulyanova10(b:Batch,f:Feature,plates?:Address[]){
  if(!isUlyanova10(f))return false
  const h=f.height,near=!!plates,doors=doorwayOffsets(b,f)
  // Общий фундамент закрыл бы двери: тротуар здесь ниже уровня дома.
  // Он добавлен последним, по одному прямоугольнику на сторону контура.
  const base=b.index.length-f.p.length*3+6,first=b.index[base]*3
  if(near&&Math.hypot(b.pos[first]-f.p[2],b.pos[first+2]-f.p[3])<.01)b.index.splice(base,6)
  b.plane(f.p,h-.02,0x6d6a66,FELT)
  eachWall(b,f.p,(a,w,i)=>{
    // Вторая сторона контура, 51 м, выходит на улицу Дмитрия Ульянова.
    if(i===2)street(a,w,h,plates)
    else quiet(a,w,h,near,doors(a,w))
  })
  if(plates)mappedDoors(b,f,plates)
  return true
}
