import {leninskySites,lenDoor} from './leninsky.ts'
import {clamp,dist2,mix,type Vec} from '../math.ts'
import {portals} from './academic.ts'
import {yasenevoStations,yasenevoTunnels} from './metro-yasenevo.ts'
import {bitzaStation,bitzaTunnel} from './metro-bitza.ts'
import {kitayStation,kitayTunnel} from './metro-kitay.ts'
import {tretyakovStation,tretyakovTunnel,tretyakovDeparture,transverseLevel} from './metro-tretyakov.ts'
import {belyaevoStations,belyaevoTunnels} from './metro-belyaevo.ts'
import {northRail,northStations,northTunnels} from './metro-north.ts'
import {southStations,southTunnels} from './metro-south.ts'
import {ground} from './relief.ts'
import {greyLine,type GreyId} from './metro-grey.ts'
import type {Layout} from '../metro/layout.ts'

export type MetroId=GreyId|'kitaygorod'|'tretyakovskaya'|'oktyabrskaya'|'shabolovskaya'|'leninsky'|'akademicheskaya'|'profsoyuznaya'|'cheryomushki'|'kaluzhskaya'|'belyaevo'|'konkovo'|'teplystan'|'yasenevo'|'novoyasenevskaya'
export type MetroPoint=Vec & {y:number}
export type MetroPose=MetroPoint & {heading:number}
type Height=(x:number,z:number)=>number
type Side=-1|1
type Zone='platform'|'stairs'|'lobby'|'passage'
export type MetroEntrance=Vec & {
  id:string; station:MetroId; name:string; seed:number
  inside:MetroPose; outside:MetroPose; returnDoor?:Vec
  marker?:Vec // Архивный значок, если для поиска с улицы нужен фактический верх марша.
}
export type MetroFloor={y:number; ceiling:number; station:MetroId; name:string; zone:Zone}

// Внутри станции X поперёк острова в сторону востока, Z вдоль пути на юг.
// Y всегда в системе рельефа игры. Ступени в модели, для ног — плавный уклон.
export type MetroRoom={
  zone:Zone; a:MetroPoint; b:MetroPoint; half:number; height:number
}
export type MetroWall={a:MetroPoint; b:MetroPoint; height:number; glass:boolean}
export type MetroBlock=Vec & {kind:'column'|'gate'|'bench'|'ticket'; w:number; d:number; y:number}
export type MetroStation=MetroPose & {
  id:MetroId; name:string; line:6|9; depth:number; tx:number; tz:number
  halfLength:number; halfWidth:number
  plan?:Layout
  rooms:MetroRoom[]; walls:MetroWall[]; blocks:MetroBlock[]; entrances:MetroEntrance[]
}

export function metroPoint(s:MetroStation,x:number,z:number):Vec {
  return {x:s.x+x*s.tz+z*s.tx,z:s.z-x*s.tx+z*s.tz}
}
function local(s:MetroStation,p:Vec):Vec {
  const x=p.x-s.x,z=p.z-s.z
  return {x:x*s.tz-z*s.tx,z:x*s.tx+z*s.tz}
}
function pose(s:MetroStation,p:MetroPoint,dx:number,dz:number):MetroPose {
  return {...metroPoint(s,p.x,p.z),y:p.y,heading:Math.atan2(dx*s.tz+dz*s.tx,dx*s.tx-dz*s.tz)}
}

const sides=[-1,1] as const
const margin=.31,stairHalf=2.84,passageHalf=2.55,lobbyHalf=3.68
const hallHeight=3.28
const pt=(x:number,y:number,z:number):MetroPoint=>({x,y,z})

export function station(id:MetroId,name:string,depth:number,north:Vec,south:Vec,halfWidth:number,height:Height,line:6|9=6):MetroStation {
  const x=(north.x+south.x)/2,z=(north.z+south.z)/2
  const length=Math.hypot(south.x-north.x,south.z-north.z)
  const tx=(south.x-north.x)/length,tz=(south.z-north.z)/length
  const halfLength=length/2,y=height(x,z)-depth
  const blocks:MetroBlock[]=[]
  for(const side of sides){
    const x=side*2.12
    for(let i=0;i<38;i++)blocks.push({kind:'column',x,y,z:(i-18.5)*4,w:.56,d:.56})
    for(const z of [-48,-16,16,48])blocks.push({kind:'bench',x,y,z,w:.6,d:2.26})
  }
  const platform:MetroRoom={zone:'platform',a:pt(0,y,-halfLength),b:pt(0,y,halfLength),half:halfWidth,height:4.32}
  return {id,name,line,x,y,z,tx,tz,heading:Math.atan2(tx,-tz),depth,halfLength,halfWidth,
    rooms:[platform],walls:[],blocks,entrances:[]}
}

