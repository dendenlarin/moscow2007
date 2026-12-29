import test from 'node:test'
import assert from 'node:assert/strict'
import {type Mesh,Raycaster,Vector3} from 'three'
import {city,roads,places} from './fixture'
import {atrium,atriumPlan} from '../src/models/sights/atrium'
import {stations} from '../src/models/sights/stations'
import {trainSheds} from '../src/models/sights/platforms'
import plans from '../src/models/sights/station-plans.json'
import {railBases,stationsByRail,pavelSite,kurskSteps} from '../src/world/railways'
import {ground} from '../src/world/relief'
import {HOUSE} from '../src/world/tiles'
import {clearOfRoads} from '../src/render/streets'
import {inFeature,STUDY,TOWER} from '../src/world/houses'
import {Router} from '../src/world/route'
import {distance} from '../src/math'

test('Силуэты вокзалов и вестибюля, координаты контура, отдельная геометрия без типовой застройки',async()=>{
  const w=city()
  assert.equal(stations.length,10)
  for(const s of stations){
    const plan=plans[s.id as keyof typeof plans]
    await w.load(s,300)
    const [x,z]=plan.p[0]
    const actual=w.at(x,z).find(f=>f.kind===HOUSE&&f.seed===Math.abs(plan.ref)%65536)
    assert.ok(actual?.house,s.name)
    assert.equal(actual.house.flags&(STUDY|TOWER),STUDY|TOWER)
    assert.equal(actual.p.length,plan.p.length*2)
    for(const [i,[x,z]] of plan.p.entries()){
      assert.ok(Math.hypot(actual.p[i*2]-x,actual.p[i*2+1]-z)<.16,s.name)
    }
    const model=s.build(s.samples?.map(p=>ground(p.x,p.z)-ground(s.x,s.z)))
    const geometry=(model.children[0] as Mesh).geometry
    assert.ok(geometry.getAttribute('position').array.every(Number.isFinite))
    assert.ok(geometry.getIndex()!.count<156000)
    assert.ok(Math.abs(geometry.boundingBox!.max.y-plan.height)<3,s.name+' '+geometry.boundingBox!.max.y)
    geometry.dispose()
  }
})

test('Курский вокзал, вход № 1. Витраж не закрывает три пары дверей, над ними светится указатель',()=>{
  const station=stations.find(s=>s.id==='kurskRail')!
  const mesh=station.build().children[0] as Mesh
  const optics=mesh.geometry.getAttribute('optics')
  // В локальных координатах вокзала смотрим с площади на середину каждой створки.
  const front=(dx:number,y:number)=>{
    const ray=new Raycaster(new Vector3(-26.92+dx,y,35),new Vector3(0,0,-1),0,3)
    const hit=ray.intersectObject(mesh,false)[0]
    assert.ok(hit?.face,`Пустой проём в ${dx}, ${y}`)
    return {z:hit.point.z,kind:optics.getX(hit.face.a)}
  }
  const wall=front(-4.3,1.9)
  assert.ok(front(.025,1.9).z<wall.z,'Стойка витража перекрыла середину входа')
  for(const pair of [-1.69,0,1.69])for(const side of [-.4,.4]){
    const x=pair+side
    const pane=front(x,1.9),rail=front(x,1.35),handle=front(x,1.26)
    assert.equal(pane.kind,2,`Нет стекла на створке в ${x}`)
    assert.ok(pane.z<rail.z&&rail.z<handle.z,`Ручка в ${x} должна выступать над рамой`)
    assert.ok(handle.z<wall.z,'Створки и ручки должны находиться в нише')
  }
  const sign=front(0,2.95)
  assert.ok(sign.z>wall.z&&sign.kind===1)
  mesh.geometry.dispose()
})

