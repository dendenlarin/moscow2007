import {yasenevoNodes} from './metro-yasenevo.ts'
import {bitzaNodes,bitzaPortals} from './metro-bitza.ts'
import {belyaevoNodes} from './metro-belyaevo.ts'
import {kitayStreet,kitayPortals} from './metro-kitay-entrances.ts'
import {tretyakovStreet,tretyakovPortals,transverse} from './metro-tretyakov.ts'
import type {Relief} from './relief.ts'
import {CELL} from './roads.ts'
import {dir,gridKey,mix,type Vec} from '../math.ts'
import {concourse,door,metroPoint,station,tunnel,walls,
  type MetroEntrance,type MetroRoom,type MetroStation,type MetroTunnel} from './metro.ts'

type Height=(x:number,z:number)=>number
type Flight=[ref:number,x:number,z:number]
export type Node=[seed:number,x:number,z:number,...flights:Flight[]]

// Сначала узел archive на 30.12.2009, затем верхние ступени в игре.
// Номера выходов нужны для сверки с современной схемой, на табло их нет.
// Пара встречных лестниц получает два разных ключа для Commute.start.
const chNorth:Node[]=[
  [21330,-4072.4,8780.2,[5,-4083.7,8787.7],[6,-4068.4,8763.4]],
  [20736,-4038.4,8801.8,[7,-4028.8,8787.3],[8,-4043.3,8811.4]]
]
const chSouth:Node[]=[
  // На востоке сдвиг за остановку 31318, см. NOTES.md.
  [20622,-4147.1,8977.4,[1,-4135.1,8968.8],[2,-4148.9,8991.6]],
  [20636,-4184.8,8961.1,[3,-4191.2,8964.7],[4,-4177.3,8941.4]]
]
const kaNorth:Node[]=[
  // Для 7 и 9 положение оценено по парным маршам и архивным узлам.
  [21753,-4919.8,10269.6,[7,-4913,10254.9],[8,-4929.4,10281]],
  [21758,-4973.8,10238.9,[9,-4984.2,10247.4],[10,-4968.8,10219.5]]
]
const kaSouth:Node[]=[
  [21829,-5026.5,10443.7,[1,-5020.9,10431],[2,-5036.1,10456.4]],
  [21833,-5077.8,10413.4,[3,-5072.2,10397.2],[4,-5088.4,10423.8]],
  [21898,-5079.6,10534,[5,-5085.8,10539.3]],
  [21902,-5129.7,10507.1,[6,-5137.9,10507.8]]
]
const archive=[...chNorth,...chSouth,...kaNorth,...kaSouth]
const key=(seed:number,i:number)=>seed+i*65536
export const doors=(nodes:Node[])=>nodes.flatMap(([seed,,,...steps])=>
  steps.map(([,x,z],i)=>door(key(seed,i),x,z)))

/** У одного условного значка карты может быть два самостоятельных входа.
 * undefined оставляет остальные узлы стандартной уличной привязке. */
export function southStreet(x:number,z:number,seed:number){
  const centre=tretyakovStreet(x,z,seed)??kitayStreet(x,z,seed)
  if(centre)return centre
  const match=([k,u,v]:Node)=>k===seed&&Math.abs(u-x)<.15&&Math.abs(v-z)<.15
  const node=archive.find(match)??belyaevoNodes.find(match)??yasenevoNodes.find(match)??bitzaNodes.find(match)
  if(!node)return
  const [,,,...steps]=node
  return steps.map(([ref,x,z],i)=>({ref,x,z,seed:key(seed,i)}))
}