type Door=Vec & {seed:number; top?:Vec; bottom?:Vec; marker?:Vec}
export const door=(seed:number,x:number,z:number,bottom?:Vec):Door=>({seed,x,z,bottom})

// Один поперечный переход, турникеты и лестница к торцу острова.
// У наземного павильона поперечный зал находится на уровне улицы.
export function concourse(s:MetroStation,line:number,doors:Door[],height:Height,pavilionWidth=0){
  const sign=Math.sign(line),p=metroPoint(s,0,line)
  // Поперечный пол должен проходить над сводами высотой 3,38 м.
  const base=doors[0]??p
  // На севере Бибирева склон опускается почти на два метра к краю
  // перехода. Оставляем над проходом 3,28 м и толщину перекрытия.
  const ceiling=s.line===9?Math.min(...doors.map(d=>height(d.x,d.z)-3.76)):Infinity
  const y=pavilionWidth?height(base.x,base.z):Math.max(s.y+3.68,Math.min(height(p.x,p.z)-4.08,ceiling))
  const compact=Math.abs(line)-s.halfLength<16
  const top=line-sign*(compact?6.35:pavilionWidth?7.2:10.4),front=line-sign*passageHalf
  const gate=(top+front)/2
  s.rooms.push(
    {zone:'stairs',a:pt(0,s.y,sign*s.halfLength),b:pt(0,y,top),half:stairHalf,height:hallHeight},
    {zone:'lobby',a:pt(0,y,top),b:pt(0,y,front),half:lobbyHalf,height:hallHeight}
  )
  for(const x of [-3.4,-2.04,-.68,.68,2.04,3.4])
    s.blocks.push({kind:'gate',x,y,z:gate,w:.33,d:1.04})
  // Пересекаем ось конкретного уличного марша с краем общего перехода.
  // На одной стороне улицы два встречных марша могут быть не параллельны.
  const flights=doors.map(d=>{
    const street=d.top??d,u=local(s,street),v=d.bottom?local(s,d.bottom):undefined
    const z=line+Math.sign(u.z-line)*passageHalf
    const x=v?mix(u.x,v.x,(z-u.z)/(v.z-u.z)):u.x
    return {a:pt(u.x,height(street.x,street.z),u.z),b:pt(x,y,z)}
  })
  const left=pavilionWidth?-6.5:Math.min(-8,Math.min(...flights.map(p=>p.b.x))-stairHalf-.35)
  const right=pavilionWidth||Math.max(8,Math.max(...flights.map(p=>p.b.x))+stairHalf+.35)
  const center=(left+right)/2
  s.rooms.push({zone:'passage',a:pt(center,y,line-passageHalf),b:pt(center,y,line+passageHalf),
    half:(right-left)/2,height:hallHeight})
  s.blocks.push({kind:'ticket',x:pavilionWidth?-5:6.4,y,z:line+sign*1.72,w:2.3,d:1.52})

  doors.forEach((d,i)=>{
    const {x,z,seed}=d
    let inside:MetroPose,outside:MetroPose
    if(pavilionWidth){
      // Южная точка archive попадает внутрь контура павильона infill.
      // Выводим за фасад, сохраняя исходные ключ и координаты.
      inside=pose(s,pt(right-1.25,y,line),-1,0)
      outside=pose(s,pt(right+2,0,line),1,0)
    }else{
      const {a,b}=flights[i]
      const length=Math.hypot(b.x-a.x,b.z-a.z),dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
      // За парапетом Академической до перехода бывает ещё 11 м.
      // Уклон заканчивается до перекрытия, под улицей идёт ровная площадка.
      const run=s.id==='akademicheskaya'?Math.min(length,9.5):
        s.line===9?Math.min(length,(a.y-b.y)*2.08):length
      const foot=run===length?b:pt(a.x+run*dx,b.y,a.z+run*dz)
      s.rooms.push({zone:'stairs',a,b:foot,half:stairHalf,height:hallHeight})
      if(foot!==b)s.rooms.push({zone:'passage',a:foot,b,half:stairHalf,height:hallHeight})
      inside=pose(s,pt(a.x+.85*dx,mix(a.y,b.y,.85/run),a.z+.85*dz),dx,dz)
      outside=pose(s,pt(a.x-2.15*dx,0,a.z-2.15*dz),-dx,-dz)
    }
    outside.y=height(outside.x,outside.z)
    s.entrances.push({id:s.id+'-'+seed,station:s.id,name:s.name,seed,x,z,inside,outside,marker:d.marker})
  })
}

