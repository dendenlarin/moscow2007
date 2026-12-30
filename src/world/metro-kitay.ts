import {clamp,mix} from '../math.ts'
import {station,trackOffset,tunnel,type MetroStation} from './metro.ts'
import {hallNorth as west,hallSouth as east,islandHalf,bridgeHalf,bridgeZ,crossing} from './metro-tretyakov.ts'
import {pierOuter} from './metro-north.ts'
import {kitayEntrances} from './metro-kitay-entrances.ts'

// Локальная +Z смотрит по ходу к Третьяковской. Общая ось между
// путями КРЛ. У обоих островов рабочая кромка в сторону местной +X.
export {west,east}
export const kitayEnd=78
export const kitayCenter={x:808,z:-598,yaw:.55}
type Height=(x:number,z:number)=>number

function island(s:MetroStation,c:number){
  const y=s.y,l=s.halfLength,k=c===west?1:-1
  const floor=(left:number,right:number,a:number,b:number,h=5.75)=>{
    const x=(left+right)/2
    s.rooms.push({zone:'platform',a:{x,y,z:a},b:{x,y,z:b},half:(right-left)/2,height:h})
  }
  const left=c-islandHalf,right=c+islandHalf,a=bridgeZ-bridgeHalf,b=bridgeZ+bridgeHalf
  floor(left,right,-kitayEnd,a)
  floor(left,right,b,kitayEnd)
  // Вместо нижних ступеней мостика нет второго пола. Под высоким
  // пролётом остаётся вся полоса посадки, включая ближайшую дверь.
  floor(left,c+(k>0?.84:-pierOuter),a,b)
  floor(c+(k>0?pierOuter:-.84),right,a,b)
  const inner=c+k*pierOuter
  s.walls.push({a:{x:inner,y,z:a},b:{x:inner,y,z:b},height:2.7,glass:false})
  for(const side of [-1,1]){
    const x=c+side*pierOuter,u=c+side*islandHalf
    for(const [a,b] of [[-l,-kitayEnd],[kitayEnd,l]]){
      floor(Math.min(x,u),Math.max(x,u),a,b,4.85)
      s.walls.push({a:{x,y,z:a},b:{x,y,z:b},height:3.3,glass:false})
    }
    for(let i=-10;i<=14;i++){
      const z=bridgeZ+(i+.5)*6
      s.blocks.push({kind:'column',x:c+side*4.35,y,z,w:1.55,d:1.62})
    }
  }
}

export function kitayStation(height:Height){
  const {x,z,yaw}=kitayCenter
  const at=(d:number)=>({x:x+d*Math.sin(yaw),z:z+d*Math.cos(yaw)})
  const s=station('kitaygorod','Китай-город',29,at(-81),at(81),east+islandHalf,height)
  s.rooms.length=s.blocks.length=0
  for(const c of [west,east])island(s,c)
  kitayEntrances(s,height)
  const y=s.y+5.4
  crossing(s,bridgeZ,bridgeHalf,[[west-.7,s.y],[west+.45,s.y],[west+10.3,y],
    [east-10.3,y],[east-.45,s.y],[east+.7,s.y]])
  return s
}

// Игровая трасса. Прямые вставки согласованы с торцами обоих залов,
// между ними две дуги и прямой отрезок под Москвой-рекой.
export function kitayTunnel(kg:MetroStation,tr:MetroStation){
  const link=tunnel(kg,tr,[[928.22,-401.92],[958.09,-344.23],[979.34,-282.84],[991.53,-219.02],
    [1001.18,-136.59],[1064.48,404.2],[1074.12,486.63],[1076.27,567.43],[1063.93,647.31],
    [1037.5,723.69],[997.84,794.11],[946.21,856.3],[884.29,908.26],[814.08,948.29],
    [737.84,975.13],[658.03,987.89]])
  const length=link.length-kg.halfLength-tr.halfLength
  const ease=(v:number)=>{const a=clamp(v,0,1);return a*a*(3-2*a)}
  for(const p of link.sections){
    const d=p.distance-kg.halfLength,r=Math.min(d,length-d)
    // Выходим на постоянный уклон до русла. Последние 120 м плавно
    // переходим на уровень действующего пути, без излома у платформы.
    const slope=(r<120?r*r/240:r-60)/(length-120)
    p.y=mix(kg.y,tr.y,d<length/2?slope:1-slope)
    const half=d<length/2?trackOffset(kg):trackOffset(tr)
    p.offset=mix(half,10.6,ease((r-120)/380))
  }
  return link
}
