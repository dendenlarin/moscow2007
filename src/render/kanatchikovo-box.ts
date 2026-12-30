import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {BARE_BRICK,Batch,GRAIN,METAL,tint,type P3,type Paint} from './batch.ts'
import type {Address} from './plates.ts'

/** Бывшая будка централизации станции Канатчиково и автосервис при ней,
 * ул. Вавилова, 5Б. Вид взят со снимка 4 ноября 2007 года. X идёт вдоль
 * Канатчиковского проезда на север, D от путей к проезду. Начало координат
 * в углу, где кирпичный сервис примыкает к будке. */
export const signalBox={x:-1940.35,z:5028.25,turn:1.97897}
export const isSignalBox=(f:Feature)=>f.seed===24854&&Math.hypot(f.x+1950,f.z-5018)<4
export const isService=(f:Feature)=>f.seed===24857&&Math.hypot(f.x+1941,f.z-5039)<4

const cream=0xd9d3bf,brick=0x70403a,stone=0x8f9196,plaster=0xd3d2cb,rust=0x5c2229,iron=0x2c2b2b,sheet=0x8b949b
const navy='#1b2465',yellow='#f0c22f'
const width=5.2,length=7.4,eave=6.9,ridge=8.6

/** Кирпичная кладка с ровным шагом рядов. */
const masonry=(e:Elevation,l:number,r:number,y0:number,y1:number,d=0,c:Paint=brick)=>
  e.panel((l+r)/2,y0,d,r-l,y1-y0,c,BARE_BRICK,(r-l)/3.1,(y1-y0)/1.7)
const plain=(e:Elevation,l:number,r:number,y0:number,y1:number,d=0,c:Paint=cream)=>
  e.panel((l+r)/2,y0,d,r-l,y1-y0,c,GRAIN,(r-l)/1.6,(y1-y0)/1.6)

/** Ступенчатый карниз между этажами на частых арочных кронштейнах. */
function corbels(e:Elevation,l:number,r:number,near:boolean){
  e.ledge((l+r)/2,3.92,.12,r-l+.1,.2,.26,cream)
  if(!near)return
  const n=Math.round((r-l)/.42)
  for(let i=0;i<=n;i++){
    const x=l+.08+(r-l-.16)*i/n
    e.box(x,3.68,.08,.14,.25,.16,cream);e.box(x,3.56,.05,.1,.13,.09,tint(cream,.85))
  }
}

/** Белый пластиковый переплёт с пологим верхом. Слева дверь на балкон. */
function bigWindow(e:Elevation){
  const x=.07,w=2.5,y=4.85,spring=5.85,rise=.55,frame=0xe4e5e2,dark=0x46545d
  const n=14,p=(i:number,k:number,d:number)=>{
    const t=Math.PI*i/n
    return e.pt(x+Math.cos(t)*(w/2+k),spring+Math.sin(t)*(rise+k),d)
  }
  for(let i=0;i<n;i++){
    e.b.triangle(e.pt(x,spring,.04),p(i,0,.04),p(i+1,0,.04),dark)
    e.b.quad(p(i,.02,.07),p(i,.26,.07),p(i+1,.26,.07),p(i+1,.02,.07),tint(cream,1.07))
    e.b.quad(p(i,-.07,.06),p(i,.02,.06),p(i+1,.02,.06),p(i+1,-.07,.06),frame)
  }
  e.glass(x,y,.04,w,spring-y);e.glass(x-.83,4.14,.041,.84,.72)
  for(const s of [-1,1])e.box(x+s*(w/2+.13),s<0?4.1:y,.03,.24,s<0?spring-4.1:spring-y,.08,tint(cream,1.07))
  for(const [u,b] of [[-1.21,4.14],[-.41,4.14],[.42,y],[1.21,y]])e.box(x+u,b,.06,.08,spring+(Math.abs(u)>1?0:.48)-b,.05,frame)
  for(const h of [y,spring-.04])e.box(x,h,.06,w,.08,.05,frame)
  e.box(x-.83,4.14,.06,.8,.34,.05,frame)
}

