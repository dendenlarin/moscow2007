import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE,type Batch,GRAIN,METAL,VACANT} from './batch.ts'
import type {Address} from './plates.ts'

const stone=0x817772,concrete=0xd6d2c4,aluminium=0xaaa99e,glass=0x587478
const fascia=0x75483c,roof=0x64645e,frame=0x403e39
const wing=22.2,setback=7.8,canopy=2.6,soffit=3.54,crown=4.78

// Разреженная надпись на кромке козырька должна читаться и с шоссе,
// за пределами дальности адресных табличек. Буквы без подсветки.
function title(a:Elevation,near:boolean){
  const ink=0xf2e5c7
  for(const [i,ch] of [...'КОМСОМОЛЕЦ'].entries()){
    const x=(i-4.5)*1.38,d=canopy+.064
    const stroke=(l:number,y:number,r:number,h:number)=>{
      const k=.049/Math.hypot(r-l,h-y),u=(h-y)*k,v=(l-r)*k
      const p=(s:number,t:number)=>a.pt(x+s,4.16+t,d)
      a.b.quad(p(l+u,y+v),p(r+u,h+v),p(r-u,h-v),p(l-u,y-v),ink)
    }
    if(ch==='О'||ch==='С'){
      const gap=ch==='С'?Math.PI/4:0
      a.arc(x,4.16,d,.298,.098,ink,.338,gap,2*Math.PI-gap,(gap?6:8)*(near?2:1))
      continue
    }
    if(ch!=='Л')stroke(-.34,-.42,-.34,.42)
    if(ch==='К'){
      stroke(-.34,-.09,.34,.39)
      stroke(-.08,.1,.36,-.4)
    }else if(ch==='М'){
      stroke(-.34,.4,0,-.12)
      stroke(0,-.12,.34,.4)
      stroke(.34,.42,.34,-.42)
    }else if(ch==='Л'){
      stroke(-.36,-.4,-.14,.38)
      stroke(-.18,.37,.34,.37)
      stroke(.31,.41,.31,-.42)
    }else if(ch==='Е'){
      for(const y of [-.37,0,.37])stroke(-.34,y,y?.34:.24,y)
    }else{
      stroke(.29,.42,.29,-.37)
      stroke(-.34,-.37,.42,-.37)
      stroke(.37,-.37,.37,-.54)
    }
  }
}

// Высокий глухой зал. На длинной стене со стороны сквера насчитывается
// около тридцати узких пролётов. Над фойе рёбра обрываются на его кровле.
function ribs(a:Elevation,w:number,h:number,side:number,near:boolean){
  const n=side?30:24,step=w/n,base=side?.4:crown
  a.panel(0,base,.012,w,h-base,0xaaa69a,BARE,n,3,0,0,concrete)
  for(let i=1;i<n;i++){
    const x=i*step-w/2
    const y=side&&w/2+x*side>wing-setback?.4:crown
    if(near){
      a.panel(x,y,.024,.22,h-y,0x827f74)
      a.box(x,y,.094,.108,h-y,.196,0x65645f)
    }else a.panel(x,y,.09,.16,h-y,0x726f68)
  }
}

function entrance(a:Elevation,w:number,plates?:Address[]){
  const bay=w/2-1.03-5.8
  for(const s of [-1,1])a.panel(s*(5.8+bay/2),.4,.029,bay,soffit-.4,glass,VACANT,5,1)
  a.panel(0,2.65,.029,10.75,soffit-2.65,glass,VACANT,10,1)
  a.box(0,.24,.067,10.75,2.41,.112,frame)
  a.box(0,-.46,.65,12.6,.7,1.56,stone,0xb6aea2)
  title(a,!!plates)
  if(!plates){
    a.panel(0,.42,.14,10.66,2.13,0x385158,VACANT,10,1)
    return
  }
  for(let i=0;i<2;i++)a.box(0,-.49,1.61+i*.36,12.6,.58-i*.15,.36,stone,0xb6aea2)
  a.panel(0,2.64,.14,w-1.6,.083,aluminium)
  for(let j=-2;j<=2;j++){
    const x=j*2.15
    for(const s of [-1,1]){
      const u=x+s*.519
      a.panel(u,.31,.14,1.006,2.26,aluminium)
      a.panel(u,.49,.155,.893,2.01,0x385158,VACANT)
      a.panel(u,1.19,.171,.926,.075,aluminium)
      a.box(x+s*.128,1.06,.2,.043,.48,.089,0xd4cbbc)
    }
  }
  for(const s of [-1,1]){
    a.box(s*(w/2-.48),-.46,.14,1.1,4.03,.41,0xa99f8d)
    a.box(s*5.61,.24,.22,.46,soffit-.24,.54,0xc0b8a7)
    for(let i=1;i<=4;i++)a.panel(s*(5.8+i*bay/5),.4,.069,.061,3.14,aluminium)
  }
  const number=w/2-3.1
  a.box(number,2.76,.083,3.14,.52,.11,frame)
  a.tag(plates,number,2.79,.16,'Дмитровское ш.|49',3.04,.46)
}

