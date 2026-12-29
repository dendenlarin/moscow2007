import {dir,distance,mix} from '../math.ts'
import {concourse,metroPoint,station,tunnel,type MetroStation} from './metro.ts'
import {doors,finishStation,type Node} from './metro-south.ts'

// В archive/-3_8 на 30.12.2009 один знак. Оба старых павильона выходят
// в один переход. Верх и направление маршей по OSM на 20.02.2011,
// до сноса нечётного павильона. Номера только для сопоставления.
export const bitzaNodes:Node[]=[
  [11380,-4235.9,16532.8,[2,-4225.96,16536.98],[3,-4237.92,16481.63]]
]
const ends=[{x:-4240.35,z:16531.71},{x:-4222.81,z:16487.26}]

export function bitzaStation(height:(x:number,z:number)=>number):MetroStation{
  // Середины коротких сторон острова 410732309. +Z к закрытому торцу.
  const s=station('novoyasenevskaya','Новоясеневская',7,
    {x:-4211.25,z:16531.925},{x:-4089.415,z:16645.525},5,height)
  s.blocks=s.blocks.filter(o=>o.kind!=='column'||Math.abs(o.z)<=50)
  for(const o of s.blocks){
    o.x=Math.sign(o.x)*2.95
    if(o.kind==='column'){o.z*=1.5;o.w=o.d=.6}
    if(o.kind==='bench')o.z=6*Math.round(o.z/6)
  }

  // Середина между нижними узлами двух лестниц. Отметку перехода
  // задаёт низкая сторона проспекта, у каждого порога своя земля.
  const line=-113.45,axis=metroPoint(s,0,line)
  const low=Math.min(height(axis.x,axis.z),...ends.map(p=>height(p.x,p.z)))
  const entries=doors(bitzaNodes).map((d,i)=>({...d,bottom:ends[i]}))
  concourse(s,line,entries,(x,z)=>x===axis.x&&z===axis.z?low:height(x,z))

  // Проспект поворачивает относительно оси зала. Отмеряем проступи
  // вдоль наклонной в плане оси. Дальше до перехода идём по горизонтали.
  for(const r of s.rooms.filter(r=>r.zone==='stairs'&&r.a.y>s.y)){
    const {a,b,height}=r
    const run=Math.round((a.y-b.y)/.155)*.325,t=run/distance(a,b)
    const foot={x:mix(a.x,b.x,t),y:b.y,z:mix(a.z,b.z,t)}
    // У юго-западного павильона оставляем место до кромки проезжей части.
    r.half=a.x<0?1.8:2.6
    r.b=foot
    s.rooms.push({zone:'passage',a:foot,b:{...b,x:foot.x},half:r.half,height})
  }
  finishStation(s)
  return s
}

// Поперечные края выреза перпендикулярны направлению марша.
// Ширина комнаты измеряется по местной X, у павильона — поперёк лестницы.
export function bitzaPortals(s:MetroStation){
  if(s.id!=='novoyasenevskaya')return []
  const runs=s.rooms.filter(r=>r.zone==='stairs'&&r.a.y>s.y)
  return s.entrances.map((e,i)=>{
    const {a,b,half:width}=runs[i],axis=dir(e.inside.heading)
    const top={x:e.x,y:a.y,z:e.z},bottom={...metroPoint(s,b.x,b.z),y:b.y}
    const run=distance(top,bottom),half=width*Math.abs(b.z-a.z)/run,w=half+.12
    const at=(d:number,u:number)=>[top.x+d*axis.x-u*axis.z,top.z+d*axis.z+u*axis.x]
    const ring=[...at(.15,-w),...at(.15,w),...at(run,w),...at(run,-w)]
    return {e,top,bottom,half,ring}
  })
}

// Середины между пассажирскими путями 23963864 и 452882337.
// Поворот сглажен по дуге R ≈ 470 м. Две точки на каждой оси
// сохраняют прямые под обоими переходами.
export function bitzaTunnel(ya:MetroStation,bi:MetroStation){
  const on=(s:MetroStation,d:number)=>{
    const p=metroPoint(s,0,Math.sign(d)*s.halfLength+d)
    return [p.x,p.z]
  }
  return tunnel(ya,bi,[on(ya,50),on(ya,85),[-5199.34,16088.86],[-5080,16134.39],
    [-4483.3,16362.06],[-4416.97,16387.37],[-4383.61,16401.6],[-4351.44,16418.36],
    [-4320.67,16437.54],[-4291.47,16459.04],on(bi,-72.13),on(bi,-39)])
}
