import type {AddressInfo} from './addresses.ts'
import {CITY_YEAR,CURRENT,DISPUTED,HAS_HEIGHT,RESIDENTIAL,STUDY,TOWER} from './houses.ts'
import {decodeFeature,HOUSE,PATH,YARD,type Feature} from './tiles.ts'

// Академический, запад. Надземные этажи по карточкам МКД, высота по
// шагу scripts/housing.py. Дальний блок хранит другой центр и целые метры.
const floors=[
  {i:395,way:30350523,street:'улица Кедрова',no:'4 к2',year:1959,x:-3471.2,z:7141.25,old:6,raw:19.3,
    levels:5,height:16.2,pin:[-3471,7141],far:[-3471,7141,48,18,19,42]},
  {i:399,way:30350528,street:'улица Ивана Бабушкина',no:'11/2',year:1955,x:-3573.7,z:7086.95,old:6,raw:22.1,
    levels:5,height:18.5,pin:[-3576,7083],far:[-3575,7095,57,37,22,177]},
  {i:400,way:30350529,street:'улица Ивана Бабушкина',no:'13 к1',year:1955,x:-3620.25,z:7159.05,old:6,raw:22.1,
    levels:5,height:18.5,pin:[-3621,7160],far:[-3614,7159,43,36,22,169]},
  {i:640,way:36455491,street:'проспект 60-летия Октября',no:'12',year:1963,x:-2853.7,z:6447.05,old:10,raw:30.4,
    levels:9,height:27.5,pin:[-2854,6447],far:[-2854,6447,29,16,30,147]},
  {i:688,way:44859559,street:'улица Губкина',no:'14',year:1988,x:-3293.1,z:6302.55,old:15,raw:47,
    levels:14,height:44,pin:[-3293,6302],far:[-3293,6303,67,17,47,66]}
]

export function academicWestHeight(x:number,z:number,w:number,d:number,h:number,attr:number){
  for(const {far:p,height} of floors){
    if(x===p[0]&&z===p[1]&&w===p[2]&&d===p[3]&&h===p[4]&&attr===p[5])return height
  }
  return h
}

export function academicWestAddress(a:AddressInfo){
  if(a.x< -3700||a.x> -2800||a.z<6300||a.z>=7220)return
  for(const {street,no,year,old,levels,pin:[x,z]} of floors){
    if(a.street===street&&a.no===no&&a.year===year&&a.levels===old&&a.x===x&&a.z===z&&!(a.flags&HAS_HEIGHT)){
      a.levels=levels
      return
    }
  }
  // Номер повторён на малом строении. Переносим метку и профиль целиком
  // на основной корпус из плана 31.12.2012, не переносим чужой обмер.
  if(a.street==='Профсоюзная улица'&&a.no==='8 к2'&&a.x===-3251&&a.z===7084&&a.levels===1)
    Object.assign(a,{x:-3182,z:7075,year:1975,levels:16,flags:CURRENT|RESIDENTIAL|DISPUTED|CITY_YEAR|2,height:0}) // 107572769
  if(a.street==='улица Вавилова'&&a.no==='57 с2'&&a.x===-3656&&a.z===6658&&a.year===2003)
    Object.assign(a,{x:-3627,z:6604,year:2007,levels:6,flags:TOWER|STUDY|2,height:0}) // 35575165
  if(a.street==='Черёмушкинский проезд'&&a.no==='5'&&a.x===-2985&&a.z===6503&&a.levels===2)
    Object.assign(a,{x:-2981,z:6475,year:0,levels:5,flags:CURRENT|2,height:0}) // 35604077
}

type Layer=(Feature|undefined)[]
function shape(kind:number,style:number,dm:number,seed:number,p:number[]){
  const row=[kind,style,dm,seed]
  for(let i=0;i<p.length;i++)row.push(Math.round(10*p[i])-(i<2?0:Math.round(10*p[i-2])))
  return decodeFeature(row,0,0)
}

