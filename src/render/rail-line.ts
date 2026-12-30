import {randomSequence} from '../math.ts'
import {railSections,type RailSection} from '../world/rail-line.ts'
import {nearYard} from '../world/railways.ts'
import {roadClass,type Roads} from '../world/roads.ts'
import type {CityData,Feature} from '../world/tiles.ts'
import {GRAIN,tint,type Batch,type P3} from './batch.ts'
import {clearOfRoads,sidewalk,type Decor} from './streets.ts'

const stone=0x91857a,toe=0x736d5b,oily=0x786c60,wood=0x68594d,rust=0x59443a,steel=0xd3cfc3
/** Половина ширины балласта, подошва откоса и концы шпал. */
const crest=1.75,foot=2.63,sleeper=1.35
const gauge=.76

/** Железная дорога в одну колею. Вблизи у рельса есть шейка и высота,
 * шпалы лежат в щебне. На переездах всё сходится к уровню мостовой. */
export function railLine(b:Batch,f:Feature,g:Roads,world:CityData,decor?:Decor){
  const line=railSections(f,world,!!decor)
  b.level=null
  if(decor)verge(f,g,world,decor)
  // У переезда, у стыка с мостом и под моделью вокзальных путей
  // рельс опускается до отметки земли.
  const lift=(x:number,z:number)=>{
    const road=g.nearest({x,z},32,i=>!g.raised(i)&&!g.below(i))
    const clear=road?road.distance-g.width[road.id]/2-sidewalk(roadClass(g.attr[road.id])):9
    if(clear<=1||world.onPath(x,z,1.5,true)||nearYard(x,z,4))return 0
    return Math.min(1,(clear-1)/4)
  }
  // Пути на стрелке перекрываются, малый сдвиг убирает мерцание щебня.
  const layer=f.seed%5*.0016
  let along=0,phase=0
  for(let n=1;n<line.length;n++){
    const s=line[n-1],e=line[n],len=Math.hypot(e.x-s.x,e.z-s.z)
    if(len<.02)continue
    const at=(t:number,d:number,y:number):P3=>[s.x+(e.x-s.x)*t+d*(s.nx+(e.nx-s.nx)*t),y,s.z+(e.z-s.z)*t+d*(s.nz+(e.nz-s.nz)*t)]
    const strip=(t0:number,t1:number,l:number,r:number,y:[number,number,number,number],c:number)=>
      b.quad(at(t0,l,y[0]),at(t0,r,y[1]),at(t1,r,y[2]),at(t1,l,y[3]),c,GRAIN,(r-l)/4,(t1-t0)*len/4,l/4,(along+t0*len)/4)
    if(!decor){
      strip(0,1,-foot,foot,[-.054,-.054,-.054,-.054],toe)
      strip(0,1,-1.9,1.9,[-.039,-.039,-.039,-.039],stone)
      for(const d of [-gauge,gauge])strip(0,1,d-.13,d+.13,[.01,.01,.01,.01],0x423e37)
      along+=len
      continue
    }
    const rise=(t:number)=>{const [x,,z]=at(t,0,0);return lift(x,z)}
    // Возле переезда шаг втрое мельче, чтобы рельсы не заходили на тротуар.
    const marks:[t:number,k:number][]=[],blocks=Math.ceil(len/8)
    for(let j=0;j<blocks;j++){
      const near=[0,.5,1].some(t=>rise((j+t)/blocks)<1),parts=near?3:1
      for(let m=0;m<parts;m++){const t=(j+m/parts)/blocks;marks.push([t,rise(t)])}
    }
    marks.push([1,rise(1)])
    if(s.flush)marks[0][1]=0
    if(e.flush)marks[marks.length-1][1]=0
    for(let j=1;j<marks.length;j++){
      const [t0,p]=marks[j-1],[t1,q]=marks[j]
      const top=(k:number)=>-.039+k*.069+layer,bed=(k:number)=>.004+k*.062,head=(k:number)=>.021+k*.179
      strip(t0,t1,-foot,-crest,[-.054,top(p),top(q),-.054],toe)
      strip(t0,t1,crest,foot,[top(p),-.054,-.054,top(q)],toe)
      strip(t0,t1,-crest,-.98,[top(p),top(p),top(q),top(q)],stone)
      strip(t0,t1,-.98,.98,[top(p),top(p),top(q),top(q)],oily)
      strip(t0,t1,.98,crest,[top(p),top(p),top(q),top(q)],stone)
      for(const d of [-gauge,gauge]){
        strip(t0,t1,d-.075,d+.075,[bed(p),bed(p),bed(q),bed(q)],rust)
        strip(t0,t1,d-.037,d+.037,[head(p),head(p),head(q),head(q)],steel)
        for(const w of [-.037,.037]){
          const [a,c,k,m]=w<0?[t0,t1,p,q]:[t1,t0,q,p]
          b.quad(at(a,d+w,head(k)),at(c,d+w,head(m)),at(c,d+w,bed(m)),at(a,d+w,bed(k)),rust)
        }
      }
    }
    phase=ties(b,at,s,len,phase,t=>{
      const j=Math.max(1,marks.findIndex(m=>m[0]>=t)),[a,p]=marks[j-1],[c,q]=marks[j]
      return p+(q-p)*(t-a)/(c-a)
    },f.seed)
    along+=len
  }
}

