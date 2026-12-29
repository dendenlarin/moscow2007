import {distance} from '../math.ts'
import {trackOffset,type MetroSection,type MetroStation} from '../world/metro.ts'
import type {bitzaPortals} from '../world/metro-bitza.ts'
import {Elevation} from './architecture.ts'
import {LIT,PLAIN,tint,type Batch} from './batch.ts'

type Signs={put(x:number,y:number,z:number,angle:number,w:number,h:number,text:string,bg?:string,ink?:string):void}
type Tracks=(b:Batch,a:MetroSection,d:MetroSection,covered:boolean)=>void
const sides=[-1,1] as const
export const bitzaFinish={
  novoyasenevskaya:{marble:0xb17968,floor:0x858480,inlay:0xc2beb0,wall:0x244235,band:0x305442,base:0x895e53}
}

// Два лёгких павильона над открытыми спереди маршами. Ступени, парапет
// и стойка «М» у дальней стенки остаются у общего southMouth.
export function bitzaPavilion(b:Batch,p:ReturnType<typeof bitzaPortals>[number]){
  const {e,top,bottom,half}=p
  if(e.station!=='novoyasenevskaya')return
  const a=new Elevation(b,top.x,top.z,-e.inside.heading),level=b.level
  const run=distance(top,bottom),w=half+.14,steel=0x575955
  b.level=top.y
  a.ledge(0,2.77,-run/2+.24,2*w+.48,.19,run+1.18,0xd1cabc)
  a.panel(0,2.54,.07,2*w+.15,.23,steel)
  a.panel(0,2.57,.085,2*w-.1,.08,0xffefce,LIT)
  a.glass(0,.56,-run,2*w,2.21,4,1,0x4b6264)
  for(const side of sides){
    const face=a.at(side*w,-run/2,side*Math.PI/2)
    face.glass(0,.56,0,run,2.21,5,1,0x516467)
    for(let i=0;i<=5;i++)face.box((i/5-.5)*run,.56,0,.1,2.22,.14,steel)
    face.box(0,2.45,0,run,.08,.15,steel)
  }
  b.level=level
}

// На снимке 2011 года в глубине за решёткой видна неосвещённая
// лестница. Это отделка глухого торца, без доступной комнаты за оградой.
function barrier(b:Batch,signs:Signs,s:MetroStation){
  const {y,halfLength:l}=s,a=new Elevation(b,0,l-.025,Math.PI)
  a.panel(0,y,0,5.68,3.28,0x292621,PLAIN,1,1,0,0,0x090b0d)
  for(let i=0;i<12;i++)a.panel(0,y+.12+i*.135,.01,5.6,.02,tint(0x756861,1-i/12))
  for(let i=-12;i<=12;i++)a.panel(i*.23,y+.08,.14,.035,1.03,0x9ca5a6)
  for(const h of [.12,.36,1.08])a.box(0,y+h,.15,5.65,.042,.05,0xb9c0bd)
  signs.put(0,y+.52,l-.23,Math.PI,1.27,.35,'ПРОХОД ЗАКРЫТ','#f5eee1','#942e25')
}

/** Собственный зал оставляет общими мебель, оба пути, состав и лестницы.
 * Ячейки эмали рисует штатная текстура, блики задают пять рядов полос. */
