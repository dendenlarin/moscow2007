import {distance,dist2,gridKey,type Vec} from '../math.ts'
import {bitAway,bitFoot,bitMetro,bitTransit,cleanName,memberColor,type CityPlayer,type Member} from '../net/protocol.ts'

type Session={connected:boolean;common:boolean;id:number;cityPlayers:readonly CityPlayer[];members:readonly Member[]}
export type CityEntry=CityPlayer&{self:boolean;color:string;meters:number}

export function cityEntries(net:Session,origin:Vec):CityEntry[]{
  if(!net.connected)return []
  // В Москве members содержит только соседей. В комнате это весь её состав.
  const entries:CityEntry[]=[]
  for(const p of net.cityPlayers){
    if(!net.common&&!net.members.some(m=>m.online&&m.id===p.id&&m.slot===p.slot&&m.name===p.name))continue
    if(!Number.isFinite(p.x)||!Number.isFinite(p.z))continue
    const self=p.id===net.id
    entries.push({...p,self,name:cleanName(p.name)||'Игрок '+(p.slot+1),
      color:self?'#ffc04a':memberColor(p.slot),meters:self?0:distance(origin,p)})
  }
  return entries
}

export function playerState(p:CityPlayer){
  if(p.f&bitAway)return 'В меню'
  if(p.driver)return 'Пассажир'
  if(p.f&bitMetro)return 'В метро'
  if(p.f&bitTransit)return 'В транспорте'
  return p.f&bitFoot?'Пешком':'За рулём'
}

export function nearestFirst(a:CityEntry,b:CityEntry){
  return Number(b.self)-Number(a.self)||a.meters-b.meters||a.slot-b.slot
}

// Оставляем запас под панель инструментов, имена и нижнюю подпись карты.
export function playersView(entries:readonly CityEntry[],me:Vec,w:number,h:number){
  let l=me.x,r=l,t=me.z,b=t
  for(const p of entries)if(!p.self){
    l=Math.min(l,p.x);r=Math.max(r,p.x)
    t=Math.min(t,p.z);b=Math.max(b,p.z)
  }
  return {center:{x:(l+r)/2,z:(t+b)/2},
    k:Math.min(.4,Math.max(80,w-176)/(r-l||1),Math.max(60,h-188)/(b-t||1))}
}

export type Pin=Vec&{anchor:Vec;players:CityEntry[]}
export function playerPins(entries:readonly CityEntry[],project:(p:Vec)=>Vec,me:Vec,w:number,h:number,focus?:number){
  const cells=new Map<number,Pin>()
  const size=23
  function add(p:CityEntry){
    if(p.self)return
    const anchor=project(p)
    if(Math.abs(anchor.x)>w/2||Math.abs(anchor.z)>h/2)return
    // Пассажир и водитель могут совпасть с собственной стрелкой.
    const point=dist2(anchor,me)<26**2?{x:me.x+(me.x>w/2-40?-28:28),z:anchor.z}:anchor
    const i=Math.floor(point.x/size),j=Math.floor(point.z/size)
    let pin:Pin|undefined
    for(let x=i-1;x<=i+1&&!pin;x++)for(let z=j-1;z<=j+1;z++){
      const q=cells.get(gridKey(x,z))
      if(q&&Math.abs(q.x-point.x)<size&&Math.abs(q.z-point.z)<size){pin=q;break}
    }
    if(!pin){
      pin={x:point.x,z:point.z,anchor,players:[]}
      cells.set(gridKey(i,j),pin)
    }
    pin.players.push(p)
  }
  const first=focus===undefined?undefined:entries.find(p=>p.id===focus)
  if(first)add(first)
  for(const p of entries)if(p!==first)add(p)
  return [...cells.values()]
}
