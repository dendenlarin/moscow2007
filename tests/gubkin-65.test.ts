import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch,BANNER} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {gubkinHall,gubkinYard} from '../src/render/gubkin-65.ts'
import type {Address} from '../src/render/plates.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {gridKey} from '../src/math.ts'
import {frontPoint,gubkinFront,gubkinPorch,porch,porchWalls} from '../src/world/gubkin-65.ts'
import {CELL} from '../src/world/roads.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('вход университета имени Губкина, Ленинский проспект, 65',async()=>{
  const world=city()
  await world.load({x:-4068,z:6459},120)
  const f=world.at(-4068,6459).find(t=>t.kind===HOUSE&&t.seed===65402)
  assert.ok(f)
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(far.index.length*4<near.index.length)
  // Случайной рекламы на корпусе нет, название стоит на входе.
  assert.ok(!near.tile.includes(BANNER))
  assert.ok(plates.some(p=>p.name.includes('НЕФТИ И ГАЗА')))

  // Меняются только две вершины зала, чужой дом не тронут.
  const body=gubkinHall(new Batch(),f)
  for(let i=4;i<f.p.length;i++)assert.equal(body.p[i],f.p[i])
  const other={...f,house:{...f.house!,no:'65 к2'}},empty=new Batch()
  assert.equal(gubkinHall(empty,other),other)
  assert.equal(empty.size,0)

  // Марш поднимается от асфальта к дверям, за бортами высота прежняя.
  const height=(u:number,d:number)=>{const p=frontPoint(u,d);return gubkinPorch(p.x,p.z)}
  assert.ok(height(0,7)===0&&height(0,1)>1.4&&height(0,1)<1.8)
  for(let d=6.4;d>1;d-=.2)assert.ok(height(0,d-.2)>height(0,d)-.02)
  assert.equal(height(-15,6.2),0)
  for(const d of [porch.foot+.5,porch.foot,3,.5]){
    const p=frontPoint(0,d)
    assert.ok(clearOfRoads(roads,p.x,p.z,.5)&&!world.blocked(p.x,p.z,.31))
  }

  const d:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]},yard=new Batch()
  const i=Math.floor(gubkinFront.x/CELL),j=Math.floor(gubkinFront.z/CELL)
  for(let a=i-1;a<=i+1;a++)for(let k=j-1;k<=j+1;k++)gubkinYard(yard,gridKey(a,k),d)
  assert.equal(d.obstacles.length,porchWalls.length)
})
