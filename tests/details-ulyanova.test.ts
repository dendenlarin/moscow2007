import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import type {Address} from '../src/render/plates.ts'
import {birches,board,detailsUlyanova,place,poles,rows,signalPost,spare} from '../src/render/details-ulyanova.ts'
import {clearOfRoads,type Decor,type Parked} from '../src/render/streets.ts'
import {gridKey} from '../src/math.ts'
import {CELL} from '../src/world/roads.ts'

test('Мелочи 2009 года на углу Гримау и Дмитрия Ульянова',async()=>{
  const world=city(),centre=place(5,0)
  await world.load(centre,200)
  // Опоры, светофор, щит и берёзы не стоят на дороге, путях и в домах.
  const posts=[...poles.map(p=>place(p.s,p.n)),...rows.flatMap(r=>r.posts.map(n=>place(r.s,n)))]
  for(const p of [...posts,signalPost,...[-3,0,3].map(k=>place(board.s+k,board.n)),...birches]){
    assert.ok(clearOfRoads(roads,p.x,p.z,.1),`дорога ${p.x} ${p.z}`)
    assert.ok(!world.onTrack(p.x,p.z,.3)&&!world.blocked(p.x,p.z,.25))
  }
  // Под знаками проходит автобус с запасом.
  for(const r of rows)assert.ok(r.sign-.3>5.5&&r.top>r.sign+.3)

  // Каждая деталь рисуется один раз вместе со столкновением.
  const d:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]}
  const lamp={kind:'lamp' as const,heading:0,y:0}
  const old=[place(-29.4,-7.7),place(-29.5,7.4),place(3.2,7.6),place(3.3,-7.6),place(46.4,4.5)]
  const kept=[place(-66.6,-7.8),place(-66.7,7.3),place(-51.1,-17.4),place(9.2,-18.7),place(46.4,-4.3)]
  assert.ok(old.every(spare)&&!kept.some(spare))
  for(const p of [...old,...kept])d.props.push({...lamp,...p})
  const signal={...lamp,...place(-1.7,7.3),kind:'signal' as const},other={...lamp,...place(9.4,-14.4),kind:'signal' as const}
  d.props.push(signal,other)
  const near={...place(-17,10),r:4,seed:1},far={...place(-30,10),r:4,seed:2}
  d.plants.push(near,far)
  const car=(s:number,n:number)=>({...place(s,n),key:'',kind:'sedan',color:0,heading:0,y:0}) as Parked
  d.cars.push(car(-20.5,-7.9),car(-32.9,-8))
  const b=new Batch(),signs:Address[]=[]
  const i=Math.floor(centre.x/CELL),j=Math.floor(centre.z/CELL)
  for(let a=i-2;a<=i+2;a++)for(let k=j-2;k<=j+2;k++)detailsUlyanova(b,gridKey(a,k),d,signs)
  assert.equal(d.obstacles.length,posts.length+1)
  assert.deepEqual(signs.map(s=>s.name.split('|')[3]).sort(),['2','4','СТОП'])
  assert.ok(b.level===0&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(b.index.length/3<5000,`${b.index.length/3} треугольников`)
  assert.equal(d.props.filter(p=>p.kind==='lamp'&&!p.bare).length,kept.length)
  assert.equal(d.props.filter(p=>p.bare).length,poles.reduce((n,p)=>n+p.arms.length,0))
  // Светофор переставлен, второй на месте.
  assert.deepEqual([signal.x,signal.z],[signalPost.x,signalPost.z])
  assert.deepEqual([other.x,other.z],Object.values(place(9.4,-14.4)))
  assert.ok(!d.plants.includes(near)&&d.plants.includes(far)&&birches.every(t=>d.plants.includes(t)))
  assert.equal(d.cars.length,1)
})
