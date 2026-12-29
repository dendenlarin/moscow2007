import {gridKey} from '../math.ts'
import type {Opening} from '../world/portals.ts'
import {FACET,relief} from '../world/relief.ts'
import type {Batch,Paint,P3} from './batch.ts'

/** x, превышение над землёй, z и непрерывные координаты текстуры. */
export type Point=[number,number,number,number,number]
const eps=1e-6

/** Делим выпуклую грань по той же сетке и диагоналям, что и в физике.
 * Без общего разбиения длинная белая линия на вершине подъёма уходила
 * бы под асфальт, а трава пробивалась бы сквозь тротуары. */
export function drape(b:Batch,p:Point[],color:Paint,tile:number,step=FACET):void{
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const a of p){
    x0=Math.min(x0,a[0]);z0=Math.min(z0,a[2]);x1=Math.max(x1,a[0]);z1=Math.max(z1,a[2])
  }
  const i=Math.floor((x0+eps)/step),j=Math.floor((z0+eps)/step)
  const w=Math.ceil((x1-eps)/step)-i,h=Math.ceil((z1-eps)/step)-j
  if(w>1&&w>=h)return split(b,p,color,tile,0,(i+(w>>1))*step,step)
  if(h>1)return split(b,p,color,tile,2,(j+(h>>1))*step,step)
  if(step===FACET&&relief?.refined(i,j))return drape(b,p,color,tile,4)
  const d=(i-j)*step
  if(x0-z1<d-eps && x1-z0>d+eps){
    let lo=false,hi=false
    for(const a of p){
      const offset=a[0]-a[2]-d
      if(offset>eps)hi=true
      if(offset< -eps)lo=true
    }
    if(lo&&hi)return split(b,p,color,tile,1,d)
  }
  face(b,p,color,tile)
}

function face(b:Batch,p:Point[],color:Paint,tile:number) {
  if(!b.profile&&p[0][1]<.035&&relief){
    const cuts=relief.cuts
    // Отрезанные грани находятся в пределах 16 м и не пересекают швы ячеек.
    const x=(p[0][0]+p[1][0]+p[2][0])/3,z=(p[0][2]+p[1][2]+p[2][2])/3
    const list=cuts.byCell.get(gridKey(Math.floor(x/cuts.size),Math.floor(z/cuts.size)))
    if(list){
      const parts=excavate(p,p[0][1]<.02?list:list.filter(c=>c.stairs))
      for(const section of parts)emit(b,section,color,tile)
      return
    }
  }
  emit(b,p,color,tile)
}

function emit(b:Batch,p:Point[],color:Paint,tile:number) {
  const offset=b.size
  for(const a of p)b.put(a,color,0,1,0,tile,a[3],a[4])
  for(let i=2;i<p.length;i++)b.index.push(offset,offset+i-1,offset+i)
}

function split(b:Batch,p:Point[],color:Paint,tile:number,axis:0|1|2,cut:number,step=FACET):void{
  const lo:Point[]=[],hi:Point[]=[]
  let prev=p[p.length-1]
  let start=(axis===1?prev[0]-prev[2]:prev[axis])-cut
  for(const a of p){
    const end=(axis===1?a[0]-a[2]:a[axis])-cut
    if(start>eps&&end< -eps||start< -eps&&end>eps){
      const t=start/(start-end),u=1-t
      const pt:Point=[prev[0]*u+a[0]*t,prev[1]*u+a[1]*t,prev[2]*u+a[2]*t,
        prev[3]*u+a[3]*t,prev[4]*u+a[4]*t]
      lo.push(pt);hi.push(pt)
    }
    if(end<=eps)lo.push(a)
    if(end>=-eps)hi.push(a)
    prev=a;start=end
  }
  if(lo.length>=3){
    if(axis===1)face(b,lo,color,tile)
    else drape(b,lo,color,tile,step)
  }
  if(hi.length>=3){
    if(axis===1)face(b,hi,color,tile)
    else drape(b,hi,color,tile,step)
  }
}

export function projected(b:Batch,a:P3,c:P3,d:P3,e:P3,color:Paint,tile:number,scale:number){
  const pt=(v:P3):Point=>[v[0],v[1],v[2],v[0]/scale,-v[2]/scale]
  drape(b,[pt(a),pt(c),pt(d),pt(e)],color,tile)
}

/** Вычитаем из поверхности выпуклые проёмы пандусов. Для каждого
 * ребра сохраняем внешнюю часть, внутреннюю проверяет следующее ребро.
 * Текстурные координаты интерполируются и на новой границе. */
export function excavate(poly:Point[],cuts:Opening[]){
  let parts=[poly]
  for(const cut of cuts){
    const next:Point[][]=[]
    const {ring,minX,minZ,maxX,maxZ}=cut
    for(const p of parts){
      if(p.every(v=>v[0]<=minX)||p.every(v=>v[0]>=maxX)||p.every(v=>v[2]<=minZ)||p.every(v=>v[2]>=maxZ)){
        next.push(p)
        continue
      }
      let section=p
      for(let i=0,k=ring.length-2;i<ring.length&&section.length>=3;k=i,i+=2){
        const x=ring[k],z=ring[k+1],dx=ring[i]-x,dz=ring[i+1]-z
        const keep:Point[]=[],test:Point[]=[]
        let prev=section[section.length-1]
        let start=dx*(prev[2]-z)-dz*(prev[0]-x)
        for(const v of section){
          const end=dx*(v[2]-z)-dz*(v[0]-x)
          if(end>eps&&start< -eps||end< -eps&&start>eps){
            const t=start/(start-end),u=1-t
            const pt:Point=[prev[0]*u+v[0]*t,prev[1]*u+v[1]*t,prev[2]*u+v[2]*t,
              prev[3]*u+v[3]*t,prev[4]*u+v[4]*t]
            keep.push(pt);test.push(pt)
          }
          if(end>=-eps)keep.push(v)
          if(end<=eps)test.push(v)
          prev=v;start=end
        }
        if(keep.length>=3)next.push(keep)
        section=test
      }
    }
    parts=next
    if(!parts.length)break
  }
  return parts
}