function tower(a:Elevation,near:boolean){
  const south=a.at(0,-width/2,-Math.PI/2),north=a.at(length,-width/2,Math.PI/2)
  const street=a.at(length/2,0),back=a.at(length/2,-width,Math.PI),w=width/2,l=length/2
  for(const e of [south,north]){
    masonry(e,-w,w,-.6,3.6)
    plain(e,-w,w,3.6,4.12);masonry(e,-w,w,4.12,5.65,.001)
    plain(e,-1.45,1.5,4.12,5.65,.012);plain(e,-w,w,5.65,eave,.012)
    e.b.triangle(e.pt(-w,eave,.012),e.pt(w,eave,.012),e.pt(0,ridge,.012),cream,GRAIN,3,1)
    for(const s of [-1,1])e.box(s*(w-.22),-.6,.02,.44,4.3,.1,cream)
    corbels(e,-w,w,near)
    if(near){
      // Верх разбит швами на крупные плиты.
      for(const y of [5.95,6.4,6.85,7.3,7.75]){
        const half=y<eave?w:(ridge-y)/(ridge-eave)*w
        e.panel(0,y,.018,half*2-.06,.018,tint(cream,.76))
      }
      for(let i=-3;i<=3;i++)e.panel(i*.72,i%2?5.65:6.4,.018,.018,Math.max(.1,Math.min(1.2,ridge-Math.abs(i*.72)*.65-(i%2?5.65:6.4)-.1)),tint(cream,.76))
    }
  }
  bigWindow(south)
  // К проезду под карнизом идёт кирпичный пояс, внизу окно под кирпичной аркой.
  for(const e of [street,back]){
    plain(e,-l,l,-.6,1.25,0,stone);masonry(e,-l,l,1.25,3.6)
    plain(e,-l,l,3.6,4.12);masonry(e,-l,l,4.12,5.4);plain(e,-l,l,5.4,eave)
    for(const s of [-1,1])e.box(s*(l-.22),1.25,.02,.44,2.4,.1,cream)
    corbels(e,-l,l,near)
  }
  const x=-.1
  street.box(x,1.75,.02,2.3,1.25,.08,cream)
  street.arc(x,2.95,.03,.95,.2,cream,.5,0,Math.PI,12)
  street.window(x,2.05,.07,1.5,.85,0xe4e5e2)
  if(near)for(const u of [-1.95,-.65,.65,1.95])street.box(u,5.32,.05,.16,.2,.12,cream)
  // Двускатная крыша с большим свесом и бордовой кромкой.
  const o=.8,x0=-.9,x1=length+.7,k=(ridge-eave)/w,low=eave-o*k
  for(const s of [-1,1]){
    const edge=-w+s*(w+o),mid=-w
    const top:P3[]=[a.pt(x0,low+.14,edge),a.pt(x1,low+.14,edge),a.pt(x1,ridge+.14,mid),a.pt(x0,ridge+.14,mid)]
    const under=top.map(([u,y,v]):P3=>[u,y-.12,v])
    const [m,n]=s>0?[[1,0,3,2],[0,1,2,3]]:[[0,1,2,3],[1,0,3,2]]
    a.b.quad(top[m[0]],top[m[1]],top[m[2]],top[m[3]],0x6d7175,METAL,4,1.4)
    a.b.quad(under[n[0]],under[n[1]],under[n[2]],under[n[3]],0xc6c5be)
    for(const u of [x0,x1]){
      a.beam(u,low+.02,edge,u,ridge+.02,mid,.16,0xd6d5cf)
      a.beam(u,low+.14,edge,u,ridge+.14,mid,.07,rust)
    }
    a.beam(x0,low+.1,edge,x1,low+.1,edge,.13,rust)
  }
  if(!near)return
  // Водосток у южного угла.
  a.beam(.25,low+.05,o-.1,.12,5.7,.12,.1,iron);a.beam(.12,5.7,.12,.12,.2,.12,.1,iron)
}

