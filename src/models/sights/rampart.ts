import {mix} from '../../math.ts'
import type {WallRun} from '../../world/fortress.ts'
import {Model,type Point} from './geometry.ts'

export const red=0xad4734, scarlet=0xbc543d, deep=0x5d2924, base=0x8c362a
export const chalk=0xf5ebd6, ash=0xcbb89f, shade=0x392629
export const jade=0x23685c, fir=0x205249, gold=0xf6c346

// Поперечный разрез прясла. Передний край обращён наружу (-Z).
function lintel(m:Model,x:number,w:number,y0:number,y1:number,z:number,d:number,h:number,c:number,top=c){
  const u=x+w,b=z+d
  const p:Point[]=[[x,y0,b],[u,y1,b],[u,y1,z],[x,y0,z]]
  const q=p.map(([x,y,z]):Point=>[x,y+h,z])
  m.join(p,q,c)
  m.face(top,q[0],q[1],q[2],q[3])
}

// Излом «ласточкиного хвоста» задан сечением, без трёх примитивов на зубец.
export function merlon(m:Model,x:number,y:number,z:number,w:number,h:number,d:number,c=red){
  const l=x-w*.5,r=x+w*.5,t=y+h,b=t-.21*h
  const p:Point[]=[[l,y,z],[r,y,z],[r,t,z],[x+.34*w,t,z],[x,b,z],[x-.34*w,t,z],[l,t,z]]
  const q=p.map(([x,y,z]):Point=>[x,y,z-d])
  for(const [a,b,c1] of [[0,1,4],[1,2,4],[2,3,4],[4,5,6],[4,6,0]]){
    m.face(c,p[a],p[b],p[c1])
    m.face(c,q[c1],q[b],q[a])
  }
  m.join(q,p,(i)=>i===1||i===6?base:scarlet)
}

export function rampart(v:WallRun,levels?:number[]){
  const m=new Model(),q=v.points
  for(let i=1;i<q.length;i++){
    const a=q[i-1],b=q[i],x=a.s-q[0].s-v.length/2,len=b.s-a.s
    const l=levels?.[i-1]??0,r=levels?.[i]??0
    const u=l+a.height,w=r+b.height
    const p0:Point[]=[[x-.16,l-2.8,2.34],[x+len+.16,r-2.8,2.34],[x+len+.16,r-2.8,-2.34],[x-.16,l-2.8,-2.34]]
    const p1=p0.map(([x,,z],k):Point=>[x,k===1||k===2?w:u,z])
    m.join(p0,p1,red)
    m.face(0x865548,p1[0],p1[1],p1[2],p1[3])
    lintel(m,x-.15,len+.3,l-1,r-1,-2.43,4.87,1.66,ash)
    lintel(m,x-.15,len+.3,l+.64,r+.64,-2.46,4.91,.145,chalk)
    lintel(m,x-.16,len+.32,u-.7,w-.7,-2.4,4.81,.41,base)
    lintel(m,x-.16,len+.32,u-.46,w-.46,-2.49,4.97,.24,scarlet)
    lintel(m,x-.16,len+.32,u-.21,w-.21,-2.39,1.1,.49,red)
    lintel(m,x-.15,len+.3,u-.21,w-.21,1.91,.44,.74,base)
    const n=Math.max(1,Math.round(len/2.1))
    for(let k=0;k<n;k++){
      const t=(k+.5)/n,y=mix(u,w,t)
      merlon(m,x+t*len,y+.14,-1.34,len/n*.58,1.95,1.02,k%5?red:0xb54b37)
      if(k%2===0)m.at(x+t*len,y,-2.376,Math.PI).archPanel(0,-1.81,0,.255,.84,deep)
    }
    const bays=Math.max(1,Math.round(len/5.46))
    for(let k=0;k<bays;k++){
      const t=(k+.5)/bays,y=mix(l,r,t)
      const n=m.at(x+t*len,y,2.355),h=mix(a.height,b.height,t)-1.4
      n.archPanel(0,-.12,0,len/bays*.84,h,base,8)
      n.archPanel(0,-.12,.01,len/bays*.756,h-.25,0x9c3d2c,8)
    }
  }
  return m.finish('Кремлёвская стена')
}
