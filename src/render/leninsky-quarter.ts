import {RESIDENTIAL} from '../world/houses.ts'
import {ground} from '../world/relief.ts'
import {HOUSE,PITCH,type Feature} from '../world/tiles.ts'
import {ulyanova510} from './ulyanova-510.ts'
import {doorwayOffsets,eachWall,type Elevation} from './architecture.ts'
import {BARE,GRAIN,LOGGIA,METAL,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import type {houseCourt,PlayPlan} from './cheremushki-courts.ts'
import {oldBalcony,porch,services} from './housing-details.ts'
import type {Address} from './plates.ts'

// Вавилова, чётная сторона после №12. В -2_2 дома 16 и 20 из archive,
// 14 к1 и 18 из housing. Архивные двойники двух последних сдвинуты.
const homes=[
  {no:'14 к1',way:32565699,x:-2296.55,z:5038.15,doors:[86,256,426],
    p:[-2285.2,5014.4,-2295.3,5064.5,-2307.9,5062,-2297.8,5011.8],
    face:0xe2d6be,trim:0x916957,roof:0x727d7b,bed:6.4,depth:5.1},
  {no:'16',way:32565702,x:-2340.95,z:5086.7,doors:[104,274,444],
    p:[-2329.6,5062.9,-2339.7,5113,-2352.3,5110.5,-2342.2,5060.4],
    face:0xd9ddd1,trim:0x587574,roof:0x7d7168,bed:7.6,depth:6.2},
  {no:'18',way:32565703,x:-2385.7,z:5126.8,doors:[86,256,427],
    p:[-2374.3,5103,-2384.4,5153.1,-2397.1,5150.6,-2387,5100.5],
    face:0xe4d9c1,trim:0x886354,roof:0x747c79,bed:7,depth:5.6},
  {no:'20',way:32565705,x:-2431.2,z:5175.5,doors:[143,286,436],
    p:[-2419.8,5151.7,-2429.9,5201.8,-2442.6,5199.3,-2432.5,5149.2],
    face:0xd8d9cb,trim:0x5d7270,roof:0x87726a,bed:5.2,depth:4.3}
] as const

function matches(f:Feature,p:readonly number[]){
  return f.p.length===p.length&&p.every((v,i)=>Math.abs(f.p[i]-v)<.05)
}

function home(f:Feature){
  const h=f.house,d=f.entrances
  if(h?.street!=='улица Вавилова'||f.kind!==HOUSE||!(h.flags&RESIDENTIAL)||
     h.design!=='1-510-3/М'||h.year!==1960||h.levels!==5||h.roof!==3||Math.abs(f.height-16.2)>.05||
     f.arcade||f.volumes||f.holes||f.estimatedDoors||d?.length!==6)return
  const site=homes.find(o=>o.no===h.no)
  if(site&&f.seed===(site.way&65535)&&Math.hypot(f.x-site.x,f.z-site.z)<.1&&matches(f,site.p)&&
     site.doors.every((v,i)=>d[2*i]===3&&d[2*i+1]===v))return site
}

// Стена 3 записана от южного торца к северному. Ось eachWall идёт обратно.
function entries(f:Feature){
  const p=f.p,w=Math.hypot(p[6]-p[4],p[7]-p[5]),d=f.entrances!
  return [w/2-d[5]*.1,w/2-d[3]*.1,w/2-d[1]*.1]
}

// У №20 ближайшая кромка проезда всего в пяти метрах от стены.
// Лавки и полосы к проездам остаются в штатной landing.
export function leninskyGarden(f:Feature):ReturnType<typeof houseCourt>{
  const block=ulyanova510(f)
  if(block)return {x:f.x,z:f.z,seed:f.seed,beds:block.beds}
  const site=home(f)
  if(!site)return
  const [a,b,c]=entries(f),{bed,depth}=site
  return {x:f.x,z:f.z,seed:f.seed,beds:[[3,(a+b)/2,bed,depth],[3,(b+c)/2,bed,depth]]}
}

// У №16 треугольная площадка. В узком конце только скамья и урна.
export function leninskyPlay(f:Feature):PlayPlan|undefined{
  if(f.kind!==PITCH||f.style!==1||f.seed!==30889||Math.hypot(f.x+2373.75,f.z-5058.65)>.1||
     !matches(f,[-2364.8,5043.8,-2374.4,5073.5,-2382.7,5062.2]))return
  return {swing:[-2.35,-.35],single:true,houses:[[6.4,1.2,-Math.PI/2]],
    seats:[[-7.6,-1.8],[3.6,4]],bin:[-9.7,-2]}
}

function balconies(a:Elevation,x:number,step:number,key:number,near:boolean,base:number){
  if(!near){
    a.panel(x,base+step,.08,2.52,4*step,0xaaa99f,LOGGIA,1,4,key%83,1,0xd7d8ce)
    return
  }
  for(let k=1;k<5;k++)oldBalcony(a,x,base+k*step,2.52,step,key+13*k,k===4,k<4)
}

// Цоколь выше самой верхней точки грунта на углу №16. Только крыльца
// повторяют уклон, ряды окон и конёк остаются на одной отметке.
export function leninskyQuarter(b:Batch,f:Feature,plates?:Address[]){
  const block=ulyanova510(f),site=block??home(f)
  if(!site)return false
  const {face,trim,roof}=site,shade=tint(face,.74),base=block?.base??1.28
  const p=block?block.corners.flatMap(k=>[f.p[2*k],f.p[2*k+1]]):f.p
  const count=f.entrances!.length/2,hip=block?.shape===2
  const eaves=f.height-1.42,h=eaves-.2-base,step=h/5
  const ridge=(i:number,j:number):P3=>[(p[i]+p[j])/2,f.height,(p[i+1]+p[j+1])/2]
  const north=ridge(0,6),south=ridge(2,4)
  if(hip){
    // Конёк укорачивается с обоих торцов, кромки скатов остаются общими.
    const dx=(south[0]-north[0])*.109,dz=(south[2]-north[2])*.109
    north[0]+=dx;north[2]+=dz;south[0]-=dx;south[2]-=dz
  }
  // Верх штатного фундамента на −0,075 м. На спуске виден сам стык.
  b.walls(f.p,-.075,base+.075,tint(trim,.68),GRAIN,4,.4,trim)
  b.walls(p,eaves-.2,.2,0xece7da)
  eachWall(b,p,(a,w,i)=>{
    // До 9 см между прямым фасадом и узлами подъездов. Отлив закрывает шов.
    if(block){
      if(plates)a.ledge(0,base-.11,0,w,.11,.26,tint(trim,.85))
      else b.quad(a.pt(-w/2,base,.13),a.pt(w/2,base,.13),a.pt(w/2,base,-.13),a.pt(-w/2,base,-.13),trim)
    }
    const key=(f.seed+i*31)%113
    if(i===0||i===4){
      // Парные балконы I-510 и глухой простенок между ними.
      a.panel(0,base,0,w,h,shade,BARE,4,5,0,0,face)
      if(hip)b.triangle(a.pt(-w/2,eaves,0),a.pt(w/2,eaves,0),i===0?north:south,roof,METAL,w/6,1)
      else b.triangle(a.pt(-w/2,eaves,0),a.pt(w/2,eaves,0),a.pt(0,f.height,0),face)
      // У внутреннего угла 9/11 корпуса соприкасаются.
      if(i===block?.closed)return
      for(const s of [-1,1]){
        const x=s*w*.25
        a.panel(x,base,.024,3.04,h,shade,WINDOWS,1,5,key+5+s,1,face)
        balconies(a,x,step,key+17+s,!!plates,base)
        if(plates&&!hip)a.beam(0,f.height,.065,s*w/2,eaves,.065,.115,roof)
      }
      if(!plates)return
      if(i===(block?.tag??4))a.tag(plates,0,3.61,.12,f.house!.street+'|'+site.no,block?3.62:3.15,.52)
      if(hip){a.ledge(0,eaves-.16,.12,w+.19,.15,.43,roof);return}
      a.panel(0,eaves+.31,.034,.93,.43,0x4e5050)
      for(let k=0;k<3;k++)a.panel(0,eaves+.36+k*.13,.057,.96,.04,0xb7b6ac)
      return
    }
    const yard=i===6
    b.quad(a.pt(-w/2,eaves,0),a.pt(w/2,eaves,0),yard?south:north,yard?north:south,roof,METAL,w/6,1)
    const doors=!yard?[]:block?doorwayOffsets(b,f)(a,w).sort((u,v)=>u-v):entries(f)
    if(yard){
      // На №20 расстояния между подъездами 14,3 и 15 м. Нарезаем
      // простенки между лестницами, чтобы окно не попало за козырёк.
      let left=-w/2
      const windows=(right:number)=>{
        const span=right-left
        a.panel((left+right)/2,base,0,span,h,shade,WINDOWS,Math.round(span/3.2),5,key,1,face)
      }
      for(const [k,x] of doors.entries()){
        windows(x-1.55)
        left=x+1.55
        a.panel(x,base,0,3.1,h,shade,BARE,1,5,0,0,face)
        a.panel(x,base+step-.32,.032,2.24,4*step,trim,WINDOWS,1,4,key+k,1,face)
        if(!plates)continue
        const [u,,v]=a.pt(x,0,.7)
        porch(a,x,ground(u,v)-b.level!,2.52,f.seed+k)
        a.box(x+2,eaves+.72,-4.8,.93,1.27,.68,0xac846c)
        a.box(x+2,eaves+1.99,-4.8,1.11,.12,.87,roof)
      }
      windows(w/2)
    }else{
      a.panel(0,base,0,w,h,shade,WINDOWS,count*6,5,key,1,face)
      for(let k=0;k<2*count;k++)balconies(a,w*((k+.5)/(2*count)-.5),step,key+k*17,!!plates,base)
    }
    if(!plates)return
    a.ledge(0,eaves-.16,.12,w+.19,.15,.43,roof)
    services(a,w,eaves,count*(yard?5:6),step,key,doors,yard,trim)
  })
  return true
}