// Отсекаем проёмы соседних комнат на общей границе. Тот же остаток
// стены участвует и в отрисовке, и в проверке углов прохода.
export function walls(s:MetroStation){
  for(const room of s.rooms){
    const {a,b,half,height,zone}=room
    if(zone!=='platform')for(const side of sides){
      const glass=s.id==='leninsky'&&zone==='passage'&&side===1
      s.walls.push({a:pt(a.x+side*half,a.y,a.z),b:pt(b.x+side*half,b.y,b.z),height,glass})
    }
    for(const p of [a,b]){
      let spans=[[p.x-half,p.x+half]]
      for(const other of s.rooms){
        if(other===room)continue
        for(const q of [other.a,other.b]){
          if(q.z!==p.z||q.y!==p.y)continue
          const l=q.x-other.half,r=q.x+other.half
          spans=spans.flatMap(([x0,x1])=>[[x0,Math.min(x1,l)],[Math.max(x0,r),x1]].filter(([u,v])=>v-u>.001))
        }
      }
      const glass=zone==='stairs'&&p===a&&a.y>s.y
      for(const [l,r] of spans)s.walls.push({a:pt(l,p.y,p.z),b:pt(r,p.y,p.z),height,glass})
    }
  }
}

// Пары боковых тамбуров вдоль главного фасада. У каждого есть
// свободный поворот к кассам. Между дверями глухой простенок со схемами.
function leninskyHalls(s:MetroStation,height:Height){
  for(const {pin,u,v,line,edge} of leninskySites){
    const c=metroPoint(s,edge,line),y=height(c.x,c.z)
    concourse(s,line,[],()=>y,edge)
    const half=Math.min(2.72,(edge-lobbyHalf-.2)/2)
    for(const side of [1,-1]){
      const x=edge-half,z=line+side*lenDoor
      // Точно тот же торец, иначе walls оставит стенку на шве.
      const near=line+side*passageHalf,far=line+side*(2*lenDoor-passageHalf)
      s.rooms.push({zone:'passage',a:pt(x,y,Math.min(near,far)),b:pt(x,y,Math.max(near,far)),half,height:hallHeight})
      const inside=pose(s,pt(edge-1.25,y,z),-1,0),outside=pose(s,pt(edge+2,0,z),1,0)
      outside.y=height(outside.x,outside.z)
      const seed=side===1?pin:pin+65536
      s.entrances.push({id:s.id+'-'+seed,station:s.id,name:s.name,seed,inside,outside,
        x:side===1?u:outside.x,z:side===1?v:outside.z})
    }
  }
}

function stationsFor(height:Height){
  // Середины коротких сторон контуров 206021244 и 294378134.
  const ak=station('akademicheskaya','Академическая',8.5,{x:-2882.7,z:6856.4},{x:-2965.9,z:6992.3},4.96,height)
  const stairs=portals.map(p=>({...p.node,seed:p.seed,bottom:p,
    top:{x:p.x+5.26*Math.sin(p.rotation),z:p.z+5.26*Math.cos(p.rotation)}}))
  for(const line of [-105.12,106.51])
    concourse(ak,line,stairs.filter(p=>local(ak,p).z*line>0),height)

  const prof=station('profsoyuznaya','Профсоюзная',7,{x:-3549.2,z:7951.4},{x:-3634.9,z:8092.9},4.68,height)
  const west={x:-3555.4,z:7921.1},east={x:-3520.2,z:7942.8}
  // Сдвигаем оба конца вдоль поперечного перехода. У парапета остаётся
  // место до бордюра и опор контактной сети на Профсоюзной улице.
  const setback=(d:Door,side:number):Door=>{
    const shift=(p:Vec)=>({x:p.x+side*prof.tz,z:p.z-side*prof.tx})
    return {seed:d.seed,marker:{x:d.x,z:d.z},...shift(d.top??d),bottom:d.bottom&&shift(d.bottom)}
  }
  concourse(prof,-105.28,[door(17105,-3550,7911.6,west),setback(door(55218,-3562.5,7933.7,west),-1.65),
    setback(door(18216,-3514.2,7933.1,east),1.75),setback(door(55206,-3527.4,7954.6,east),1.75)],height)
  // На юге сохранён короткий зал по двум точкам 2009 года. Значок 17147
  // стоит на асфальте, отсчёт сдвига от прежнего верха лестницы.
  concourse(prof,95.4,[setback({...door(17147,-3660.3,8105.9),top:{x:-3662.5,z:8104.5}},-2.85),
    door(18073,-3628.5,8127.5)],height)

  // Оценка по направлению линии и двум наземным павильонам. Без пересадки на МЦК.
  const len=station('leninsky','Ленинский проспект',16,{x:-2071.6,z:4657.1},{x:-2177.6,z:4777.9},5.05,height)
  leninskyHalls(len,height)
  const stations=[len,ak,prof]
  for(const s of stations)walls(s)
  return [kitayStation(height),tretyakovStation(height),...northStations(height),...stations,...southStations(height),...belyaevoStations(height),
    ...yasenevoStations(height),bitzaStation(height)]
}

