import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture'
import {gridKey} from '../src/math'
import {ground} from '../src/world/relief'
import {Batch} from '../src/render/batch'
import {clearOfRoads,roadSegment,type Decor} from '../src/render/streets'
import {boxes,detailsRioMall,drives,lamps,poles,replaced,signals,stakes,stops} from '../src/render/details-rio-mall'

const empty=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const keys=[-11,-10].flatMap(i=>[48,49,50].map(j=>gridKey(i,j)))

test('Пути у путепровода возле РИО. Предметы стоят вне габарита путей, упоры на концах тупиков',async()=>{
  const world=city()
  await world.load({x:-1260,z:6340},200)
  for(const p of [...signals,...stakes,...boxes,...drives,...poles]){
    assert.ok(!world.onTrack(p.x,p.z),`${p.x} ${p.z}`)
    assert.ok(!world.blocked(p.x,p.z,.5)&&!world.onPath(p.x,p.z,.3,true))
    assert.ok(clearOfRoads(roads,p.x,p.z,3))
  }
  for(const s of stops){
    // Рельсы кончаются у лицевой грани, за упором пути нет.
    assert.ok(world.onTrack(s.x,s.z,-2))
    const back=(d:number)=>world.onTrack(s.x-Math.sin(s.turn)*d,s.z-Math.cos(s.turn)*d,-1)
    assert.ok(!back(2)&&!back(4.7))
  }
  for(const p of lamps){
    assert.ok(clearOfRoads(roads,p.x,p.z,.3)&&!clearOfRoads(roads,p.x,p.z,2))
    assert.ok(!world.blocked(p.x,p.z,.5))
  }
})

test('Фонари у откоса заменены измеренными, другая сторона проезда не тронута',async()=>{
  const world=city(),b=new Batch(),all:Decor['props']=[],were:Decor['props']=[]
  await world.load({x:-1260,z:6340},300)
  let blocks=0
  for(const key of keys){
    const d=empty(),scene=new Batch()
    for(const i of roads.grid.get(key)??[])roadSegment(scene,d,roads,world,i)
    were.push(...d.props)
    const parked=d.obstacles.length
    b.level=3
    detailsRioMall(b,key,d)
    assert.equal(b.level,3)
    blocks+=d.obstacles.length-parked
    all.push(...d.props)
    for(const c of d.cars)assert.ok(lamps.every(p=>Math.hypot(c.x-p.x,c.z-p.z)>2.9))
  }
  assert.equal(blocks,stops.length+signals.length+stakes.length+boxes.length+drives.length+poles.length+lamps.length)
  const old=were.filter(p=>p.kind==='lamp'&&replaced(p))
  assert.equal(old.length,5)
  assert.equal(all.length,were.length-old.length+lamps.length)
  const own=all.filter(p=>p.bare)
  assert.equal(own.length,lamps.length)
  for(const p of own){
    // Свет падает на проезжую часть, а не на откос.
    const x=p.x-Math.sin(p.heading)*2.27,z=p.z+Math.cos(p.heading)*2.27
    assert.ok(!clearOfRoads(roads,x,z,0))
  }
  assert.ok(b.index.length/3<6000,String(b.index.length/3))
  for(let i=0;i<b.pos.length;i+=3){
    const h=b.pos[i+1]-ground(b.pos[i],b.pos[i+2])
    assert.ok(h>-1&&h<10.5,String(h))
  }
  const spare=new Batch()
  detailsRioMall(spare,gridKey(-9,50),empty())
  assert.equal(spare.size,0)
})
