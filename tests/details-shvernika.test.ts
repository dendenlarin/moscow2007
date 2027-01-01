import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import type {Address} from '../src/render/plates.ts'
import {absent,detailsShvernika,fences,photographedMasts,place,spots,tubs} from '../src/render/details-shvernika.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {gridKey} from '../src/math.ts'
import {CELL} from '../src/world/roads.ts'

test('Мелочи 2005 года у остановки «Улица Шверника»',async()=>{
  const world=city()
  await world.load({x:-1495,z:6830},150)
  // Опоры и светофоры не стоят на дороге, путях, дорожках и в домах.
  for(const p of [...Object.values(spots),...tubs]){
    assert.ok(clearOfRoads(roads,p.x,p.z,.25),`дорога ${p.x} ${p.z}`)
    assert.ok(!world.onPath(p.x,p.z,.25)&&!world.onTrack(p.x,p.z,.25)&&!world.blocked(p.x,p.z,.25))
  }
  // Ограды не выходят на проезжую часть и рельсы. Восточные не закрывают дорожку.
  for(const [from,to,n] of fences)for(let i=0;i<=8;i++){
    const p=place(from+(to-from)*i/8,n)
    assert.ok(clearOfRoads(roads,p.x,p.z,.05)&&!world.onTrack(p.x,p.z,0,true)&&!world.blocked(p.x,p.z,.1))
    if(n>0)assert.ok(!world.onPath(p.x,p.z,.1))
  }
  // Вдоль западной ограды остаётся проход.
  const [from,to,side]=fences[2]
  for(let s=from;s<to;s++){
    const p=place(s,side-1)
    assert.ok(world.onPath(p.x,p.z)&&!world.blocked(p.x,p.z,.5))
  }

  // Каждая деталь рисуется один раз вместе со столкновением.
  const d:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]}
  const lamp={kind:'lamp' as const,heading:0,y:0}
  for(const p of absent)d.props.push({...lamp,...p})
  d.props.push({...lamp,x:-1530,z:6890},{...lamp,...absent[1],kind:'signal'})
  const b=new Batch(),signs:Address[]=[]
  const i=Math.floor(-1495/CELL),j=Math.floor(6830/CELL)
  for(let a=i-1;a<=i+1;a++)for(let k=j-1;k<=j+1;k++)detailsShvernika(b,gridKey(a,k),d,signs)
  assert.equal(d.obstacles.length,Object.keys(spots).length+1+tubs.length+fences.length)
  assert.deepEqual(signs.map(s=>s.name.split('|')[3]),['УЛ. ШВЕРНИКА','УЛ. ШВЕРНИКА'])
  assert.ok(b.level===0&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(b.index.length/3<5000)
  // Четыре лишних фонаря заменены двумя опорами, соседние не тронуты.
  assert.equal(d.props.filter(p=>p.kind==='lamp'&&!p.bare).length,1)
  assert.equal(d.props.filter(p=>p.bare).length,2)
  assert.equal(d.props.filter(p=>p.kind==='signal').length,1)

  assert.ok(photographedMasts(-1501.27,6819.41)&&photographedMasts(-1486.5,6795.31)&&photographedMasts(-1522.92,6856.82))
  assert.ok(!photographedMasts(-1477.07,6779.47)&&!photographedMasts(-1531.5,6873.78))
})
