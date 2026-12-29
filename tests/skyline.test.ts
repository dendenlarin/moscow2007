import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads,places,catalog} from './fixture'
import {towers,north,type TowerId} from '../src/world/landmarks'
import {volumes,TOWER,HAS_HEIGHT,DISPUTED,STUDY,CURRENT} from '../src/world/houses'
import {towerGeometry,type TowerData} from '../src/render/towers'
import {ground} from '../src/world/relief'
import {Batch} from '../src/render/batch'
import {krymsky} from '../src/render/krymsky'
import {Player} from '../src/game/player'
import {Traffic} from '../src/game/traffic'
import {idle} from '../src/game/physics'
import {distance} from '../src/math'
import {Elevation} from '../src/render/architecture'
import {HOUSE} from '../src/world/tiles'

test('Семь высоток в обоих уровнях детализации стоят на грунте, верхние отметки совпадают',async()=>{
  const models:TowerData=json('map/towers.bin')
  assert.deepEqual(Object.keys(models).sort(),Object.keys(towers).sort())
  const w=city()
  for(const id of Object.keys(towers) as TowerId[]){
    const v=towers[id],rows=volumes(models[id])
    await w.load(v,90)
    const home=w.at(v.x,v.z).find(f=>f.house?.flags&&f.house.flags&TOWER&&f.height===v.height)
    assert.ok(home?.house,id)
    assert.ok(home.house.flags&HAS_HEIGHT,id)
    assert.ok(w.blocked(v.x,v.z),id)
    const base=ground(v.x,v.z)
    for(const detail of [false,true]){
      const g=towerGeometry(id,rows,detail)
      g.computeBoundingBox()
      const box=g.boundingBox!
      assert.ok(Math.abs((box.max.y-base)-v.height)<.05,id+' '+(box.max.y-base))
      assert.ok(box.min.y<base,id)
      assert.ok(g.getAttribute('position').array.every(Number.isFinite))
      assert.ok(g.getIndex()!.count<250000,id)
      g.dispose()
    }
  }
})
test('Каждый загруженный ярус связан с существующим подтверждённым зданием',async()=>{
  const sources=json('map/section-sources.bin')
  const count=catalog.housing.sections
  let buildings=0,sections=0
  for(const name of Object.keys(sources)){
    const [,info,items]=json('map/housing/'+name+'.bin')
    const houses=new Map(info.map((r:number[])=>[r[0]+'_'+r[1],r]))
    for(let i=0;i<items.length;i++){
      const [layer,index,seed,parts,year]=items[i]
      const rec=houses.get(layer+'_'+index) as number[]
      assert.equal(rec[2],seed)
      assert.ok(layer===0||rec[6]>0&&rec[6]<=2009||rec[7]&CURRENT&&year===2026)
      assert.equal(rec[7]&(DISPUTED|STUDY),0)
      const [ly,k,vintage,ids]=sources[name][i]
      assert.deepEqual([ly,k,vintage],[layer,index,year])
      sections+=ids.length
      buildings++
      const rows=volumes(parts)
      assert.ok(rows.every(r=>r.p.length>=6&&r.p.every(Number.isFinite)&&r.top>r.bottom&&r.top<=165))
      assert.ok(rows.some(r=>r.bottom===0))
    }
  }
  assert.equal(buildings,count.buildings)
  assert.equal(sections,count.sections)
  assert.ok(count.outside5km>350)
})
test('Крымский мост уложен поперёк русла. Центральный пролёт арки проходим',async()=>{
  const b=new Batch()
  krymsky(b,roads)
  assert.ok(b.size>1000&&b.pos.every(Number.isFinite))
  const g=b.geometry()
  g.computeBoundingBox()
  assert.ok(g.boundingBox!.max.x-g.boundingBox!.min.x>580)
  assert.ok(g.boundingBox!.max.y-g.boundingBox!.min.y>30)
  g.dispose()
  const w=city(),p=north.victory
  await w.load(p,55)
  const a=new Elevation(b,p.x,p.z,p.rotation)
  for(let d=-6;d<=6;d++){
    const [x,,z]=a.pt(0,0,d)
    assert.ok(!w.blocked(x,z,2.1))
  }
  for(const s of [-1,1]){
    const [x,,z]=a.pt(5*s,0,0)
    assert.ok(w.has(x,z,HOUSE))
  }
})
test('Остановка у каждого места с трафиком не меняет положение припаркованного игрока за семь секунд',async()=>{
  const w=city()
  for(const site of Object.values(places)){
    await w.load(site.target,40)
    const hero=new Player(roads,w,site.target),t=new Traffic(roads)
    hero.teleport(site.target)
    const p=hero.motion,from={x:p.x,z:p.z},street={obstacles:[],parked:[]}
    t.reset(p)
    for(let n=0;n<425;n++){
      t.update(p,1/60,n/60+1,0)
      hero.update(1/120,idle,0,0,street,t.cars,t.trams.cars)
      hero.update(1/120,idle,0,0,street,t.cars,t.trams.cars)
    }
    assert.equal(hero.damage,0,site.title)
    assert.ok(distance(p,from)<.1,site.title+' '+distance(p,from))
  }
})
