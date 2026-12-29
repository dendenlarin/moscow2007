import {trackOffset,type Metro,type MetroSection,type MetroStation} from '../world/metro.ts'
import {Elevation} from './architecture.ts'
import {LIT,PLAIN,tint,type Batch,type P3} from './batch.ts'
import {escalator} from './metro-south.ts'

type Signs={put(x:number,y:number,z:number,angle:number,w:number,h:number,text:string,bg?:string,ink?:string):void}
type Tracks=(b:Batch,a:MetroSection,d:MetroSection,covered:boolean)=>void
const sides=[-1,1] as const
const bays=30
export const belyaevoFinish={
  belyaevo:{marble:0xf1efe4,floor:0x747474,inlay:0x938780,wall:0xe9e3ce,band:0xe9e3ce,
    base:0x233532,beam:2.12,lamps:[1.32,3.55],tile:32,repeat:.88},
  konkovo:{marble:0xd9d8c9,floor:0x898c8b,inlay:0x63696a,wall:0xdfdfd2,band:0x915c43,base:0x724532}
}

export function exitBoard(b:Batch,signs:Signs,s:MetroStation,side:number,label:string){
  const z=side*(s.halfLength-.18)
  b.box(0,s.y+2.73,z,5.48,.54,.12,0x193d5e)
  signs.put(0,s.y+2.78,z-side*.069,side>0?Math.PI:0,5.38,.44,label)
}

// Два собственных орнамента в серебристом металле. Птицы и ветви
// с плодами обрамляют год открытия на обеих путевых стенах.
function reliefPanel(b:Batch,signs:Signs,s:MetroStation,side:number,z:number){
  const x=side*(trackOffset(s)+2.53),angle=-side*Math.PI/2
  const a=new Elevation(b,x,z,angle),h=s.y+1.66
  const steel=0x465152,silver=0xd6d9cd
  a.panel(0,h-1.11,0,5.18,2.22,steel)
  a.panel(0,h-1.04,.014,5.04,2.08,0x798684)
  a.disk(0,h,.032,.72,steel,.66)
  a.arc(0,h,.044,.66,.033,silver,.6,0,Math.PI*2,20)
  signs.put(x-side*.085,h-.2,z,angle,1.14,.4,'1974','#465152','#f5eecd')
  for(const d of sides){
    if(z>0){
      a.beam(d*.81,h-.78,.043,d*2.15,h+.67,.043,.082,steel)
      for(let j=0;j<4;j++){
        const u=d*(1.06+j*.32),v=h-.51+j*.35,sign=j%2?1:-1
        a.beam(u,v,.052,u+d*sign*.32,v-sign*.31,.052,.054,silver)
        a.disk(u+d*sign*.32,v-sign*.31,.063,.17,silver,.17,12)
        a.disk(u+d*sign*.32,v-sign*.31,.074,.086,steel,.086,8)
      }
      continue
    }
    a.disk(d*1.38,h-.18,.04,.48,silver,.34)
    a.arc(d*1.26,h+.05,.06,.22,.11,silver,.38,d<0?Math.PI*.5:-Math.PI*.5,d<0?1.5*Math.PI:Math.PI*.5)
    a.disk(d*1.17,h+.48,.073,.19,silver)
    a.disk(d*1.12,h+.51,.081,.043,steel,.043,8)
    b.triangle(a.pt(d*.81,h+.41,.08),a.pt(d*1.06,h+.53,.08),a.pt(d*1.08,h+.37,.08),silver)
    for(let i=0;i<4;i++){
      const u=d*(1.68+i*.22),v=h+.84-i*.18
      a.beam(d*1.39,h-.23,.076,u,v,.076,.068,0xc0c7bb)
      a.disk(u,v,.09,.078,steel,.089,8)
    }
    a.arc(d*1.6,h-.38,.07,.63,.054,silver,.43,Math.PI,Math.PI*2,10)
  }
}

/** Обычный колонный зал, освещение и мебель остаются в platform/furniture. */
export function belyaevoDecor(b:Batch,signs:Signs,s:MetroStation){
  if(s.id!=='belyaevo')return
  for(const r of s.rooms){
    if(r.zone==='stairs'&&r.a.y===s.y&&r.a.z<0)escalator(b,r)
  }
  for(const side of sides){
    for(const z of [-45,45])reliefPanel(b,signs,s,side,z)
    exitBoard(b,signs,s,side,side<0?'Профсоюзная ул.':'ул. Миклухо-Маклая  •  пл. М. Л. Кинга')
  }
}

