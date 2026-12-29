import {clamp,gridKey,inside} from '../math.ts'
import {TUNNEL,type Roads} from './roads.ts'

export const HEADROOM=4.94
export const lip=1.03
export type Opening={ring:number[];stairs?:boolean;minX:number;minZ:number;maxX:number;maxZ:number}

// Как в excavate, проём справа от каждого ребра. Сдвигаем рёбра наружу
// на r и пересекаем интервалы вдоль отрезка. Для точки оба конца совпадают.
function meetsOpening(ring:number[],ax:number,az:number,bx:number,bz:number,r:number){
  let from=0,to=1
  for(let i=0,k=ring.length-2;i<ring.length;k=i,i+=2){
    const x=ring[k],z=ring[k+1],dx=ring[i]-x,dz=ring[i+1]-z
    const pad=r*Math.hypot(dx,dz)
    const a=dx*(az-z)-dz*(ax-x)-pad,b=dx*(bz-z)-dz*(bx-x)-pad
    if(a>0&&b>0)return false
    if(a>0)from=Math.max(from,a/(a-b))
    if(b>0)to=Math.min(to,a/(a-b))
    if(from>to)return false
  }
  return true
}

/** Край двух смежных дорожных сегментов сходится по биссектрисе
 * поворота. Разрез грунта и укладка покрытия опираются на один скос. */
export function joint(g:Roads,i:number,n:number){
  if(g.degree(n)!==2)return 0
  const index=g.offsets[n]
  const next=g.edges[index]===i?g.edges[index+1]:g.edges[index]
  const other=g.other(next,n),a=g.a[i],b=g.b[i],len=g.len[i]
  const u=(g.x[b]-g.x[a])/len,v=(g.z[b]-g.z[a])/len
  const s=(n===a?-1:1)/(g.len[next]||1)
  const dx=(g.x[other]-g.x[n])*s,dz=(g.z[other]-g.z[n])*s
  const limit=Math.min(.71,Math.min(len,g.len[next])/(Math.max(g.width[i],g.width[next])+4))
  return clamp((u*dz-v*dx)/(1+u*dx+v*dz||1),-limit,limit)
}

export function covered(g:Roads,i:number){
  // На открытом спуске по склону глубина может быть больше 6 м
  // задолго до самого путепровода, например на проспекте Вернадского.
  return !!(g.attr[i]&TUNNEL)&&Math.max(g.y[g.a[i]],g.y[g.b[i]])< -(HEADROOM+.58)
}
export function otherCovered(g:Roads,i:number,node:number){
  for(let k=g.offsets[node];k<g.offsets[node+1];k++){
    const id=g.edges[k]
    if(id!==i&&covered(g,id))return true
  }
  return false
}

export class Entrances {
  byCell=new Map<number,Opening[]>()
  readonly size:number
  constructor(size:number){this.size=size}
  nearStairs(ax:number,az:number,bx:number,bz:number,r:number){
    const minX=Math.min(ax,bx)-r,maxX=Math.max(ax,bx)+r,minZ=Math.min(az,bz)-r,maxZ=Math.max(az,bz)+r
    for(let i=Math.floor(minX/this.size);i<=Math.floor(maxX/this.size);i++){
      for(let j=Math.floor(minZ/this.size);j<=Math.floor(maxZ/this.size);j++){
        const cuts=this.byCell.get(gridKey(i,j))
        if(cuts)for(const c of cuts)if(c.stairs&&c.minX<=maxX&&c.maxX>=minX&&c.minZ<=maxZ&&c.maxZ>=minZ&&
          meetsOpening(c.ring,ax,az,bx,bz,r))return true
      }
    }
    return false
  }
  blocked(x:number,z:number){
    const cuts=this.byCell.get(gridKey(Math.floor(x/this.size),Math.floor(z/this.size)))
    if(cuts)for(const cut of cuts)if(x>=cut.minX&&x<=cut.maxX&&z>=cut.minZ&&z<=cut.maxZ&&inside(x,z,cut.ring))return true
    return false
  }
  register(g:Roads,i:number){
    const a=g.a[i],b=g.b[i],l=g.len[i]
    if(covered(g,i)||Math.min(g.y[a],g.y[b])>=0)return
    const u=(g.x[b]-g.x[a])/l,v=(g.z[b]-g.z[a])/l
    const ta=joint(g,i,a),tb=joint(g,i,b)
    const w=g.width[i]*.5+lip-.035
    const point=(n:number,t:number,d:number)=>{
      const s=-d*t+(n===a?-.015:.015)
      return [g.x[n]+s*u-d*v,g.z[n]+s*v+d*u]
    }
    const ring=[...point(a,ta,-w),...point(a,ta,w),...point(b,tb,w),...point(b,tb,-w)]
    this.add(ring)
  }
  add(ring:number[],stairs=false){
    const xs=ring.filter((_,k)=>k%2===0),zs=ring.filter((_,k)=>k%2===1)
    const cut={ring,stairs,minX:Math.min(...xs),minZ:Math.min(...zs),maxX:Math.max(...xs),maxZ:Math.max(...zs)}
    for(let x=Math.floor(cut.minX/this.size);x<=Math.floor(cut.maxX/this.size);x++){
      for(let z=Math.floor(cut.minZ/this.size);z<=Math.floor(cut.maxZ/this.size);z++){
        const key=gridKey(x,z)
        const list=this.byCell.get(key)
        if(list)list.push(cut)
        else this.byCell.set(key,[cut])
      }
    }
  }
}
