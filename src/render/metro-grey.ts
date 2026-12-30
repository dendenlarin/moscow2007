import {mix,TAU} from '../math.ts'
import {trackOffset,type Metro,type MetroRoom,type MetroSection,type MetroStation} from '../world/metro.ts'
import {transverse} from '../world/metro-tretyakov.ts'
import {LIT,PLAIN,tint,type Batch,type P3,type Paint} from './batch.ts'
import {Elevation} from './architecture.ts'

type Signs={put(x:number,y:number,z:number,angle:number,w:number,h:number,text:string,bg?:string,ink?:string):void}
type Tracks=(b:Batch,a:MetroSection,d:MetroSection,covered:boolean)=>void
const sides=[-1,1] as const
const lamp=0xfffce4,steel=0x9da2a0,black=0x292d30,white=0xeee9da
export const greyFinish={
  altufyevo:{marble:0xf2eee3,floor:0xbdbab3,inlay:0x914737,wall:0x3c3938,band:0x706154,base:0x242326},
  bibirevo:{marble:0xf5eddc,floor:0x9f9491,inlay:0xa4604b,wall:0xead8b5,band:0xa78971,base:0x736c61},
  otradnoe:{marble:0xf4f3e7,floor:0xa39e96,inlay:0x934338,wall:0xe9ebe2,band:0x666b67,base:0x383432},
  vladykino:{marble:0xe8e5de,floor:0xa89b98,inlay:0x92857f,wall:0x7d6861,band:0x66544f,base:0x443d3c}
}

function slab(b:Batch,x:number,y:number,z:number,w:number,d:number,c:Paint){
  b.quad([x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2],c)
}

// Кессоны по обе стороны оси свода. У Отрадного между ними стоят
// поперечные перегородки с собственной мозаикой силуэтов Сенатской площади.
function vault(b:Batch,s:MetroStation,r:number){
  const {y,halfLength:l}=s,alt=s.id==='altufyevo'
  const arch=(x:number)=>y+3.32+2.88*Math.sqrt(Math.max(0,1-(x/r)**2))
  const at=(i:number,z:number,dy=0):P3=>{
    const x=r*Math.sin(i*Math.PI/32)
    return [x,arch(x)+dy,z]
  }
  for(let i=-16;i<16;i++){
    const c=tint(white,.63+.35*Math.cos((i+.5)*Math.PI/32))
    b.quad(at(i,-l),at(i,l),at(i+1,l),at(i+1,-l),c)
  }
  for(let z=-78;z<=78;z+=6){
    for(let i=-16;i<16;i++){
      const deep=alt?.13:.018
      b.quad(at(i,z),at(i+1,z),at(i+1,z,-deep),at(i,z,-deep),0x9e998c)
      b.quad(at(i,z,-deep),at(i+1,z,-deep),at(i+1,z+.13,-deep),at(i,z+.13,-deep),0xc4c0af)
    }
    for(const k of sides){
      const shape=(i:number,scale:number,dy:number):P3=>{
        const a=i*TAU/24
        const x=k*((alt?3.5:5.1)+scale*Math.cos(a)*(alt?1.46:2.13))
        return [x,arch(x)-dy,z+2.85+scale*Math.sin(a)*(1+.23*Math.cos(a))]
      }
      for(let j=0;j<24;j++){
        b.quad(shape(j,.91,.095),shape(j+1,.91,.095),shape(j+1,1,.05),shape(j,1,.05),0x87887b)
        const x=k*(alt?3.5:5.1)
        b.triangle(shape(j,.91,.095),shape(j+1,.91,.095),[x,arch(x)-.1,z+2.85],lamp,LIT)
      }
    }
    if(alt||z%36!==18&&z%36!==-18)continue
    for(let i=-8;i<8;i++){
      const a=at(i,z),c=at(i+1,z)
      const bottom=(p:P3):P3=>[p[0],y+3.84+p[0]**2*.041,z]
      b.quad(a,c,bottom(c),bottom(a),0x81624e)
    }
    for(const k of sides){
      const a=new Elevation(b,0,z,k>0?0:Math.PI)
      for(let j=-13;j<=13;j++){
        const h=.19+.26*Math.cos(j*.85)**2
        a.panel(j*.29,y+4.49,.018,.275,h,j%3?0xc1aa76:0x3b584e)
        if(Math.abs(j)<9)a.panel(j*.29,y+4.24,.022,.28,.21,0x36626e)
      }
      for(let j=-3;j<=3;j++)a.panel(j*.32,y+4.79,.026,.13,.68,0xe1ce9b)
      a.disk(0,y+5.51,.025,.73,0xdebd74,.28)
      a.panel(0,y+5.5,.033,.08,.51,0xeed98e)
    }
  }
}

