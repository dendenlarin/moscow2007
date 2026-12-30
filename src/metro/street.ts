import {gridKey} from '../math.ts'
import {CELL} from '../world/roads.ts'
import {ground} from '../world/relief.ts'
import {Elevation} from '../render/architecture.ts'
import type {Batch} from '../render/batch.ts'
import type {Decor} from '../render/streets.ts'
import type {Address} from '../render/plates.ts'
import {gates} from './gates.ts'
import {stations} from './line.ts'

const stairs=gates.filter(g=>g.station!==1)
export function byStairs(x:number,z:number){
  return z< -4800&&x< -1800&&stairs.some(g=>{
    const a=x-g.x,b=z-g.z,u=Math.cos(g.yaw),v=Math.sin(g.yaw)
    return Math.abs(a*u-b*v)<3.05&&Math.abs(a*v+b*u-2)<5.4
  })
}
export function entrances(b:Batch,key:number,d?:Decor,plates?:Address[]){
  for(const g of stairs){
    if(gridKey(Math.floor(g.x/CELL),Math.floor(g.z/CELL))!==key)continue
    const a=new Elevation(b,g.x,g.z,g.yaw+Math.PI)
    const y=ground(g.x,g.z),base=b.level
    b.level=y
    const metal=0x5e6565,stone=0xb6aaa0
    a.box(0,-.32,-3,4.62,.45,6.1,stone,0x35312d)
    for(const k of [-1,1]){
      a.box(k*2.15,-.28,-3.15,.32,1.31,6.42,stone)
      a.box(k*2.15,1,-3.15,.4,.12,6.5,metal)
      for(let j=0;j<4;j++)a.box(k*2.15,1,-j*2,.115,1.81,.12,metal)
      a.box(k*2.15,2.4,-3,.085,.073,6.1,metal)
      a.beam(k*.63,3.09,0,k*.42,4.17,0,.2,0xd02219)
      a.beam(k*.42,4.17,0,0,3.27,0,.2,0xd02219)
    }
    a.box(0,-.2,-6.18,4.58,2.98,.23,0x726660)
    a.box(0,2.77,-3,4.94,.27,6.94,metal,0x87a5a9)
    a.box(0,2.41,.03,4.36,.41,.13,0x264663)
    if(plates)a.sign(plates,0,y+2.42,.11,4.22,.37,stations[g.station].name.toUpperCase(),'#264663','#fff5dc')
    for(let i=0;i<6;i++)a.box(0,.13,-.22-i*.49,4,.055,.05,0xbfb1a5)
    b.level=base
    const c=a.at(0,-3.35)
    d?.obstacles.push({x:c.x,z:c.z,heading:-a.turn,w:4.54,d:5.82})
  }
}
