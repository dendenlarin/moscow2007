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
import {stations} from './line.ts'

const metal=0x5e6565,stone=0xb6aaa0
export function byStairs(x:number,z:number){
  return z< -4800&&x< -1800&&gates.some(g=>{
    const a=x-g.x,b=z-g.z,u=Math.cos(g.yaw),v=Math.sin(g.yaw)
    const t=a*v+b*u
    return Math.abs(a*u-b*v)<3.15&&t> -3.6&&t<(g.station===1?1.5:stairsRun+1)
  })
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
      i===0||i===n-1?0xe9cc87:0xbab4aa)
  }
  for(const k of [-1,1]){
    a.box(k*(w+.15),-drop-.12,-stairsRun/2,.32,drop+1.12,stairsRun+.12,stone)
    a.box(k*(w+.15),1,-stairsRun/2,.4,.12,stairsRun+.18,metal)
    const u=k*(w-.12)
    a.beam(u,.92,-landing,u,.92-drop,-stairsRun,.07,metal)
    for(let i=0;i<=4;i++)a.box(u,-drop*i/4-.08,-landing-run*i/4,.055,1,.055,metal)
  }
  // Низ задней стенки совпадает с потолком перехода.
  a.box(0,3.34-drop,-stairsRun-.09,2*w,drop-.57,.22,0x726660)
}

function apron(a:Elevation,w:number,start:number,end:number){
  const edge=(x:number)=>{
    const p=a.pt(x,0,-start)
    p[1]=ground(p[0],p[2])+pavement-a.b.level!
    return p
  }
  a.b.quad(edge(-w),edge(w),a.pt(w,0,-end),a.pt(-w,0,-end),stone)
}

export function entrances(b:Batch,key:number,d?:Pick<Decor,'obstacles'>,plates?:Address[]){
  for(const g of gates){
    if(gridKey(Math.floor(g.x/CELL),Math.floor(g.z/CELL))!==key)continue
    const floor=deepLevel(relief,g)
    if(floor===undefined)continue
    const a=new Elevation(b,g.x,g.z,g.yaw+Math.PI),base=b.level
    if(g.station===1){
      b.level=floor
      apron(a,porchHalf,-porchRun,0)
      b.level=base
      continue
    }
    const y=ground(g.x,g.z)+pavement,run=stairsRun
    b.level=y
    apron(a,stairsHalf,-.36,landing)
    flight(a,y-floor)
    for(const k of [-1,1]){
      for(let j=0;j<=4;j++)a.box(k*2.15,1,-j*run/4,.115,1.81,.12,metal)
      a.box(k*2.15,2.4,-run/2,.085,.073,run+.1,metal)
      a.beam(k*.63,3.09,0,k*.42,4.17,0,.2,0xd02219)
      a.beam(k*.42,4.17,0,0,3.27,0,.2,0xd02219)
    }
    a.box(0,2.77,-run/2,4.74,.27,run+.72,metal,0x87a5a9)
    a.box(0,2.41,.03,4.36,.41,.13,0x264663)
    if(plates)a.sign(plates,0,y+2.42,.11,4.22,.37,stations[g.station].name.toUpperCase(),'#264663','#fff5dc')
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
    }
    a.box(0,0,.03,2*(t?stairsHalf:porchHalf),2.85,.08,0x9caeb1)
  }
  b.level=base
}
