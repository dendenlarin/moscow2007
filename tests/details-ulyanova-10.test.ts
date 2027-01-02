import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture'
import {gridKey,type Vec} from '../src/math'
import {CELL} from '../src/world/roads'
import {ground} from '../src/world/relief'
import {Batch} from '../src/render/batch'
import {clearOfRoads,roadSegment,type Decor} from '../src/render/streets'
import {bins,board,detailsUlyanova10,fence,lawns,place,poles,queue,shelter,spare,trees} from '../src/render/details-ulyanova-10'

const empty=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const cell=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const keys=[...new Set([-4,25,45,60,86].flatMap(s=>[cell(place(s,0)),cell(place(s,26))]))]
const build=()=>{
  const b=new Batch(),d=empty(),seen=new Set<number>()
  for(const k of keys)for(const i of roads.grid.get(k)??[])if(!seen.has(i)){seen.add(i);roadSegment(new Batch(),d,roads,city(),i)}
  const before=d.props.length
  for(const k of keys)detailsUlyanova10(b,k,d)
  return {b,d,before}
}
const gap=(p:Vec,o:Decor['obstacles'][number])=>{
  const c=Math.cos(o.heading),s=Math.sin(o.heading),x=p.x-o.x,z=p.z-o.z
  return Math.hypot(Math.max(0,Math.abs(x*c+z*s)-o.w/2),Math.max(0,Math.abs(z*c-x*s)-o.d/2))
}

test('Предметы стоят на тротуаре, вне дороги и домов',async()=>{
  const world=city()
  await world.load({x:-3330,z:6710},200)
  const fences=lawns.flatMap(({from,to})=>[place(from,fence.road),place(to,fence.road),place(from,fence.house),place(to,fence.house)])
  const roof=[shelter.from,shelter.to].flatMap(s=>[place(s,shelter.back),place(s,shelter.front+.25)])
  for(const p of [...Object.values(poles),...bins,board,...fences,...roof,...queue,...trees]){
    assert.ok(clearOfRoads(roads,p.x,p.z,.35),`${p.x} ${p.z}`)
    assert.ok(!world.blocked(p.x,p.z,.3),`${p.x} ${p.z}`)
  }
})

test('Вдоль дома остаётся проход, у навеса можно ждать и выйти к бордюру',()=>{
  const {d}=build()
  for(let s=-4;s<61;s+=.5)for(const q of [1,2.2,3])for(const o of d.obstacles)
    assert.ok(gap(place(s,q),o)>.4,`${s} ${q}`)
  for(const p of queue)for(const o of d.obstacles)assert.ok(gap(p,o)>.4)
  // Полоса посадки между вторым и третьим газоном.
  for(let s=39;s<48.5;s+=.5)for(const o of d.obstacles)assert.ok(gap(place(s,5.75),o)>.4,String(s))
})

test('Фонари игры заменены снятыми опорами, светофоры на месте',()=>{
  const {d}=build()
  assert.equal(d.props.filter(p=>p.kind==='lamp'&&!p.bare&&spare(p)).length,0)
  assert.equal(d.props.filter(p=>p.kind==='lamp'&&p.bare).length,2)
  const base=empty(),seen=new Set<number>()
  for(const k of keys)for(const i of roads.grid.get(k)??[])if(!seen.has(i)){seen.add(i);roadSegment(new Batch(),base,roads,city(),i)}
  const count=(v:Decor)=>v.props.filter(p=>p.kind==='signal').length
  assert.equal(count(d),count(base))
  assert.equal(base.props.filter(p=>p.kind==='lamp'&&spare(p)).length,4)
})

test('Ожидающие и деревья переставлены, геометрия экономна',()=>{
  const b=new Batch(),d=empty(),key=cell(queue[0])
  d.walks=[{a:place(35.2,3.9),b:place(35.6,4.9),style:0,phase:0,kind:'wait'}]
  d.plants=[{...place(20,2.6),r:3,seed:1},{...place(70,20),r:3,seed:2}]
  b.level=3
  detailsUlyanova10(b,key,d)
  assert.equal(b.level,3)
  assert.ok(Math.hypot(d.walks[0].a.x-queue[0].x,d.walks[0].a.z-queue[0].z)<.01)
  assert.ok(!d.plants.some(p=>p.seed===1)&&d.plants.some(p=>p.seed===2))
  const all=build().b
  assert.ok(all.index.length/3<11000,String(all.index.length/3))
  for(let i=0;i<all.pos.length;i+=3){
    const h=all.pos[i+1]-ground(all.pos[i],all.pos[i+2])
    assert.ok(h>-.6&&h<12,String(h))
  }
  const other=new Batch(),none=empty()
  detailsUlyanova10(other,gridKey(0,0),none)
  assert.equal(other.size+none.props.length+none.obstacles.length,0)
})
