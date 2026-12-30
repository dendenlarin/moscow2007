import {gridKey} from '../math.ts'
import {CELL} from '../world/roads.ts'
import {ground,relief} from '../world/relief.ts'
import {deepLevel} from '../world/metro-deep-doors.ts'
import type {MetroStation} from '../world/metro.ts'
import {Elevation} from '../render/architecture.ts'
import type {Batch} from '../render/batch.ts'
import type {Decor} from '../render/streets.ts'
import type {Address} from '../render/plates.ts'
import {gates} from './gates.ts'
import {landing,pavement,porchHalf,porchRun,stairsHalf,stairsRun} from './layout.ts'

const metal=0x5e6565,stone=0xb6aaa0
// При добавлении станции на другой улице проходы тоже остаются свободны.
// Учитываем соседнюю ячейку, если марш пересекает границу.
const nearGate=new Map<number,typeof gates>()
const reach=Math.ceil(Math.hypot(stairsRun+1,3.15))
for(const g of gates){
  for(let i=Math.floor((g.x-reach)/CELL);i*CELL<=g.x+reach;i++)
    for(let j=Math.floor((g.z-reach)/CELL);j*CELL<=g.z+reach;j++){
      const key=gridKey(i,j),list=nearGate.get(key)
      if(list)list.push(g)
      else nearGate.set(key,[g])
    }
}
export function byStairs(x:number,z:number){
  const nearby=nearGate.get(gridKey(Math.floor(x/CELL),Math.floor(z/CELL)))
  return nearby?.some(g=>{
    const a=x-g.x,b=z-g.z,u=Math.cos(g.yaw),v=Math.sin(g.yaw)
    const t=a*v+b*u
    return Math.abs(a*u-b*v)<3.15&&t> -3.6&&t<(g.station===1?1.5:stairsRun+1)
  })??false
}

// Батч города и закрытая копия у дальней станции используют одни проступи.
// Высота ног проходит через середину каждой, в начале и конце полуступень.
function flight(a:Elevation,drop:number){
  const b=a.b,w=stairsHalf,n=Math.ceil(drop/.17),step=drop/n
  const run=stairsRun-landing
  for(let i=0;i<=n;i++){
    const t=landing+i*run/n,y=-Math.min(i+.5,n)*step,prev=-Math.max(i-.5,0)*step
    b.quad(a.pt(-w,prev,-t),a.pt(w,prev,-t),a.pt(w,y,-t),a.pt(-w,y,-t),0x726660)
    if(i===n)break
    const end=t+run/n
    b.quad(a.pt(-w,y,-t),a.pt(w,y,-t),a.pt(w,y,-end),a.pt(-w,y,-end),
      0xbab4aa)
  }
  for(const k of [-1,1]){
    a.box(k*(w+.15),-drop-.12,-stairsRun/2,.32,drop+1.12,stairsRun+.12,stone)
    a.box(k*(w+.15),1,-stairsRun/2,.4,.12,stairsRun+.18,metal)
  }
  // Низ задней стенки совпадает с потолком перехода.
  a.box(0,3.34-drop,-stairsRun-.09,2*w,drop-2.34,.22,0x726660)
}

function apron(a:Elevation,w:number,start:number,end:number){
  const edge=(x:number)=>{
    const p=a.pt(x,0,-start)
    p[1]=ground(p[0],p[2])+pavement-a.b.level!
    return p
  }
  a.b.quad(edge(-w),edge(w),a.pt(w,0,-end),a.pt(-w,0,-end),stone)
}

export function entrances(b:Batch,key:number,d?:Pick<Decor,'obstacles'>,_plates?:Address[]){
  for(const g of nearGate.get(key)??[]){
    if(gridKey(Math.floor(g.x/CELL),Math.floor(g.z/CELL))!==key)continue
    const floor=deepLevel(relief,g)
    if(floor===undefined)continue
    const a=new Elevation(b,g.x,g.z,g.yaw+Math.PI),base=b.level
    if(g.station===1){
      b.level=floor
      apron(a,porchHalf,-porchRun,0)
      // Замыкаем только перепад грунта у краёв существующего крыльца.
      for(const k of [-1,1]){
        const x=k*porchHalf,p=a.at(x,porchRun)
        const h=ground(p.x,p.z)+pavement-floor
        b.quad(a.pt(x,h,porchRun),a.pt(x,0,0),a.pt(x,-.25,0),a.pt(x,Math.min(h,0)-.25,porchRun),stone)
      }
      b.level=base
      continue
    }
    const y=ground(g.x,g.z)+pavement,run=stairsRun
    b.level=y
    apron(a,stairsHalf,-.36,landing)
    flight(a,y-floor)
    b.level=base
    // Отступ до порога 44 см. Сначала срабатывает переход пешехода,
    // со стороны парапета и для машин закрыт весь проём.
    const c=a.at(0,-run/2-.16)
    d?.obstacles.push({x:c.x,z:c.z,heading:-a.turn,w:4.64,d:run+.16})
  }
}

/** Локальные XZ станции, абсолютный Y. Меш под group, не под hall. */
export function deepSurface(b:Batch,s:MetroStation){
  const l=s.plan!,base=b.level
  for(const g of l.entrances){
    const a=new Elevation(b,g.door.x,g.door.z,g.face+Math.PI)
    const t=l.stairs.find(t=>t.gate===g)
    b.level=s.y+l.concourse+(t?.drop??0)
    if(t){
      flight(a,t.drop)
      a.box(0,-.12,-landing/2,stairsHalf*2,.12,landing,stone)
      a.box(0,2.77,-stairsRun/2,4.7,.24,stairsRun+.34,metal)
      // Только в закрытой копии без города за окнами нет уличной сцены.
      for(const k of [-1,1])a.at(k*stairsHalf,-stairsRun/2,k*Math.PI/2)
        .panel(0,1.12,0,stairsRun,2.77-1.12,0x9caeb1)
    }
    a.box(0,0,.03,2*(t?stairsHalf:porchHalf),2.85,.08,0x9caeb1)
  }
  b.level=base
}
