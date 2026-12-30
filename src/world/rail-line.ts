import {arm,curveAt,dot,joint,type Arm,type Section} from './turnouts.ts'
import {RAIL,type CityData,type Feature} from './tiles.ts'
import {luzhnikiRail} from './river-crossings.ts'
import {lowerTracks,upperTracks} from './petro-rail.ts'

/** Участки со своей моделью моста, выемки и рельсов. */
export const ownTracks=(f:Feature)=>luzhnikiRail(f.seed,f.x,f.z)||upperTracks(f.seed,f.x,f.z)||lowerTracks(f.seed,f.x,f.z)
/** shared — начало съезда поверх главного пути, flush — встык с мостом. */
export type RailSection=Section&{shared?:boolean;flush?:boolean}

// Кривая отходит от архивной вершины не дальше 60 см, поэтому путь
// остаётся в своей выемке и под своим пролётом.
const drift=.6

/** Продолжение луча a — самый встречный из остальных. */
function mate(a:Arm,all:Arm[]){
  let best:Arm|undefined
  for(const b of all)if(b!==a&&(!best||dot(a,b)<dot(a,best)))best=b
  return best&&dot(a,best)<-.7?best:undefined
}
const bend=(a:Arm,b:Arm)=>Math.hypot(a.u+b.u,a.v+b.v)
const reach=(a:Arm,b:Arm)=>Math.min(.45*a.length,.45*b.length,4*drift/bend(a,b))

/** Сечения оси железной дороги с общими нормалями на изломах, стыках
 * звеньев и стрелках. curves добавляет переходные кривые для ближнего вида. */
export function railSections(f:Feature,world:CityData,curves:boolean):RailSection[]{
  const p=f.p,last=p.length-2,out:RailSection[]=[]
  for(let i=0;i<=last;i+=2){
    const x=p[i],z=p[i+1]
    const next=i<last?arm(p,i,i+2,f.seed):undefined,back=i?arm(p,i,i-2,f.seed):undefined
    const other:Arm[]=[]
    let flush=false
    for(const g of world.at(x,z)){
      if(g.kind!==RAIL||g===f||x<g.minX-.1||x>g.maxX+.1||z<g.minZ-.1||z>g.maxZ+.1)continue
      const q=g.p
      for(let j=0;j<q.length;j+=2)if(q[j]===x&&q[j+1]===z){
        if(ownTracks(g))flush=true
        for(const k of [j-2,j+2])if(k>=0&&k<q.length){
          const b=arm(q,j,k,g.seed)
          if(b.length>.08&&![next,back,...other].some(c=>c&&dot(c,b)>.99999))other.push(b)
        }
      }
    }
    if(next&&back){
      // Вершину, от которой отходит съезд, не сдвигаем.
      if(curves&&!other.length&&bend(next,back)>.035&&dot(next,back)<-.3)
        out.push(...curveAt(x,z,next,back,1,reach(next,back),0,'bend'))
      else out.push(joint(x,z,next,back,1))
      continue
    }
    const a=(next??back)!,sign=next?1:-1
    const flat:RailSection={x,z,nx:-sign*a.v,nz:sign*a.u,flush}
    const all=[a,...other],b=flush?undefined:mate(a,all)
    let part:RailSection[]=[flat]
    if(b&&mate(b,all)===a){
      // Одна линия из двух звеньев. Каждое строит свою половину кривой.
      part=curves&&other.length===1&&bend(a,b)>.035?curveAt(x,z,a,b,sign,reach(a,b),0,'half'):[joint(x,z,a,b,sign)]
    }else if(b&&curves&&bend(a,b)>.01){
      // Съезд начинается по касательной к главному пути.
      part=curveAt(x,z,a,b,sign,Math.min(12,.45*a.length,.45*b.length),0,'bend')
      part.forEach((s,j)=>{s.shared=j<3})
    }
    out.push(...(sign>0?part:part.reverse()))
  }
  return out
}
