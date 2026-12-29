import assert from 'node:assert/strict'
import test from 'node:test'
import {city,places,roads} from './fixture'
import {distance,gridKey,segmentDistance2} from '../src/math'
import {exhibition} from '../src/world/academic'
import {CURRENT,RESIDENTIAL} from '../src/world/houses'
import {CELL} from '../src/world/roads'
import {ground} from '../src/world/relief'
import {HOUSE,PAVING,YARD} from '../src/world/tiles'
import {building,farBuilding} from '../src/render/buildings'
import {facadeView} from '../src/render/facade-view'
import {Batch} from '../src/render/batch'
import type {Address} from '../src/render/plates'

const sites=[
  ['morozko',54514,'7А',1979,1,'МОРОЗКО'],
  ['novator',54547,'5А',0,0,'БАНК СЛАВИЯ'],
  ['sevastopolets',9368,'38',1955,5,'СЕВАСТОПОЛЕЦ'],
  ['heroes',40213,'24 к3',2007,3,'МУЗЕЙ ГЕРОЕВ'],
  ['watergov',4841,'8 к1',1952,5,'ФЕДЕРАЛЬНОЕ АГЕНТСТВО ВОДНЫХ РЕСУРСОВ'],
  ['translation',54101,'14 к1',1955,5,'ЦЕНТР ПЕРЕВОДОВ']
] as const

test('Кедрова и Большая Черёмушкинская. Вывески, этажность, ближний и дальний виды',async()=>{
  const world=city()
  for(const [id,seed,no,year,levels,label] of sites){
    const {view,target}=places[id]
    assert.ok(view)
    await world.load(view,185)
    const f=world.at(view.x,view.z).find(g=>g.kind===HOUSE&&g.seed===seed)!
    const h=f?.house
    assert.ok(h&&h.flags&CURRENT,id)
    assert.equal(h.no,no,id)
    if(year)assert.equal(h.year,year,id)
    if(levels)assert.equal(h.levels,levels,id)
    if(id==='watergov'||id==='translation')assert.equal(h.flags&RESIDENTIAL,0,id)
    const plates:Address[]=[],near=new Batch(),far=new Batch()
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    assert.equal(plates.filter(p=>p.name.split('|')[3]===label).length,1,id)
    assert.ok(!plates.some(p=>p.name.includes('УНИВЕРСАМ')||p.name.includes('ШКОЛА')),id)
    assert.ok(far.index.length<near.index.length&&far.index.length<=1200,id)
    assert.ok(near.index.length<=9900,id)
    for(const b of [far,near]){
      assert.equal(b.level,null,id)
      assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite),id)
      assert.ok(Math.max(...b.pos.filter((_,i)=>i%3===1))>=ground(f.x,f.z)+f.height-.25,id)
      for(let i=0;i<b.normal.length;i+=3)
        assert.ok(Math.hypot(b.normal[i],b.normal[i+1],b.normal[i+2])>.99,id+' вырожденная грань '+i/3)
    }
    const shot=facadeView(world,target,view)
    assert.ok(shot&&distance(shot,f)<29&&shot.y>ground(shot.cx,shot.cz)+1,id)
    assert.ok(!world.blocked(shot.cx,shot.cz,.25),id+' камера в стене')
    assert.ok(!world.blocked(target.x,target.z,1.3),id+' старт заблокирован')
    if(id==='heroes'||id==='sevastopolets')assert.ok(target.court!==undefined,id)
  }
})

test('У крылец есть площадки без забора, экспонат стоит в стороне от проезда',async()=>{
  const w=city()
  for(const [id,seed] of sites.slice(2)){
    const view=places[id].view!
    await w.load(view,160)
    const fence=new Set([7,9,10,11])
    // Секции оград хранятся у владельца фрагмента, вне индекса стен.
    const cells=[]
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
      cells.push(...w.owned(gridKey(Math.floor(view.x/CELL)+i,Math.floor(view.z/CELL)+j)))
    const c=Math.cos(view.rotation),s=Math.sin(view.rotation)
    const depth=id==='heroes'?1.32:3.62
    for(const side of [-.9,0,.9]){
      const x=view.x+s*depth+c*side,z=view.z+c*depth-s*side
      assert.ok(w.has(x,z,PAVING),id+' без площадки '+seed)
      assert.ok(!w.onPath(x,z,0,true),id+' ступени на проезде')
      for(const row of cells){
        if(row.kind!==YARD||!fence.has(row.style))continue
        const p=row.p
        for(let i=2;i<p.length;i+=2)
          assert.ok(segmentDistance2(x,z,p[i-2],p[i-1],p[i],p[i+1])>.16,id+' забор вплотную к двери')
      }
    }
  }
  await w.load(exhibition,100)
  assert.ok(w.blocked(exhibition.x,exhibition.z))
  assert.ok(w.has(exhibition.x,exhibition.z,PAVING))
  assert.ok(!w.onPath(exhibition.x,exhibition.z,2,true))
  // Вдоль фасада проходит пешеходная дорожка. Проверяем край крыла,
  // ближайший к ней, а не только центр сварной рамы.
  const p=exhibition.p
  for(let i=0;i<p.length;i+=2){
    assert.ok(w.has(p[i],p[i+1],PAVING))
    assert.ok(!w.onPath(p[i],p[i+1],.72),'экспонат перекрывает дорожку')
  }
})

test('После уроков. С остановки у музея едем вперёд по двору, без разворота у фонаря',async()=>{
  const {Journey,jobs}=await import('../src/game/journey')
  const {Player}=await import('../src/game/player')
  const id=jobs.findIndex(job=>job.title==='После уроков')
  assert.deepEqual(jobs[id].stops,['sevastopolets','heroes','pyramid','morozko','novator'])
  const hero=new Player(roads,city(),places.heroes.target),j=new Journey(hero)
  for(const heading of [1.32,1.52,1.83]){
    j.job=id
    j.leg=1
    j.target=places.heroes.target
    const m=hero.motion
    m.snap({x:-2260.96,z:7576.77,heading})
    j.update(.1)
    assert.equal(j.leg,2)
    const next=j.route!.points.find(q=>distance(m,q)>5)!
    assert.ok((next.x-m.x)*Math.sin(heading)-(next.z-m.z)*Math.cos(heading)>5)
  }
})
