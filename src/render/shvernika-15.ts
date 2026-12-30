import {gridKey} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {isSlab} from '../world/shvernika-15.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {ASPHALT,Batch,FELT,GRAIN,OFFICE,PANE,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'
import type {Decor} from './streets.ts'

const wall=0xb9bcab,seam=0xd0d1c4,inlay=0x7f8cb4,end=0x5b70b2,frame=0xeceae2,brick=0x9a5236,dark=0x3c4043
const storey=2.8,floors=16,pane=1.4,bay=6

// Панель 6 м: окно, синяя вставка, окно. В крайних панелях окно у угла
// узкое, второе трёхстворчатое. Центр в метрах от левого края, ширина, створки.
type Bay=[x:number,w:number,sashes:number][]
const usual:Bay=[[1.45,1.9,2],[4.75,1.9,2]]
const first:Bay=[[1.05,1.25,1],[4.35,2.45,3]]
const last:Bay=first.map(([x,w,n])=>[bay-x,w,n] as [number,number,number]).reverse()

function facade(a:Elevation,w:number,h:number,near:boolean,stairs:boolean){
  a.panel(0,-.6,0,w,h+.6,wall)
  const count=Math.round(w/bay),step=w/count,top=h-2.6
  for(let i=0;i<count;i++){
    const x0=i*step-w/2,core=stairs&&i===(count-1)/2
    const bays=i===0?first:i===count-1?last:usual
    const l=bays[0][0]+bays[0][1]/2,r=bays[1][0]-bays[1][1]/2
    if(!near){
      // Дальний вид: столбцы синих вставок и окон на всю высоту.
      for(const [x,u,n] of bays)a.panel(x0+x,top-storey*(floors-1)-pane,.03,u,storey*floors-1.3,0xa9aca2,WINDOWS,n>1?2:1,floors)
      continue
    }
    a.panel(x0,0,.012,.07,h,seam)
    for(let k=0;k<floors;k++){
      const y=top-pane-storey*k
      if(core){
        a.panel(x0+bay/2,y,.016,bay-.9,pane,inlay)
        a.panel(x0+bay/2,y-.05,.03,1.1,pane+.1,frame)
        a.glass(x0+bay/2,y+.03,.045,.95,pane-.08,2,3,0x4b535a,PANE)
        continue
      }
      a.panel(x0+(l+r)/2,y,.016,r-l,pane,inlay)
      for(const [x,u,n] of bays){
        a.panel(x0+x,y-.06,.03,u,pane+.08,frame)
        a.glass(x0+x,y+.05,.045,u-.14,pane-.14,n,1,0x4b535a,PANE)
      }
      a.box(x0+(bays[0][0]+bays[1][0])/2,y-.1,.04,bays[1][0]-bays[0][0]+2,.05,.1,0x9b9d90)
    }
  }
  // Тёмная щель технического этажа и металлический край кровли.
  a.panel(0,h-1.32,.02,w,.16,dark)
  a.box(0,h,-.1,w,.1,.36,0x5a4038)
}

function gable(a:Elevation,w:number,h:number,near:boolean){
  // По три синие плиты по сторонам от столбца окон.
  const col=1.55
  a.panel(0,-.6,0,w,h+.6,wall)
  for(const s of [-1,1]){
    const u=(w-col)/2-.25,x=s*(col/2+.1+u/2)
    a.panel(x,.5,.014,u,h-.6,end,GRAIN,u/3,h/3)
    if(!near)continue
    for(let k=0;k<=floors;k++)a.panel(x,h-2.35-storey*k,.024,u,.16,seam)
    for(const t of [-1,1])a.panel(x+t*u/6,.5,.022,.07,h-.6,seam)
  }
  if(near)for(let k=0;k<floors;k++){
    const y=h-2.6-pane-storey*k
    a.panel(0,y-.06,.03,1.15,pane+.08,frame)
    a.glass(0,y+.05,.045,1.01,pane-.14,1,1,0x4b535a,PANE)
  }
  a.box(0,h,-.1,w,.1,.36,0x5a4038)
}

