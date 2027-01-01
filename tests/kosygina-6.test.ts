import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {columns,isKosygina,kosyginaHouse,kosyginaYard} from '../src/render/kosygina-6.ts'
import type {Address} from '../src/render/plates.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {gridKey} from '../src/math.ts'
import {CELL} from '../src/world/roads.ts'
import {ground} from '../src/world/relief.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Косыгина, 6. Полуротонда у южного торца, проход между колоннами и простая дальняя модель',async()=>{
  const world=city()
  await world.load({x:-3390,z:4685},100)
  const f=world.at(-3389.7,4685.3).find(t=>t.kind===HOUSE&&isKosygina(t))
  assert.ok(f?.house)
  assert.equal(f.house.levels,3)

  for(const other of [{...f,seed:f.seed+1},{...f,x:f.x+2},{...f,house:{...f.house,no:'8'}}]){
    const empty=new Batch()
    assert.equal(kosyginaHouse(empty,other,[]),false)
    assert.equal(empty.size,0)
  }

  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  near.level=far.level=ground(f.x,f.z)
  assert.ok(kosyginaHouse(near,f,plates)&&kosyginaHouse(far,f))
  assert.deepEqual(plates.map(p=>p.name),['улица Косыгина|6'])
  assert.ok(near.index.length/3<3500,`${near.index.length/3} треугольников вблизи`)
  assert.ok(far.index.length/3<260,`${far.index.length/3} треугольников вдали`)
  assert.ok(near.pos.every(Number.isFinite))

  // Колонны стоят снаружи контура, на свободной земле. Мешают только они.
  const decor:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]}
  for(let x=-29;x<=-24;x++)for(let z=34;z<=39;z++)kosyginaYard(gridKey(x,z),decor)
  assert.equal(CELL,128)
  assert.equal(decor.obstacles.length,columns.length)
  for(const p of decor.obstacles){
    assert.equal(world.blocked(p.x,p.z,.3),false)
    assert.equal(world.onPath(p.x,p.z,.4),false)
    assert.ok(clearOfRoads(roads,p.x,p.z,.5))
    for(const q of decor.obstacles)if(q!==p)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>2.4)
  }
})
