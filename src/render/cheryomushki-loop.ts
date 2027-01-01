import {gridKey} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import {isLoopHouse} from '../world/cheryomushki-loop.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {ASPHALT,BARE_BRICK,BRICK_WINDOWS,GRAIN,MASONRY,METAL,PANE,tint,type Batch,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'
import {clearOfRoads,type Decor} from './streets.ts'

const brick=0xd0aa78,plinth=0x6f3530,frame=0xe9e7e0,roof=0x5b534d,rust=0x9a5038,wood=0x7d6350,grey=0x8f857b
const foot=1.15,step=2.85,glass=0x4b535a

// Метры от восточного угла. Две секции по 19,2 м в середине, по краям 16,5 м.
const wins=[4.45,6.9,9.5,15.25,17.9,23.65,26.1,28.7,34.45]
const bays=[1.45,12.25,20.65,31.45]
const pipes=[16.5,35.7,54.9]
/** Балконы на снимках 2005 года, этажи со второго по пятый. Последние два
 * столбца у западного угла в кадр не попали, там открытые. */
type Kind=[tone:number,glazed?:number]
const seen:Kind[][]=[
  [[rust],[wood,rust],[wood,rust],[rust]],
  [[0xc9c1b6],[wood,rust],[rust],[rust]],
  [[0xb9bba8,frame],[rust,0xa65a2e],[rust],[rust]],
  [[wood],[wood],[wood],[wood]],
  [[grey],[grey],[rust],[grey]],
  [[grey],[grey],[grey],[grey,rust]]
]

function opening(a:Elevation,x:number,y:number,w:number,h:number,n:number){
  a.panel(x,y-.07,.03,w+.14,h+.14,frame)
  a.glass(x,y,.045,w,h,n,1,glass,PANE)
}
function balcony(a:Elevation,x:number,k:number,[tone,glazed]:Kind,near:boolean){
  const y=foot+step*(k-1),w=3.2,d=1
  a.ledge(x,y-.14,d/2,w,.14,d,0xaaa59b)
  if(glazed!==undefined)a.box(x,y,d/2,w,2.45,d,glazed)
  // Обшивка из вертикальных реек.
  a.panel(x,y,d+.02,w,1.02,tone)
  const sides=[a.at(x-w/2,d/2,-Math.PI/2),a.at(x+w/2,d/2,Math.PI/2)]
  for(const s of sides){s.panel(0,y,.02,d,1.02,tone);s.panel(0,y,-.02,d,1.02,tint(tone,.7))}
  if(!near)return
  for(let i=1;i<14;i++)a.panel(x+w*(i/14-.5),y+.05,d+.028,.035,.94,tint(tone,.72))
  a.box(x,y+1,d,w+.05,.05,.07,0x55504b)
  if(glazed===undefined)return
  a.glass(x,y+1.12,d+.03,w-.2,1.2,4,1,glass,PANE)
  for(const s of sides)s.glass(0,y+1.12,.03,d-.16,1.2,1,1,glass,PANE)
}