/** Белая пристройка за будкой, балкон и арочный навес на её крыше. */
function annexe(a:Elevation,near:boolean){
  const d0=-9.5,d1=-width,roof=6.8,x0=2.2,x1=11.7
  a.box((x0+x1)/2,-.6,(d0+d1)/2,x1-x0,roof+.6,d1-d0,plaster,0x77797a)
  a.box((x0+x1)/2,roof,(d0+d1)/2,x1-x0+.16,.12,d1-d0+.16,tint(plaster,.8),0x77797a)
  // Подпорный угол под балконом тёмный и открытый.
  a.box(x0/2,-.6,(d0+d1)/2,x0,3.5,d1-d0,0x37322e)
  a.box(3.2,roof+.1,-6.1,1.9,1.9,1.7,sheet,tint(sheet,.8))
  const floor=4.02
  a.box(.65,floor-.16,-5.7,3.1,.16,7.6,0x77716a,0x8b867e)
  const front=a.at(-.88,-5.7,-Math.PI/2)
  if(near){
    for(const y of [.35,.7,1.05])front.beam(-3.75,floor+y,0,3.75,floor+y,0,.045,iron)
    for(let i=0;i<=6;i++)front.box(-3.75+i*1.25,floor,0,.05,1.06,.05,iron)
    for(const d of [-9.45,-1.95]){
      for(const y of [.35,.7,1.05])a.beam(-.88,floor+y,d,d<-5?2.2:0,floor+y,d,.045,iron)
    }
    for(const d of [-8.7,-6.6,-4.4])a.beam(-.7,floor-.1,d,.3,2.9,d,.12,0x4a3a30)
  }
  // Навес: сквозные фермы, жёлто-бурый настил, у проезда голые прогоны.
  const c=-4.75,R=5.4,spring=7.9,rise=2.45,n=16
  const p=(i:number,x:number,k=0):P3=>{
    const t=Math.PI*(1-i/n)
    return a.pt(x,spring+Math.sin(t)*(rise+k),c+Math.cos(t)*(R+k))
  }
  const from=1,to=11.4,open=11
  for(let i=0;i<open;i++){
    a.b.quad(p(i,from),p(i+1,from),p(i+1,to),p(i,to),0x8f8662,METAL,1,4)
    a.b.quad(p(i+1,from,.03),p(i,from,.03),p(i,to,.03),p(i+1,to,.03),0x9b9688,METAL,1,4)
  }
  for(const x of near?[from,4.45,7.95,to]:[from,to]){
    for(let i=0;i<n;i++)a.b.beam(p(i,x),p(i+1,x),.09,0x6e716f)
    a.beam(x,spring,c-R,x,spring,c+R,.09,0x6e716f)
    if(near)for(let i=1;i<n;i++){
      const [u,,v]=p(i,x),[s,,t]=p(i-1,x),at=p(i,x)
      a.b.beam([u,spring,v],at,.045,0x7c7f7d)
      a.b.beam(i%2?[s,spring,t]:[u,spring,v],i%2?at:p(i-1,x),.045,0x7c7f7d)
    }
    for(const d of [-9.4,-7.9,-6.6,-5.4])a.beam(x<x0?x0+.1:x,roof,d,x,spring,d,.08,0x6e716f)
    // За будкой край фермы опирается на крышу склада.
    if(x>length)a.beam(x,2.8,.1,x,spring,.1,.1,0x6e716f)
  }
  if(near)for(let i=open;i<=n;i++)a.b.beam(p(i,from),p(i,to),.06,0x6e716f)
}

/** Склад из серого профлиста к северу от будки. */
function shed(a:Elevation,l:number,r:number,d0:number,d1:number,near:boolean){
  const h=2.8
  for(const [e,w] of [[a.at((l+r)/2,d1),r-l],[a.at((l+r)/2,d0,Math.PI),r-l],
    [a.at(l,(d0+d1)/2,-Math.PI/2),d1-d0],[a.at(r,(d0+d1)/2,Math.PI/2),d1-d0]] as const){
    e.panel(0,-.6,0,w,h+.6,tint(sheet,.85),METAL,w/1.4,1,0,0,sheet)
    if(near)e.box(0,h-.06,.03,w,.1,.08,tint(sheet,.65))
  }
  a.box((l+r)/2,h,(d0+d1)/2,r-l,.08,d1-d0,tint(sheet,.9))
  const e=a.at(l,(d0+d1)/2,-Math.PI/2)
  if(near&&d1>1){
    const x=(d1-d0)/2-2.2
    e.panel(x,0,.02,1.2,2.05,tint(sheet,.72))
    for(const s of [-1,1])e.box(x+s*.6,0,.03,.05,2.1,.05,tint(sheet,.5))
  }
}

