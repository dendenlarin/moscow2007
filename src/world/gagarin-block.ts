import {along,segmentDistance2} from '../math.ts'
import {decodeFeature,HOUSE,PATH,type Feature} from './tiles.ts'

// Вавилова, чётная сторона. Архивные двойники этих трёх домов уже сняты
// в housing/-2_2. Нумерация стен идёт от предыдущей вершины к текущей.
const homes=[
  {index:26,way:32565694,no:'8',x:-2152.9,z:4881.8,first:[-2134.3,4866.3],
    wall:[-2146.2,4888.2,-2163.7,4905.7],doors:[3,28]},
  {index:55,way:32565696,no:'10',x:-2204.55,z:4947.1,first:[-2192.2,4923.7],
    wall:[-2216.9,4970.5,-2205.8,4920.7],doors:[3,85,3,255,3,425]},
  {index:56,way:32565698,no:'12',x:-2250.9,z:4992.65,first:[-2239.5,4968.9],
    wall:[-2262.3,5016.5,-2252.2,4966.3],doors:[3,86,3,256,3,427]}
] as const

export function gagarinHome(f:Feature){
  if(f.house?.street!=='улица Вавилова'||f.kind!==HOUSE||f.arcade||f.volumes||f.holes)return
  const h=homes.find(o=>o.no===f.house!.no)
  const d=f.entrances
  if(!h||f.seed!==(h.way&65535)||Math.hypot(f.x-h.x,f.z-h.z)>.1||
     f.p.length!==(h.no==='8'?16:8)||f.house.levels!==(h.no==='8'?16:5)||
     Math.hypot(f.p[0]-h.first[0],f.p[1]-h.first[1])>.1||
     !h.wall.every((v,i)=>Math.abs(f.p[4+i]-v)<.1)||
     !d||d.length!==h.doors.length||!h.doors.every((v,i)=>d[i]===v))return
  return h
}

type Layer=(Feature|undefined)[]
type Point=[number,number]

// Только пешеходное покрытие. PATH 4 виден карте и учитывается при
// расстановке деревьев и припаркованных машин. Проезжую часть не создаём.
export function gagarinWalks(layers:Layer[]){
  const [,infill,houses,grounds]=layers
  if(!grounds||!houses)return
  const [tower,ten,twelve]=homes.map(h=>{
    const f=houses[h.index]
    return f&&gagarinHome(f)===h?f:undefined
  })
  if(!tower&&!ten&&!twelve)return
  const paths=grounds.filter((o):o is Feature=>o?.kind===PATH&&o.minX< -2110&&o.maxX> -2280&&o.minZ<5025&&o.maxZ>4810)
  const at=(seed:number,x:number,z:number)=>paths.find(f=>f.seed===seed&&
    Math.hypot(f.p[0]-x,f.p[1]-z)<.12)
  const paved=(x:number,z:number)=>paths.some(f=>{
    const p=f.p
    for(let i=2;i<p.length;i+=2)
      if(segmentDistance2(x,z,p[i-2],p[i-1],p[i],p[i+1])<.9**2)return true
    return false
  })
  function add(seed:number,points:Point[]){
    // Учитываем и повторное применение, и появление линии в новом срезе.
    const [[x,z],[u,v]]=points
    if(paved((x+u)/2,(z+v)/2))return
    const row=[PATH,4,0,seed]
    let a=0,b=0
    for(const [x,z] of points){
      const i=Math.round(10*x),j=Math.round(10*z)
      row.push(i-a,j-b)
      a=i;b=j
    }
    grounds.push(decodeFeature(row,0,0))
  }

  // От наружной точки южного павильона по следу 193363709, 107335811
  // и 94995581. Хорда прямо к проезду прошла бы через Ленинский, 39Б.
  const start=at(29155,-2192.1,4848.7)
  if(start&&infill?.[204]?.seed===48338&&infill[206]?.seed===53378)
    add(32509,[[-2192,4819.3],[-2198.8,4826.5],[-2205.7,4835.2],[-2192.1,4848.7]])
  // У дома 8 идём с северо-востока. Линия отодвинута от угла контура
  // 9600. От стоянки до двери уже проложена дорожка 536297243.
  if(tower&&start&&Math.hypot(start.p[2]+2168.5,start.p[3]-4873)<.12&&
     at(16154,-2122,4885.1)&&at(16155,-2148,4890.4)&&at(28857,-2118.4,4878.5))
    add(28785,[[-2168.5,4873],[-2145,4848.3],[-2142,4851.7],[-2118.4,4878.5],
      [-2124.2,4882.9],[-2122,4885.1]])

  const a=at(5224,-2214.5,4918.3),b=at(14793,-2265.7,4968.8)
  // Короткое звено вдоль кромки площадки 193363718 по оси 48917993.
  if(ten&&twelve&&a&&b)
    add(28137,[[-2214.5,4918.3],[-2243.1,4946.5],[-2265.7,4968.8]])

  function approaches(f:Feature,lane:Feature){
    if(lane.style!==2||lane.p.length!==4)return
    const p=f.p,dx=p[6]-p[4],dz=p[7]-p[5],w=Math.hypot(dx,dz)
    const [u,v,s,t]=lane.p
    // Начало на отмостке, чуть дальше точки landing (1,31 м).
    // Общий алгоритм видит близкий PATH и не кладёт вторую полосу.
    const doors=f.entrances!
    for(let i=1;i<doors.length;i+=2){
      const d=doors[i]*.1
      const x=p[4]+(dx*d+dz*1.65)/w,z=p[5]+(dz*d-dx*1.65)/w
      const k=along(x,z,u,v,s-u,t-v),r=u+k*(s-u),q=v+k*(t-v)
      if(Math.hypot(r-x,q-z)<12&&(r-x)*dz-(q-z)*dx>4*w)
        add(f.seed,[[x,z],[r,q]])
    }
  }
  if(ten&&a)approaches(ten,a)
  if(twelve&&b)approaches(twelve,b)
}
