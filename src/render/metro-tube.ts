import {mix} from '../math.ts'
import type {MetroSection} from '../world/metro.ts'
import {LIT,PLAIN,tint,type Batch,type P3,type Paint} from './batch.ts'

// Обделка перегона. Пикеты и габарит отсчитываются от пола вагона.
export const arch=[[-2.25,-1.34],[-2.47,.62],[-2.28,1.94],[-1.54,2.96],[-.64,3.38],
  [.64,3.38],[1.54,2.96],[2.28,1.94],[2.47,.62],[2.25,-1.34]] as const
export const reveal=1.6
export type Cross=(x:number,h:number)=>P3

function section(p:MetroSection,side:number):Cross{
  return (x,h)=>{
    const u=side*p.offset+x
    return [p.x+u*p.tz,p.y+h,p.z-u*p.tx]
  }
}

function between(p:P3,q:P3,t:number):P3{
  return [mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)]
}

// Обе сетки встречаются на одной хорде. Интерполируем сами вершины,
// поскольку меняются и касательная, и междупутье, и уровень рельсов.
export function joint(a:MetroSection,d:MetroSection,side:number):Cross{
  const t=reveal/Math.abs(d.distance-a.distance),p=section(a,side),q=section(d,side)
  return (x,h)=>between(p(x,h),q(x,h),t)
}

// Обделка уступает порталу первые или последние 1,6 м. В промежуточных
// звеньях сохраняются прежняя сетка, кольца и свет под плафоном.
function lining(b:Batch,start:Cross,end:Cross,side:number,mouth:number,stub:boolean){
  for(let i=1;i<arch.length;i++){
    const [x,y]=arch[i-1],[u,v]=arch[i]
    const shade=i===1||i===9?0x282b30:i===5?0x373a40:0x44464a
    const lit=tint(shade,(x+u)*side>2?1.52:1.04),dark=tint(shade,.61)
    const a=start(x,y),c=start(u,v),d=end(x,y),e=end(u,v)
    const from=between(a,d,.54),to=between(c,e,.54)
    b.quad(a,c,to,from,stub||mouth===1?0x24262a:lit,PLAIN,1,1,0,0,dark)
    b.quad(from,to,e,d,dark,PLAIN,1,1,0,0,stub||mouth===-1?0x24262a:lit)
    if(!stub&&mouth!==1)b.beam(start(x*.991,y),start(u*.991,v),.066,0x292d32)
  }
}

// У конечных часы уводят поезд дальше 32–52 м. Продолжаем локальную
// прямую за дальнюю границу тумана. Лоток и рельсы общие на всю длину.
function tail(b:Batch,p:MetroSection,side:number,dir:number){
  const near=section(p,side),far=section({...p,z:p.z+dir*165},side)
  for(let i=1;i<arch.length;i++){
    const [x,y]=arch[i-1],[u,v]=arch[i]
    b.quad(near(x,y),near(u,v),far(u,v),far(x,y),0x24262a,PLAIN,1,1,0,0,0x171b22)
  }
  return far
}

// Для перегона 1 означает станцию у a, −1 у d, 0 между ними.
// В локальных координатах зала покрытый участок всегда ведёт в тупик.
export function tracks(b:Batch,a:MetroSection,d:MetroSection,covered:boolean,entry?:-1|0|1){
  if(d.distance<a.distance)[a,d]=[d,a]
  const stub=covered&&entry===undefined
  const mouth=entry??(Math.abs(a.z)<Math.abs(d.z)?1:-1)
  const span=d.distance-a.distance
  for(const side of [-1,1]){
    const first=section(a,side),last=section(d,side)
    const left=stub&&mouth===-1?tail(b,a,side,-1):first
    const right=stub&&mouth===1?tail(b,d,side,1):last
    const strip=(x:number,y:number,u:number,v:number,c:number)=>
      b.quad(left(x,y),right(x,y),right(u,v),left(u,v),c)
    const width=covered?2.25:2.55
    strip(-width,-1.34,width,-1.34,0x353639)
    for(const rail of [-.76,.76]){
      strip(rail-.052,-1.08,rail+.052,-1.08,0xaab3b1)
      strip(rail,-1.32,rail,-1.08,0x57534f)
    }
    if(!covered)continue
    strip(side*1.35,-1.13,side*1.58,-1.13,0xa0855f)
    const start=mouth===1?joint(a,d,side):first
    const end=mouth===-1?joint(d,a,side):last
    lining(b,start,end,side,mouth,stub)
    for(const h of [.31,.44,.57,1.22]){
      const x=-side*2.32
      b.quad(start(x,h),end(x,h),end(x,h+.058),start(x,h+.058),0x141920,PLAIN,1,1,0,0,0x36393b)
    }
    // Шпалы и кронштейны на общей пикетной сетке. В тупике подробно
    // только первое звено, дальше остаются свод и путь.
    const from=stub&&mouth===-1?d.distance-18:a.distance
    const to=stub&&mouth===1?a.distance+18:d.distance
    const sleeper=(u:number,t:number)=>between(first(u,-1.28),last(u,-1.28),t)
    for(let i=Math.ceil(from);i<to;i++){
      const t=(i-a.distance)/span,k=Math.min(1,t+.22/span)
      b.quad(sleeper(-1.22,t),sleeper(1.22,t),sleeper(1.22,k),sleeper(-1.22,k),0x554d42)
    }
    for(let i=Math.ceil(from/4)*4;i<to;i+=4){
      if(mouth===1&&i-a.distance<reveal||mouth===-1&&d.distance-i<reveal)continue
      const t=(i-a.distance)/span
      const ip=(x:number,y:number)=>between(first(x,y),last(x,y),t)
      const x=-side*2.3
      b.beam(ip(x,.18),ip(x,1.34),.043,i%40?0x414348:0xe9c887)
      if(i%120===0){
        const edge=side*1.98
        b.beam(ip(edge,.22),ip(edge,1.23),.28,0x15181b)
        const alpha=side*.16/span
        const lens=(y:number,c:Paint)=>{
          const p=ip(edge,y),q=first(edge,y),r=last(edge,y)
          const u=p[0]+alpha*(r[0]-q[0]),v=p[2]+alpha*(r[2]-q[2])
          b.box(u,p[1]-.075,v,.15,.15,.15,c)
        }
        lens(.99,0x50ffab);lens(.71,0x393e3d);lens(.43,0x4e3431)
      }
    }
    const t=stub?1.7/span:.1,x=side*2.18,reverse=stub&&mouth===-1
    const p=(reverse?end:start)(x,1.64),q=(reverse?start:end)(x,1.64)
    b.beam(p,between(p,q,t),.135,0xffd69a,LIT)
  }
}
