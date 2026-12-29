import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture'
import {gridKey} from '../src/math'
import {CURRENT,RESIDENTIAL} from '../src/world/houses'
import {HOUSE} from '../src/world/tiles'
import {station} from '../src/world/academic-fuel'
import {betweenCorners,doorwayOffsets,eachWall} from '../src/render/architecture'
import {avenueFloor} from '../src/render/profsoyuznaya'
import {building,farBuilding} from '../src/render/buildings'
import {apartments} from '../src/render/residential'
import {Batch,PARAPET} from '../src/render/batch'
import type {Address} from '../src/render/plates'

test('Короткие звенья на линии подъездов Гримау, 16 не считаются торцами',async()=>{
  const world=city()
  await world.load({x:-2659,z:6837})
  const f=world.at(-2659,6837).find(g=>g.kind===HOUSE&&g.seed===7790)!
  const b=new Batch(),doors=doorwayOffsets(b,f)
  const ends:number[]=[],sections:number[]=[]
  let shared=0
  eachWall(b,f.p,(a,w,i)=>{
    if(w>17)return
    if(betweenCorners(f.p,i))ends.push(w)
    else{
      sections.push(w)
      shared+=doors(a,w).length
    }
  })
  assert.equal(ends.length,2)
  assert.equal(sections.length,5)
  assert.equal(shared,8,'Каждый из четырёх входов виден с обеих соседних секций')
})

test('Уличная галерея у пяти домов на Профсоюзной, открытые балконы и экономичная дальняя модель',async()=>{
  const world=city()
  await world.load({x:-2600,z:6710},2250)
  const facades=new Set<number>()
  let porches=0,open=0
  for(let i=-35;i<-8;i++)for(let j=36;j<71;j++)for(const f of world.owned(gridKey(i,j))){
    if(f.kind!==HOUSE||!f.house||!(f.house.flags&CURRENT)||!(f.house.flags&RESIDENTIAL))continue
    const b=new Batch()
    if(f.arcade)eachWall(b,f.p,(a,w)=>{
      if(!avenueFloor(f,a))return
      assert.equal(f.house!.street,'Профсоюзная улица')
      assert.ok(w>12&&(a.x-f.x)*Math.sin(a.turn)+(a.z-f.z)*Math.cos(a.turn)>22)
      facades.add(f.seed)
    })
    if(f.volumes||!apartments(b,f))continue
    assert.ok(!b.tile.includes(PARAPET))
    const near=new Batch(),labels:Address[]=[]
    building(near,f,roads,labels,world)
    if(near.tile.includes(PARAPET)){
      open++
      assert.ok(near.pos.every(Number.isFinite)&&near.uv.every(Number.isFinite),String(f.seed))
      assert.ok(near.index.length/3<11000,'Слишком много деталей на корпусе '+f.seed)
    }
    if(f.seed===17481||f.seed===6528){
      assert.ok(labels.some(label=>label.name.includes('Ферсмана')))
      assert.ok(near.tile.includes(PARAPET))
      porches++
    }
  }
  assert.deepEqual([...facades].sort(),[7364,7365,7366,7368,7369])
  assert.equal(porches,2)
  assert.ok(open>130)
})

test('Мастерская на проспекте и ДК на Кедрова не дублируют вывески. Под навесом АЗС можно проехать',async()=>{
  const w=city()
  await w.load({x:-2600,z:6710},1670)
  for(const [x,z,id,h,text] of [[-3250,6995,54547,10.8,'БАНК СЛАВИЯ'],[-2527,5976,15276,5.9,'АВТОСЕРВИС']] as const){
    const f=w.at(x,z).find(g=>g.kind===HOUSE&&g.seed===id)!
    assert.equal(f.house!.levels,2)
    assert.ok(Math.abs(f.height-h)<.01)
    const b=new Batch(),far=new Batch(),labels:Address[]=[]
    building(b,f,roads,labels,w)
    farBuilding(far,f,w)
    assert.ok(b.index.length>far.index.length&&far.index.length>60)
    assert.equal(labels.filter(p=>p.name.includes(text)).length,1)
  }
  const {bays,ring}=station
  for(const {pump,front,back} of bays)for(const p of [pump,front,back])assert.ok(w.blocked(p.x,p.z,.12))
  for(let d=-6;d<2;d+=.3){
    const [x,z]=ring([8.42,d])
    assert.equal(w.blocked(x,z,.92),false)
  }
  assert.ok(roads.courts!.nearest({x:-3915,z:7270},.8))
})