function columns(b:Batch,s:MetroStation,wall:number){
  const {y,halfLength:l}=s,bib=s.id==='bibirevo'
  slab(b,0,y+4.3,0,wall*2,l*2,0xe5e1d8)
  for(const p of s.blocks){
    if(p.kind!=='column')continue
    const {x,z}=p
    slab(b,x,y+.015,z,.82,.83,0x736765)
    if(bib){
      // Гладкая облицовка и цоколь без ярусов классической капители.
      const rim=(i:number,h:number):P3=>[x+.31*Math.cos(i*TAU/12),y+h,z+.31*Math.sin(i*TAU/12)]
      for(let i=0;i<12;i++){
        const k=.86+.14*Math.sin(i*TAU/12)
        b.quad(rim(i,0),rim(i+1,0),rim(i+1,.25),rim(i,.25),tint(0x938e85,k))
        b.quad(rim(i,.25),rim(i+1,.25),rim(i+1,3.98),rim(i,3.98),tint(0xf5ebd7,k))
      }
      for(let i=0;i<5;i++){
        const q=i*.087
        b.box(x,y+3.65+i*.07,z,1.12+q,.09,2.52+q,0xdbd1bb)
      }
    }else{
      b.box(x,y,z,.6,.11,.6,0x878585)
      for(let j=0;j<4;j++)b.box(x,y+.11+j*.96,z,.6,.956,.6,tint(white,.87+j*.056))
    }
    if(x<0)continue
    b.box(0,y+3.95,z,wall*2,.35,.29,0xd1cdc4)
    for(const k of sides)b.box(k*4.29,y+4.17,z+1.93,2.18,.11,.74,lamp)
    if(!bib)b.box(0,y+4.18,z+1.93,4.76,.11,1.08,lamp)
  }
  for(const k of sides)b.box(k*(bib?2.45:2.95),y+3.88,0,.79,.42,l*2,0xdfdacf)
}

