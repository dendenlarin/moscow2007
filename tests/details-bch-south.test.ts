import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import type {Address} from '../src/render/plates.ts'
import {absent,bank,bed,bollards,detailsBchSouth,lamps,place,signals,tubs} from '../src/render/details-bch-south.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {gridKey} from '../src/math.ts'
import {CELL} from '../src/world/roads.ts'

test('Мелочи 2009 года у красного корпуса на Большой Черёмушкинской',async()=>{
  const world=city(),centre=place(-13,8)
  await world.load(centre,200)
  const posts=[signals.near,signals.far,...lamps,...tubs,...bollards]
  for(const p of posts){
    assert.ok(clearOfRoads(roads,p.x,p.z,.1),`дорога ${p.x} ${p.z}`)
    assert.ok(!world.onTrack(p.x,p.z,.3)&&!world.blocked(p.x,p.z,.2),`${p.x} ${p.z}`)
  }
  // Полотно лежит на путях игры, вал не заходит на рельсы и дорогу.
  for(let v=bed.from;v<bed.to;v+=2){
    const p=place(bed.u,v)
    assert.ok(world.onTrack(p.x,p.z))
  }
  for(let v=bank.from;v<bank.to;v+=2){
    const p=place(-18.9,v)
    assert.ok(!world.onTrack(p.x,p.z,1)&&clearOfRoads(roads,p.x,p.z,.1))
  }
  // Проход между стеной с кадками и фонарём свободен.
  for(let v=2;v<45;v++){
    const p=place(-4.5,v)
    assert.ok(posts.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>1.5)&&!world.blocked(p.x,p.z,1))
  }

  const d:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]}
  const lamp={kind:'lamp' as const,heading:0,y:0}
  const old=[place(-18,-12.1),place(-18.4,9.2),place(-8.6,-12.1),place(-8.9,9.4),place(-9.3,32.4),place(-9.6,49.5)]
  const kept=[place(-18.8,32.3),place(-19,49.4),place(-18.1,-38.7),place(11.6,-18.2)]
  for(const p of [...old,...kept])d.props.push({...lamp,...p})
  d.props.push({...lamp,kind:'signal',...place(-17.8,-7.3)},{...lamp,kind:'signal',...place(.2,-18.3)})
  const tree={r:4,seed:1}
  d.plants.push({...tree,...place(8.3,-16.1)},{...tree,...place(-34.5,7.8)})
  assert.ok(old.every(p=>absent(p,'lamp'))&&!kept.some(p=>absent(p,'lamp')))
  const b=new Batch(),signs:Address[]=[]
  const i=Math.floor(centre.x/CELL),j=Math.floor(centre.z/CELL)
  // Каждая деталь рисуется один раз вместе со столкновением.
  for(let a=i-1;a<=i+1;a++)for(let k=j-1;k<=j+1;k++)detailsBchSouth(b,gridKey(a,k),d,signs)
  assert.equal(d.obstacles.length,posts.length)
  assert.deepEqual(signs.map(s=>s.name.split('|')[3]),['ДЛЯ А/М','КАФЕ'])
  assert.ok(b.level===0&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(b.index.length/3<6000,`${b.index.length/3} треугольников`)
  const own=d.props.filter(p=>p.bare)
  assert.equal(own.filter(p=>p.kind==='lamp').length,2)
  assert.equal(own.filter(p=>p.kind==='signal').length,3)
  assert.equal(d.props.length-own.length,kept.length+1)
  assert.equal(d.plants.length,1)
})
