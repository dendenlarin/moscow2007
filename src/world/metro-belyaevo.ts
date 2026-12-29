import {concourse,metroPoint,station,tunnel,type MetroRoom,type MetroStation} from './metro.ts'
import {doors,finishStation,type Node} from './metro-south.ts'

type Height=(x:number,z:number)=>number

// Узел карты 30.12.2009 и верхние ступени в игровых XZ. Нумерация
// современная, только для сверки. Один seed может обслуживать два марша.
const beNorth:Node[]=[
  [22072,-5874.9,11835.3,[5,-5870.9,11816.1],[6,-5880.1,11843.6]],
  [22065,-5833.4,11852.1,[7,-5832.1,11834.4],[8,-5841.9,11860.1]]
]
const beSouth:Node[]=[
  [22088,-5961.5,12053.2,[1,-5957.9,12035.6],[2,-5969.1,12062.3]],
  // Верх 4 по лестнице 45564370 за павильоном остановки 44792.
  [22076,-5920.7,12070.4,[3,-5917.7,12053.6],[4,-5926.8,12082.2]]
]
const koNorth:Node[]=[
  [5418,-6347.3,12903.7,[5,-6342.4,12903.3]],
  [6807,-6359.7,12876.2,[6,-6363.3,12855.8]],
  [11969,-6336.4,12832,[7,-6344.4,12814.9]],
  [12762,-6306.2,12843.4,[8,-6296.9,12834.8]],
  [40579,-6249.4,12934.8,[10,-6265,12927.8],[9,-6304.4,12914]]
]
const koSouth:Node[]=[
  // Пара 1/2 в игре снаружи сплошного контура торгового ряда.
  [40583,-6354.1,13173.7,[2,-6341.7,13157.6],[1,-6323.6,13111.8]],
  [40587,-6440.5,13125.5,[3,-6435.6,13118.4],[4,-6418.5,13076.6]]
]
export const belyaevoNodes=[...beNorth,...beSouth,...koNorth,...koSouth]

// При поперечном уклоне отсчитываем заглубление перехода от низкой
// стороны улицы. Для каждой верхней ступени остаётся её собственный Y.
export function crossing(s:MetroStation,line:number,nodes:Node[],height:Height){
  const entries=doors(nodes),axis=metroPoint(s,0,line)
  const low=Math.min(height(axis.x,axis.z),...entries.map(p=>height(p.x,p.z)))
  concourse(s,line,entries,(x,z)=>x===axis.x&&z===axis.z?low:height(x,z))
  const hall=s.rooms.find(r=>r.zone==='passage'&&r.a.z<line&&r.b.z>line)!
  // В Беляево все четыре марша восточнее платформы. Доводим поперечный
  // зал до западного края вестибюля, сохраняя восточную стену на месте.
  if(hall.a.x-hall.half>0){
    const lobby=s.rooms.find(r=>r.zone==='lobby'&&r.a.z*line>0)!
    const end=hall.a.x+hall.half
    hall.half=(end+lobby.half)/2
    hall.a.x=hall.b.x=end-hall.half
  }
  return hall
}

// Продолжение северного перехода Конькова за ул. Островитянова.
// Лестницы 7 и 8 вынесены к торцам занятого строением тротуара.
function ostrovityanova(s:MetroStation,hall:MetroRoom){
  const far=s.rooms.filter(r=>r.zone==='stairs'&&r.a.z< -160)
  const left=Math.min(...far.map(r=>r.a.x-r.half))-.35,right=3.68
  const x=(left+right)/2,y=hall.a.y,height=hall.height
  const a={x,y,z:-170.05},b={x,y,z:-164.95}
  s.rooms.push({zone:'passage',a,b,half:(right-left)/2,height},
    {zone:'passage',a:{x:0,y,z:b.z},b:{x:0,y,z:hall.a.z},half:2.55,height})
  for(const r of far)r.b.z=a.z
}

export function belyaevoStations(height:Height):[MetroStation,MetroStation]{
  // Середины коротких сторон платформ OSM 294407638 и 45768557.
  const be=station('belyaevo','Беляево',12,
    {x:-5909.82,z:11859.86},{x:-5968.22,z:12007.58},5,height)
  be.blocks=be.blocks.filter(o=>o.kind!=='column'||Math.abs(o.z)<=50)
  for(const o of be.blocks){
    if(o.kind==='column'){o.z*=1.5;o.w=o.d=.62}
    if(o.kind==='bench')o.z=6*Math.round(o.z/6)
  }
  crossing(be,-118,beNorth,height)
  crossing(be,116.4,beSouth,height)
  finishStation(be)
  // Три одинаковые ленты ЛТ-5 только на севере. Наружные стены
  // уже построены по полному маршу, внутри остаются лишь балюстрады.
  const lift=be.rooms.find(r=>r.zone==='stairs'&&r.a.y===be.y&&r.a.z<0)!
  lift.half/=3
  for(const x of [-2*lift.half,2*lift.half])
    be.rooms.push({...lift,a:{...lift.a,x},b:{...lift.b,x}})

  // При справочных 8 м на востоке потолок выше тротуара. Даём запас
  // под всей шириной перехода и сохраняем зазор над обоими путями.
  const ko=station('konkovo','Коньково',10.6,
    {x:-6333.79,z:12932.29},{x:-6391.57,z:13078.38},5,height)
  ko.rooms[0].height=6.1
  ko.blocks.length=0
  // Узкие пары скамеек с указателями. По оси остаётся проход.
  for(const z of [-63,-45,-27,-9,9,27,45,63])for(const x of [-.97,.97])
    ko.blocks.push({kind:'bench',x,y:ko.y,z,w:.6,d:2.26})
  const north=crossing(ko,-122,koNorth,height)
  crossing(ko,115.5,koSouth,height)
  ostrovityanova(ko,north)
  finishStation(ko)
  return [be,ko]
}

// Основные пути 106124992/106124993 и 106124995/91861742. Добавочные
// точки на прямых ограничивают изгиб при сглаживании. После Беляева
// прямая до Конькова, оба направления получают общий профиль.
export function belyaevoTunnels(ka:MetroStation,be:MetroStation,ko:MetroStation){
  return [
    tunnel(ka,be,[[-5143,10571],[-5206,10674],[-5242.9,10734.65],[-5272.8,10777.8],
      [-5472.05,11046.4],[-5505.55,11095.35],[-5548,11165.4],[-5712.76,11437.35],
      [-5755.2,11507.4],[-5799.95,11594.05],[-5839.7,11682.45]]),
    tunnel(be,ko,[])
  ]
}
