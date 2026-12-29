import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads as g} from './fixture'
import {segmentDistance2} from '../src/math'
import {Batch} from '../src/render/batch'
import {roadSegment} from '../src/render/streets'
import {localAccess} from '../src/world/roads'

test('Бордюры соседних звеньев не заходят на дворовые въезды',async()=>{
  const w=city()
  await w.load({x:-2600,z:6710},2250)
  const entries=g.courts!.entries
  const lines=new Map<number,number[][]>()
  // Собираем реальные отрезки камня с обеих сторон примыкания,
  // в том числе со звеньев, на которых нет своего въезда.
  const barriers=(id:number)=>{
    const seen=lines.get(id)
    if(seen)return seen
    const b=new Batch(),list:number[][]=[]
    b.beam=(a,c,width)=>{
      if(width===.185||width===.132)list.push([a[0],a[2],c[0],c[2]])
    }
    roadSegment(b,{props:[],cars:[],obstacles:[],plants:[],walks:[]},g,w,id)
    lines.set(id,list)
    return list
  }
  let count=0
  for(const [id,list] of entries){
    const a=g.a[id],c=g.b[id],u=(g.x[c]-g.x[a])/g.len[id],v=(g.z[c]-g.z[a])/g.len[id]
    const kind=g.attr[id]&15
    for(const e of list){
      count++
      const end=Math.min(e.depth||Infinity,kind>=7?1.04:kind>3?3.1:5.8)
      const point=(d:number)=>{
        const t=e.at+e.slope*d,s=e.side*(d+g.width[id]*.5)
        return {x:g.x[a]+u*t-v*s,z:g.z[a]+v*t+u*s}
      }
      const {x,z}=point(0),last=point(end)
      assert.ok(!w.blocked(last.x,last.z,.9),String(id))
      assert.ok(w.onPath(last.x,last.z,1,true)||g.nearest(last,4,localAccess),String(id))
      g.nearby(x,z,24,i=>{
        for(const [ax,az,bx,bz] of barriers(i)){
          if(segmentDistance2(x,z,ax,az,bx,bz)>14**2)continue
          for(let d=-.5;d<=end+.1;d+=.2){
            const q=point(d)
            assert.ok(segmentDistance2(q.x,q.z,ax,az,bx,bz)>1.2**2,id+' / '+i)
          }
        }
      })
    }
  }
  assert.ok(count>=415)
  assert.equal(entries.get(279118)?.length,1,'Ферсмана, ложный въезд напротив настоящего')
  assert.ok(entries.get(279689)?.some(p=>p.depth>2&&p.depth<3),'Узкий въезд на Большой Черёмушкинской')
  assert.ok(!entries.has(280316),'До строительства паркинга на Вавилова, 27 здесь нет съезда')
})
