import {Ray,Triangle,Vector3} from 'three'
import {dir,distance,gridKey,segmentDistance2} from '../math.ts'
import type {MetroEntrance} from '../world/metro.ts'
import type {registerMouths} from '../world/metro-south.ts'
import {ground} from '../world/relief.ts'
import {Batch} from './batch.ts'
import type {Plant} from './streets.ts'
import {tree} from './trees.ts'

type Check=(p:Plant,detail:boolean)=>boolean
export function metroTrees(entries:MetroEntrance[],mouths:ReturnType<typeof registerMouths>):Check{
  const tri=new Triangle(),hit=new Vector3()
  const cells=new Map<number,Check[]>(),cell=(x:number)=>Math.floor(x/32)
  const flights=new Map([...mouths.values()].map(f=>[f.e.id,f]))
  for(const e of entries){
    const o=e.outside,{x,z}=o,{x:u,z:v}=dir(e.inside.heading),flight=flights.get(e.id)
    const ak=e.station==='akademicheskaya',side=e.station==='profsoyuznaya'||e.station==='leninsky'
    // У боковых стоек берём первую позицию land.ts. На Академической М за нижней ступенью.
    const end=flight?distance(flight.top,flight.bottom)+.09:ak?2.15+5.26+5.55:side?1.48:0
    const mx=x+end*u+(side?1.86*v:0),mz=z+end*v-(side?1.86*u:0)
    const height=flight||ak?3.84:side?2.94:e.station==='shabolovskaya'?8.23:6.11
    const mark=new Vector3(mx,ground(mx,mz)+height,mz)
    // Старт пешком, сдвиг к правому плечу. Проверяем только отрезки до игрока и буквы.
    const eye=new Vector3(x-3.7*u-.3*v,o.y+2.33,z-3.7*v+.3*u)
    const rays=[new Vector3(x,o.y+1.08,z),mark].map(q=>
      ({ray:new Ray(eye,q.clone().sub(eye).normalize()),limit:q.distanceToSquared(eye)}))
    const length=flight||ak?end:distance(o,e.inside),half=flight?.half??2.84
    const check:Check=(p,detail)=>{
      const dx=p.x-x,dz=p.z-z,t=dx*u+dz*v,w=Math.abs(dz*u-dx*v),r=p.type===8?p.r:.33
      if((t>=-2-r&&t<=length+r&&w<half+r)||segmentDistance2(p.x,p.z,x,z,eye.x,eye.z)<(.55+r)**2)return true
      if((p.x-mx)**2+(p.z-mz)**2<(1+r)**2)return true
      if(segmentDistance2(p.x,p.z,eye.x,eye.z,mx,mz)>(1.55*p.r+1.1)**2)return false
      // Лишь у ближних крон проверяем плоскости листвы, включая разреженный вариант.
      const leaves=new Batch()
      leaves.level=ground(p.x,p.z)+(p.bed??0)
      tree(new Batch(),leaves,p,detail)
      for(let i=0;i<leaves.index.length;i+=3){
        tri.a.fromArray(leaves.pos,3*leaves.index[i])
        tri.b.fromArray(leaves.pos,3*leaves.index[i+1])
        tri.c.fromArray(leaves.pos,3*leaves.index[i+2])
        if(tri.closestPointToPoint(eye,hit).distanceToSquared(eye)<.16||
          tri.closestPointToPoint(mark,hit).distanceToSquared(mark)<1.05**2)return true
        for(const {ray,limit} of rays)if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit)&&
          hit.distanceToSquared(eye)<limit)return true
      }
      return false
    }
    // 14 м до дальнего знака плюс крона и запас, независимо от ячейки владельца посадки.
    for(let i=cell(x-24);i<=cell(x+24);i++)for(let j=cell(z-24);j<=cell(z+24);j++){
      const k=gridKey(i,j)
      cells.set(k,[...(cells.get(k)??[]),check])
    }
  }
  return (p,detail)=>cells.get(gridKey(cell(p.x),cell(p.z)))?.some(test=>test(p,detail))??false
}
