import {segmentDistance2,type Vec} from '../math.ts'
import {PROP_SIZE,type PropKind} from '../models/street.ts'
import {relief} from '../world/relief.ts'
import type {Parked,Plant,Prop,WalkerLine} from './streets.ts'

type Things={props:Prop[];cars:Parked[];plants:Plant[]}
type Shape=Vec&{w:number;d:number;c:number;s:number}
const posts=new Set<PropKind>(['lamp','signal','parking','busSign','billboard'])
const person=.32,step=.75,shortest=8
const shifts=[0,.6,-.6,1.2,-1.2,1.8,-1.8,2.4,-2.4,3,-3,3.6,-3.6]

function shape(p:Vec,heading:number,w:number,d:number):Shape{
  return {x:p.x,z:p.z,w:w*.5+person,d:d*.5+person,c:Math.cos(heading),s:Math.sin(heading)}
}
/** Габариты предметов рядом с отрезком. У столба важна опора, а не вынос фонаря. */
function around(a:Vec,b:Vec,{props,cars,plants}:Things,reach:number){
  const out:Shape[]=[]
  const near=(p:Vec,r:number)=>segmentDistance2(p.x,p.z,a.x,a.z,b.x,b.z)<(r+reach)**2
  for(const p of props){
    const size=posts.has(p.kind)?{width:.3,depth:.3}:PROP_SIZE[p.kind]
    if(near(p,Math.hypot(size.width,size.depth)*.5+person))out.push(shape(p,p.heading,size.width,size.depth))
  }
  for(const c of cars)if(near(c,2.9))out.push(shape(c,c.heading,1.9,4.5))
  for(const t of plants)if(near(t,1)){
    const r=t.type===8?.84:.42
    out.push(shape(t,0,r,r))
  }
  return out
}
const free=(x:number,z:number,shapes:Shape[])=>!shapes.some(o=>{
  const dx=x-o.x,dz=z-o.z
  return Math.abs(dx*o.c+dz*o.s)<o.w&&Math.abs(dz*o.c-dx*o.s)<o.d
})

export function clearWalk({a,b}:WalkerLine,things:Things){
  const shapes=around(a,b,things,0)
  if(!shapes.length)return true
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/step))
  for(let i=0;i<=n;i++)if(!free(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,shapes))return false
  return true
}

/** Прохожий обходит киоск, скамейку, дерево и машину по соседней полосе
 * тротуара. Если свободной полосы нет, гуляет по самому длинному участку
 * без препятствий. Возвращает прежнюю линию, когда ей ничего не мешает. */
export function sidewalk(line:WalkerLine,things:Things,blocked:(x:number,z:number)=>boolean,
  offLimits:(x:number,z:number)=>boolean):WalkerLine|undefined{
  const {a,b}=line,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
  if(len<.1)return line
  const shapes=around(a,b,things,3.6)
  const n=Math.max(1,Math.ceil(len/step)),u=dx/len,v=dz/len
  let best=0,from=0,shift=0
  for(const side of shifts){
    // Учитываем край лестницы и на исходной оси. Иначе после удаления
    // препятствия перед проёмом пропадает весь маршрут вдоль тротуара.
    const cuts=relief?.cuts
    const stairs=cuts?.nearStairs(a.x-v*side,a.z+u*side,b.x-v*side,b.z+u*side,.66)
    let start=-1
    for(let i=0;i<=n+1;i++){
      // Оставшийся хвост уже не длиннее найденного участка.
      if(start<0&&n-i<=best)break
      const x=a.x+dx*i/n-v*side,z=a.z+dz*i/n+u*side
      const open=i<=n&&free(x,z,shapes)&&!blocked(x,z)&&(!side||!offLimits(x,z))&&
        (!stairs||!cuts?.nearStairs(x,z,x,z,.66))
      if(open){if(start<0)start=i;continue}
      if(start>=0&&i-1-start>best){best=i-1-start;from=start;shift=side}
      start=-1
    }
    if(best===n)break
  }
  if(best===n&&!shift)return line
  if(best*len/n<shortest)return
  const at=(i:number)=>({x:a.x+dx*i/n-v*shift,z:a.z+dz*i/n+u*shift})
  return {...line,a:at(from),b:at(from+best)}
}