// Под Обручева продолжаем переход до противоположной стороны площади.
// Положение оси галереи и распределительного зала оценено. Дальние
// марши подключаем к этому залу, не растягиваем ступени на сто метров.
function obrucheva(s:MetroStation){
  const cross=s.rooms.find(r=>r.zone==='passage'&&r.a.z>0)!
  const remote=s.rooms.filter(r=>r.zone==='stairs'&&r.a.z>180)
  const y=cross.b.y,height=cross.height
  const [l,r]=remote.map(f=>f.b.x).sort((a,b)=>a-b)
  const x=(l+r)/2,half=(r-l)/2+remote[0].half+.35
  const a={x,y,z:194.5},b={x,y,z:199.6}
  s.rooms.push({zone:'passage',a:{x:0,y,z:cross.b.z},b:{x:0,y,z:a.z},half:2.55,height},
    {zone:'passage',a,b,half,height})
  for(const flight of remote)flight.b={...flight.b,z:b.z}
}

// По обе стороны переключения сцены ноги в одной точке верхней ступени.
// Небольшая площадка позади неё оставляет запас до стены для радиуса ног.
function streetStairs(s:MetroStation,r:MetroRoom,e:MetroEntrance){
  const {a,b,half,height}=r,span=Math.abs(b.z-a.z)
  const dir=Math.sign(b.z-a.z),top={x:e.x,y:a.y,z:e.z}
  Object.assign(e.inside,top)
  Object.assign(e.outside,top)
  const back={...a,z:a.z-dir*.96}
  s.rooms.push({zone:'passage',a:back,b:a,half,height})
  // Фактический перепад задаёт число ступеней. Остаток длины — площадка.
  const steps=Math.max(1,Math.round((a.y-b.y)/.155))
  const tread=Math.min(.325,span/steps),run=steps*tread
  if(span-run>=.5){
    r.b={...b,z:a.z+dir*run}
    s.rooms.push({zone:'passage',a:r.b,b,half,height})
  }
  return back.z
}

// На Калужской у каждого торца лестница и две ленты ЛТ-5. Раздельные
// полосы пола не позволяют пройти сквозь балюстраду. Все три доступны
// ногам, самостоятельное движение полотна в этой модели не симулируется.
const stairHalf=1.44
export function southEscalator(s:MetroStation,r:MetroRoom){
  return s.id==='kaluzhskaya'&&r.zone==='stairs'&&r.a.y===s.y&&r.a.x!==0
}
export function finishStation(s:MetroStation){
  const kal=s.id==='kaluzhskaya',glass=new Set<number>()
  let index=0
  for(const r of s.rooms.filter(r=>r.zone==='stairs')){
    if(r.a.y>s.y){
      glass.add(streetStairs(s,r,s.entrances[index++]))
      continue
    }
    const lobby=s.rooms.find(l=>l.zone==='lobby'&&l.a.z===r.b.z)!
    const length=Math.min(Math.abs(r.b.z-r.a.z),(r.b.y-r.a.y)*(kal?1.93:2.1))
    r.b.z=lobby.a.z=r.a.z+Math.sign(r.a.z)*length
    if(!kal)continue
    const half=(r.half-stairHalf)/2
    r.half=stairHalf
    for(const side of [-1,1]){
      const x=side*(stairHalf+half)
      s.rooms.push({...r,a:{...r.a,x},b:{...r.b,x},half})
    }
  }
  walls(s)
  for(const w of s.walls)if(w.a.z===w.b.z&&glass.has(w.a.z))w.glass=true
  // Между лестницей и лентами стоят поручни вместо стен до потолка.
  if(kal)s.walls=s.walls.filter(w=>!(w.a.y===s.y&&w.b.y>s.y&&
    Math.abs(Math.abs(w.a.x)-stairHalf)<.001))
}