// У павильонов Ленинского проспекта и лестниц Профсоюзной перенос
// знака «М» на ближайшую магистраль уводил его от настоящего входа.
let streetDoors:MetroEntrance[]|undefined
export function streetEntrance(x:number,z:number,seed:number){
  if(!(x>=-3700&&x<=-1900&&z>=4550&&z<=8150||x>=-741&&x<=-447&&z>=2090&&z<=3480))return
  streetDoors??=stationsFor(()=>0).flatMap(s=>s.id==='akademicheskaya'?[]:s.entrances)
  return streetDoors.find(e=>{
    const p=e.marker??e
    return e.seed===seed&&Math.abs(p.x-x)<.15&&Math.abs(p.z-z)<.15
  })
}

function surface(s:MetroStation,x:number,z:number,nearY:number|undefined):MetroFloor|undefined {
  const plan=s.plan
  if(plan){
    if(!plan.canWalk(x,z))return
    const y=s.y+plan.height(x,z)
    const zone=plan.onSlope(x,z)||plan.rise(x,z)>0?'stairs':!plan.upper(x,z)?'platform':
      Math.abs(x)<7&&z>plan.turn-3?'lobby':'passage'
    return {y,ceiling:y+(zone==='platform'?4.32:3.34),station:s.id,name:s.name,zone}
  }
  let room:MetroRoom|undefined,level=0,best=Infinity
  for(const r of s.rooms){
    const {a,b}=r,t=(z-a.z)/(b.z-a.z)
    if(t< -1e-7||t>1+1e-7||Math.abs(x-mix(a.x,b.x,t))>r.half-(r.zone==='platform'?.43:margin))continue
    const y=transverseLevel(r,x)??mix(a.y,b.y,clamp(t,0,1)),delta=nearY===undefined?0:Math.abs(nearY-y)
    if(delta>=best)continue
    room=r;level=y;best=delta
  }
  if(!room||northRail(s,room,x,margin))return
  for(const w of s.walls){
    if(w.a.z!==w.b.z||Math.abs(z-w.a.z)>=margin||x<=w.a.x-margin||x>=w.b.x+margin)continue
    const y=mix(w.a.y,w.b.y,clamp((x-w.a.x)/(w.b.x-w.a.x),0,1))
    if(Math.abs(level-y)<=1)return
  }
  for(const b of s.blocks){
    if(Math.abs(x-b.x)<b.w/2+margin&&Math.abs(z-b.z)<b.d/2+margin&&Math.abs(level-b.y)<1.9)return
  }
  return {y:level,ceiling:level+room.height,station:s.id,name:s.name,zone:room.zone}
}

// Середины восьми вагонов и оси четырёх дверей относительно середины вагона.
// Ноль Y пути здесь соответствует полу вагона, отметка головок рельсов ниже.
export const metroCars=Array.from({length:8},(_,i)=>(i-3.5)*18.8)
export const metroDoors=[-6.64,-2.16,2.16,6.64]
export const trackOffset=(s:MetroStation)=>s.halfWidth+1.47
export type MetroSection=MetroPoint & {tx:number; tz:number; distance:number; offset:number}
export type MetroTunnel={
  north:MetroStation; south:MetroStation; length:number; sections:MetroSection[]
}
export type MetroTrain={
  from:MetroStation; to:MetroStation; side:Side; tunnel:MetroTunnel; duration:number
  state:(elapsed:number)=>{distance:number; doors:number}
  at:(distance:number)=>MetroPose & {pitch:number}
}
export type MetroRide={
  id:string; from:MetroId; to:MetroId; name:string; duration:number; train:MetroTrain; car:number
  departure:MetroPose; arrival:MetroPose; pose:(elapsed:number)=>MetroPose
}

