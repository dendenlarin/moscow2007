import {foundation} from './landmarks.ts'
import {inside} from '../math.ts'
import type {Feature} from './tiles.ts'

// 19А, OSM 99234498. От северного угла вдоль кромки навеса к кассе,
// положительная глубина — к проспекту. Марка известна на 01.07.2012.
const origin={x:-2674.5,z:6119.7},turn=Math.atan2(-14.4,-2.6)
const c=Math.cos(turn),s=Math.sin(turn)
const point=(u:number,d:number)=>({x:origin.x+u*c+d*s,z:origin.z-u*s+d*c})
const ring=(...points:number[][])=>points.flatMap(([u,d])=>{
  const {x,z}=point(u,d)
  return [x,z]
})

// Полоса между проездами 99234500 и 314797474. Отдельных точек ТРК
// в плане нет. Стела стоит за концом ограды 314797471 до тротуара.
const bays=[5.55,11.25].map((u,i)=>{
  const side=i?1:-1,post=u+side*.64
  return {u,post,pump:point(u-side*.46,i?-.1:0),front:point(post,-.23),back:point(post,-6.24)}
})
const pylon=point(19.2,5.94)

// Сплошная часть у точки киоска 14523302818. Перед ней поворачивает
// проезд 314797473.
const left=18.55,right=22.12,front=-3.23,rear=-6.54

// Убрать случайный декор и парковку, сохранить проезды и соседний бокс.
const gasStationSite=ring([-2.3,-.25],[-1,-7.12],[22.55,-7.12],[22.55,3.8],
  [20.6,6.87],[17.8,6.87],[16.65,5.56],[1.3,5.56],[-3.1,6.64])

export const station={origin,turn,ring,bays,pylon,left,right,front,rear,gasStationSite}
export const isFillingStation=(f:Feature)=>f.seed===12994&&f.house?.no==='19А'&&f.house.street==='проспект 60-летия Октября'
export const atStation=(x:number,z:number)=>x> -2694&&x< -2654&&z>6110&&z<6147&&inside(x,z,gasStationSite)

// В плане здания хранится кровля. Препятствиями для машины служат
// касса, стела, стойки и раздаточные колонки. Оси под навесом свободны.
const local={...origin,rotation:turn}
export const stationBases=[
  foundation(local,(left+right)/2,(rear+front)/2,right-left,front-rear,4.35),
  foundation({...pylon,rotation:turn+.58},0,0,1.62,.54,5.89),
  ...bays.flatMap(({post,pump})=>[
    foundation(local,post,-.23,.46,.46,4.35),foundation(local,post,-6.24,.46,.46,4.35),
    foundation({...pump,rotation:turn},0,0,1.12,.72,2.1)
  ])
]