/** Готовые станции, включая стены. Порядок с севера на юг. */
export function southStations(height:Height):[MetroStation,MetroStation]{
  // Направление по паре путей 106117414 / 1582609835. Длина зала оценена.
  // При справочных 7 м потолок юго-восточного перехода выше игровой
  // земли на 1,2 м. Опускаем весь зал на 1,5 м, сохраняя просветы.
  const ch=station('cheryomushki','Новые Черёмушки',8.5,
    {x:-4069.3,z:8808.1},{x:-4151.9,z:8945.2},5,height)
  for(const b of ch.blocks){
    b.x=Math.sign(b.x)*2.95
    if(b.kind==='column')b.w=b.d=.5
  }
  concourse(ch,-104,doors(chNorth),height)
  concourse(ch,104,doors(chSouth),height)
  finishStation(ch)

  // Центры пар входов дают ось. Размер острова 156 × 10 м по проекту 1974 г.
  const ka=station('kaluzhskaya','Калужская',10,
    {x:-4959.15,z:10274.65},{x:-5039.85,z:10408.15},5,height)
  // Из типовых рядов с шагом 4 м оставляем по 26 опор, шаг 6 м.
  ka.blocks=ka.blocks.filter(b=>b.kind!=='column'||Math.abs(b.z)<=50)
  for(const b of ka.blocks){
    if(b.kind==='column'){b.z*=1.5;b.w=b.d=.82}
    if(b.kind==='bench')b.z=6*Math.round(b.z/6)
  }
  concourse(ka,-104,doors(kaNorth),height)
  concourse(ka,102,doors(kaSouth),height)
  obrucheva(ka)
  finishStation(ka)
  return [ch,ka]
}

/** Вырезы по фактическим осям маршей с уже установленным рельефом.
 * Первые 15 см верхней ступени остаются на улице перед вырезом. */
export function southPortals(s:MetroStation){
  if(s.id==='kitaygorod')return kitayPortals(s)
  if(s.id==='tretyakovskaya')return tretyakovPortals(s)
  if(s.id==='novoyasenevskaya')return bitzaPortals(s)
  if(!['cheryomushki','kaluzhskaya','belyaevo','konkovo','teplystan','yasenevo'].includes(s.id))return []
  const runs=s.rooms.filter(r=>r.zone==='stairs'&&r.a.y>s.y)
  return s.entrances.map((e,i)=>{
    const {a,b,half}=runs[i],dir=Math.sign(b.z-a.z)
    const top={...metroPoint(s,a.x,a.z),y:a.y},bottom={...metroPoint(s,b.x,b.z),y:b.y}
    const corner=(p:Vec,side:number)=>metroPoint(s,p.x+side*dir*(half+.12),p.z)
    const rim={x:a.x,z:a.z+dir*.15}
    // У excavate внутренняя часть выреза должна быть справа от каждого ребра.
    const ring=[corner(rim,1),corner(rim,-1),corner(b,-1),corner(b,1)].flatMap(p=>[p.x,p.z])
    return {e,top,bottom,half,ring}
  })
}

/** Общий tunnel строит обе колеи по одной оси. В первом перегоне перепад
 * около 22 м. По краям плавно набираем уклон, в середине он постоянный. */
export function southTunnels(prof:MetroStation,ch:MetroStation,ka:MetroStation):[MetroTunnel,MetroTunnel]{
  const first=tunnel(prof,ch,[[-3832,8417.3]])
  const length=first.length-prof.halfLength-ch.halfLength
  const ramp=.2,head=(t:number)=>t*t/(2*ramp*(1-ramp))
  for(const p of first.sections){
    const t=(p.distance-prof.halfLength)/length
    const f=t<ramp?head(t):t>1-ramp?1-head(1-t):(t-ramp/2)/(1-ramp)
    p.y=mix(prof.y,ch.y,f)
  }
  // Дальше местная выборка даёт только начало перегона. Остальная часть
  // оценена по коридору Профсоюзной. Служебные пути в депо не добавлены.
  const second=tunnel(ch,ka,[[-4163.65,8964.9],[-4361,9293],[-4698,9846],[-4946.8,10254.25]])
  return [first,second]
}

/** Прорези регистрируются один раз до подготовки первой ячейки улицы.
 * Верхняя ступень и подземная камера используют один и тот же план. */