/** Большая Черёмушкинская, 26 к1. Жёлтый кирпич, балконы к трамвайному кольцу. */
export function loopHouse(b:Batch,f:Feature,plates?:Address[]){
  if(!isLoopHouse(f))return false
  const near=!!plates,h=f.height,wall=h-foot-.35
  eachWall(b,f.p,(a,w,i)=>{
    a.panel(0,-.3,.02,w,foot+.3,plinth,GRAIN,w/4,.4)
    a.ledge(0,h-.35,.3,w+.9,.16,.9,0x6b625b)
    const front=i===4,back=i===0
    if(!near&&(front||back))a.panel(0,foot,0,w,wall,tint(brick,.8),BRICK_WINDOWS,24,5,3,1,brick)
    else a.panel(0,foot,0,w,wall,brick,BARE_BRICK,Math.round(w/3.2),5)
    if(back&&near){
      // Дворовая стена не снята. Ровные ряды окон, над дверями лестницы.
      const doors=(f.estimatedDoors??[]).filter((_,k)=>k%2===1).map(dm=>w/2-dm*.1)
      const n=Math.round(w/3.2)
      for(let j=0;j<n;j++){
        const x=(j+.5-n/2)*w/n
        if(doors.some(d=>Math.abs(d-x)<2))continue
        for(let k=0;k<5;k++)opening(a,x,foot+step*k+.85,1.3,1.5,2)
      }
      for(const x of doors)for(let k=1;k<5;k++)opening(a,x,foot+step*(k-1)+2.2,1.3,1.2,2)
    }
    if(!front)return
    const scale=w/71.4,at=(s:number)=>w/2-s*scale,all=(v:number[])=>[...v,...v.map(s=>71.4-s)]
    if(near)for(const s of new Set(all(wins)))for(let k=0;k<5;k++)opening(a,at(s),foot+step*k+.85,1.3,1.5,2)
    all(bays).sort((x,y)=>x-y).forEach((s,j)=>{
      const x=at(s)
      if(near)opening(a,x,foot+.85,2.1,1.5,3)
      for(let k=2;k<=5;k++){
        if(near)opening(a,x,foot+step*(k-1)+.5,2.1,1.85,3)
        balcony(a,x,k,seen[j]?.[k-2]??[wood],near)
      }
      if(near)a.ledge(x,foot+step*5-.12,.5,3.3,.08,1.05,0x6d5549)
    })
    if(!near)return
    for(const s of pipes)a.box(at(s),.3,.1,.13,h-.6,.13,0xc9c7c0)
    // Ограждение кровли вдоль свеса.
    for(const y of [.35,.62])a.beam(-w/2,h+y,.35,w/2,h+y,.35,.035,0x77736d)
    for(let j=0;j<=24;j++)a.box(w*(j/24-.5),h-.2,.35,.035,.84,.035,0x77736d)
    // Продухи чердака под свесом.
    for(let j=0;j<18;j++)a.panel(w*((j+.5)/18-.5),h-.66,.02,.42,.24,0x2b2826)
  })
  // Пологая двускатная кровля.
  const p=f.p,mid=(i:number,j:number):P3=>[(p[i]+p[j])/2,h+1.5,(p[i+1]+p[j+1])/2]
  const v=(i:number):P3=>[p[i],h-.18,p[i+1]],w=mid(0,2),e=mid(4,6)
  b.quad(v(2),v(4),e,w,roof,METAL,20,2)
  b.quad(v(6),v(0),w,e,roof,METAL,20,2)
  b.triangle(v(0),v(2),w,brick)
  b.triangle(v(4),v(6),e,brick)
  if(plates)mappedDoors(b,f,plates)
  return true
}

type At=(d:number,s:number,y:number)=>P3
/** Полотно кольца: бетонные плиты по сторонам рельсов, между ними плиты
 * или брусчатка. На переезде поверхность даёт сама улица. */
export function loopBed(b:Batch,at:At,len:number,kind:'cobbles'|'slabs',g:Roads,detail:boolean){
  const flat=(a:number,c:number,l:number,r:number,y:number,color:number|ReturnType<typeof tint>,tile=GRAIN,u=1,v=1)=>
    b.quad(at(a,l,y),at(a,r,y),at(c,r,y),at(c,l,y),color,tile,u,v)
  flat(0,len,-1.75,1.75,-.03,0x8e8371,GRAIN,1,len/4)
  if(!detail){
    flat(0,len,-1.62,1.62,-.015,0xada697,GRAIN,1,len/4)
    return
  }
  const rows=Math.max(1,Math.round(len/1.05)),side=.7
  for(let i=0;i<rows;i++){
    const a=i*len/rows+.02,c=(i+1)*len/rows-.02,[x,,z]=at((a+c)/2,0,0)
    if(!clearOfRoads(g,x,z,.49))continue
    const tone=(k:number)=>tint(0xbab4a6,.86+.24*Math.abs(Math.sin(x*7.3+z*3.1+k*2.7)))
    flat(a,c,-1.62,-1.62+side,.008,tone(1))
    flat(a,c,1.62-side,1.62,.008,tone(2))
    if(kind==='slabs'){
      flat(a,c,-.62,-.015,.008,tone(3))
      flat(a,c,.015,.62,.008,tone(4))
    }else flat(a,c,-.63,.63,.006,tint(0x948571,.92+.12*Math.sin(x+z)),MASONRY,8,6)
  }
}

// Асфальт между путями отстоя и полоса посадки у навеса.
const lots:[number,number,number][][]=[
  [[-2143,7755,5],[-2151,7760,7],[-2163.4,7780.5,7],[-2167.5,7789,6],[-2168,7796,6],[-2167,7802.5,6],[-2162.5,7808,5]],
  [[-2160.5,7761,4.5],[-2171,7780,4.5]]
]
/** Навес на снимках от 20 октября 2004 и 3 февраля 2005 года. */
export const shelter={x:-2173.4,z:7771.6,turn:Math.atan2(.8731,.4876),w:4.3,d:1.4}
const home=gridKey(Math.floor(shelter.x/CELL),Math.floor(shelter.z/CELL))
// Живая изгородь с внутренней стороны пути отстоя.
const hedge=[-2147.6,7766.6,-2158.6,7784.6]