// Игровая ось по серединам двух линий местной выборки. На концах
// касательные совпадают с перронами. Оба тоннеля и вагоны берут одни сечения.
export function tunnel(north:MetroStation,south:MetroStation,bends:number[][]):MetroTunnel {
  const path=[metroPoint(north,0,north.halfLength),...bends.map(([x,z])=>({x,z})),metroPoint(south,0,-south.halfLength)]
  const tangents=path.map((_,i)=>{
    if(i===0)return north
    if(i===path.length-1)return south
    const dx=path[i+1].x-path[i-1].x,dz=path[i+1].z-path[i-1].z,l=Math.hypot(dx,dz)
    return {tx:dx/l,tz:dz/l}
  })
  const sections:MetroSection[]=[]
  let distance=north.halfLength
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],u=tangents[i-1],v=tangents[i]
    const len=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(len/18)
    for(let j=i===1?0:1;j<=n;j++){
      const t=j/n,k=t*t*(3-2*t),l=len*t*(1-t)*(1-t),r=-len*t*t*(1-t)
      const x=mix(a.x,b.x,k)+l*u.tx+r*v.tx,z=mix(a.z,b.z,k)+l*u.tz+r*v.tz
      const dx=6*t*(1-t)*(b.x-a.x)/len+(1-t)*(1-3*t)*u.tx+t*(3*t-2)*v.tx
      const dz=6*t*(1-t)*(b.z-a.z)/len+(1-t)*(1-3*t)*u.tz+t*(3*t-2)*v.tz
      const h=Math.hypot(dx,dz),prev=sections.at(-1)
      if(prev)distance+=Math.hypot(x-prev.x,z-prev.z)
      sections.push({x,y:0,z,tx:dx/h,tz:dz/h,distance,offset:0})
    }
  }
  for(const p of sections){
    const f=(p.distance-north.halfLength)/(distance-north.halfLength)
    p.y=mix(north.y,south.y,f*f*(3-2*f))
    p.offset=mix(trackOffset(north),trackOffset(south),f)
  }
  return {north,south,sections,length:distance+south.halfLength}
}

function trackPose(link:MetroTunnel,side:Side,d:number){
  const {north,south,length,sections}=link
  const distance=side<0?d:length-d
  if(distance<=north.halfLength||distance>=length-south.halfLength){
    const s=distance<=north.halfLength?north:south
    return {...pose(s,pt(side*trackOffset(s),s.y,s===north?distance:distance-length),0,-side),pitch:0}
  }
  let i=0,j=sections.length-1
  while(j-i>1){
    const mid=(i+j)>>1
    if(sections[mid].distance<distance)i=mid
    else j=mid
  }
  const a=sections[i],b=sections[j],span=b.distance-a.distance,t=(distance-a.distance)/span
  const tx=mix(a.tx,b.tx,t),tz=mix(a.tz,b.tz,t)
  return {
    x:mix(a.x+side*a.tz*a.offset,b.x+side*b.tz*b.offset,t),
    y:mix(a.y,b.y,t),
    z:mix(a.z-side*a.tx*a.offset,b.z-side*b.tx*b.offset,t),
    heading:Math.atan2(-side*tx,side*tz),pitch:Math.atan2(-side*(b.y-a.y),span)
  }
}

function train(tunnel:MetroTunnel,side:Side):MetroTrain {
  const from=side<0?tunnel.north:tunnel.south,to=side<0?tunnel.south:tunnel.north
  // Ускоренное игровое время. Разгон и торможение симметричны, двери
  // успевают полностью закрыться до движения и открываются после остановки.
  const rate=2.5,speed=20,accelTime=17,doorTime=1.35
  const running=tunnel.length/speed+accelTime,duration=running/rate+doorTime*2
  function state(elapsed:number){
    const t=clamp((elapsed-doorTime)*rate,0,running)
    const distance=t<accelTime?speed*t*t/(2*accelTime):
      t>running-accelTime?tunnel.length-speed*(running-t)**2/(2*accelTime):speed*(t-accelTime/2)
    const doors=clamp((doorTime-Math.min(elapsed,duration-elapsed))/.92,0,1)
    return {distance,doors}
  }
  return {from,to,side,tunnel,duration,state,at:(d:number)=>trackPose(tunnel,side,d)}
}