export function slab(b:Batch,f:Feature,plates?:Address[]){
  if(!isSlab(f))return false
  const h=f.height,near=!!plates
  b.plane(f.p,h-.06,0x6f6c66,FELT)
  eachWall(b,f.p,(a,w)=>{
    if(w<20)return gable(a,w,h,near)
    const west=Math.sin(a.turn)<0
    facade(a,w,h,near,!west)
    if(!west)return
    // Надстройки отсчитаны от северного угла вдоль западной стены.
    const at=(s:number)=>s-w/2
    a.box(at(23.35),h-.1,-9.8,6.1,2.7,4.2,brick,0x55504a)
    a.box(at(27.95),h-.1,-5.4,3.1,3.5,3,brick,0x55504a)
    if(!near)return
    const back=a.at(at(23.35),-11.95,Math.PI)
    back.panel(0,h+.75,0,6.1,1.75,wall)
    back.panel(0,h+.45,.01,6.1,.2,dark)
    for(const s of [17,37.8])a.box(at(s),h-.1,-2.2,1.5,1.15,1,0xc9c6bb,0x3f3c39)
    a.tag(plates!,at(1.6),3,.05,'Шверника|15 к1',1.4,.3)
  })
  if(plates)mappedDoors(b,f,plates)
  return true
}

// Оси улицы на отрезке 279853: вдоль к Большой Черёмушкинской и вправо.
const along=[.8593,.5114],right=[-.5114,.8593]
const spot=(s:number,q:number)=>({x:-1919.8+along[0]*s+right[0]*q,z:6548.5+along[1]*s+right[1]*q})
const turn=Math.atan2(right[0],right[1]),heading=-turn
const white=0xe9e7df,blue=0x27498a,front=-20.2,deep=3
/** Три блока ряда: начало от оси Новочерёмушкинской и длина, м. */
const blocks=[[-31,4.8],[-26.2,9.4],[-15.2,8.6]] as const
export const row=blocks.map(([s,l])=>({...spot(s+l/2,front-deep/2),w:l,d:deep,heading}))
const pole=spot(-66,7.2)
const cell=(p:{x:number;z:number})=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))

function glazing(a:Elevation,x:number,w:number,n:number,sill=.95,top=2.3){
  // Белый переплёт, стекло и глухие синие филёнки под ним.
  a.panel(x,0,.02,w,top+.06,white)
  const u=(w-.08*(n+1))/n
  for(let i=0;i<n;i++){
    const c=x-w/2+.08+u/2+i*(u+.08)
    a.panel(c,.06,.035,u,sill-.16,blue)
    a.glass(c,sill,.035,u,top-sill,1,1,0x4a4c4a,OFFICE)
  }
}
function door(a:Elevation,x:number,top=2.15){
  a.panel(x,0,.03,.95,top+.06,white)
  a.panel(x,.1,.045,.72,.7,blue)
  a.glass(x,.9,.045,.72,top-.95,1,1,0x4a4c4a,OFFICE)
}
/** Валик белого навеса, четверть круга вперёд и прямой верх. */
function roll(a:Elevation,w:number,y:number,h:number,out:number){
  const p=(i:number):[number,number]=>{const t=i/5*Math.PI/2;return [y+h*Math.sin(t),out*Math.cos(t)]}
  for(let i=0;i<5;i++){
    const [y0,d0]=p(i),[y1,d1]=p(i+1)
    a.b.quad(a.pt(-w/2,y0,d0),a.pt(w/2,y0,d0),a.pt(w/2,y1,d1),a.pt(-w/2,y1,d1),tint(white,.86+.03*i))
    for(const s of [-1,1]){
      const q=[a.pt(s*w/2,y,0),a.pt(s*w/2,y0,d0),a.pt(s*w/2,y1,d1)]
      if(s>0)a.b.triangle(q[0],q[2],q[1],white);else a.b.triangle(q[0],q[1],q[2],white)
    }
  }
  a.b.quad(a.pt(w/2,y,0),a.pt(w/2,y,out),a.pt(-w/2,y,out),a.pt(-w/2,y,0),tint(white,.6))
}

