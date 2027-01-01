import {babushkinaCourt} from './babushkina.ts'
import {dubrovkaThreeYard} from './dubrovka-three.ts'
import {kedrovaCourt} from './kedrova-court.ts'
import {schoolLaneHome,schoolLaneYard} from './school-lane-yards.ts'
import {novoYard} from './cheryomushki-south-03.ts'
import {gagarinGarden,gagarinLanding,gagarinPlay} from './gagarin-yard.ts'
import {leninskyGarden,leninskyPlay} from './leninsky-quarter.ts'
import {palaceDrive} from './sevastopolets.ts'
import {rinkGarden,rinkPlay} from './rink-gardens.ts'
import {profQuarterGarden} from './prof-quarter.ts'
import {southPlay} from './cheryomushki-south.ts'
import {frontGarden,houseCourt,playhouse,playPlan,sandShade,type PlayPlan} from './cheremushki-courts.ts'
import {laneRepair} from './driveways.ts'
import {approach} from './storefronts.ts'
import {parkingKey} from '../net/protocol.ts'
import {CURRENT,RESIDENTIAL,STUDY} from '../world/houses.ts'
import {PATH,LOT,PITCH,laneWidth,yardAsphalt} from '../world/tiles.ts'
import {along,area,clamp,inside,randomSequence} from '../math.ts'
import {ground} from '../world/relief.ts'
import {TUNNEL,BRIDGE,type Roads} from '../world/roads.ts'
import type {Feature,CityData} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {ASPHALT,GRAIN,SLABS,type Batch,type P3} from './batch.ts'
import {projected} from './surface.ts'
import {clearOfRoads,type Decor,paints} from './streets.ts'
import {isLoopHouse} from '../world/cheryomushki-loop.ts'

// Сшиваем полосы на общем поперечнике поворота. Беговая дорожка
// огибает стадион и не закрашивает внутреннее поле.
function runningTrack(b:Batch,p:Float32Array,asphalt:boolean,near:boolean){
  const closed=p[0]===p[p.length-2]&&p[1]===p[p.length-1],n=p.length-(closed?2:0)
  const normal=(i:number,j:number)=>{
    const x=p[j]-p[i],z=p[j+1]-p[i+1],w=Math.hypot(x,z)||1
    return [-z/w,x/w]
  }
  const station=(i:number)=>{
    const l=closed?(i+n-2)%n:Math.max(0,i-2),r=closed?(i+2)%n:Math.min(n-2,i+2)
    const [x,z]=normal(l,i),[u,v]=normal(i,r),k=1/Math.max(.7,1+x*u+z*v)
    return (side:number,y:number):P3=>[p[i]+side*(x+u)*k,y,p[i+1]+side*(z+v)*k]
  }
  let a=station(0)
  for(let i=2;i<p.length;i+=2){
    const c=station(i%n)
    projected(b,a(-1.65,-.018),a(1.65,-.018),c(1.65,-.018),c(-1.65,-.018),
      asphalt?0xa9a59e:0xa14d3a,asphalt?ASPHALT:GRAIN,5)
    if(near)for(const d of [-1.6,-.54,.54,1.6]){
      projected(b,a(d-.035,-.011),a(d+.035,-.011),c(d+.035,-.011),c(d-.035,-.011),0xf0dfc3,GRAIN,4)
    }
    a=c
  }
}

/** Дворовой асфальт чуть ниже основной улицы. Связность и датировку
 * уличного графа сохраняем. Ось проезда служит для визуализации и сцепления. */
export function courtyardLane(b:Batch,f:Feature,d?:Decor){
  if(f.style===5||f.style===6)return runningTrack(b,f.p,f.style===6,!!d)
  const driveway=f.style===2,trail=f.style===3,p=f.p
  if(d&&driveway&&f.seed===9440&&Math.abs(p[0]+2465)<2&&Math.abs(p[1]-7937)<2)palaceDrive(b,p,d)
  const w=driveway?laneWidth(f):trail?1.32:1.88
  const y=driveway?yardAsphalt:trail?-.047:-.023
  // Шверника до трамвая, OSM 105711417 на 31.12.2012. Асфальт
  // только на пяти частях этой дорожки, ширина и доступ пешеходные.
  const asphalt=driveway||f.style===4&&f.seed===1849&&f.minX>=-1958&&f.maxX<=-1504&&f.minZ>=6540&&f.maxZ<=6812
  const tile=asphalt?ASPHALT:trail?GRAIN:SLABS
  const colour=asphalt?0xf9f3ea:trail?0xa78a60:0xc9c1ad
  for(let i=2;i<p.length;i+=2){
    const x=p[i-2],z=p[i-1],u=p[i],v=p[i+1]
    const len=Math.hypot(u-x,v-z)
    if(len<.08)continue
    if(d&&driveway){
      b.strip(x,z,u,v,-.009,-.009,w+(w<4?.2:.38),0x8c867c,GRAIN,w/4,len/4)
      laneRepair(b,f.seed+i,x,z,u,v,y,w)
    }
    b.strip(x,z,u,v,y,y,w,colour,tile,w/11,len/11)
    if(!d)continue
    if(i===2)b.disk(x,y-.004,z,w*.5,colour,tile,11,7)
    b.disk(u,y-.004,v,w*.5,colour,tile,11,7)
    if(!driveway&&len>21&&(f.seed+i)%12===0){
      d.walks.push({a:{x,z},b:{x:u,z:v},style:1+f.seed%7,phase:f.seed%13/13})
    }
  }
}