function boardingPoints(t:MetroTrain):MetroRide[] {
  const {from,to,side,duration}=t
  return metroCars.flatMap((car,i)=>metroDoors.map((door,j)=>{
    const z=-side*(car+door)
    return {
      id:from.id+'-'+to.id+'-'+i+'-'+j,from:from.id,to:to.id,name:to.name,duration,train:t,car,
      departure:tretyakovDeparture(from,side,z)??pose(from,pt(side*(from.halfWidth-.87),from.y,z),side,0),
      arrival:tretyakovDeparture(to,side,z,true)??pose(to,pt(side*(to.halfWidth-.87),to.y,z),-side,0),
      pose(elapsed:number){
        const p=t.at(t.state(elapsed).distance+car),dz=door*Math.cos(p.pitch)
        return {x:p.x+Math.sin(p.heading)*dz,y:p.y+Math.sin(p.pitch)*door+.025,
          z:p.z-Math.cos(p.heading)*dz,heading:p.heading}
      }
    }
  }))
}

/** Проходы за Обручева и Островитянова уходят за обычную границу вестибюля. */
export const metroExtent=(s:MetroStation)=>s.id==='kitaygorod'?300:s.plan?285:s.id==='kaluzhskaya'||s.id==='konkovo'||s.id==='teplystan'?225:160

/** Нужен уже загруженный рельеф. Высоты вычисляются один раз при создании плана. */
function orangeLine(height:Height){
  const stations=stationsFor(height),[kg,tr,ok,sh,len,ak,prof,ch,ka,be,ko,ts,ya,bi]=stations
  const tunnels=[
    kitayTunnel(kg,tr),
    tretyakovTunnel(tr,ok),
    ...northTunnels(ok,sh,len),
    tunnel(len,ak,[[-2211,4817],[-2519,5194],[-2571,5268],[-2617,5357],[-2638,5425],
      [-2732,5929],[-2750,6023],[-2809,6674],[-2821,6721],[-2838,6765],[-2856,6802]]),
    tunnel(ak,prof,[[-3011,7067],[-3112,7244],[-3346,7629],[-3537.5,7932.1]]),
    ...southTunnels(prof,ch,ka),
    ...belyaevoTunnels(ka,be,ko),
    ...yasenevoTunnels(ko,ts,ya),bitzaTunnel(ya,bi)
  ]
  return {stations,tunnels}
}

export function createMetro(height:Height=ground){
  const lines={6:orangeLine(height),9:greyLine(height)}
  const stations=Object.values(lines).flatMap(l=>l.stations)
  const tunnels=Object.values(lines).flatMap(l=>l.tunnels)
  const entrances=stations.flatMap(s=>s.entrances)
  const trains=tunnels.flatMap(link=>sides.map(side=>train(link,side)))
  const rides=trains.flatMap(boardingPoints)
  const doors=new Map(stations.map(s=>[s.id,[] as MetroRide[]]))
  for(const ride of rides)doors.get(ride.from)!.push(ride)
  const platformDoors=(station:MetroId):readonly MetroRide[]=>doors.get(station)!
  function nearest(x:number,z:number,radius:number,inside:boolean){
    let best:MetroEntrance|undefined,limit=radius*radius
    const p={x,z}
    for(const entry of entrances){
      const d=inside?Math.min(dist2(entry.inside,p),entry.returnDoor?dist2(entry.returnDoor,p):Infinity):
        Math.min(dist2(entry,p),dist2(entry.outside,p))
      if(d<=limit){limit=d;best=entry}
    }
    return best
  }
  function floor(x:number,z:number,nearY?:number){
    if(!Number.isFinite(x)||!Number.isFinite(z))return
    for(const s of stations){
      const extent=metroExtent(s)
      if(Math.abs(x-s.x)>extent||Math.abs(z-s.z)>extent)continue
      const p=local(s,{x,z})
      return surface(s,p.x,p.z,nearY)
    }
  }
  function board(x:number,z:number,radius=1.65){
    const platform=floor(x,z)
    if(platform?.zone!=='platform')return
    let best:MetroRide|undefined,limit=radius*radius
    const p={x,z}
    for(const ride of platformDoors(platform.station)){
      const d=dist2(ride.departure,p)
      if(d<=limit){limit=d;best=ride}
    }
    return best
  }
  return {lines,stations,entrances,tunnels,trains,rides,floor,board,platformDoors,
    entrance:(x:number,z:number,radius=4)=>nearest(x,z,radius,false),
    exit:(x:number,z:number,radius=2.4)=>nearest(x,z,radius,true)}
}

export type Metro=ReturnType<typeof createMetro>