/** Кирпичный одноэтажный сервис с воротами и вывесками к проезду. */
function service(a:Elevation,plates?:Address[]){
  const l=-18.35,r=0,d=-.05,b=-9.5,h=2.85,near=!!plates
  for(const [e,w] of [[a.at((l+r)/2,d),r-l],[a.at((l+r)/2,b,Math.PI),r-l],
    [a.at(l,(d+b)/2,-Math.PI/2),d-b],[a.at(r,(d+b)/2,Math.PI/2),d-b]] as const)masonry(e,-w/2,w/2,-.6,h)
  // Односкатная кровля из волнистого листа выше у путей.
  const p=(x:number,z:number,y:number)=>a.pt(x,y,z),u=l-.25,v=r+.05,f=d+.45,g=b-.25,top=h+.75
  a.b.quad(p(u,f,h+.06),p(v,f,h+.06),p(v,g,top),p(u,g,top),0xb3b8ba,METAL,9,4)
  a.b.quad(p(v,f,h),p(u,f,h),p(u,g,top-.06),p(v,g,top-.06),0x5b5e60)
  a.beam(u,h+.03,f,v,h+.03,f,.09,0xc3c7c8)
  for(const [x,s] of [[l,-1],[r,1]]){
    const q=[p(x,d,h),p(x,b,h),p(x,b,top)] as const
    if(s<0)a.b.triangle(q[1],q[0],q[2],brick);else a.b.triangle(q[0],q[1],q[2],brick)
  }
  const e=a.at(0,d)
  // Ворота слева закрыты, у больших одна створка распахнута наружу.
  e.panel(-15.4,0,.02,2.5,2.05,0x473a36);e.box(-15.4,2.05,.03,2.6,.06,.08,iron)
  e.panel(-7.45,0,.015,2.4,2.1,0x151516);e.panel(-4.65,0,.02,3.1,2.1,0x3a3331)
  e.box(-6.2,2.1,.04,6.3,.07,.12,iron)
  if(near){
    e.box(-15.4,0,.035,.04,2.05,.03,iron);e.box(-4.65,0,.035,.04,2.1,.03,iron)
    e.box(-8.75,.05,.6,.06,2,1.2,0x3f3835)
    e.box(-11.9,0,.02,.9,2.05,.08,0xd9dad6);e.glass(-11.9,.9,.07,.62,1)
    e.beam(-16.95,h,.1,-16.95,.1,.1,.1,0x5b1f22)
  }
  const board=(x:number,y:number,w:number,k:number,c:number)=>e.box(x,y,.1,w,k,.14,c)
  board(-15.4,2.14,2.4,.5,0x3b6fa3);board(-11.35,2.12,5.4,.64,0x1b2465)
  board(-7.6,2.24,1.95,.44,0x1b2465);board(-3.3,2.12,6.45,.64,0x1b2465)
  const upright=[-12.75,.45,.42,1.65] as const
  board(...upright,0xe8dc8c)
  // Щит «Автостекло» висит на углу торцом к проезду.
  const flag=a.at(-.1,.62,-Math.PI/2);flag.box(0,1.55,0,.95,.9,.08,0xe5b52b)
  if(!plates)return
  const bold='bold 34px Arial Narrow, Arial'
  e.sign(plates,-15.4,2.2,.18,2.2,.38,'ШИНОМОНТАЖ','#3b6fa3',yellow,bold)
  e.sign(plates,-11.35,2.18,.18,3.7,.5,'АВТОЗАПЧАСТИ',navy,yellow,bold)
  e.sign(plates,-7.6,2.29,.18,1.8,.32,'ШИНЫ ДИСКИ',navy,yellow,bold)
  e.sign(plates,-3.3,2.18,.18,6,.5,'МОНТАЖ ТОНИРОВКА',navy,yellow,bold)
  e.sign(plates,-15.4,.12,.05,2.2,.34,'ШИНОМОНТАЖ','#473a36',yellow,bold)
  ;[...'ШИНОМОНТАЖ'].forEach((c,i)=>e.sign(plates,upright[0],1.93-i*.16,.18,.3,.15,c,'#e8dc8c','#1b2465','bold 40px Arial'))
  ;['АВТОСТЕКЛО','РЕМОНТ','ЗАМЕНА','СЕРВИС'].forEach((c,i)=>flag.sign(plates,0,2.23-i*.2,.045,.88,.17,c,'#e5b52b','#3a2a10','bold 34px Arial'))
  // Силуэты машин по краям большой вывески.
  for(const s of [-1,1]){
    const x=-11.35+s*2.27
    e.box(x,2.3,.18,.62,.13,.02,0xe6e8ee);e.box(x,2.43,.18,.36,.12,.02,0xe6e8ee)
    for(const k of [-1,1])e.disk(x+k*.18,2.3,.2,.07,0xe6e8ee,.07,8)
  }
}

export function kanatchikovoBox(b:Batch,f:Feature,plates?:Address[]){
  const box=isSignalBox(f)
  if(!box&&!isService(f))return false
  const a=new Elevation(b,signalBox.x,signalBox.z,signalBox.turn),near=!!plates,own:Address[]=[]
  const p=a.pt(box?length/2:-9,0,1),level=b.level=ground(p[0],p[2])
  if(box){
    tower(a,near);annexe(a,near)
    shed(a,length+.02,11.72,-width+.02,0,near);shed(a,11.72,25.1,-9.5,1.95,near)
  }else service(a,near?own:undefined)
  for(const q of own)plates!.push({...q,y:q.y+level})
  b.level=null
  return true
}