export function greyPlatform(b:Batch,tiles:Batch,signs:Signs,s:MetroStation,metro:Metro,tracks:Tracks){
  if(!(s.id in greyFinish))return false
  const {halfWidth:w,halfLength:l,y}=s
  const f=greyFinish[s.id as keyof typeof greyFinish],offset=trackOffset(s),wall=offset+2.2
  const vaulted=s.id==='altufyevo'||s.id==='otradnoe'
  const section=(z:number):MetroSection=>({x:0,y,z,offset,tx:0,tz:1,distance:z})
  tracks(b,section(-l),section(l),false)
  for(let j=-81;j<81;j+=1.5){
    for(let i=-5;i<5;i++){
      const x=(i+.5)*w/5
      const k=.74+.25*Math.sin((j+2)*.52)**2+.08*Math.sin(i*42+j*31)
      slab(b,x,y,j+.75,w/5,1.5,tint(f.floor,k))
    }
    if(j%9===0)slab(b,0,y+.004,j,5.6,.24,f.inlay)
  }
  if(vaulted)vault(b,s,wall)
  else columns(b,s,wall)
  for(const side of sides){
    const x=w*side,u=side*wall
    slab(b,side*2.7,y+.006,0,.19,2*l,f.inlay)
    slab(b,side*(w-.61),y+.009,0,.12,2*l,0xffedb5)
    slab(b,side*(w-.23),y+.007,0,.45,2*l,0xe2dbcd)
    b.quad([x,y-1.35,l],[x,y-1.35,-l],[x,y,-l],[x,y,l],0x383537,PLAIN,1,1,0,0,0x706c64)
    const plane=(v:number,z:number):P3=>[u,y+v,z]
    tiles.quad(plane(-1.35,-l),plane(-1.35,l),plane(4.31,l),plane(4.31,-l),tint(f.wall,.72),PLAIN,l/1.1,3,0,0,f.wall)
    b.box(u-side*.02,y-1.31,0,.06,1.85,2*l,f.base)
    b.box(u-side*.04,y+.54,0,.07,.07,2*l,f.band)
    for(const z of [-65,-34,0,34,65]){
      const dark=s.id==='altufyevo'||s.id==='vladykino'
      signs.put(u-side*.07,y+1.4,z,-side*Math.PI/2,7.46,.65,s.name.toUpperCase(),
        dark?'#403633':'#e3dfd1',dark?'#ebe4d6':'#473f36')
    }
    if(s.id==='vladykino')for(const z of [-51,-17,17,51]){
      const a=new Elevation(b,u,z,-side*Math.PI/2)
      a.disk(0,y+1.57,.087,.97,0x625246)
      a.disk(0,y+1.57,.098,.8,0x9b7661)
      for(let j=-2;j<=2;j++)a.panel(j*.2,y+1.12,.11,.12,.65,0x694634)
      a.disk(0,y+1.78,.111,.48,0xb69773,.32)
    }
    const train=metro.trains.find(t=>t.from===s&&t.side===side)
    for(const z of [-51,0,51]){
      const h=vaulted?5.67:4.08,dx=side*3.3
      b.box(dx,y+2.61,z,2.96,.55,.13,black)
      for(const i of sides){
        b.box(dx+i,y+3.16,z,.032,h-3.16,.031,steel)
        signs.put(dx,y+2.7,z+i*.073,i>0?0:Math.PI,2.89,.38,train?'→  '+train.to.name.toUpperCase():'НЕТ ПОСАДКИ','#282c31')
      }
    }
    if(!metro.trains.some(t=>t.from===s&&t.side===-side))
      tracks(b,section(side*l),section(side*(l+52)),true)
    signs.put(0,y+3.39,(l-.083)*side,side>0?Math.PI:0,4.1,.53,'ВЫХОД В ГОРОД')
  }
  return true
}

export function crossRoom(hall:Batch,r:MetroRoom,surface:Batch,s:MetroStation){
  if(!transverse(r))return false
  const z=(r.a.z+r.b.z)/2,d=r.b.z-r.a.z
  // В Бибиреве к поперечному маршу сбоку примыкает более низкая галерея.
  // На севере её край захватывает несколько ступеней до ровной площадки.
  const q=s.rooms.find(q=>q!==r&&(q.b.z===r.a.z||q.a.z===r.b.z))!
  const end=q.b.z===r.a.z?r.a.z:r.b.z,left=q.a.x-q.half,right=q.a.x+q.half
  for(let j=1;j<r.profile.length;j++){
    const a=r.profile[j-1],v=r.profile[j],n=Math.max(1,Math.round(Math.abs(a.y-v.y)/.16))
    const b=a.y===v.y?hall:surface
    const dx=(v.x-a.x)/n,rise=(v.y-a.y)/n
    const l=Math.max(left,a.x),u=Math.min(right,v.x)
    if(l<u){
      const top=(x:number)=>a.y+(x-a.x)*rise/dx+r.height,h=q.a.y+q.height
      hall.quad([l,h,end],[u,h,end],[u,top(u),end],[l,top(l),end],0xddd8ca)
    }
    for(let i=0;i<n;i++){
      const x=a.x+(i+.5)*dx,y=a.y+(i+.5)*rise
      const base=x+dx/2>left&&x-dx/2<right?q.a.y-.04:y-Math.abs(rise)-.04
      b.box(x,base,z,dx,y-base,d,0xada599,0,0xd7d0bc)
    }
    const p=(t:number,k:number,h:number):P3=>[mix(a.x,v.x,t),mix(a.y,v.y,t)+h,z+k*d/2]
    b.quad(p(0,-1,r.height),p(0,1,r.height),p(1,1,r.height),p(1,-1,r.height),0xddd8ca)
    if(n>1)for(const k of sides)b.beam(p(0,k*.94,.92),p(1,k*.94,.92),.072,steel)
    const lights=Math.ceil((v.x-a.x)/4)
    for(let i=0;i<lights;i++){
      const t=(i+.5)/lights
      b.beam(p(t,-.45,r.height-.08),p(t,.45,r.height-.08),.13,lamp,LIT)
    }
  }
  return true
}
