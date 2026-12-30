import type {Feature} from '../world/tiles.ts'
import {centreHeight,isServiceCentre} from '../world/novocheryomushkinskaya-23k5.ts'
import {Elevation} from './architecture.ts'
import {Batch,FELT,GRAIN,MASONRY,OFFICE,PLAIN,WINDOWS,tint,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'

const wall=0xcfc1a2,brown=0x6a4a30,dark=0x43261e,fascia=0x55301f,frame=0xd9cfb8,cap=0x8e9693
const glass=0x474b4c,sky=0x8b9698,stone=0x9b8a69,blue=0x1f3f86

// Метры от центра контура: s вправо вдоль фасада, q к зрителю.
// Главная стена смотрит на запад-северо-запад, к Новочерёмушкинской.
const turn=Math.atan2(-.854,-.5203)
const plinth=1.05,porch=.55,front=12.5,mid=-.33,half=7.17,round=5.9,back=6,rear=-8.35
const sills=[6,9.4,12.7,15.8],pane=1.72,top=centreHeight,roof=22.9

type Point=[s:number,q:number]
/** Скруглённый бок. t=0 у средней части, π/2 у угла. */
const bend=(side:number,t:number,off=0):Point=>
  [mid+side*(half+(round+off)*Math.sin(t)),back+(5.8+off)*Math.cos(t)]
const quarter=Math.PI/2
/** Стена между двумя точками, если смотреть на неё снаружи слева направо. */
function face(e:Elevation,a:Point,b:Point){
  const s=b[0]-a[0],q=b[1]-a[1]
  return {a:e.at((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(-q,s)),w:Math.hypot(s,q)}
}
/** Лента по скруглению, при глубине ещё верх, низ и торцы. */
function ribbon(e:Elevation,side:number,t0:number,t1:number,y:number,h:number,off:number,c:Paint,
                steps=1,tile=PLAIN,u=1,v=1,depth=0){
  const from=side<0?t1:t0,to=side<0?t0:t1
  const p=(i:number,y:number,o=off)=>{const [s,q]=bend(side,from+(to-from)*i/steps,o);return e.pt(s,y,q)}
  for(let i=0;i<steps;i++){
    e.b.quad(p(i,y),p(i+1,y),p(i+1,y+h),p(i,y+h),c,tile,u/steps,v,i*u/steps)
    if(!depth)continue
    const o=off-depth
    e.b.quad(p(i,y+h),p(i+1,y+h),p(i+1,y+h,o),p(i,y+h,o),c)
    e.b.quad(p(i,y,o),p(i+1,y,o),p(i+1,y),p(i,y),tint(c,.6))
  }
  if(!depth)return
  const o=off-depth
  e.b.quad(p(0,y,o),p(0,y),p(0,y+h),p(0,y+h,o),c)
  e.b.quad(p(steps,y),p(steps,y,o),p(steps,y+h,o),p(steps,y+h),c)
}

/** Три створки с фрамугами на скруглённой стене. */
function bay(e:Elevation,side:number,t0:number,t1:number,y:number){
  ribbon(e,side,t0,t1,y,pane,.03,frame,3)
  ribbon(e,side,t0-.01,t1+.01,y-.1,.1,.09,brown,3)
  const w=(t1-t0)/3
  for(let i=0;i<3;i++)for(const [v,h] of [[.09,1.02],[1.2,.43]])
    ribbon(e,side,t0+i*w+.014,t0+(i+1)*w-.014,y+v,h,.05,glass,1,OFFICE)
}
/** Тёмное окно первого этажа. */
function shop(e:Elevation,side:number,t0:number,t1:number){
  ribbon(e,side,t0,t1,1.9,2.35,.03,dark,4)
  const cuts=[0,.23,.5,.77,1]
  for(let i=0;i<4;i++)for(const [y,h] of [[2.05,1.35],[3.52,.58]])
    ribbon(e,side,t0+(t1-t0)*cuts[i]+.014,t0+(t1-t0)*cuts[i+1]-.014,y,h,.05,glass,1,OFFICE)
}
function cooler(a:Elevation,x:number,y:number,d=0){
  a.box(x,y,d+.2,.8,.56,.32,0xc6c5bd)
  a.disk(x-.12,y+.28,d+.37,.21,0x4d504f,.21,8)
}

// Арка большого окна и верх среднего парапета, параболы от середины.
const arch=(x:number)=>19.25+1.15*(1-(x/5.92)**2)
const crown=(x:number)=>23.6+1.45*(1-(x/6.65)**2)
const belt=(x:number)=>Math.abs(x)>5.8?21.35:21.35+1.2*(1-(x/5.8)**2)

function strip(a:Elevation,x0:number,x1:number,n:number,d:number,c:Paint,lo:(x:number)=>number,hi:(x:number)=>number,flip=false){
  for(let i=0;i<n;i++){
    const l=x0+(x1-x0)*i/n,r=x0+(x1-x0)*(i+1)/n
    if(flip)a.b.quad(a.pt(r,lo(r),d),a.pt(l,lo(l),d),a.pt(l,hi(l),d),a.pt(r,hi(r),d),c)
    else a.b.quad(a.pt(l,lo(l),d),a.pt(r,lo(r),d),a.pt(r,hi(r),d),a.pt(l,hi(l),d),c)
  }
}

/** Часть трёхчастного окна: стёкла под аркой, поверх них переплёт. */
function light(a:Elevation,x0:number,x1:number,cols:number,near:boolean){
  const w=(x1-x0)/cols,y=16.08,head=(x:number)=>arch(x)-.28
  for(let i=0;i<cols;i++){
    const l=x0+i*w,r=l+w
    a.b.quad(a.pt(l,y,.04),a.pt(r,y,.04),a.pt(r,head(r),.04),a.pt(l,head(l),.04),sky,OFFICE,1,1,i,Math.round(x0))
  }
  if(!near)return
  for(let i=0;i<=cols;i++){
    const x=x0+i*w,s=x+(i?-.04:.04)
    a.panel(s,y,.06,.08,head(x)-y,dark)
  }
  for(const v of [y,16.95,17.75,18.6])a.panel((x0+x1)/2,v,.065,x1-x0,.07,dark)
  // Две открывающиеся створки во втором ряду.
  for(const s of [-1,1]){
    const x=(x0+x1)/2+s*w/2
    for(const v of [17.02,17.64])a.panel(x,v,.07,w-.08,.11,dark)
    for(const t of [-1,1])a.panel(x+t*(w/2-.09),17.02,.07,.1,.73,dark)
  }
}

function centre(a:Elevation,near:boolean){
  a.panel(0,plinth,0,half*2,23.5-plinth,wall)
  strip(a,-6.65,6.65,near?12:6,0,wall,()=>23.5,crown)
  strip(a,-6.65,6.65,near?12:6,-.35,wall,()=>roof,crown,true)
  if(near){
    for(let i=0;i<12;i++){
      const l=-6.65+13.3*i/12,r=l+13.3/12
      a.b.quad(a.pt(l,crown(l),.05),a.pt(r,crown(r),.05),a.pt(r,crown(r),-.4),a.pt(l,crown(l),-.4),cap)
    }
    strip(a,-6.65,6.65,12,.05,cap,x=>crown(x)-.1,crown)
  }
  for(const s of [-1,1]){
    // Средняя часть выступает, над стыком столбик парапета.
    a.box(s*(half-.26),roof,-.36,.52,24.45-roof,.72,wall,cap)
    const side=a.at(s*half,-.4,s*Math.PI/2)
    side.panel(0,plinth,0,.8,roof-plinth,wall)
    side.panel(0,21.05,.03,.8,.3,brown)
  }
  // Пояс с кольцом.
  for(const s of [-1,1])strip(a,s<0?-half:1.05,s<0?-1.05:half,near?7:4,.05,brown,x=>belt(x)-.3,belt)
  a.arc(0,22.4,.06,.95,.25,brown,.95,0,Math.PI*2,near?20:10)
  // Рама большого окна.
  a.panel(0,15.8,.05,11.84,.28,brown)
  for(const s of [-1,1])a.panel(s*5.79,16.08,.05,.26,3.05,brown)
  strip(a,-5.92,5.92,near?12:6,.05,brown,x=>arch(x)-.28,arch)
  light(a,-5.66,-3.34,2,near)
  light(a,-2.38,2.38,4,near)
  light(a,3.34,5.66,2,near)
  for(const y of sills.slice(0,3))for(const x of [-4.99,-1.68,1.68,4.99]){
    a.panel(x,y,.03,1.42,pane,near?frame:glass,near?PLAIN:OFFICE)
    if(!near)continue
    a.glass(x,y+.09,.05,1.24,1.02,1,1,glass,OFFICE)
    a.glass(x,y+1.2,.05,1.24,.43,1,1,glass,OFFICE)
    a.panel(x,y-.1,.06,1.55,.1,brown)
    if(y>7)cooler(a,x+.2,y-.72)
  }
  for(const x of [-4.75,4.75]){
    a.panel(x,1.9,.03,2,2.35,dark)
    if(near)for(const s of [-1,1])for(const [y,h] of [[2.03,.68],[2.83,.62],[3.58,.55]])
      a.glass(x+s*.47,y,.05,.8,h,1,1,glass,OFFICE)
  }
  // Остеклённый вход.
  a.panel(.1,porch,.02,4,3.9,dark)
  if(!near)return
  for(const s of [-1,1]){
    a.panel(.1+s*1.5,porch,.03,1,plinth-porch+.25,stone,MASONRY,.8,1)
    a.glass(.1+s*1.5,1.36,.05,.86,1.42,1,1,glass,OFFICE)
    a.glass(.1+s*.5,1.2,.05,.72,1.5,1,1,glass,OFFICE)
    a.panel(.1+s*.12,1.5,.08,.04,.5,0xb9b6aa)
    for(const [x,w] of [[.5,.92],[1.5,.86]])for(const [y,h] of [[2.95,.62],[3.67,.68]])
      a.glass(.1+s*x,y,.05,w,h,1,1,glass,OFFICE)
  }
}

/** Козырёк над входом со скошенными боками и пологим верхом. */
function canopy(a:Elevation,near:boolean){
  const lo=4.4,hi=5.5,plan:Point[]=[[-3.6,0],[-2.83,1.5],[2.83,1.5],[3.6,0]]
  for(let i=0;i<3;i++){
    const {a:p,w}=face(a,plan[i],plan[i+1])
    p.panel(0,lo,0,w,hi-lo,fascia)
  }
  const P=(i:number,y:number)=>a.pt(plan[i][0],y,plan[i][1]),ridge=a.pt(0,6.05,0),nose=a.pt(0,5.85,1.5)
  a.b.quad(P(3,lo),P(2,lo),P(1,lo),P(0,lo),tint(fascia,.55))
  a.b.triangle(P(1,hi),P(2,hi),nose,fascia)
  a.b.quad(P(0,hi),P(1,hi),nose,ridge,tint(fascia,.9))
  a.b.quad(P(2,hi),P(3,hi),ridge,nose,tint(fascia,.9))
  a.panel(0,4.45,1.53,5.6,1.05,blue)
  if(near)a.panel(-2.58,5.1,1.55,.27,.33,0xb4342c)
}

function flags(a:Elevation,x:number){
  for(const s of [-1,1]){
    const foot:[number,number]=[x+s*.06,4.35],tip:[number,number]=[x+s*.42,5.75]
    a.beam(foot[0],foot[1],.06,tip[0],tip[1],.75,.035,0x5f5a52)
    const colors=s<0?[0xe6e4de,0x2b4c9c,0xb8322c]:[0xb12a26]
    const n=colors.length
    // Полотнище свисает вдоль древка.
    colors.forEach((c,i)=>{
      const p=(k:number,d:number)=>{
        const t=.97-.12*d,u=.42*(k/n)
        return a.pt(foot[0]+(tip[0]-foot[0])*t+s*u*.5,foot[1]+(tip[1]-foot[1])*t-d*1.05-u*.35,.06+.69*t+u*.25)
      }
      const q=[p(i,1),p(i+1,1),p(i+1,0),p(i,0)] as const
      a.b.quad(q[0],q[1],q[2],q[3],c)
      a.b.quad(q[1],q[0],q[3],q[2],tint(c,.9))
    })
  }
}

/** Крыльцо, пандус слева и перила. */
function approach(a:Elevation){
  a.box(.1,-.2,.95,6.6,porch+.2,1.9,0x8d8980,0xa19c90)
  for(let i=0;i<3;i++){
    const y=porch-.14*(i+1)
    a.box(.5+i*.15,-.2,2.05+.3*i,7.4+.3*i,y+.2,.3,0xb48a35,0x9b968a)
  }
  const l=-10.2,r=-3.2,z0=.75,z1=1.95
  const p=(x:number,y:number,z:number)=>a.pt(x,y,z)
  a.b.quad(p(l,.03,z1),p(r,porch,z1),p(r,porch,z0),p(l,.03,z0),0x9a958a,GRAIN,3,1)
  a.b.quad(p(l,-.2,z1),p(r,-.2,z1),p(r,porch,z1),p(l,.03,z1),0x8d8980)
  const rise=(x:number)=>.03+(porch-.03)*Math.min(1,Math.max(0,(x-l)/(r-l)))
  for(const h of [.35,.65,.95])a.beam(l,rise(l)+h,z1,r,rise(r)+h,z1,.045,0xa9aaa5)
  for(let i=0;i<=6;i++){const x=l+(r-l)*i/6;a.beam(x,rise(x),z1,x,rise(x)+.95,z1,.045,0xa9aaa5)}
}

/** Скруглённый бок с угловой полосой. */
function shoulder(e:Elevation,side:number,near:boolean){
  const n=near?8:4
  ribbon(e,side,0,quarter,plinth,top-plinth,0,wall,n)
  ribbon(e,side,0,quarter,roof,top-roof,-.3,wall,n)
  ribbon(e,side,.02,quarter,18.35,.27,.05,brown,n)
  ribbon(e,side,.02,quarter-.1,21.05,.3,.05,brown,n)
  // Козырёк первого этажа огибает угол.
  ribbon(e,side,0,quarter,4.72,.72,1.8,fascia,n,PLAIN,1,1,1.8)
  for(const y of sills){
    if(near){bay(e,side,.18,.65,y);bay(e,side,.85,1.23,y)}
    else for(const [a,b] of [[.18,.65],[.85,1.23]])ribbon(e,side,a,b,y,pane,.04,glass,1,OFFICE)
  }
  if(near){shop(e,side,.17,.755);shop(e,side,.98,1.42)}
  else for(const [a,b] of [[.17,.755],[.98,1.42]])ribbon(e,side,a,b,1.9,2.35,.04,dark)
  for(const t of [.28,.58,.89,1.19])ribbon(e,side,t-.042,t+.042,19.9,1.68,.09,brown)
  ribbon(e,side,.335,.52,19.95,1.08,.04,0x3a221c)
  if(!near)return
  ribbon(e,side,0,quarter,plinth-.09,.1,.07,0xb79a63,n)
  ribbon(e,side,0,quarter,top-.04,.1,.06,cap,n,PLAIN,1,1,.42)
}

/** Боковая или задняя стена. Снимка нет: те же материалы и ряды окон. */
function plain(a:Elevation,w:number,count:number,near:boolean){
  a.panel(0,plinth,0,w,top-plinth,wall)
  a.panel(0,18.35,.04,w,.27,brown)
  const step=w/count
  for(const y of [2.4,...sills])for(let i=0;i<count;i++){
    const x=(i+.5)*step-w/2
    a.panel(x,y,.03,1.9,pane,near?frame:glass,near?PLAIN:OFFICE)
    if(!near)continue
    for(const s of [-1,1]){
      a.glass(x+s*.46,y+.09,.05,.84,1.02,1,1,glass,OFFICE)
      a.glass(x+s*.46,y+1.2,.05,.84,.43,1,1,glass,OFFICE)
    }
    a.panel(x,y-.1,.06,2.05,.1,brown)
  }
  if(near)a.box(0,top-.04,-.15,w,.1,.42,cap)
}

/** Многофункциональный центр по снимку 21 марта 2011 года. */
export function serviceCentre(b:Batch,f:Feature,plates?:Address[]){
  if(!isServiceCentre(f))return false
  const near=!!plates,e=new Elevation(b,f.x,f.z,turn)
  const ends=[-1,1].map(s=>bend(s,quarter)),corner:Point[]=[[-14.33,back],[13.7,back]]
  const tail:Point[]=[[-14.33,rear],[13.7,rear]]
  const outline:Point[]=[]
  for(let i=6;i>=0;i--)outline.push(bend(-1,quarter*i/6))
  outline.push([mid-half,front],[mid+half,front])
  for(let i=0;i<=6;i++)outline.push(bend(1,quarter*i/6))
  outline.push(corner[1],tail[1],tail[0],corner[0])
  const ring=outline.flatMap(([s,q])=>{const [x,,z]=e.pt(s,0,q);return [x,z]})
  b.walls(ring,-.3,plinth+.3,tint(stone,.8),MASONRY,1.26,2,stone)
  b.plane(ring,roof,0x75736d,FELT)

  const a=e.at(mid,front)
  centre(a,near)
  canopy(a,near)
  for(const s of [-1,1])shoulder(e,s,near)
  // Узкие плоские полосы у внешних углов.
  for(const [l,r] of [[corner[0],ends[0]],[ends[1],corner[1]]] as const){
    const {a:p,w}=face(e,l,r)
    p.panel(0,plinth,0,w,top-plinth,wall)
    p.panel(0,18.35,.05,w,.27,brown)
    if(near)p.box(0,top-.04,-.15,w,.1,.42,cap)
  }
  const north=face(e,tail[0],corner[0]),south=face(e,corner[1],tail[1]),east=face(e,tail[1],tail[0])
  plain(north.a,north.w,4,near)
  plain(south.a,south.w,4,near)
  plain(east.a,east.w,8,near)
  // Изнанка парапетов видна только сверху.
  for(const {a:p,w} of [north,south,east]){
    const inner=p.at(0,-.35,Math.PI)
    inner.panel(0,roof,0,w,top-roof,wall)
  }
  if(!plates)return true

  // Блоки на северной стене выступают за её край на снимке.
  for(const y of [6.9,8.6,10.2,11.8,13.4])cooler(north.a,north.w/2-1.1,y)
  const at=(side:number,t:number)=>{
    const p=bend(side,t),q=bend(side,t+.02*side)
    return face(e,p,q).a
  }
  cooler(at(-1,.24),0,sills[3]-.72)
  cooler(at(-1,.98),0,sills[2]-.72)
  cooler(at(-1,.6),0,sills[1]-.72)
  cooler(at(1,.72),0,sills[1]-.72)
  ribbon(e,-1,.02,.08,1.9,2.35,.04,dark)
  flags(a,-4.85);flags(a,4.85)
  approach(a)
  for(const [x,y,w,h] of [[-2.77,2.35,.8,.62],[-2.7,1.82,.5,.46],[3,1.75,.52,.7]])a.panel(x,y,.04,w,h,blue)
  const ink='#e3b13c',ground='#1f3f86'
  a.sign(plates,.1,5.12,1.56,3.4,.3,'МНОГОФУНКЦИОНАЛЬНЫЙ ЦЕНТР',ground,ink)
  a.sign(plates,.1,4.8,1.56,4.7,.3,'ОБСЛУЖИВАНИЯ НАСЕЛЕНИЯ И ОРГАНИЗАЦИЙ',ground,ink)
  a.sign(plates,.1,4.48,1.56,3.1,.3,'ПО ПРИНЦИПУ “ОДНОГО ОКНА”',ground,ink)
  at(-1,.14).tag(plates,0,4.42,.08,'Новочерёмушкинская улица|23 к5',1.5,.27)
  mappedDoors(b,f,plates)
  return true
}