function axis(f:Feature){
  const p=f.p
  let longest=0,turn=0
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const dx=p[i]-p[j],dz=p[i+1]-p[j+1]
    const len=dx*dx+dz*dz
    if(len>longest){longest=len;turn=Math.atan2(-dz,dx)}
  }
  return turn
}

const commonPlay:PlayPlan={slide:[0,0],swing:[0,4.2],box:[-4.3,-1.5],seats:[[-4,-5],[0,-5],[4,-5]]}

/** Посев только внутри границ участка, за вычетом улиц и домов.
 * Местоположение площадки взято из плана, инвентарь — типовой. */
export function playground(b:Batch,d:Decor,g:Roads,world:CityData,f:Feature){
  const {x,z,p,seed}=f
  const turn=axis(f)
  b.plane(p,-.046,seed%2?0xc2a276:0xdaae73,GRAIN,8)
  const a=new Elevation(b,x,z,turn)
  const usable=(u:number,v:number,r:number)=>{
    const [cx,,cz]=a.pt(u,0,v)
    for(const k of [-r,r])for(const m of [-r,r])if(!inside(cx+k,cz+m,p))return
    if(world.blocked(cx,cz,r)||world.onPath(cx,cz,r)||!clearOfRoads(g,cx,cz,r))return
    b.level=ground(cx,cz)
    return new Elevation(b,cx,cz,turn)
  }
  const iron=0x30737d,yellow=0xf5bd3c,red=0xc25137,slate=0x4c4946
  const local=rinkPlay(f)??gagarinPlay(f)??leninskyPlay(f)??southPlay(f)??playPlan(f),plan=local??commonPlay
  const slide=plan.slide&&usable(...plan.slide,2.4)
  if(slide){
    for(const side of [-.56,.56]){
      for(const u of [-1.6,-.78])slide.beam(u,-.28,side,u,2.21,side,.094,iron)
      slide.beam(-1.6,2.19,side,-.78,2.19,side,.109,yellow)
      slide.beam(-.79,1.56,side,1.7,.26,side,.135,red)
      slide.beam(-2.41,0,side,-1.59,1.4,side,.102,iron)
    }
    for(let n=0;n<6;n++)slide.box(-2.35+n*.14,.16+n*.199,0,.19,.09,1,n%2?yellow:red)
    slide.box(-1.2,1.22,0,.9,.13,1.21,yellow)
    b.quad(slide.pt(-.81,1.35,.53),slide.pt(1.7,.13,.53),slide.pt(1.7,.13,-.53),slide.pt(-.81,1.35,-.53),0xadb4b5)
    if(local){
      const {x,z}=slide.at(-.35,0)
      d.obstacles.push({x,z,w:4.25,d:1.26,heading:-turn})
    }
  }
  const swing=plan.swing&&usable(...plan.swing,plan.single?1.17:2)
  if(swing){
    const half=plan.single?1:1.8
    for(const side of [-half,half])for(const k of [-1,1]){
      swing.beam(side,-.21,k*1.08,side,2.48,0,.102,iron)
    }
    swing.beam(-half-.11,2.43,0,half+.11,2.43,0,.135,yellow)
    for(const u of plan.single?[0]:[-.81,.81]){
      for(const i of [-.32,.32])swing.beam(u+i,.52,.064,u+i,2.37,0,.034,slate)
      swing.box(u,.46,.064,.75,.104,.42,red)
    }
    if(local)d.obstacles.push({x:swing.x,z:swing.z,w:half*2+.12,d:2.26,heading:-turn})
  }
  const box=plan.box&&usable(...plan.box,1.41)
  if(box){
    box.box(0,-.17,0,2.4,.32,2.4,0xe1c48b)
    for(const i of [-1,1]){
      box.box(i*1.21,-.064,0,.21,.33,2.55,iron)
      box.box(0,-.064,i*1.22,2.55,.33,.23,red)
    }
    if(plan.shade)sandShade(box)
    if(local)d.obstacles.push({x:box.x,z:box.z,w:2.63,d:2.67,heading:-turn})
  }
  if(plan.houses)for(const [i,[u,v,angle]] of plan.houses.entries()){
    const spot=usable(u,v,1.53)
    if(spot)playhouse(spot.at(0,0,angle),d,i>0)
  }
  for(const [u,v] of plan.seats){
    const seat=usable(u,v,1.05)
    if(!seat)continue
    d.props.push({x:seat.x,z:seat.z,y:0,heading:v>0?Math.PI-turn:-turn,kind:'bench'})
  }
  if(plan.bin){
    const bin=usable(...plan.bin,.45)
    if(bin)d.props.push({x:bin.x,z:bin.z,y:0,heading:-turn,kind:'bin'})
  }
  b.level=null
}

