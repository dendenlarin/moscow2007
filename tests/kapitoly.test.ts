import assert from 'node:assert/strict'
import test from 'node:test'
import {city,places,roads} from './fixture'
import {Batch} from '../src/render/batch'
import {atKapitoly,isKapitoly,kapitoly,kapitolyStreet} from '../src/render/kapitoly'
import type {Address} from '../src/render/plates'
import type {Decor} from '../src/render/streets'
import {gridKey} from '../src/math'
import {CELL} from '../src/world/roads'
import {HOUSE} from '../src/world/tiles'
import {ground} from '../src/world/relief'

const middle=atKapitoly(120,-12)
test('Фасад «Капитолия» совпадает со стеной вдоль проспекта',async()=>{
  const w=city()
  await w.load(middle,250)
  const f=w.at(middle.x,middle.z).find(f=>f.kind===HOUSE&&isKapitoly(f))!
  assert.ok(f)
  for(let x=4;x<236;x+=8){
    const inner=atKapitoly(x,-1),outer=atKapitoly(x,1)
    assert.ok(w.blocked(inner.x,inner.z,.1),'внутри '+x)
    assert.ok(!w.blocked(outer.x,outer.z,.1),'снаружи '+x)
    const r=roads.nearest(outer,40,i=>roads.name(i)==='Севастопольский проспект')!
    assert.ok(r&&r.distance>8,'проспект со стороны фасада')
  }
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  assert.ok(kapitoly(near,f,plates)&&kapitoly(far,f))
  assert.ok(!kapitoly(new Batch(),{...f,house:{...f.house!,no:'11'}}))
  for(const b of [near,far]){
    assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    assert.equal(b.level,null)
    for(let i=0;i<b.pos.length;i+=3)
      assert.ok(b.pos[i]>f.minX-4&&b.pos[i]<f.maxX+4&&b.pos[i+2]>f.minZ-4&&b.pos[i+2]<f.maxZ+4)
    // Низ стены уходит в землю на всём спуске проспекта.
    for(let x=0;x<=239;x+=239/8){
      const p=atKapitoly(x,0)
      let low=Infinity
      for(let i=0;i<b.pos.length;i+=3)if(Math.hypot(b.pos[i]-p.x,b.pos[i+2]-p.z)<18)
        low=Math.min(low,b.pos[i+1]-ground(b.pos[i],b.pos[i+2]))
      assert.ok(low<-.9,x+' '+low)
    }
  }
  assert.ok(far.size<near.size*.4,far.size+' '+near.size)
  // Щиты кафе висят в нише глубиной до 1,7 м, остальные вывески снаружи стены.
  const out=atKapitoly(0,1.7),wall=atKapitoly(0,0)
  for(const p of plates)assert.ok(!w.blocked(p.x+out.x-wall.x,p.z+out.z-wall.z,.05)||p.y>25,p.name)
})
test('Флаги и прохожие у «Капитолия» не мешают проезду',async()=>{
  const w=city()
  await w.load(middle,300)
  const keys=new Set<number>()
  for(let x=-1250;x<-800;x+=32)for(let z=6700;z<7200;z+=32)keys.add(gridKey(Math.floor(x/CELL),Math.floor(z/CELL)))
  const all:Decor={props:[],cars:[],walks:[],plants:[],obstacles:[]}
  for(const key of keys)kapitolyStreet(new Batch(),key,{decor:all,roads})
  assert.ok(all.obstacles.length>=5&&all.obstacles.length<=8,String(all.obstacles.length))
  for(const p of all.obstacles){
    assert.ok(!w.blocked(p.x,p.z,.3))
    const r=roads.nearest(p,40)!
    assert.ok(r.distance>roads.width[r.id]/2+.4,p.x+' '+p.z+' '+r.distance)
  }
  for(const l of all.walks)for(let t=0;t<=1;t+=.1)
    assert.ok(!w.blocked(l.a.x+(l.b.x-l.a.x)*t,l.a.z+(l.b.z-l.a.z)*t,.2))
  assert.equal(all.walks.length,5)
})
test('Старт у «Капитолия» на проспекте',()=>{
  assert.equal(roads.name(places.kapitoly.target.id),'Севастопольский проспект')
  assert.ok(places.kapitoly.view)
})
