import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture'
import {gridKey} from '../src/math'
import {ground} from '../src/world/relief'
import {Batch} from '../src/render/batch'
import {clearOfRoads,type Decor} from '../src/render/streets'
import {camera,detailsRioCorner,flagHeight,flags,lamps,mast,meadow,rail} from '../src/render/details-rio-corner'

const empty=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const keys=[-9,-8,-7].flatMap(i=>[51,52,53].map(j=>gridKey(i,j)))

test('Торец РИО у Малого кольца. Предметы стоят вне путей, дорог и дорожек',async()=>{
  const world=city()
  await world.load({x:-990,z:6680},250)
  for(const p of [...flags,mast,...rail]){
    assert.ok(!world.onTrack(p.x,p.z,.3),`${p.x} ${p.z}`)
    assert.ok(!world.blocked(p.x,p.z,.4)&&!world.onPath(p.x,p.z,.3,true))
    assert.ok(clearOfRoads(roads,p.x,p.z,2))
  }
  // Флагштоки стоят ровным рядом, верх примерно на 10 м ниже крыши РИО (24,6).
  const step=(i:number)=>Math.hypot(flags[i].x-flags[i-1].x,flags[i].z-flags[i-1].z)
  assert.ok(Math.abs(step(1)-step(2))<.6&&step(1)>3&&step(1)<4.5)
  for(const p of flags)assert.ok(ground(p.x,p.z)+flagHeight<24.6-8)
  // Рельс лежит вдоль дальнего пути, не на нём.
  const [a,b]=rail
  for(let t=0;t<=1;t+=.1)assert.ok(!world.onTrack(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,.5))
})

test('Фонари путепровода снаружи перил, рожки над проезжей частью',()=>{
  for(const p of lamps){
    const near=roads.nearest(p,9,id=>roads.raised(id))!
    assert.ok(near,`${p.x} ${p.z}`)
    const half=roads.width[near.id]/2,d=Math.hypot(near.x-p.x,near.z-p.z)
    assert.ok(d>half+1.6&&d<half+2.6,String(d-half))
    // Под фонарём выемка, полотно на несколько метров выше земли.
    assert.ok(roads.levelAt(near.id,p.x,p.z)>4)
  }
})

test('Слой строится один раз, трава у путей открыта, остальное не тронуто',async()=>{
  const b=new Batch()
  let blocks=0
  for(const key of keys){
    const d=empty()
    d.plants=[{x:-1005,z:6625,r:1,seed:1},{x:-1000,z:6700,r:1,seed:2},{x:camera.x,z:camera.z-20,r:1,seed:3}]
    b.level=3
    detailsRioCorner(b,key,d,roads)
    assert.equal(b.level,3)
    assert.deepEqual(d.plants.map(p=>p.seed),[2,3])
    assert.equal(d.props.length,0)
    blocks+=d.obstacles.length
  }
  assert.equal(blocks,flags.length+1)
  assert.ok(b.index.length/3<2600,String(b.index.length/3))
  for(let i=0;i<b.pos.length;i+=3){
    const h=b.pos[i+1]-ground(b.pos[i],b.pos[i+2])
    assert.ok(h>-1&&h<21,String(h))
  }
  assert.ok(meadow(-1000,6640)&&!meadow(-1000,6680)&&!meadow(-1040,6600))
  const spare=new Batch(),d=empty()
  detailsRioCorner(spare,gridKey(-10,51),d,roads)
  assert.equal(spare.size+d.obstacles.length,0)
})