export function carPark(b:Batch,d:Decor,g:Roads,world:CityData,f:Feature){
  b.plane(f.p,-.043,0xe1d6cb,ASPHALT,11)
  const turn=axis(f),rnd=randomSequence(f.seed)
  let min=Infinity,max=-Infinity,back=Infinity,front=-Infinity
  const cs=Math.cos(turn),sn=Math.sin(turn)
  for(let k=0;k<f.p.length;k+=2){
    const x=f.p[k]-f.x,z=f.p[k+1]-f.z
    const u=x*cs-z*sn,v=x*sn+z*cs
    min=Math.min(min,u)
    max=Math.max(max,u)
    back=Math.min(back,v)
    front=Math.max(front,v)
  }
  if(front-back<4.2||max-min<4.8)return
  const a=new Elevation(b,f.x,f.z,turn)
  const count=clamp(Math.floor((max-min)/2.62),2,42)
  const w=(max-min)/count
  const types=['classic','hatch','sedan','suv','van','sedan','compact','classic','trail','wagon','hatch','bike','compact','sedan','wagon','suv'] as const
  // Два ряда у противоположных сторон и свободный проезд между ними.
  // На больших стоянках добавляем пары через каждые 16 м.
  const depth=front-back
  const bands=[back+2.42]
  if(depth>15.6)bands.push(front-2.42)
  for(let mid=16;mid<=depth-15.6;mid+=16)bands.push(back+mid-2.54,back+mid+2.54)
  const limit=d.cars.length+Math.min(25,Math.ceil(depth+4))
  for(const base of bands)for(let j=0;j<count;j++){
    const u=min+w*(j+.5)
    const [x,,z]=a.pt(u,0,base)
    if(!inside(x,z,f.p)||!inside(x+sn*1.96,z+cs*1.96,f.p)||!inside(x-sn*1.96,z-cs*1.96,f.p))continue
    if(world.onTrack(x,z,2.2)||!clearOfRoads(g,x,z,2.51))continue
    let blocked=false
    for(const s of [-1.4,0,1.4]){
      const ax=x+sn*s,az=z+cs*s
      if(world.onPath(ax,az,1.06)||world.blocked(ax,az,1.17)){blocked=true;break}
    }
    if(blocked)continue
    const [p,,q]=a.pt(u-w*.5,0,base-2.37),[r,,s]=a.pt(u-w*.5,0,base+2.42)
    if(w<4.1&&!approach(p,q)&&!approach(r,s))b.strip(p,q,r,s,-.032,-.032,.081,0xcac8b5,GRAIN,1,1)
    if(rnd()>(bands.length===1?.49:.42)||d.cars.length>=limit)continue
    const color=paints[Math.floor(rnd()*paints.length)]
    const heading=-turn+(rnd()<.41?0:Math.PI)+(rnd()-.5)*.11
    d.cars.push({x,z,y:.043,kind:types[Math.floor(rnd()*types.length)],color,heading,key:parkingKey(x,z)})
  }
}

/** Проход от реальной точки подъезда к ближайшей дорожке в его полуплоскости.
 * Не проводим связь через соседний корпус. Если на карте нет подходящей
 * дорожки, перед подъездом остаётся только отмостка с площадкой. */
