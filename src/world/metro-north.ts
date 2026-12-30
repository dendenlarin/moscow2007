import type {Vec} from '../math.ts'
import {concourse,door,metroPoint,station,tunnel,walls,type MetroRoom,type MetroStation} from './metro.ts'

type Height=(x:number,z:number)=>number
const sides=[-1,1] as const

// Метровые размеры отделки и коллизий общие для обоих модулей.
export const pierInner=3.25,pierOuter=5.45,railHalf=.13
const deep=(s:MetroStation)=>s.id==='shabolovskaya'||s.id==='oktyabrskaya'||s.id==='tretyakovskaya'||s.id==='kitaygorod'
// У Китай-города наверху с севера общий четырёхленточный наклон,
// к каждому залу с юга свой трёхленточный. Две нижние лестницы обычные.
export function northLanes(s:MetroStation,r:MetroRoom){
  if(r.zone!=='stairs'||!deep(s))return 0
  if(s.id!=='kitaygorod')return 3
  if(r.b.y<=r.a.y)return 0
  return r.a.z>0?3:r.a.y>s.y?4:0
}
export function northRail(s:MetroStation,r:MetroRoom,x:number,margin:number){
  const n=northLanes(s,r)
  if(!n)return false
  const dx=Math.abs(x-r.a.x)
  return (n===4?Math.min(dx,Math.abs(dx-r.half/2)):Math.abs(dx-r.half/3))<railHalf+margin
}

// Скорость вдоль локальной Z в м/с. Боковые ленты идут навстречу друг
// другу, средняя оставлена для свободного прохода. 0,75 м/с по наклону
// — игровая оценка. Высоту по-прежнему вычисляет общий пол после шага.
export function northBelt(s:MetroStation,p:Vec){
  if(!deep(s))return 0
  const dx=p.x-s.x,dz=p.z-s.z,u=dx*s.tz-dz*s.tx,z=dx*s.tx+dz*s.tz
  const r=s.rooms.find(q=>northLanes(s,q)&&Math.abs(u-q.a.x)<q.half&&(z-q.a.z)*(z-q.b.z)<=0)
  if(!r)return 0
  const x=u-r.a.x
  if(northLanes(s,r)===3&&Math.abs(x)<=r.half/3+railHalf)return 0
  const run=Math.abs(r.b.z-r.a.z)
  return -Math.sign(x)*.75*run/Math.hypot(run,r.b.y-r.a.y)
}

// Первый прямоугольник — раскрытая часть зала. За торцами короткого
// зала остаются только две боковые платформы, в том числе вдоль наклона.
// Пол под эскалатором не дублируем, иначе при подъёме nearY выберет его.
function pylons(s:MetroStation,openings:number){
  const hall=s.rooms[0],{y,halfLength:l,halfWidth:w}=s
  const short=s.id==='shabolovskaya'
  hall.height=5.85
  if(short){
    hall.a.z=-44
    hall.b.z=60
    for(const side of sides){
      const x=side*(w+pierOuter)/2
      for(const [a,b] of [[-l,hall.a.z],[hall.b.z,l]]){
        s.rooms.push({zone:'platform',a:{x,y,z:a},b:{x,y,z:b},half:(w-pierOuter)/2,height:4.85})
      }
    }
  }
  // В каждом створе проём напротив проёма, в т.ч. по оси z=0.
  const pitch=(hall.b.z-hall.a.z)/openings,half=short?2.16:1.9
  s.blocks.length=0
  for(const side of sides){
    const x=side*(pierInner+pierOuter)/2
    for(let i=0;i<=openings;i++){
      const center=hall.a.z+i*pitch
      const a=i===0?hall.a.z:center-half,b=i===openings?hall.b.z:center+half
      s.blocks.push({kind:'column',x,y,z:(a+b)/2,w:pierOuter-pierInner,d:b-a})
    }
  }
}