type Portal=ReturnType<typeof southPortals>[number]
const installed=new WeakMap<Relief,Map<number,Portal>>()
// Здесь узел карты и верхняя ступень могут не совпадать. Используем
// настоящую ось марша, включая поперечный сдвиг у Нахимовского проспекта.
function centralPortals(s:MetroStation):Portal[]{
  const flights=s.rooms.filter(r=>r.zone==='stairs'&&r.a.y>r.b.y)
  // У двух поперечных спусков Бибирева профиль задаётся по оси X.
  // Оба конца ведут на улицу. Их порядок совпадает с crossStairs.
  if(s.id==='bibirevo')for(const r of s.rooms)if(transverse(r)){
    const [a,b,c,d]=r.profile,half=(r.b.z-r.a.z)/2
    flights.push({...r,a,b,half},{...r,a:d,b:c,half})
  }
  return s.entrances.map((e,i)=>{
    const {a,b,half}=flights[i],u=dir(e.inside.heading)
    const top={...metroPoint(s,a.x,a.z),y:a.y},bottom={...metroPoint(s,b.x,b.z),y:b.y}
    const w=half+.12
    const edge=(p:Vec,t:number,v:number)=>[p.x+t*u.x-v*u.z,p.z+t*u.z+v*u.x]
    return {e,top,bottom,half,ring:[...edge(top,.15,-w),...edge(top,.15,w),
      ...edge(bottom,0,w),...edge(bottom,0,-w)]}
  })
}
export function streetFlight(model:Relief|undefined,seed:number){
  return model&&installed.get(model)?.get(seed)
}
type StreetSite={e:MetroEntrance;stairs?:Portal}
const greyCells=new WeakMap<Relief,Map<number,StreetSite[]>>()
export function shallowEntrances(model:Relief|undefined,key:number){
  return model&&greyCells.get(model)?.get(key)
}

export function registerMouths(model:Relief,stations:MetroStation[]){
  const ready=installed.get(model)
  if(ready)return ready
  const mouths=new Map<number,Portal>()
  const cells=new Map<number,StreetSite[]>()
  for(const s of stations){
    const shallow=s.line===9&&!s.plan
    const central=s.id==='akademicheskaya'||s.id==='profsoyuznaya'||shallow&&s.id!=='vladykino'
    for(const p of central?centralPortals(s):southPortals(s)){
      mouths.set(p.e.seed,p)
      // У Академической вырез до задней стенки уже сделан при загрузке дорог.
      if(s.id!=='akademicheskaya')model.cuts.add(p.ring,true)
    }
    // В исходном тайле у двух встречных спусков бывает один значок.
    // Ячейку с настоящим верхом лестницы определяем один раз при загрузке.
    if(shallow)for(const e of s.entrances){
      if(s.id==='vladykino'){
        // Вырез в основании ротонды до низа эскалатора. Широкая
        // площадка переходит в узкий наклон за линией турникетов.
        const u=dir(e.inside.heading),c=e.seed===15710?-4:1
        const pt=(t:number,v:number)=>[e.x+t*u.x+(v+c)*u.z,e.z+t*u.z-(v+c)*u.x]
        for(const [a,b,w] of [[.06,11,9.58],[11,19,5.78],[19,32,3.23]])
          model.cuts.add([...pt(a,w),...pt(a,-w),...pt(b,-w),...pt(b,w)],true)
      }
      const key=gridKey(Math.floor(e.x/CELL),Math.floor(e.z/CELL))
      const list=cells.get(key)??[]
      list.push({e,stairs:mouths.get(e.seed)})
      cells.set(key,list)
    }
  }
  greyCells.set(model,cells)
  installed.set(model,mouths)
  return mouths
}
export function southMouths(model:Relief,x:number,z:number,seed:number){
  const flights=southStreet(x,z,seed)
  const mouths=installed.get(model)
  if(flights&&mouths)return flights.map(f=>mouths.get(f.seed)!)
}
