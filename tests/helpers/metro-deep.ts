import {stations} from '../../src/metro/line.ts'
import type {Gate} from '../../src/metro/gates.ts'
import {stairPoint} from '../../src/metro/layout.ts'
import type {Vec} from '../../src/math.ts'

// Пешеходный указатель. Все точки проходятся с обычной проверкой коллизий.
export function route(g:Gate,out=false){
  const n=g.number,s=stations[g.station],x=out?.9:-.9
  const path:Vec[]=[]
  const add=(x:number,z:number)=>path.push({x,z})
  if(g.station===1){
    const p=out?g.back:g.door
    if(n>2){add(-8.5,p.z);add(-8.5,-198)}
    else add(p.x,-200)
    if(p.x>15)add(13,-200)
    add(x,-198)
  }else{
    path.push(stairPoint(g,1),stairPoint(g,10))
    if(g.station===2)add(g.door.x,-217)
    if(g.station===3){
      if(n>=3)add(29,-179)
      add(n>=3?29:n===1?-41:-51,-167)
    }
    if(g.station===4){
      if(n===4||n===5)add(121,-100)
      if(n>=3){add(n===3?119:121,-119);add(96,-119);add(96,-158)}
      if(n===2)add(82,-158)
      if(n>=2)add(36,-158)
      add(n===1?-22:36,-181)
    }
    if(g.station===5){
      if(n<3){add(g.door.x,-159.5);add(-109,-159.5)}
      add(-109,-174)
      add(x,-174)
    }else add(x,g.station===2?-217:g.station===3?-167:-181)
  }
  add(x,s.top-8);add(x,s.top-2);add(x,s.bottom+2)
  const z=g.station===3?-27:g.station===4?-47.25:g.station===2?-73:-69
  add(x,z)
  return out?path.reverse():path
}
