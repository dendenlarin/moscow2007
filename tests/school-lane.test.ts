import assert from 'node:assert/strict'
import test from 'node:test'
import {city,places,roads} from './fixture'
import {HOUSE} from '../src/world/tiles'
import {ground} from '../src/world/relief'
import {Batch,LIT,LOGGIA,PANE,SLABS,WINDOWS} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import type {Address} from '../src/render/plates'
import {schoolLaneHall,schoolLaneSpan,nurseryExit} from '../src/render/school-lane'
import {schoolLaneHome} from '../src/render/school-lane-yards'
import type {Decor} from '../src/render/streets'
import {garden} from '../src/render/yards'

const world=city(),loaded=world.load(places.schoolLane.target,230)
const decor=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
function house(seed:number,x:number,z:number){
  const f=world.at(x,z).find(o=>o.kind===HOUSE&&o.seed===seed&&Math.hypot(o.x-x,o.z-z)<.1)
  assert.ok(f,String(seed))
  return f
}

test('Школьное крыльцо занимает оба ребра, боковые двери не получают вывесок',async()=>{
  await loaded
  const school=house(42730,-1965.35,6735.5),nursery=house(42540,-1838.95,6728.5)
  const hall=house(11987,-1973.2,6700.65)
  for(const [f,label] of [[school,'ШКОЛА'],[nursery,'ДЕТСКИЙ САД'],[hall,'']] as const){
    const near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    const signs=plates.filter(p=>p.name.startsWith('@'))
    assert.deepEqual(signs.map(p=>p.name.split('|')[3]),label?[label]:[])
    assert.ok(near.pos.every(Number.isFinite)&&far.pos.every(Number.isFinite))
    assert.equal(near.level,null)
    assert.equal(far.level,null)
    assert.ok(!far.tile.includes(SLABS)&&!far.tile.includes(LIT))
    if(f===school){
      assert.equal(signs[0].w,2.86)
      assert.deepEqual(f.entrances,[6,222])
    }else{
      assert.equal(near.tile.filter(t=>t===LIT).length,4)
      assert.ok(near.tile.includes(SLABS))
    }
    if(f===hall){
      assert.ok(far.tile.includes(PANE)&&!near.tile.includes(LOGGIA)&&!plates.length)
      assert.ok(far.size<near.size/4)
    }
    for(let i=0;i<near.size;i++)if(near.tile[i]===SLABS){
      const [x,y,z]=near.pos.slice(3*i,3*i+3)
      assert.ok(Math.abs(y-ground(x,z)+.044)<.022&&!world.blocked(x,z))
      assert.ok(!world.onPath(x,z,.1,true))
    }
  }
  const blank=new Batch()
  assert.equal(schoolLaneHall(blank,{...hall,x:hall.x+2},true),false)
  assert.equal(schoolLaneSpan({...school,entrances:[6,90]},6),undefined)
  assert.equal(nurseryExit(blank,{...nursery,entrances:[4,57]}),undefined)
  assert.equal(blank.size,0)
})

test('Створка, секция у гаража и два снаряда оставляют свободными проходы и проезды',async()=>{
  await loaded
  const d=decor(),b=new Batch()
  b.level=null
  garden(b,d,roads,world,house(42730,-1965.35,6735.5))
  assert.equal(d.obstacles.length,1)
  garden(b,d,roads,world,house(42540,-1838.95,6728.5))
  assert.equal(b.level,null)
  assert.equal(d.obstacles.length,4)
  assert.deepEqual(d.props.map(p=>p.kind),['bench'])
  assert.equal(d.plants.length,5)
  assert.ok(b.size>0&&b.size<1900&&b.pos.every(Number.isFinite))
  for(const o of d.obstacles){
    const c=Math.cos(o.heading),s=Math.sin(o.heading)
    for(let i=-6;i<=6;i++)for(const t of [-.5,0,.5]){
      const x=o.x+c*o.w*i/12-s*o.d*t,z=o.z+s*o.w*i/12+c*o.d*t
      assert.ok(!world.onPath(x,z,.22)&&!world.onPath(x,z,.48,true))
    }
  }
  for(const p of d.plants)assert.ok(!world.onPath(p.x,p.z,p.r))
})

test('На Шверника и Новочерёмушкинской по три лестницы на существующих осях подъездов',async()=>{
  await loaded
  for(const [seed,x,z] of [[42436,-1875,6607.1],[42429,-1870.45,6681.2],
    [42434,-1899.45,6778.8],[42435,-1855.85,6802.9]]){
    const f=house(seed,x,z),d=decor(),b=new Batch(),plates:Address[]=[]
    assert.ok(schoolLaneHome(f))
    assert.equal(schoolLaneHome({...f,house:{...f.house!,no:'3'}}),undefined)
    assert.equal(schoolLaneHome({...f,entrances:[0,118]}),undefined)
    building(b,f,roads,plates,world)
    assert.equal(plates.filter(p=>p.name.endsWith('|'+f.house!.no)).length,1)
    assert.equal(b.tile.filter(t=>t===LIT).length,12)
    assert.equal(b.tile.filter(t=>t===WINDOWS).length,12)
    garden(b,d,roads,world,f)
    assert.ok(d.obstacles.length>0&&d.plants.some(p=>p.type===8))
    for(const o of d.obstacles)assert.ok(!world.onPath(o.x,o.z,1,true))
  }
})