test('Стоянки поездов и перроны не пересекаются со стенами, автомобильными дорогами и друг с другом',async()=>{
  const w=city()
  assert.equal(stationsByRail.length,9)
  assert.equal(railBases.filter(f=>f.height>2).length,237)
  // В памяти одновременно хранятся девять районов. При переезде через
  // Москву загружаем каждый следующий участок до проверки его перронов.
  for(const f of railBases){
    await w.load(f,210)
    const own=w.at(f.x,f.z).filter(v=>v.p===f.p)
    assert.equal(own.length,1)
    assert.ok(w.blocked(f.x,f.z,.1))
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      const dx=f.p[2*j]-f.p[2*i],dz=f.p[2*j+1]-f.p[2*i+1]
      const n=Math.ceil(Math.hypot(dx,dz)/2.3)
      for(let k=0;k<n;k++){
        const x=f.p[2*i]+dx*k/n,z=f.p[2*i+1]+dz*k/n
        assert.ok(clearOfRoads(roads,x,z,.2),[x,z].join())
        for(const v of w.at(x,z)){
          if(v.kind!==HOUSE||v.p===f.p)continue
          if(!v.seed&&(v.height>2)===(f.height>2))continue
          assert.ok(!inFeature(v,x,z),[v.seed,x,z].join())
        }
      }
    }
  }
})

test('Контур «Атриума» 2009 года сохраняет поворот у перехода и стены у Садового кольца',async()=>{
  const w=city()
  await w.load(places.atrium,305)
  const f=w.at(2448,-793).find(v=>v.seed===41654)!
  assert.equal(f.house!.year,2002)
  assert.ok(f.house!.flags&TOWER)
  assert.equal(f.p.length,atriumPlan.p.length*2)
  for(const [k,v] of atriumPlan.p.flat().entries())assert.ok(Math.abs(f.p[k]-v)<.051)
  const g=(atrium().children[0] as Mesh).geometry
  assert.ok(g.getAttribute('position').array.every(Number.isFinite))
  assert.ok(Math.abs(g.boundingBox!.max.y-f.height)<1)
  g.dispose()
})

test('Съезды с Садового кольца открыты у стройки и под переходом к «Атриуму»',async()=>{
  const w=city()
  for(const f of [pavelSite,kurskSteps]){
    await w.load(f,400)
    assert.ok(w.blocked(f.x,f.z,.1))
    for(let i=0;i<f.p.length;i+=2){
      const j=(i+2)%f.p.length
      const x=f.p[j]-f.p[i],z=f.p[j+1]-f.p[i+1],n=Math.ceil(Math.hypot(x,z))
      for(let t=0;t<n;t++)assert.ok(clearOfRoads(roads,f.p[i]+x*t/n,f.p[i+1]+z*t/n,1.05))
    }
  }
  for(const id of [79081,32114]){
    const a=roads.a[id],b=roads.b[id]
    for(let i=0;i<30;i++){
      const x=roads.x[a]+(roads.x[b]-roads.x[a])*i/30,z=roads.z[a]+(roads.z[b]-roads.z[a])*i/30
      assert.equal(w.blocked(x,z,1.6),false)
      assert.ok(ground(2568,-828)+7.53-ground(x,z)>4.65)
    }
  }
})

test('Поезда следуют рельефу и выдерживают перепад высот между сцепками',()=>{
  let original=0,platforms=0
  for(const s of trainSheds){
    const levels=s.samples!.map(p=>ground(p.x,p.z)-ground(s.x,s.z))
    const model=s.build(levels)
    const geometry=(model.children[0] as Mesh).geometry
    assert.ok(geometry.getAttribute('position').array.every(Number.isFinite))
    assert.ok(geometry.getIndex()!.count<230000)
    geometry.dispose()
    const yard=stationsByRail.find(k=>'tracks-'+k.id===s.id)!
    for(const p of yard.tracks){
      if(p.source===2009)original++
      if(p.width)platforms++
    }
    for(const t of yard.trains){
      assert.ok(Math.abs(levels[t.start]-levels[t.start+1])<.7)
      if(t.index>0)assert.equal(levels[t.start],levels[t.start-1])
    }
  }
  assert.equal(original,32)
  assert.equal(platforms,36)
})

test('У каждой точки у вокзалов есть проезд с МКАД и обратно',()=>{
  const nav=new Router(roads)
  for(const p of [places.kazan,places.komMetro,places.kazanRail,places.leningradRail,places.yaroslavRail,
    places.belorus,places.kiev,places.kazanPlatforms,places.kievShed,places.kursk,places.pavel,places.savel,places.riga,
    places.atrium,places.pavelTracks,places.savelTracks,places.rigaTracks,places.kurskTracks]){
    assert.ok(p.view)
    assert.ok(distance(p,p.target)<201,p.title)
    assert.ok(nav.navigate(places.mkad.target,p.target),p.title)
    assert.ok(nav.navigate(p.target,places.mkad.target),p.title)
  }
})
