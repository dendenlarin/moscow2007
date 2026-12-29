import test from 'node:test'
import assert from 'node:assert/strict'
import {gridKey,distance} from '../src/math'
import {CELL,ONE} from '../src/world/roads'
import {ground} from '../src/world/relief'
import {Router} from '../src/world/route'
import {Batch} from '../src/render/batch'
import {terminus,bus672} from '../src/render/petro-square'
import {building,farBuilding} from '../src/render/buildings'
import type {Address} from '../src/render/plates'
import {roadside} from '../src/render/roadside'
import {clearOfRoads,type Decor} from '../src/render/streets'
import {PROP_SIZE} from '../src/models/street'
import {city,roads,places} from './fixture'

test('Конечная на Локомотивном. Все три проезда открыты, автобус вне полосы',async()=>{
  const world=city(),b=new Batch(),far=new Batch(),plates:Address[]=[]
  await world.load(bus672,500)
  const d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  for(const key of new Set([bus672,{x:-2780,z:-9644}].map(p=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))))){
    terminus(b,key,{decor:d,plates})
    terminus(far,key)
  }
  roadside(b,0,d,roads,world,plates)
  assert.ok(d.props.some(p=>p.kind==='stop'&&p.stopName?.includes('Петровско')))
  assert.ok(plates.some(p=>p.name.includes('672')))
  assert.ok(plates.some(p=>p.name.includes('ПЕТРОВСКО')))
  assert.equal(d.obstacles.filter(p=>distance(p,bus672)<.1).length,1)
  assert.equal(d.plants.filter(p=>p.bed).length,9)
  assert.ok(!b.profile&&b.level===null&&b.pos.every(Number.isFinite))
  // Икарус вместе с отрисованным по рельефу карманом.
  assert.ok(far.index.length/3>=160&&far.index.length/3<200)
  for(const p of [...d.props,...d.obstacles]){
    const w='kind'in p?PROP_SIZE[p.kind].width:p.w
    const l='kind'in p?PROP_SIZE[p.kind].depth:p.d
    const c=Math.cos(p.heading),s=Math.sin(p.heading)
    for(let i=0;i<=6;i++)for(let j=0;j<=2;j++){
      const u=(i/6-.5)*w,v=(j/2-.5)*l,x=p.x+u*c-v*s,z=p.z+u*s+v*c
      assert.ok(!world.blocked(x,z,.13)&&clearOfRoads(roads,x,z,.17),JSON.stringify(p))
    }
  }
  for(const id of [119587,119588,99439,99440,119591,119592]){
    assert.ok(roads.attr[id]&ONE)
    for(let j=0;j<=20;j++){
      const {x,z}=roads.point(id,j/20)
      assert.ok(!world.blocked(x,z,1.35)&&!world.onTrack(x,z,1.35))
    }
  }
})

test('Поиск и навигатор приводят к вестибюлю и Икарусу по направлению движения',()=>{
  const router=new Router(roads)
  for(const dest of [places.petro,places.ikarus]){
    assert.ok(distance(dest,dest.target)<.1)
    for(const [a,b] of [[places.academy,dest],[dest,places.academy]]){
      const route=router.navigate(a.target,b.target)
      assert.ok(route&&route.left>19000&&route.left<22000)
      for(let j=1;j<route.points.length;j++){
        const p=route.points[j-1],q=route.points[j]
        if(!(roads.attr[q.edge]&ONE))continue
        const h=roads.heading(q.edge)
        assert.ok((q.x-p.x)*Math.sin(h)-(q.z-p.z)*Math.cos(h)>-.1)
      }
    }
  }
})

test('Старый вестибюль и два синих корпуса построены по контурам, без смещения по высоте',async()=>{
  const world=city()
  await world.load(bus672,350)
  const covered=new Set()
  for(let i=-24;i<=-20;i++)for(let j=-78;j<=-73;j++){
    for(const f of world.owned(gridKey(i,j))){
      if(f.kind!==0||![18256,28381,28382].includes(f.seed))continue
      const b=new Batch(),far=new Batch(),plates:Address[]=[]
      building(b,f,roads,plates)
      farBuilding(far,f)
      const label=f.seed===18256?'ПЕТРОВСКО':'ТОРГОВЫЙ'
      assert.ok(plates.some(p=>p.name.includes(label)))
      for(const p of plates)assert.ok(p.y>ground(p.x,p.z)+1&&p.y<ground(p.x,p.z)+14)
      assert.ok(far.size<b.size)
      for(const model of [b,far]){
        assert.ok(model.pos.every(Number.isFinite)&&model.normal.every(Number.isFinite))
        assert.ok(model.pos.every((v,n)=>n%3===1||Math.abs(v-(n%3===0?f.x:f.z))<CELL))
      }
      covered.add(f.seed)
    }
  }
  assert.equal(covered.size,3)
})

test('Рынок вдоль путей. Привязка палаток, козырьков и надписей к тротуарам на склоне',async()=>{
  const world=city(),d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  await world.load(places.tias,660)
  const props=new Batch(),plates:Address[]=[]
  let stalls=0,labels=0
  for(let i=-24;i<=-21;i++)for(let j=-78;j<=-74;j++){
    const key=gridKey(i,j)
    terminus(props,key,{decor:d,plates})
    for(const f of world.owned(key)){
      if(f.kind!==0||![18364,18259,18367].includes(f.seed))continue
      const b=new Batch(),p:Address[]=[]
      building(b,f,roads,p)
      assert.ok(b.pos.every(Number.isFinite)&&b.uv.every(Number.isFinite))
      if(f.seed===18367){
        assert.equal(f.house?.street,'улица Линии Октябрьской Железной Дороги')
        assert.ok(p.some(t=>t.name.includes('В Е Г А')))
        continue
      }
      stalls++
      assert.ok(p.some(t=>t.name.includes('Т И А С')))
      for(const q of p)if(q.h===.536){
        const y=q.y-ground(q.x,q.z)
        assert.ok(y>2.66&&y<2.87)
        labels++
      }
    }
  }
  assert.equal(stalls,2)
  assert.ok(labels>=70)
  const vendors=d.obstacles.filter(p=>p.w===3.58)
  assert.equal(vendors.length,35)
  for(const p of vendors){
    const c=Math.cos(p.heading),s=Math.sin(p.heading)
    for(const u of [-1.85,0,1.85])for(const v of [-1.37,0,1.37]){
      const x=p.x+c*u-s*v,z=p.z+s*u+c*v
      assert.ok(clearOfRoads(roads,x,z,.2)&&!world.blocked(x,z,.13)&&!world.onTrack(x,z,.21,true))
    }
  }
})
