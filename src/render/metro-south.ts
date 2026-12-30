// Дополнения к существующим Batch и Signs. Новых сцен и текстур нет.
import {distance,mix} from '../math.ts'
import {trackOffset,type Metro,type MetroBlock,type MetroRoom,type MetroStation} from '../world/metro.ts'
import {lightbox,stairLintel,stairSides,streetSteps} from './metro-entrance.ts'
import type {Address} from './plates.ts'
import {ground} from '../world/relief.ts'
import {bitzaPavilion} from './metro-bitza.ts'
import {southEscalator,type southPortals} from '../world/metro-south.ts'
import {Elevation} from './architecture.ts'
import {Batch,LIT,PLAIN,tint,type P3} from './batch.ts'
import type {Decor} from './streets.ts'

type Signs={put(x:number,y:number,z:number,angle:number,w:number,h:number,text:string,bg?:string,ink?:string):void}
type Portal=ReturnType<typeof southPortals>[number]
const sides=[-1,1] as const

// Черёмушки до замены плитки в 2021–22 гг. Выделяются две узкие полосы
// вокруг букв, поэтому штатный верхний пояс оставляем в цвете стены.
export const southFinish={
  cheryomushki:{marble:0xdbcda5,floor:0x888684,inlay:0x984f40,wall:0xe9ddb2,band:0xe9ddb2,base:0x272623,
    beam:2.95,lamps:[1.55,3.98],tile:16,repeat:1.2},
  kaluzhskaya:{marble:0xe4c3b9,floor:0x797c7e,inlay:0xc2c0b9,wall:0xe7e6df,band:0xe7e6df,base:0x706f6b,
    beam:2.12,lamps:[1.25,3.42],tile:32,repeat:.88}
}
export function southStyle(s:MetroStation){
  if(s.id==='cheryomushki'||s.id==='kaluzhskaya')return southFinish[s.id]
}

/** Восемь граней в границах твёрдой опоры, без наложения на обычную колонну. */
export function kaluzhskayaColumn(b:Batch,o:MetroBlock){
  const {x,y,z}=o,r=o.w/2,k=r*(Math.SQRT2-1),f=southFinish.kaluzhskaya
  const ring=[[r,k],[k,r],[-k,r],[-r,k],[-r,-k],[-k,-r],[k,-r],[r,-k]]
  for(let i=0;i<8;i++){
    const [u,v]=ring[i],[a,d]=ring[(i+1)%8]
    const face=(low:number,high:number,c:number,scale=1)=>
      b.quad([x+u,y+low,z+v],[x+a,y+low,z+d],[x+a*scale,y+high,z+d*scale],
        [x+u*scale,y+high,z+v*scale],tint(c,.87+.06*Math.sin(z+i)),PLAIN,1,1,0,0,c)
    face(0,.18,f.base)
    face(.18,3.68,f.marble)
    face(3.68,3.96,0xd3b1a6,1.1)
  }
}

// Самостоятельная условная композиция на тему космических чеканок.
function orbit(b:Batch,s:MetroStation,side:number,z:number){
  const a=new Elevation(b,side*(trackOffset(s)+2.52),z,-side*Math.PI/2)
  a.panel(0,s.y+.48,0,2.38,2.46,0x514b44)
  a.panel(0,s.y+.55,.012,2.24,2.32,0x817060)
  const h=s.y+1.66
  a.disk(-.18,h,.025,.5,0xa58d71,.5,14)
  a.arc(-.18,h,.044,.46,.046,0xe3c69d,.46,0,Math.PI*2,16)
  a.arc(-.18,h,.06,.91,.032,0xd8c6a9,.26,0,Math.PI*2,18)
  a.disk(.58,h+.6,.055,.12,0xe7cf9f,.12,8)
  for(const [x,y] of [[-.83,.75],[-.63,-.69],[.84,-.36],[.14,.91]]){
    a.beam(x-.093,h+y,.063,x+.093,h+y,.063,.029,0xdcc6a1)
    a.beam(x,h+y-.1,.063,x,h+y+.1,.063,.029,0xdcc6a1)
  }
}

export function escalator(b:Batch,r:MetroRoom){
  const {a,b:d,half}=r
  const pt=(t:number,u:number,h:number):P3=>[a.x+u,mix(a.y,d.y,t)+h,mix(a.z,d.z,t)]
  for(const side of sides){
    const x=side*(half-.14)
    b.quad(pt(0,x,-.04),pt(1,x,-.04),pt(1,x,.86),pt(0,x,.86),
      0x695343,PLAIN,1,1,0,0,0xb89265)
    b.beam(pt(0,x,.91),pt(1,x,.91),.11,0x292a28)
    b.beam(pt(0,x,.76),pt(1,x,.76),.036,0xe9dfbd)
  }
  // Тот же шаг и высота, что на общем лестничном марше.
  const n=Math.max(1,Math.round((d.y-a.y)/.155))
  for(let i=0;i<n;i++){
    const y=mix(a.y,d.y,(i+.5)/n)+.012,w=half-.16
    const z=mix(a.z,d.z,i/n),end=mix(a.z,d.z,(i+1)/n)
    b.quad([a.x-w,y,z],[a.x+w,y,z],[a.x+w,y,end],[a.x-w,y,end],
      i===0||i===n-1?0xf9cb65:0x383c3d,PLAIN,1,1,0,0,0x797c77)
  }
}