// Плавный переход коричневого цоколя в единый свод. В поперечных
// нишах выше основной оболочки идут металлические кромки и лампы.
function vault(b:Batch,s:MetroStation,radius:number){
  const {y,halfLength:l}=s,n=18,step=2*l/bays
  const spring=.82,rise=s.rooms[0].height-spring-.2
  const profile=Array.from({length:n+1},(_,i)=>{
    const t=Math.PI*i/n
    return {x:-radius*Math.cos(t),h:spring+rise*Math.sin(t)}
  })
  for(let i=0;i<n;i++){
    const a=profile[i],d=profile[i+1],lit=i>=7&&i<11
    const point=(p:typeof a,z:number,inset=0):P3=>[p.x,y+p.h+inset,z]
    const strip=(z:number,u:number,low:number,high:number,c:number,tile=PLAIN)=>
      b.quad(point(a,z,low),point(a,u,high),point(d,u,high),point(d,z,low),c,tile)
    const shade=lit?0xebece0:i<3||i>=n-3?0xb5b9ab:0xd4d7c8
    for(let j=0;j<bays;j++){
      const z=-l+j*step,mid=z+step/2
      strip(z,mid-.32,0,0,shade)
      strip(mid-.32,mid-.15,0,.2,0x78827b)
      strip(mid-.15,mid+.15,.2,.2,lit?0xf2ffe1:0x626963,lit?LIT:PLAIN)
      strip(mid+.15,mid+.32,.2,0,0x94a096)
      strip(mid+.32,z+step,0,0,shade)
    }
    // Над лестницей и устьями путей доводим торец до профиля свода.
    const foot=(p:typeof a,z:number):P3=>[p.x,y+Math.min(p.h,Math.abs(p.x)<5?3.28:3.38),z]
    for(const z of [-l,l])if(a.h>3.28||d.h>3.28)
      b.quad(foot(a,z),foot(d,z),point(d,z),point(a,z),0xbfc4b7)
  }
}

/** В Конькове заменяем только платформу. Общий код строит оба пути,
 * поезд и все помещения за торцами. */
export function konkovoPlatform(b:Batch,tiles:Batch,signs:Signs,s:MetroStation,metro:Metro,tracks:Tracks){
  if(s.id!=='konkovo')return false
  const {y,halfLength:l,halfWidth:w}=s,f=belyaevoFinish.konkovo
  const offset=trackOffset(s),wall=offset+2.55
  const section=(z:number):MetroSection=>({x:0,y,z,offset,tx:0,tz:1,distance:z})
  tracks(b,section(-l),section(l),false)
  vault(b,s,wall)
  const dark=tint(f.floor,.8),light=tint(f.floor,1.11)
  for(const side of sides){
    const x=side*w,edge=side*wall
    const band=(u:number,v:number,h:number,c:number)=>
      b.quad([side*u,y+h,-side*l],[side*u,y+h,side*l],[side*v,y+h,side*l],[side*v,y+h,-side*l],c)
    // Под поперечными светильниками гранит немного светлее.
    for(let i=0;i<bays;i++){
      const z=side*l*(2*i/bays-1),mid=z+side*l/bays,end=z+side*2*l/bays
      b.quad([x,y,z],[0,y,z],[0,y,mid],[x,y,mid],dark,PLAIN,1,1,0,0,light)
      b.quad([x,y,mid],[0,y,mid],[0,y,end],[x,y,end],light,PLAIN,1,1,0,0,dark)
    }
    band(w-.62,w-.48,.008,0xffedb5)
    band(w-.28,w,.008,0xddd4bf)
    b.quad([x,y-1.35,l],[x,y-1.35,-l],[x,y,-l],[x,y,l],0x383537)
    tiles.quad([edge,y-1.35,-l],[edge,y-1.35,l],[edge,y+.82,l],[edge,y+.82,-l],
      tint(f.base,.53),PLAIN,2*l/.34,12,0,0,f.band)
    const train=metro.trains.find(t=>t.from===s&&t.side===side)
    if(train)for(const z of [-54,0,54]){
      const u=side*3.4
      b.box(u,y+2.73,z,2.57,.5,.12,0x283237)
      b.box(u,y+2.73,z,2.58,.05,.14,0xe6862b)
      for(const d of sides){
        b.box(u+d*.82,y+3.23,z,.032,2.62,.032,0x757c79)
        signs.put(u,y+2.8,z+d*.07,d>0?0:Math.PI,2.5,.4,train.to.name.toUpperCase(),'#283237')
      }
    }
    if(!metro.trains.some(t=>t.from===s&&t.side===-side)){
      const end=side*(l+45)
      tracks(b,section(side*l),section(end),true)
      b.quad([-wall,y-1.35,end],[wall,y-1.35,end],[wall,y+3.4,end],[-wall,y+3.4,end],0x090c11)
    }
    exitBoard(b,signs,s,side,side<0?'ул. Островитянова  •  Профсоюзная ул.':'Профсоюзная ул.  •  Ярмарка «Коньково»')
    signs.put(0,y+3.39,(l-.05)*side,side>0?Math.PI:0,4.14,.55,'ВЫХОД В ГОРОД')
  }
  // Название читается из окна поезда над скамейками, путевые стены пустые.
  for(const o of s.blocks)if(o.kind==='bench'){
    const side=Math.sign(o.x),u=o.x-side*.25
    for(const dz of [-.89,.89])b.box(u,y+.92,o.z+dz,.063,1.18,.063,0x8e9690)
    b.box(u,y+1.68,o.z,.12,.52,2.57,0x424848)
    signs.put(u+side*.07,y+1.72,o.z,side*Math.PI/2,2.5,.44,'КОНЬКОВО','#bcbdb3','#262b29')
  }
  const passage=s.rooms.find(r=>r.zone==='passage'&&r.a.z< -160&&r.b.z> -150)!
  for(const z of [-126,-162]){
    const h=passage.a.y+2.48
    b.box(0,h,z,4.68,.51,.1,0x193d5e)
    signs.put(0,h+.04,z+.06,0,4.6,.43,'↑  ЗА УЛ. ОСТРОВИТЯНОВА')
    signs.put(0,h+.04,z-.06,Math.PI,4.6,.43,'К ПОЕЗДАМ  ↑')
  }
  return true
}