// OSM 20.03.2010, те же вершины 31.12.2012 и 01.01.2016.
// Отметка одного этажа появилась 24.11.2015. Она задаёт лишь масштаб
// низкого объёма, этажность эпохи и назначение оставлены неизвестными.
const plans=[
  [52879905,-3109.6,6388.1,-3100,6429.9,-3105.3,6431.1,-3114.8,6389.2],
  [52879906,-3031.1,6407.5,-3023.7,6405,-3014.5,6431.8,-3021.9,6434.3],
  [52879907,-3091.9,6412.7,-3080.3,6410.3,-3077.8,6422.2,-3089.4,6424.6]
]

// Сохраняем исходные участки троп вне пятен с зазором 1,12 м под
// полосу шириной 1,88 м. Индексы прочих объектов слоя не сдвигаются.
const cuts:[number,number,number[],number[][]][]=[
  [1340,63,[-3168.4,6451.3,-3117.7,6433.9,-3098.5,6427.4,-3042,6408.5],[
    [-3168.4,6451.3,-3117.7,6433.9,-3106.7,6430.2],[-3099.4,6427.7,-3098.5,6427.4,-3090.5,6424.7],
    [-3077.1,6420.2,-3042,6408.5]]],
  [1343,34564,[-3082.8,6453,-3093.1,6432.1,-3098.5,6427.4,-3108.7,6421.3,-3115.4,6417.8,-3125.8,6409],[
    [-3082.8,6453,-3093.1,6432.1,-3098.5,6427.4,-3099.6,6426.8],
    [-3108.7,6421.3,-3115.4,6417.8,-3125.8,6409]]],
  [1347,64996,[-3082.8,6453,-3030,6434.2,-2977.3,6415.5],[
    [-3082.8,6453,-3030,6434.2,-3023.9,6432],[-3014.4,6428.7,-2977.3,6415.5]]]
]
const same=(f:Feature|undefined,kind:number,style:number,seed:number,p:number[])=>
  f?.kind===kind&&f.style===style&&f.seed===seed&&f.p.length===p.length&&p.every((a,i)=>Math.abs(a-f.p[i])<.01)

export function academicWest(homes:Layer,grounds?:Layer){
  for(const {i,way,street,no,year,x,z,old,raw,levels,height} of floors){
    const f=homes[i],a=f?.house
    if(!a||f?.kind!==HOUSE||f.seed!==(way&65535)||Math.hypot(f.x-x,f.z-z)>.01||
      a.street!==street||a.no!==no||a.year!==year||a.levels!==old||a.flags&HAS_HEIGHT||Math.abs(f.height-raw)>.01)continue
    a.levels=levels
    f.height=height
  }
  // Пятна и пересекающие их тропы заменяются вместе. При чтении только
  // исходных профилей без слоя земли сохраняем состав каталога.
  if(!grounds)return
  const neighbor=homes[1054]
  if(neighbor?.kind!==HOUSE||neighbor.seed!==(52879908&65535)||Math.hypot(neighbor.x+2963.55,neighbor.z-6390.35)>.01)return
  const add=plans.map(([id,...p])=>shape(HOUSE,7,31,id&65535,p))
  if(homes.some(f=>f?.kind===HOUSE&&add.some(a=>a.minX<f.maxX&&a.maxX>f.minX&&a.minZ<f.maxZ&&a.maxZ>f.minZ)))return
  const walk=grounds[20718]
  if(walk&&!same(walk,YARD,14,32741,[-3099.1,6427.1,-3114.8,6418.1]))return
  if(!cuts.every(([i,seed,p])=>same(grounds[i],PATH,4,seed,p)))return
  // До поворота остались 7,83 м свободной дорожки к западу от 52879905.
  if(walk)grounds[20718]=shape(YARD,14,0,walk.seed,[-3108.5,6421.5,-3115.4,6417.8])
  for(const [i,seed,,parts] of cuts){
    const [first,...rest]=parts.map(p=>shape(PATH,4,0,seed,p))
    grounds[i]=first
    grounds.push(...rest)
  }
  for(const f of add){
    f.planOnly=true
    f.house={levels:0,year:0,flags:1,material:0,roof:0,walls:0,cover:0,street:'',no:''}
    homes.push(f)
  }
}
