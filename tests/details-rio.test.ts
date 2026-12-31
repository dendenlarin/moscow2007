import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture'
import {gridKey} from '../src/math'
import {ground} from '../src/world/relief'
import {Batch} from '../src/render/batch'
import {clearOfRoads,roadSegment,type Decor} from '../src/render/streets'
import {track} from '../src/render/railway'
import {TRAMLINE} from '../src/world/tiles'
import {alongTrack,detailsRio,lamps,masts,ownMasts,slab} from '../src/render/details-rio'

const empty=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const key=gridKey(-12,52)

test('Остановка «Улица Шверника». Опоры и столбы стоят между рельсами, дорожкой и улицей',async()=>{
  const world=city()
  await world.load({x:-1450,z:6740},150)
  for(const p of masts){
    const {o}=alongTrack(p)
    assert.ok(o< -4&&o> -4.7)
  }
  for(const p of lamps){
    const {o}=alongTrack(p)
    assert.ok(o>3.9&&o<4.1)
  }
  for(const p of [...masts,...lamps]){
    assert.ok(!world.onTrack(p.x,p.z,.17),'не задевает полотно')
    assert.ok(!world.blocked(p.x,p.z,.6))
    assert.ok(clearOfRoads(roads,p.x,p.z,1.5))
  }
  for(let i=1;i<lamps.length;i++)assert.ok(Math.abs(alongTrack(lamps[i]).s-alongTrack(lamps[i-1]).s-40)<.3)
  assert.ok(clearOfRoads(roads,slab.x,slab.z,4)&&!world.blocked(slab.x+2,slab.z+1,.5))
})

test('Прежние фонари у путей заменены, фонари дальней стороны остаются',async()=>{
  const world=city(),b=new Batch(),d=empty()
  await world.load({x:-1450,z:6740},150)
  b.level=3
  detailsRio(b,gridKey(-12,51),d,roads,world)
  assert.equal(b.size,0)
  const scene=new Batch()
  for(const i of roads.grid.get(key)??[])roadSegment(scene,d,roads,world,i)
  const near=()=>d.props.filter(p=>{
    if(p.kind!=='lamp')return false
    const {s,o}=alongTrack(p)
    return s>9&&s<130&&o>0&&o<9
  })
  const far=()=>d.props.filter(p=>p.kind==='lamp'&&alongTrack(p).o>20).length
  const old=near().length,rest=far()
  assert.ok(old>=2&&rest>=2)
  assert.ok(near().every(p=>!p.bulb))
  detailsRio(b,key,d,roads,world)
  assert.equal(b.level,3)
  assert.equal(far(),rest)
  assert.equal(near().length,3)
  // Ближний к остановке фонарь приходит из соседней ячейки.
  const next=empty(),south=gridKey(-12,53),spare=new Batch()
  for(const i of roads.grid.get(south)??[])roadSegment(scene,next,roads,world,i)
  const stray=()=>next.props.filter(p=>p.kind==='lamp'&&Math.hypot(p.x+1460.8,p.z-6775.2)<1).length
  assert.equal(stray(),1)
  detailsRio(spare,south,next,roads,world)
  assert.equal(stray(),0)
  assert.equal(spare.size,0)
  for(const p of near()){
    assert.ok(p.bulb!.y>10)
    // Светильник вынесен к проезжей части.
    const x=p.x-Math.sin(p.heading)*p.bulb!.reach,z=p.z+Math.cos(p.heading)*p.bulb!.reach
    assert.ok(alongTrack({x,z}).o>5.9)
  }
  assert.equal(d.obstacles.length,masts.length+lamps.length)
  assert.ok(b.index.length/3<4000,String(b.index.length/3))
  for(let i=0;i<b.pos.length;i+=3){
    const x=b.pos[i],z=b.pos[i+2],h=b.pos[i+1]-ground(x,z),{o}=alongTrack({x,z})
    assert.ok(h>-.4&&h<11,String(h))
    // Над рельсами до провода ничего нет.
    if(Math.abs(o)<2.9)assert.ok(h<.09||h>5.4,`${o} ${h}`)
    assert.ok(!world.blocked(x,z))
  }
})

test('Расчётные опоры сняты только у остановки',async()=>{
  const world=city(),b=new Batch()
  await world.load({x:-1450,z:6740},150)
  assert.ok(ownMasts(-1473.4,6781.7)&&ownMasts(-1454.8,6751.8)&&ownMasts(-1436.2,6721.9))
  assert.ok(!ownMasts(-1482.8,6797.5)&&!ownMasts(-1422.7,6700.3))
  assert.ok(!ownMasts(-1460,6640)&&!ownMasts(-1490,6730))
  for(const j of [52,53])for(const f of world.owned(gridKey(-12,j)))if(f.kind===TRAMLINE)track(b,f,true,roads,world,empty())
  let poles=0
  for(let i=0;i<b.pos.length;i+=3){
    const {s,o}=alongTrack({x:b.pos[i],z:b.pos[i+2]}),h=b.pos[i+1]-ground(b.pos[i],b.pos[i+2])
    if(s>12&&s<98&&Math.abs(o)>3.9&&h>1)poles++
  }
  assert.equal(poles,0)
})