/** Вызывать один раз в stationModel до geometry и signs.addTo. */
export function southDecor(b:Batch,signs:Signs,s:MetroStation,metro:Metro){
  const f=southStyle(s)
  if(!f)return
  const {y,halfLength:l,halfWidth:w}=s,ch=s.id==='cheryomushki'
  const stripe=(x:number,width:number,z:number,length:number)=>{
    const a=x-width/2,d=x+width/2,h=y+.013
    b.quad([a,h,z],[a,h,z+length],[d,h,z+length],[d,h,z],f.inlay)
  }
  if(ch){
    stripe(0,.89,-l,2*l)
    for(const side of sides)stripe(side*(w-1),.43,-l,2*l)
  }else{
    for(const side of sides)stripe(side*2.12,.34,-l,2*l)
    for(let z=-72;z<=72;z+=6)stripe(0,2*w-1.34,z-.18,.36)
    for(const r of s.rooms)if(southEscalator(s,r))escalator(b,r)
    // Улица Обручева проходит над длинной частью перехода.
    for(const z of [106,151,192]){
      const hall=s.rooms.find(r=>r.zone==='passage'&&r.a.z<z&&r.b.z>z)!
      const h=hall.a.y+2.52
      b.box(0,h-.04,z,4.32,.52,.11,0x34404b)
      signs.put(0,h,z-.065,Math.PI,4.2,.43,'↑  ЗА УЛ. ОБРУЧЕВА')
      signs.put(0,h,z+.065,0,4.2,.43,'К ПОЕЗДАМ  ↑')
      for(const x of [-1.77,1.77])b.box(x,h+.48,z,.034,.28,.034,0x6a7074)
    }
  }
  for(const side of sides){
    if(ch){
      const x=side*(trackOffset(s)+2.534)
      for(const low of [1.035,1.94])
        b.quad([x,y+low,-l],[x,y+low,l],[x,y+low+.15,l],[x,y+low+.15,-l],0x833e32)
    }else for(const z of [-45,-15,15,45])orbit(b,s,side,z)
    const exit=ch?'Профсоюзная ул.   •   ул. Гарибальди':
      side<0?'Профсоюзная ул.   •   Хлебобулочный пр.':'пл. Академика Келдыша   •   ул. Обручева'
    const z=side*(l-.17)
    b.box(0,y+2.77,z,5.32,.51,.1,0x193d5e)
    signs.put(0,y+2.8,z-side*.062,side>0?Math.PI:0,5.2,.44,exit)
    // Направление всей линии на конец 2009 г. Ближайшую доступную
    // станцию уже показывает общая табличка над соответствующим путём.
    if(!metro.trains.some(t=>t.from===s&&t.side===side))continue
    const label=side<0?'К ст. НОВОЯСЕНЕВСКАЯ':'К ст. МЕДВЕДКОВО'
    for(const u of [-20,20]){
      const x=side*3.47
      b.box(x,y+2.63,u,2.62,.49,.11,0x282e33)
      b.box(x,y+2.63,u,2.63,.045,.15,0xe78127)
      for(const dir of sides){
        b.box(x+dir*.94,y+3.12,u,.03,.87,.03,0x92979a)
        signs.put(x,y+2.69,u+dir*.065,dir>0?0:Math.PI,2.58,.4,label,'#282e33')
      }
    }
  }
}

/** Наружный марш на месте зарегистрированного выреза. Вызывать только в
 * ячейке соответствующего архивного узла, по одному разу на каждый вход. */
export function southMouth(b:Batch,p:Portal,decor:Pick<Decor,'props'>&Partial<Pick<Decor,'obstacles'>>&{plates?:Address[]},marker=true){
  const {e,top,bottom,half:w}=p,run=distance(top,bottom),drop=top.y-bottom.y
  const a=new Elevation(b,top.x,top.z,-e.inside.heading),level=b.level
  const covered=e.station==='novoyasenevskaya',plates=decor.plates
  // С улицы вырез закрыт для машин и бокового прохода. Радиус
  // пешехода 31 см, поэтому при прямом шаге первым срабатывает порог.
  if(decor.obstacles){
    const [x,,z]=a.pt(0,0,-run/2-.31)
    decor.obstacles.push({x,z,w:2*w+.54,d:run-.16,heading:e.inside.heading})
  }
  b.level=null
  for(const side of sides){
    // Даже с высокой стороны склона цоколь уходит под нижнюю площадку.
    const edge=a.at(side*(w+.13),-run),base=Math.min(-drop-.2,bottom.y-ground(edge.x,edge.z)-.2)
    a.box(side*(w+.13),base,-run/2,.27,.82-base,run+.25,0xbab1a1)
    a.box(side*(w+.13),.82,-run/2,.34,.11,run+.31,0x746963,0xb4a999)
  }
  a.box(0,-.52,-run-.09,2*w,1.43,.22,0x756961)
  stairLintel(a,-run-.1,w,bottom.y+(e.station==='tretyakovskaya'?3.05:3.28))
  const post=a.at(0,-run-.09),back=ground(post.x,post.z)
  b.level=top.y
  streetSteps(a,w,run,drop)
  stairSides(a,w+.265,run,marker&&!covered?plates:undefined)
  a.panel(0,back-top.y-.39,-run+.029,2*w-.28,.082,0xffe6ac,LIT)
  const n=Math.ceil(run/1.53)
  for(const x of [-w+.15,w-.15]){
    for(const h of [.93,.53])a.beam(x,h,0,x,h-drop,-run,.071,0xa6a7a5)
    for(let i=0;i<=n;i++)a.box(x,-drop*i/n-.1,-run*i/n,.062,1.03,.062,0x777878)
  }
  bitzaPavilion(b,p,plates)
  if(marker){
    const y=covered?top.y+2.96-back:.925
    if(!covered)lightbox(a,-run-.09,back-top.y+y,e.name,plates)
    decor.props.push({x:post.x,z:post.z,heading:e.inside.heading,kind:'metro',y})
  }
  b.level=level
}