const pitch=.62
/** Шпалы идут с одним шагом через все изломы. Возвращает остаток шага. */
function ties(b:Batch,at:(t:number,d:number,y:number)=>P3,s:RailSection,len:number,phase:number,lift:(t:number)=>number,seed:number){
  let d=phase
  for(;d<len;d+=pitch){
    const t=d/len,k=lift(t)
    // На переезде шпалы под настилом, на остряках общие с главным путём.
    if(k<.15||s.shared)continue
    const y=.004+k*.06,low=y-.09,w=.125/len
    const mix=Math.abs(Math.sin(d*12.9+s.x*7.1+s.z*3.7+seed))
    const c=tint(wood,.82+mix*.34),edge=tint(wood,.6)
    const l=-sleeper+(mix-.5)*.06,r=sleeper+(mix-.5)*.06
    b.quad(at(t-w,l,y),at(t-w,r,y),at(t+w,r,y),at(t+w,l,y),c)
    b.quad(at(t-w,r,y),at(t-w,l,y),at(t-w,l,low),at(t-w,r,low),edge)
    b.quad(at(t+w,l,y),at(t+w,r,y),at(t+w,r,low),at(t+w,l,low),edge)
  }
  return d-len
}

/** На откосах оставляем кусты, у верхнего края — редкие деревья. */
function verge(f:Feature,g:Roads,world:CityData,decor:Decor){
  const p=f.p
  for(let i=2;i<p.length;i+=2){
    const x=p[i-2],z=p[i-1],len=Math.hypot(p[i]-x,p[i+1]-z)
    if(len<.08)continue
    const u=(p[i]-x)/len,v=(p[i+1]-z)/len
    const rnd=randomSequence(Math.round(x*31+z*13)+f.seed)
    for(const side of [-1,1])for(let t=rnd()*6;t<len;t+=4+rnd()*7){
      const tall=rnd()>.68,d=((tall?14:7.8)+rnd()*6)*side
      const px=x+u*t-v*d,pz=z+v*t+u*d
      if(world.onTrack(px,pz,tall?9:4)||world.blocked(px,pz,2)||!clearOfRoads(g,px,pz,tall?3:1.55))continue
      const r=tall?2.36+rnd()*1.34:.86+rnd()*.81
      decor.plants.push({x:px,z:pz,r,seed:Math.round(t*41+x*9),type:tall?1:8})
      if(!tall)decor.plants.push({x:px+u*r,z:pz+v*r,r:r*.73,seed:Math.round(t*73-z),type:8})
    }
  }
}
