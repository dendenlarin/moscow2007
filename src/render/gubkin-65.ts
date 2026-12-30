import {gridKey,type Ring} from '../math.ts'
import {atGubkin,frontPoint,gubkinFront,isGubkin,porch,porchFoot,porchWalls,withoutHall} from '../world/gubkin-65.ts'
import {STUDY} from '../world/houses.ts'
import {CELL} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {ASPHALT,FELT,GRAIN,MASONRY,PANE,PLAIN,rgb,tint,type Batch,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

// Отметки от нижней ступени, метры. Получены совместной подгонкой камеры и
// фасада: ширина стены известна из контура, объектив и матрица из EXIF.
const {rise}=porch
const head=4.35,sill=4.74,lintel=5.63,bannerFoot=6.63,upper=12.83,gutter=13.35,soffit=14,roof=14.7
const tile=0xded3c0,granite=0x55372f,tread=0x6b4a40,brass=0xb39c4c,fascia=0xb9a39a
const steel=0xaab1b1,metal=0x8d999d,rim=0xc5ced1,dark=0x34302e,glazing=0x39424a

/** Мягкие пятна заката слева и бордовое поле. Ряды снизу вверх. */
const stops:[number,number,number,number,number][]=[
  [-1,0x2a2a38,0x9a3f2c,0xc98d42,0x4a2d27],
  [-.72,0x2a2836,0x8f3a2e,0xb4743a,0x43282a],
  [-.52,0x302836,0x6a2f30,0x5c3334,0x3e2a33],
  [-.2,0x3a2734,0x542b33,0x4c2d37,0x3b2d3a],
  [.15,0x50252c,0x632b31,0x58303a,0x42303a],
  [.55,0x5c2325,0x6e2b2a,0x642d2f,0x452c32],
  [1,0x5e2420,0x742f28,0x6e3d33,0x4c2f2b]
]
const span=17.95
function banner(a:Elevation){
  const b=a.b,h=upper-bannerFoot,levels=[0,.32,.62,1],[nx,,nz]=a.pt(0,0,1),n=[nx-a.x,nz-a.z]
  for(let i=1;i<stops.length;i++)for(let k=1;k<4;k++){
    const base=b.size
    for(const [s,r] of [[i-1,k-1],[i,k-1],[i,k],[i-1,k]]){
      const [x,...c]=stops[s]
      b.put(a.pt(x*span,bannerFoot+levels[r]*h,.35),rgb(c[r]),n[0],0,n[1],PLAIN,0,0)
    }
    b.index.push(base,base+1,base+2,base,base+2,base+3)
  }
}

/** Рисунок полотна упрощён до крупных пятен: огонь, портрет и зал. */
function artwork(a:Elevation){
  const h=upper-bannerFoot
  a.arc(1.9,10.6,.37,1.9,.2,0x7d5138,1.75,-.9,3.6,20)
  a.arc(1.9,10.5,.37,.95,.17,0x84573a,.9,-2.4,1.7,14)
  // Свет падает на правую сторону лица, левая почти сливается с фоном.
  const face=(p:[number,number][],c:number)=>{
    for(let i=2;i<p.length;i++)a.b.triangle(a.pt(...p[0],.37),a.pt(...p[i-1],.37),a.pt(...p[i],.37),c)
  }
  face([[5.7,6.75],[9.6,6.75],[9.1,8.5],[8,9.4],[6.6,9.5],[5.6,8.4]],0x5f3a2c)
  a.disk(7.6,10.55,.38,.82,0x8d6440,1.1,14)
  a.disk(7.82,10.6,.39,.58,0xc09a5c,.94,14)
  a.panel(8.1,8.1,.38,.62,1.05,0xc2a068)
  // Полный зал справа читается россыпью светлых рядов.
  for(let r=0;r<7;r++)for(let k=0;k<12;k++){
    const q=(r*37+k*61)%17/17,x=10.7+k*.6+q*.3,y=6.9+r*.6+q*.26
    if(x<17.7)a.panel(x,y,.37,.24+q*.16,.2+q*.12,tint(0xb08a5e,.62+q*.45))
  }
  // Стыки вертикальных полос ткани.
  for(let x=-16.4;x<span;x+=1.62)a.panel(x,bannerFoot,.361,.022,h,0x6d4a48)
}

type Line=[text:string,left:number,right:number,base:number,cap:number,ink:string,font:string]
const thin='33px Arial',heavy='900 33px Arial',serif='bold 33px Times New Roman'
const cloth:Line[]=[
  ['РОССИЙСКИЙ',-11.15,-4.15,11.25,.72,'#b88f52',thin],
  ['ГОСУДАРСТВЕННЫЙ',-8.2,-1.45,10.5,.58,'#a9804a',thin],
  ['УНИВЕРСИТЕТ',-10.7,-1.2,9.3,1.1,'#d3b05f',heavy],
  ['НЕФТИ И ГАЗА',-7.7,2.58,8.05,1.1,'#d3b05f',heavy],
  ['имени И.М. Губкина',-3.25,5,7.1,.55,'#b89353',thin]
]
const bronze='#4b4038'
const letters:Line[]=[
  ['РОССИЙСКИЙ',-13.8,-9.87,4.95,.5,bronze,serif],
  ['ГОСУДАРСТВЕННЫЙ',-9.3,-3.52,4.95,.5,bronze,serif],
  ['УНИВЕРСИТЕТ',-2.91,1.35,4.95,.5,bronze,serif],
  ['НЕФТИ И ГАЗА',1.88,6.95,4.95,.5,bronze,serif],
  ['имени И.М. ГУБКИНА',7.48,13.96,4.95,.5,bronze,serif]
]
// Надпись занимает 243 из 256 точек, прописная буква 23,6 из 40,
// строка начинается на четверть высоты поля.
function write(a:Elevation,out:Address[],lines:Line[],d:number){
  for(const [text,l,r,base,cap,ink,font] of lines){
    const h=cap*40/23.6
    a.sign(out,(l+r)/2,base-h/4,d,(r-l)*256/243,h,text,'',ink,font)
  }
}

/** Три пары дверей, между ними по три глухих полотна с фрамугами. */
function doors(a:Elevation,near:boolean){
  const l=-8.5,r=8.75,d=.04
  if(!near){
    a.panel((l+r)/2,rise,d,r-l,head-rise,brass)
    a.glass((l+r)/2,rise+.1,d+.03,r-l-.2,head-rise-.2,11,2,glazing,PANE)
    return
  }
  const pairs=[[-7.1,-5.15],[-.95,1.07],[5.32,7.3]]
  a.panel((l+r)/2,rise,d,r-l,head-rise,brass)
  const pane=(x0:number,x1:number,y0:number,y1:number)=>
    a.glass((x0+x1)/2,rise+y0,d+.02,x1-x0,y1-y0,1,1,glazing,PANE)
  let from=l
  for(const [p,q] of [...pairs,[r,r]]){
    const n=Math.max(1,Math.round((p-from)/1.38)),w=(p-from)/n
    for(let i=0;i<n;i++){
      const x=from+i*w
      pane(x+.06,x+w-.06,.1,.8);pane(x+.06,x+w-.06,.88,2.12);pane(x+.06,x+w-.06,2.24,2.66)
    }
    if(q>p){
      const m=(p+q)/2
      a.box(m,rise,d+.05,q-p+.06,2.2,.1,brass)
      for(const s of [-1,1]){
        const x=m+s*(q-p)/4,u=(q-p)/2-.2
        a.glass(x,rise+.14,d+.115,u,.68,1,1,glazing,PANE)
        a.glass(x,rise+.9,d+.115,u,1.18,1,1,glazing,PANE)
        a.box(m+s*.12,rise+.85,d+.15,.04,.45,.06,dark)
      }
      pane(p+.03,q-.03,2.24,2.66)
    }
    from=q
  }
  // Красный лист за стеклом. Текст на снимке не читается.
  a.panel(-3.1,rise+.95,d+.03,.8,1.1,0x9b4b45)
}

function stairs(a:Elevation,near:boolean){
  const {half,edge,left:l,right:r,cheek,top,foot,steps}=porch,low=-.5
  for(const [x0,x1] of [[-half,l-cheek],[r+cheek,half]]){
    a.box((x0+x1)/2,low,edge/2,x1-x0,rise-low-.12,edge,granite)
    a.box((x0+x1)/2,rise-.12,edge/2,x1-x0+.06,.12,edge+.06,tint(granite,1.12),0x776a62)
  }
  for(const x of [l-cheek/2,r+cheek/2])a.box(x,low,(foot+.2)/2,cheek,rise-low,foot+.2,granite,tread)
  const mid=(l+r)/2,w=r-l,deep=top/2
  a.box(mid,rise-.2,deep,w,.2,top,granite,0x776a62)
  if(!near){
    a.b.quad(a.pt(l,low,foot+.6),a.pt(r,low,foot+.6),a.pt(r,rise,top),a.pt(l,rise,top),granite)
    return
  }
  const run=(foot-top)/(steps-1),step=rise/steps
  for(let k=0;k<steps;k++){
    const y=rise-step*k,d=top+run*k,bottom=k===steps-1?low:y-step
    a.panel(mid,bottom,d,w,y-bottom,tint(granite,.8))
    a.panel(mid,y-.035,d+.012,w,.035,tread)
    if(k)a.b.quad(a.pt(l,y,d),a.pt(r,y,d),a.pt(r,y,d-run),a.pt(l,y,d-run),tread)
  }
  for(const x of [l+.12,r-.12]){
    a.beam(x,rise+.88,top-.3,x,.9,foot-.15,.05,dark)
    for(const [y,d] of [[rise,top-.3],[rise/2,(top+foot)/2],[0,foot-.15]])a.box(x,y,d,.045,.9,.045,dark)
  }
}

/** Зал с входом рисуем отдельно от корпуса. Возвращаем дом с контуром без
 * зала, его строит прежний код. Чужие дома возвращаются как есть. */
export function gubkinHall(b:Batch,f:Feature,plates?:Address[]):Feature{
  if(!isGubkin(f))return f
  const near=!!plates,level=b.level,p=f.p,w=gubkinFront.w,half=w/2
  b.level=porchFoot()
  const drop=b.level-(level??0)
  const a=new Elevation(b,gubkinFront.x,gubkinFront.z,gubkinFront.turn)

  // Боковые стены на снимок не попали, они гладкие. Кровля у проспекта
  // выступает на 1,6 м, сзади подходит к стене главного корпуса.
  const side=(i:number,j:number)=>{
    const dx=p[j]-p[i],dz=p[j+1]-p[i+1],l=Math.hypot(dx,dz)
    new Elevation(b,p[i]+dx/2,p[i+1]+dz/2,Math.atan2(-dz,dx)).panel(0,-2,0,l,soffit+2,tint(tile,.72),GRAIN,l/6,3,0,0,tile)
  }
  side(46,0);side(2,4)
  const lf=frontPoint(-half-1.6,1.6),rf=frontPoint(half+1.6,1.6)
  const cap:Ring=[p[46],p[47],rf.x,rf.z,lf.x,lf.z,p[4],p[5]]
  b.walls(cap,soffit,roof-soffit,rim)
  b.walls(cap,roof-.06,.09,0x3b4144)
  b.plane(cap,roof+.03,0x7f807d,FELT)
  const under=(i:number):P3=>[cap[i],soffit,cap[i+1]]
  b.quad(under(2),under(0),under(6),under(4),0xa08f7b)

  // Первый этаж: светлая плитка, двери и козырёк с названием.
  a.panel(0,-.5,0,w,sill+.5,tint(tile,.8),near?MASONRY:GRAIN,w/1.26,8,0,0,tile)
  doors(a,near)
  a.ledge(0,sill,.36,w+.6,lintel-sill,.78,fascia)
  a.box(0,lintel,.36,w+.68,.06,.86,dark)

  // Второй этаж целиком стеклянный, но почти весь закрыт полотном.
  a.glass(0,lintel,.01,w,upper-lintel,23,4,0x8fa0a6,PANE)
  banner(a)
  a.ledge(0,upper,.25,w+.5,gutter-upper,.5,metal)
  a.panel(0,gutter,0,w,soffit-gutter,0x6d655b)
  stairs(a,near)
  if(near){
    for(let i=0;i<=23;i++)a.box(-half+w*i/23,lintel,.09,.09,bannerFoot-lintel+.1,.16,steel)
    a.box(0,bannerFoot-.36,.16,w,.045,.05,steel)
    artwork(a)
    // Прожекторы на штангах вдоль карниза и три под козырьком.
    for(let k=0;k<9;k++){
      const x=-16.2+3.85*k
      a.beam(x-.4,gutter,.45,x,gutter+.17,1.4,.035,dark)
      a.box(x,gutter+.08,1.45,.34,.26,.2,0xd9dcda)
    }
    for(const x of [-6,.6,7])a.box(x,sill-.24,.5,.36,.22,.26,dark)
    // Барельеф слева от дверей: лицо и вышка, без надписи.
    a.box(-10.65,rise+1.4,.06,.95,.95,.12,0x393634)
    a.box(-9.95,rise+1.85,.05,.55,.8,.1,0x2f2d2c)
    a.disk(-10.65,rise+1.92,.13,.27,0x4a4643,.36,12)
    for(const x of [-9.1,8.85])a.box(x,rise,.5,.32,.62,.32,0x24529b)

    const from=plates.length
    write(a,plates,cloth,.42)
    write(a,plates,letters,.775)
    a.tag(plates,13,4,.05,'Ленинский проспект|65',2.6,.42)
    for(let i=from;i<plates.length;i++)plates[i].y+=drop
  }
  b.level=level
  // Адрес сверен. С этой пометкой прежний код не вешает на корпус случайную
  // рекламу, остальные стены и крыша остаются прежними.
  const house={...f.house!,flags:f.house!.flags|STUDY}
  return {...f,p:withoutHall(p),house,entrances:[],estimatedDoors:undefined}
}

const cell=gridKey(Math.floor(gubkinFront.x/CELL),Math.floor(gubkinFront.z/CELL))
/** Асфальт в пределах кадра 2008 года и твёрдые борта террасы. */
export function gubkinYard(b:Batch,key:number,d:Pick<Decor,'obstacles'|'plants'>){
  d.plants=d.plants.filter(p=>{
    const {u,d}=atGubkin(p.x,p.z)
    return d<-1||d>21||Math.abs(u)>porch.half+.6||d>porch.foot&&(u<-13||u>15)
  })
  if(key!==cell)return
  const level=b.level
  b.level=null
  const ring=[[-13,porch.edge-.1],[15,porch.edge-.1],[15,21],[-13,21]].flatMap(([u,v])=>{
    const p=frontPoint(u,v)
    return [p.x,p.z]
  })
  b.plane(ring,.012,0xd2cdc6,ASPHALT,12)
  b.level=level
  d.obstacles.push(...porchWalls)
}