// Порог — одна точка XYZ в двух сценах, в свободной зоне перед фасадом.
// Отступ до стекла нужен капсуле игрока и камере. У исходного узла
// остаются seed и координаты архива, в том числе внутри здания на Якиманке.
function pavilion(s:MetroStation,line:number,across:number,entry:ReturnType<typeof door>,height:Height){
  const threshold=metroPoint(s,across,line)
  const level=height(threshold.x,threshold.z),width=across+Math.sign(across)*1.25
  concourse(s,line,[entry],()=>level,Math.abs(width))
  const top=s.rooms.find(r=>r.zone==='passage')!
  const slope=s.rooms.find(r=>r.zone==='stairs')!
  slope.a.z=line>0?s.rooms[0].b.z:s.rooms[0].a.z
  const e=s.entrances[0]
  if(width<0){
    // На Якиманке вход слева, касса справа. Разворачиваем поперечный зал.
    top.a.x=-top.a.x
    top.b.x=-top.b.x
    const booth=s.blocks.find(o=>o.kind==='ticket')!
    booth.x=-booth.x
    const inward=e.outside.heading
    e.outside.heading=e.inside.heading
    e.inside.heading=inward
  }
  Object.assign(e.inside,threshold)
  Object.assign(e.outside,threshold)
  walls(s)
  for(const wall of s.walls){
    if(wall.a.z===top.a.z&&wall.b.z===top.b.z&&Math.abs(wall.a.x-width)<.001)wall.glass=true
  }
  // У платформ walls строит только торцы. В узких хвостах со стороны
  // служебного объёма нужна ещё продольная стенка, вдоль пути она открыта.
  for(const r of s.rooms){
    if(r===s.rooms[0]||r.zone!=='platform')continue
    const x=Math.sign(r.a.x)*pierOuter
    s.walls.push({a:{...r.a,x},b:{...r.b,x},height:3.3,glass:false})
  }
}

export function northStations(height:Height):[MetroStation,MetroStation]{
  // Восточный путь 106117421 проходит через (-761.4,3340.3).
  // Остров сдвинут от него на 9,57 м влево. Торцы и ширина оценены.
  const sh=station('shabolovskaya','Шаболовская',46.5,
    {x:-780.4,z:3261.1},{x:-761.4,z:3421.8},8.1,height)
  pylons(sh,13)
  pavilion(sh,140.5,17.3,door(34508,-739.6,3479.1),height)

  // Продление последней дуги до павильона infill 16678. Точка 15795
  // южнее площади относится к Кольцевой и в этот маршрут не включена.
  const ok=station('oktyabrskaya','Октябрьская',50,
    {x:-534.85,z:2154.1},{x:-669.15,z:2244.7},8.1,height)
  pylons(ok,21)
  pavilion(ok,-180.5,-16.1,door(2511,-447.9,2091),height)
  return [ok,sh]
}

// Ось между путями, с севера на юг. По линии 106117421 из местной
// выборки OSM с поправкой на междупутье. До первой точки выборки
// (-749.7,2322.1) — оценка выхода из радиальной «Октябрьской».
export function northTunnels(ok:MetroStation,sh:MetroStation,len:MetroStation){
  return [
    tunnel(ok,sh,[[-714.8,2277.5],[-755.8,2316.4],[-783,2349.1],[-805.6,2384.7],
      [-824.2,2422.6],[-838.9,2462.1],[-849.5,2503],[-855.7,2544.7],[-857.8,2586.7],
      [-855.3,2629],[-850.4,2670.5]]),
    tunnel(sh,len,[[-758,3450.4],[-755.2,3491.3],[-756.5,3532.2],[-762.2,3572.6],
      [-772.1,3612.3],[-786.1,3650.8],[-804,3687.6],[-825.6,3722.4],[-848.8,3756.1],
      [-1187.6,4251.8],[-1210.6,4285.3],[-1234.9,4315.1],[-1262.1,4342.3],
      [-1291.8,4366.6],[-1323.8,4388.2],[-1357.8,4406.4],[-1393.4,4421.3],
      [-1430.4,4432.5],[-1468.2,4440.2],[-1506.5,4443.6],[-1711.3,4447.6],
      [-1751.1,4450.1],[-1790.6,4456.7],[-1829.3,4467.1],[-1866.6,4481.2],
      [-1902.4,4498.8],[-1936.6,4520.1],[-1968.2,4544.6],[-1997,4572.6]])
  ]
}
