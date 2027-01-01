import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import type {Address} from '../src/render/plates.ts'
import {crossingPost,detailsGrimau,place,poles,spare,trees} from '../src/render/details-grimau.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {gridKey} from '../src/math.ts'
import {CELL} from '../src/world/roads.ts'

test('Мелочи 2008 года на улице Гримау',async()=>{
  const world=city(),centre=place(275,0)
  await world.load(centre,200)
  // Опоры, знак и деревья не стоят на дороге, путях и в домах.
  const posts=poles.map(p=>place(p.s,p.n))
  for(const p of [...posts,crossingPost,...trees]){
    assert.ok(clearOfRoads(roads,p.x,p.z,.1),`дорога ${p.x} ${p.z}`)
    assert.ok(!world.onTrack(p.x,p.z,.3)&&!world.blocked(p.x,p.z,.25))
  }

  // Каждая деталь рисуется один раз вместе со столкновением.
  const d:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]}
  const lamp={kind:'lamp' as const,heading:0,y:0}
  const old=[place(196.4,7.7),place(307,6.4),place(280,-8.5),place(337.2,-8.8)]
  const kept=[place(196.2,-7.4),place(337.2,6.3),place(344.5,22.6),place(372.1,-8.9)]
  for(const p of [...old,...kept])d.props.push({...lamp,...p})
  d.props.push({...lamp,...old[1],kind:'signal'})
  assert.ok(old.every(spare)&&!kept.some(spare))
  const near={...place(234,10.5),r:4,seed:1},far={...place(262,12),r:4,seed:2}
  d.plants.push(near,far)
  const b=new Batch(),signs:Address[]=[]
  const i=Math.floor(centre.x/CELL),j=Math.floor(centre.z/CELL)
  for(let a=i-2;a<=i+2;a++)for(let k=j-2;k<=j+2;k++)detailsGrimau(b,gridKey(a,k),d,signs)
  assert.equal(d.obstacles.length,poles.length+1)
  assert.deepEqual(signs.map(s=>s.name.split('|')[3]).sort(),['11','15','200 м','200 м','30','50'])
  assert.ok(b.level===0&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(b.index.length/3<7000,`${b.index.length/3} треугольников`)
  assert.equal(d.props.filter(p=>p.kind==='lamp'&&!p.bare).length,kept.length)
  assert.equal(d.props.filter(p=>p.bare).length,poles.reduce((n,p)=>n+p.arms.length,0))
  assert.equal(d.props.filter(p=>p.kind==='signal').length,1)
  assert.ok(!d.plants.includes(near)&&d.plants.includes(far)&&trees.every(t=>d.plants.includes(t)))
})