function pavilion(b:Batch,i:number){
  const p=row[i],l=p.w,h=2.45,wing=0x263f7d
  b.level=ground(p.x,p.z)
  const c=new Elevation(b,p.x,p.z,turn)
  c.box(0,-.9,0,l,.95,deep,0x77736b)
  c.box(0,0,0,l,h,deep,white,0x77736b)
  const a=c.at(0,deep/2),left=c.at(-l/2,0,-Math.PI/2),far=c.at(l/2,0,Math.PI/2),x=(s:number)=>s-l/2
  if(i===0){
    // Торец к зрителю: две синие плиты во всю высоту.
    for(const s of [-1,1])left.panel(s*.71,.05,.02,1.3,h-.05,blue)
    glazing(a,x(2.9),3,3)
    a.panel(x(.65),.05,.02,.9,h-.05,tint(white,.93))
    roll(a,l+.1,h,.78,.42)
    roll(left,deep+.1,h,.78,.3)
    c.box(0,h,0,l,.74,deep,white,0x3e5aa0)
    return
  }
  // Синяя крыша со скатом вперёд.
  const slope=(e:Elevation,w:number,s:number,t:number,k:number)=>
    e.b.quad(e.pt(s,h,.22),e.pt(s+w,h,.22),e.pt(s+w-t,h+.95,-.45),e.pt(s+t,h+.95,-.45),k)
  c.box(0,h-.04,0,l+.3,.08,deep+.4,wing)
  c.box(0,h,-.2,l-.2,.93,deep-1,wing,wing)
  slope(a,l,-l/2,0,blue)
  if(i===1){
    glazing(a,x(1.5),2.6,2)
    door(a,x(3.55))
    glazing(a,x(5.75),3,3,1.35)
    a.panel(x(8.35),.05,.02,1.9,.95,blue)
    // Белые скошенные вставки кровли.
    for(const s of [5.6,7.4])a.b.quad(a.pt(x(s),h+.02,.24),a.pt(x(s)+.85,h+.02,.24),a.pt(x(s)+.95,h+.93,-.42),a.pt(x(s)-.2,h+.93,-.42),white)
  }else{
    glazing(a,x(1.95),3.3,3,.85)
    door(a,x(4.35))
    glazing(a,x(6.6),3.2,3,1)
    // Вывеска красная, надпись на снимке закрыта деревом.
    a.box(x(4.4),h+.06,.3,3.4,1.02,.12,white)
    a.panel(x(4.4),h+.15,.37,3.15,.84,0xb23a34)
    a.b.quad(a.pt(x(1.2),h+.02,.24),a.pt(x(2),h+.02,.24),a.pt(x(2.75),h+1.05,.24),a.pt(x(2.3),h+1.05,.24),white)
    far.panel(0,.05,.02,deep-.2,.95,0x2b6a78)
    a.panel(x(6.6),2.36,.05,3.2,.12,0xc4532f)
  }
}

/** Щит на бетонной опоре у перехода. Телефоны не воспроизводим. */
function advert(b:Batch,plates?:Address[]){
  const y=b.level=ground(pole.x,pole.z),a=new Elevation(b,pole.x,pole.z,turn-Math.PI/2)
  a.box(0,-.3,0,.26,8.8,.26,0xa3a39c)
  for(let i=0;i<4;i++)for(const s of [0,1,2,3])a.at(0,0,s*Math.PI/2).panel(0,.1+i*.44,.135,.27,.22,i%2?0xe8e6df:0x24272a)
  const d=a.at(.75,0),own:Address[]=[]
  d.box(0,3.5,0,1.04,1.35,.06,0xe3d33c,0xd9d9d2)
  for(const t of [3.62,4.72])d.box(-.45,t,0,.5,.04,.04,0x6b6e70)
  if(plates){
    d.sign(own,0,4.74,.04,1,.17,'СТОМАТОЛОГИЯ','#f2f0e6','#2c7a4c')
    d.sign(own,0,4.56,.04,1,.17,'ПРЕЗИДЕНТ','#f2f0e6','#2c7a4c')
    d.sign(own,0,3.56,.04,1,.15,'ул.Шверника дом 13/1','#2c7a4c','#f2f0e6')
    for(const p of own)plates.push({...p,y:p.y+y})
  }
  d.panel(.2,4.1,.04,.32,.3,0xf4f4f0)
  d.panel(.36,4.2,.05,.2,.06,0xc23a2e);d.panel(.36,4.13,.05,.06,.2,0xc23a2e)
}

/** Торговый ряд и щит по снимку 4 сентября 2010 года. */
export function shvernikaRow(b:Batch,key:number,decor:Decor,plates?:Address[]){
  row.forEach((p,i)=>{
    if(cell(p)!==key)return
    // Асфальт от дверей к улице.
    const s=blocks[i][0],l=i===1?11.2:p.w
    const from=spot(s+l/2,front),to=spot(s+l/2,front+6)
    b.level=null
    b.strip(from.x,from.z,to.x,to.z,-.03,-.03,l,tint(0xfff4e6,1.25),ASPHALT,l/6,1)
    pavilion(b,i)
    decor.obstacles.push(p)
  })
  if(cell(pole)===key){
    advert(b,plates)
    decor.obstacles.push({...pole,w:.3,d:.3,heading:0})
  }
  b.level=null
  decor.plants=decor.plants.filter(t=>Math.hypot(t.x-pole.x,t.z-pole.z)>7&&!row.some(p=>{
    const x=t.x-p.x,z=t.z-p.z
    const u=Math.abs(x*along[0]+z*along[1]),v=x*right[0]+z*right[1]
    // Между рядом и бортом на снимке асфальт, крупные тополя у борта остаются.
    return u<p.w/2+1.2&&v>-deep/2-1.2&&v<deep/2+7
  }))
}