function onLot(x:number,z:number,pad:number){
  return lots.some(line=>line.some(([bx,bz,w],i)=>{
    if(!i)return false
    const [ax,az]=line[i-1],s=bx-ax,t=bz-az,k=Math.max(0,Math.min(1,((x-ax)*s+(z-az)*t)/(s*s+t*t)))
    return Math.hypot(ax+s*k-x,az+t*k-z)<w/2+pad
  }))
}

export function loopYard(b:Batch,key:number,d:Decor){
  const {x,z,turn,w,d:depth}=shelter
  // Деревья из соседних ячеек не должны стоять на асфальте.
  for(let i=d.plants.length-1;i>=0;i--){
    const p=d.plants[i]
    if(onLot(p.x,p.z,.8)||Math.hypot(p.x-x,p.z-z)<3.5)d.plants.splice(i,1)
  }
  if(key!==home)return
  const level=b.level
  b.level=null
  for(const line of lots)for(let i=1;i<line.length;i++){
    const [ax,az,p]=line[i-1],[bx,bz,q]=line[i],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/4))
    for(let j=0;j<n;j++){
      const s=j/n,t=(j+1)/n,width=p+(q-p)*(s+t)/2
      b.strip(ax+(bx-ax)*s,az+(bz-az)*s,ax+(bx-ax)*t,az+(bz-az)*t,-.044,-.044,width,tint(0xfff4e6,1.2),ASPHALT,width/11,4/11)
    }
    if(i<line.length-1)b.disk(bx,-.045,bz,q/2,tint(0xfff4e6,1.2),ASPHALT,11,12)
  }
  const [hx,hz,ix,iz]=hedge,count=13
  for(let i=0;i<count;i++){
    const t=i/(count-1)
    d.plants.push({x:hx+(ix-hx)*t,z:hz+(iz-hz)*t,r:1.05+.25*Math.abs(Math.sin(i*2.3)),seed:4200+i*37,type:8})
  }
  // Навес: стойки, стеклянные стенки, щит в торце и лавка.
  const a=new Elevation(b,x,z,turn),post=0x8d9291
  b.level=ground(x,z)
  a.box(0,-.3,0,w+.3,.36,depth+.3,0xa29d92)
  for(const u of [-w/2,-w/6,w/6,w/2])a.box(u,.05,-depth/2,.07,2.4,.07,post)
  for(const u of [-w/2,w/2])a.box(u,.05,depth/2,.07,2.4,.07,post)
  a.ledge(0,2.42,.1,w+.5,.12,depth+.7,0xb9bdbb)
  for(const u of [-w/3,0,w/3]){
    a.glass(u,.3,-depth/2+.02,w/3-.1,2,1,1,0x9fb0b2,PANE)
    a.at(u,-depth/2-.02,Math.PI).glass(0,.3,0,w/3-.1,2,1,1,0x9fb0b2,PANE)
  }
  a.box(-w/2,.35,0,.12,1.9,depth-.1,0x9aa1a0)
  for(const s of [-1,1]){
    const e=a.at(-w/2+s*.07,0,s*Math.PI/2)
    e.panel(0,.5,0,depth-.3,1.6,0x4d7fae)
    e.panel(0,1.15,.01,depth-.45,.7,0xe6e3da)
  }
  a.box(.3,.45,-depth/2+.35,2.6,.07,.36,wood)
  for(const u of [-.8,1.4])a.box(u,.05,-depth/2+.35,.06,.42,.3,post)
  b.level=level
  const block=(u:number,v:number,ow:number,od:number)=>{
    const [px,,pz]=a.pt(u,0,v)
    d.obstacles.push({x:px,z:pz,w:ow,d:od,heading:-turn})
  }
  block(0,-depth/2,w,.14)
  block(-w/2,0,.14,depth)
  for(const [i,u] of [-.9,1.2].entries()){
    const [px,,pz]=a.pt(u,0,.95),[qx,,qz]=a.pt(u+.2,0,1.9)
    d.walks.push({a:{x:px,z:pz},b:{x:qx,z:qz},style:2+i*3,phase:.3+i*.4,y:.039,kind:'wait'})
  }
}
