import {dist2,type Vec} from '../math.ts'
import type {BusLine} from './bus-lines.ts'
import type {Metro,MetroId} from './metro.ts'
import type {Roads,RoadPoint} from './roads.ts'
import {carriage,platforms,tramPath} from './tram-route.ts'

export type StopPin=Vec & {
  title:string;label:string;target:RoadPoint
  color:string;number:string;note:string;entrance:boolean;station?:MetroId
  berth?:Vec & {after:string}
}
export type MapLine={
  number:string;title:string;color:string;path:readonly Vec[];stops:StopPin[]
}

// Внутри игры карта открывается по требованию. Берём уже рассчитанные пути.
// Флаг для машины ставим на дороге, точку посадки оставляем на тротуаре.
export function transitMap(g:Roads,metro:Metro,buses:readonly BusLine[]){
  const subway=(n:6|9,color:string):MapLine=>({
    number:'М'+n,title:'Метро',color,stops:[],
    path:metro.lines[n].tunnels.flatMap(t=>[t.north,...t.sections,t.south])
  })
  const tubes={6:subway(6,'#ff9d45'),9:subway(9,'#b1becd')}
  const tram:MapLine={number:'26',title:'Трамвай',color:'#ff708b',path:tramPath,stops:[]}
  const pin=(line:MapLine,p:Vec,name:string,note:string,extra:Partial<Pick<StopPin,'station'|'entrance'|'berth'>>)=>{
    const target=g.byStop(p,!!extra.station)
    if(!target)return
    const {number,color}=line
    line.stops.push({x:p.x,z:p.z,title:line.title+' '+number+' · '+name,label:name,
      target,color,number,note,entrance:false,...extra})
  }
  for(const s of metro.stations){
    const tube=tubes[s.line]
    // У обзорной метки один подъезд. С увеличением виден каждый реальный порог.
    const entries=[...s.entrances].sort((a,b)=>dist2(a,s)-dist2(b,s))
    for(const [i,e] of entries.entries()){
      pin(tube,e.outside,s.name,'Пройди пешком по лестнице или через двери. У открытого вагона нажми E или F.',{entrance:i!==0,station:s.id})
    }
  }
  function street(line:MapLine,stops:readonly {s:number;name:string}[],at:(s:number)=>Vec & {heading:number},side:number){
    for(const [i,stop] of stops.entries()){
      const {x,z,heading:h}=at(stop.s)
      // На концах круга соседние остановки могут носить одно имя.
      // Учитываем и разворот между последней и первой точками.
      const prev=stops[(i+stops.length-1)%stops.length],next=stops[(i+1)%stops.length]
      const before=next.name===stop.name
      const label=stop.name+(before?' · до разворота':prev.name===stop.name?' · после разворота':'')
      const to=next.name+(before?' · после разворота':'')
      pin(line,{x:x+Math.cos(h)*side,z:z+Math.sin(h)*side},label,
        'Дальше — '+to+'. Дождись открытых дверей и нажми E.',{berth:{x,z,after:to}})
    }
  }
  street(tram,platforms,carriage,2.1)
  const lines=[...Object.values(tubes),tram]
  for(const bus of buses){
    const path:Vec[]=[]
    for(let s=0;s<bus.length;s+=6){
      const {x,z}=bus.at(s)
      path.push({x,z})
    }
    path.push(path[0])
    const line:MapLine={number:bus.route,title:bus.kind==='bus'?'Автобус':'Маршрутка',
      color:bus.kind==='bus'?'#65cbff':'#aada6d',path,stops:[]}
    street(line,bus.stops,bus.at,2.6)
    lines.push(line)
  }
  return lines
}