function landing(a:Elevation,u:number,id:number,d:Decor,g:Roads,world:CityData,mapped:boolean,seat=id%3===2?0:1.26){
  const [x,,z]=a.pt(u,0,1.31)
  if(world.blocked(x,z,.38)||!clearOfRoads(g,x,z,.27))return
  const [sx,,sz]=a.pt(u-2.95,0,seat||1.26)
  if(!world.blocked(sx,sz,.54)&&clearOfRoads(g,sx,sz,1.37)&&!world.onPath(sx,sz,.95,true)){
    if(seat)d.props.push({x:sx,z:sz,y:0,heading:-a.turn,kind:'bench'})
    const [x,,z]=a.pt(u+1.88,0,1.17)
    if(!world.blocked(x,z,.43)&&!world.onPath(x,z,.35)&&clearOfRoads(g,x,z,.49))
      d.props.push({x,z,y:0,heading:-a.turn,kind:'bin'})
  }
  if(mapped)return
  const side=Math.sin(a.turn),front=Math.cos(a.turn)
  let distance=31,bx=x,bz=z
  const offer=(cx:number,cz:number)=>{
    const dx=cx-x,dz=cz-z
    const l=Math.hypot(dx,dz)
    if(l>=distance||dx*side+dz*front<.26*l)return
    distance=l;bx=cx;bz=cz
  }
  for(const path of world.at(x,z)){
    if(path.kind!==PATH||x<path.minX-31||x>path.maxX+31||z<path.minZ-31||z>path.maxZ+31)continue
    for(let i=2;i<path.p.length;i+=2){
      const p=path.p,x0=p[i-2],z0=p[i-1],dx=p[i]-x0,dz=p[i+1]-z0
      const t=along(x,z,x0,z0,dx,dz)
      offer(x0+dx*t,z0+dz*t)
    }
  }
  const road=g.nearest({x,z},distance,(_,flags)=>(flags&15)>=3&&!(flags&(TUNNEL|BRIDGE)))
  if(road)offer(road.x,road.z)
  const b=a.b
  if(distance>3&&distance<31){
    let clear=true
    for(let t=2;t<distance;t+=2)if(world.blocked(x+(bx-x)*t/distance,z+(bz-z)*t/distance,.81)){
      clear=false;break
    }
    if(clear)b.strip(x,z,bx,bz,-.029,-.029,1.89,0xe2ddd1,SLABS,.26,distance/8)
  }
}

/** Зелень, асфальтовые полосы вдоль дома и крашеная низкая ограда.
 * Привязка дорожек и подъездов имеет приоритет перед процедурными деталями. */
export function garden(b:Batch,d:Decor,g:Roads,world:CityData,f:Feature){
  if(dubrovkaThreeYard(b,d,f))return
  if(babushkinaCourt(b,d,g,world,f))return
  if(kedrovaCourt(b,d,g,world,f))return
  schoolLaneYard(b,d,world,f)
  if(novoYard(f))return
  const h=f.house
  if(!h||h.flags&STUDY||!(h.flags&RESIDENTIAL)||f.height<8.5||f.x*f.x+f.z*f.z<2450**2)return
  b.level=null
  const forward=area(f.p)>0,rnd=randomSequence(f.seed*71+371)
  const entries=f.entrances??f.estimatedDoors,plot=rinkGarden(f)??schoolLaneHome(f)??profQuarterGarden(b,d,g,world,f)
  const vavilova=gagarinGarden(f),court=plot??vavilova??leninskyGarden(f)??houseCourt(f)
  eachWall(b,f.p,(a,w,i)=>{
    const doors:number[]=[]
    if(entries)for(let k=0;k<entries.length;k+=2){
      if(entries[k]!==i/2)continue
      const x=(forward?1:-1)*(w/2-entries[k+1]*.1)
      doors.push(x)
      const mapped=!!(h.flags&CURRENT)||!!vavilova&&gagarinLanding(a,x,world)
      landing(a,x,k/2,d,g,world,mapped,court?.benchDepth?.[k/2])
    }
    const wide=doors.length>0
    const apron=wide?2.45:.73
    const [ax,,az]=a.pt(-w*.5,0,apron/2),[bx,,bz]=a.pt(w*.5,0,apron/2)
    if(w>2.9||wide)b.strip(ax,az,bx,bz,wide?-.031:-.052,wide?-.031:-.052,apron,wide?0xd9d3c7:0x938a7e,SLABS,apron/6,w/6)
    if(plot){frontGarden(a,i/2,plot,d,g,world);return}
    if(w<9)return
    // У 26 к1 двери со двора, а палисадник остаётся у стены к трамваю.
    const planted=(wide||isLoopHouse(f))&&court&&frontGarden(a,i/2,court,d,g,world)
    // Защитная полоса перед окнами. Нужен запас под крону и ступени.
    const count=Math.min(19,Math.ceil(w/10))
    for(let k=0;k<count;k++){
      const local=w*((k+.14+.72*rnd())/count-.5)
      const depth=(wide?6.2:4.7)+rnd()*10
      const [x,,z]=a.pt(local,0,depth)
      if(doors.some(t=>Math.abs(t-local)<2.57)||world.blocked(x,z,2.4)||world.onPath(x,z,1.44)||!clearOfRoads(g,x,z,2.66))continue
      if(world.has(x,z,PITCH)||world.has(x,z,LOT))continue
      d.plants.push({x,z,r:2.25+rnd()*2.58,seed:(x*43+z*131)|0})
      if(!wide||planted||k%2===1||Math.abs(local)>w/2-2)continue
      const q=3.24
      const [cx,,cz]=a.pt(local,0,q)
      if(world.onTrack(cx,cz,2.1)||world.blocked(cx,cz,1.5)||world.onPath(cx,cz,1.34)||!clearOfRoads(g,cx,cz,2.36))continue
      const tone=f.seed%3===0?0x286a56:0x346799
      for(const delta of [-1.61,0,1.61])a.box(local+delta,-.09,q,.075,.68,.075,tone)
      a.box(local,.48,q,3.3,.063,.071,0xf5c153)
      a.box(local,.18,q,3.3,.065,.069,tone)
    }
  })
}