function flank(a:Elevation,s:number,plates?:Address[]){
  const x=-s*4.9
  a.panel(x,.55,.031,11.4,soffit-.55,glass,VACANT,8,1)
  a.panel(s*5.8,.51,.025,9.7,3.03,0xc4bcaa,BARE,7,2)
  if(!plates)return
  a.panel(x,2.65,.079,11.4,.08,aluminium)
  for(let i=-4;i<=4;i++)a.box(x+1.425*i,.51,.055,.092,3.03,.141,aluminium)
  // Пустые афишные рамы. Репертуар и оформление 2009 года неизвестны.
  for(let i=-1;i<=1;i++){
    const u=s*5.8+i*2.36
    a.box(u,.91,.09,1.68,1.99,.18,frame)
    a.panel(u,1,.195,1.5,1.81,0xa19c8d,GRAIN)
    a.panel(u,2.65,.21,1.5,.045,0xd1caba)
  }
  if(s<0)a.sign(plates,0,3.69,1.26,16.9,.94,'КИНОТЕАТР   КОМСОМОЛЕЦ','#75483c','#eadfc7')
}

/** Дмитровское шоссе, 49. Ось торца направлена к парковке и шоссе.
 * Фойе огибает зал с трёх сторон. Пропорции подогнаны под контур 2009 г.
 * Тон облицовки после ремонта 2002 г. на архивном снимке не установить. */
export function komsomolets(b:Batch,f:Feature,plates?:Address[]){
  eachWall(b,f.p,(a,w)=>{
    if(a.turn<1||a.turn>2)return
    const depth=2*Math.hypot(a.x-f.x,a.z-f.z),h=f.height
    const mid=-(depth+setback)/2,len=depth-setback
    a.box(0,-.51,-depth/2,w+.18,.91,depth+.18,stone)
    a.box(0,.4,mid,w,h-.56,len,concrete)
    a.ledge(0,h-.16,mid,w+.42,.16,len+.42,roof)
    ribs(a.at(0,-setback),w,h-.16,0,!!plates)
    const back=a.at(0,-depth,Math.PI)
    back.panel(0,.4,.015,w,h-.56,0xa49d90,BARE,12,4,0,0,concrete)
    // Низкий пояс с выносом над дверями, общая плита и подшивка козырька.
    const span=w+3.4,centre=(canopy-wing)/2
    a.box(0,-.48,-wing/2,w+1,soffit+.48,wing,stone)
    a.ledge(0,soffit,centre,span,crown-soffit,wing+canopy,fascia)
    a.ledge(0,crown-.12,centre,span+.11,.15,wing+canopy+.11,aluminium)
    a.box(0,crown+.05,centre,span-.32,0,wing+canopy-.32,roof)
    a.panel(0,soffit+.06,canopy+.02,span,1.04,0x965f4e,METAL,2,1)
    a.panel(0,soffit,canopy+.025,span,.06,frame)
    entrance(a,w+1,plates)
    for(const s of [-1,1]){
      const angle=s*Math.PI/2
      ribs(a.at(s*w/2,mid,angle),len,h-.16,s,!!plates)
      flank(a.at(s*(w/2+.5),-wing/2,angle),s,plates)
      if(!plates)continue
      const edge=a.at(s*span/2,centre,angle)
      edge.panel(0,soffit+.06,.02,wing+canopy,1.04,0x965f4e,METAL,2,1)
      edge.panel(0,soffit,.025,wing+canopy,.06,frame)
      const u=s*w*.29
      back.panel(u,.4,.04,2.34,2.43,frame)
      for(const j of [-1,1])back.panel(u+j*.54,.42,.068,1.04,2.29,0x58605b)
      back.box(u,-.28,.34,2.54,.66,.72,stone,0xb5ab9b)
      back.box(u,-.28,.87,2.54,.47,.35,stone,0xb5ab9b)
      back.ledge(u,2.83,.43,2.64,.13,1.08,stone)
      back.panel(u,7.56,.04,2.05,.81,frame)
      for(let j=0;j<6;j++)back.panel(u,7.6+j*.126,.07,2.05,.056,aluminium)
    }
  })
}