export function bitzaPlatform(b:Batch,tiles:Batch,signs:Signs,s:MetroStation,tracks:Tracks){
  if(s.id!=='novoyasenevskaya')return false
  const {y,halfLength:l,halfWidth:w}=s,f=bitzaFinish.novoyasenevskaya
  const offset=trackOffset(s),wall=offset+2.55,top=y+s.rooms[0].height
  const section=(z:number):MetroSection=>({x:0,y,z,offset,tx:0,tz:1,distance:z})
  tracks(b,section(-l),section(l),false)
  tracks(b,section(l),section(l+45),true)
  b.quad([-wall,y-1.35,l+45],[wall,y-1.35,l+45],[wall,top,l+45],[-wall,top,l+45],0x090b0d)
  for(const side of sides){
    const x=side*wall,z=side*l
    b.quad([-wall,y+3.28,z],[wall,y+3.28,z],[wall,top,z],[-wall,top,z],0xcfc9bc)
    // Светлый средний пролёт и поперечные рёбра между прогонами.
    b.quad([0,top,-z],[0,top,z],[x,top,z],[x,top,-z],0xfffee9,PLAIN,1,1,0,0,0x9d978d)
    b.box(side*2.95,top-.4,0,.74,.4,2*l,0xcac7b7)
    b.quad([0,y,z],[0,y,-z],[side*w,y,-z],[side*w,y,z],0xa7a59d,PLAIN,1,1,0,0,f.floor)
    b.quad([side*w,y-1.35,l],[side*w,y-1.35,-l],[side*w,y,-l],[side*w,y,l],0x353433)
    for(const [u,v] of [[2.34,2.5],[3.38,3.54],[w-.6,w-.46]]){
      b.quad([side*u,y+.009,z],[side*u,y+.009,-z],[side*v,y+.009,-z],[side*v,y+.009,z],
        u>4?0xffefbd:f.inlay)
    }
    b.quad([x,y-1.35,-l],[x,y-1.35,l],[x,y+.43,l],[x,y+.43,-l],f.base,PLAIN,1,1,0,0,f.marble)
    for(let i=0;i<5;i++){
      const low=y+.43+i*.72,mid=low+.23,high=low+.72
      const panel=(a:number,d:number,c:number,end:number)=>
        tiles.quad([x,a,-l],[x,a,l],[x,d,l],[x,d,-l],c,PLAIN,2*l/.41,(d-a)/.72,0,(a-low)/.72,end)
      panel(low,mid,0x172b22,0x466857)
      panel(mid,high,0x466857,f.wall)
    }
    b.quad([x,y+4.03,-l],[x,y+4.03,l],[x,top,l],[x,top,-l],0xada99e)
    for(const u of [-60,-30,0,30,60]){
      const turn=-side*Math.PI/2,a=new Elevation(b,x-side*.025,u,turn)
      a.panel(0,y+.41,0,7.36,2.9,f.marble)
      a.panel(0,y+1.34,.016,6.35,.67,0x845447)
      signs.put(x-side*.055,y+1.4,u,turn,6.22,.55,s.name.toUpperCase(),'#be9078','#402c26')
    }
    for(const u of [-54,0,54]){
      const pos=side*3.85,label=side>0?'ЯСЕНЕВО  ·  К ст. МЕДВЕДКОВО':'ПОСАДКИ НЕТ'
      b.box(pos,y+2.58,u,2.58,.51,.11,0x383836)
      for(const d of sides){
        b.box(pos+d*.95,y+3.09,u,.036,1.2,.036,0x72736c)
        signs.put(pos,y+2.62,u+d*.066,d>0?0:Math.PI,2.49,.42,label,'#fff8df','#302f2b')
      }
    }
  }
  for(let z=-81;z<=81;z+=2){
    b.quad([-2.61,top,z],[2.61,top,z],[2.61,top-.28,z],[-2.61,top-.28,z],0xd0cec2)
    b.quad([-2.6,top-.28,z],[2.6,top-.28,z],[2.6,top-.28,z+.1],[-2.6,top-.28,z+.1],0xfffce5,LIT)
  }
  for(let z=-78;z<=78;z+=6)
    b.quad([-4.39,y+.011,z],[4.39,y+.011,z],[4.39,y+.011,z+.14],[-4.39,y+.011,z+.14],f.inlay)
  barrier(b,signs,s)
  b.box(0,y+2.72,-l,5.55,.65,.1,0x454947)
  signs.put(0,y+3.42,-l+.06,0,4.62,.54,'ВЫХОД В ГОРОД','#fffae5','#292922')
  signs.put(0,y+2.76,-l+.06,0,5.46,.57,'НОВОЯСЕНЕВСКИЙ ПРОСПЕКТ','#fffae5','#292922')
  const hall=s.rooms.find(r=>r.zone==='passage'&&r.half>5)!
  signs.put(0,hall.a.y+2.21,hall.a.z+.03,0,8.2,.53,'←  ЧЁТНАЯ СТОРОНА    ·    НЕЧЁТНАЯ СТОРОНА  →')
  return true
}