/** Покрытие и борта коробки у Новочерёмушкинской, 23 летом.
 * Длинная ось идёт от торца к торцу. По обе стороны оставляем калитки.
 * На плане 2009 года коробка есть, рисунок бортов восстановлен условно. */
export function rink(b:Batch,f:Feature,d?:Decor){
  const p=f.p
  const turn=Math.atan2(p[1]-p[3],p[2]-p[0])
  const a=new Elevation(b,f.x,f.z,turn)
  const width=Math.hypot(p[0]-p[2],p[1]-p[3])
  const length=Math.hypot(p[2]-p[4],p[3]-p[5])
  const red=0xad4230,blue=0x2d687e,cream=0xe8dbc0
  b.level=null
  b.plane(p,-.017,0x839d8b,GRAIN,8)
  const board=(u:number,v:number,rot:number,w:number,end:boolean)=>{
    const face=a.at(u,v,rot)
    face.box(0,-.17,0,w,1.22,.13,0x958974,cream)
    face.box(0,.01,0,w,.17,.142,blue)
    face.box(0,1.049,0,w,.075,.16,red)
    if(!d)return
    d.obstacles.push({x:face.x,z:face.z,w,d:.16,heading:-face.turn})
    const count=Math.round(w/2.5),step=w/count
    const h=end?3.5:1.16
    for(let i=0;i<=count;i++)face.box(i*step-w/2,-.12,0,.068,h+.12,.18,0x597269)
    if(!end)return
    // За воротами высокая редкая сетка.
    for(let y=1.36;y<3.6;y+=.35)face.box(0,y,0,w,.024,.024,0x67807d)
    for(let i=1;i<count*6;i++)face.box(i*step/6-w/2,1.11,0,.019,h-1.1,.019,0x677972)
  }
  for(const s of [-1,1]){
    board(0,s*length/2,0,width,true)
    const w=length/2-1.2
    for(const k of [-1,1])board(s*width/2,k*(length/2-w/2),Math.PI/2,w,false)
    if(!d)continue
    const gate=a.at(0,s*(length/2-2.1),s>0?0:Math.PI)
    for(const k of [-1.52,1.52]){
      gate.box(k,-.15,0,.096,2.1,.096,red)
      gate.beam(k,1.94,0,k,.07,1.34,.067,red)
    }
    gate.box(0,1.93,0,3.14,.097,.097,red)
    gate.box(0,.027,1.34,3.05,.062,.062,red)
    d.obstacles.push({x:gate.x,z:gate.z,w:3.14,d:.45,heading:-gate.turn})
  }
  if(!d)return
  const line=(u:number,v:number,x:number,z:number,c:number)=>{
    const [x0,,z0]=a.pt(u,0,v),[x1,,z1]=a.pt(x,0,z)
    b.strip(x0,z0,x1,z1,-.005,-.005,.117,c,GRAIN)
  }
  for(const s of [-1,1]){
    line(-width/2,s*5.87,width/2,s*5.87,cream)
    line(-width/2,s*(length/2-2.1),width/2,s*(length/2-2.1),red)
  }
  line(-width/2,0,width/2,0,cream)
  for(let i=0;i<24;i++){
    const t=i*Math.PI/12,u=t+Math.PI/12
    line(Math.cos(t)*3,Math.sin(t)*3,Math.cos(u)*3,Math.sin(u)*3,cream)
  }
}
