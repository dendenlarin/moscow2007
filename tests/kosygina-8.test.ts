import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {bust,camera,decks,kosygina8,kosyginaBust} from '../src/render/kosygina-8.ts'
import type {Address} from '../src/render/plates.ts'
import {clearOfRoads,type Decor,type Plant} from '../src/render/streets.ts'
import {gridKey} from '../src/math.ts'
import {CELL} from '../src/world/roads.ts'
import {ground} from '../src/world/relief.ts'
import {HOUSE} from '../src/world/tiles.ts'
import {isKosygina8,kosyginaHeight} from '../src/world/kosygina-8.ts'

test('Косыгина, 8. Пять этажей с лоджиями к улице, соседи прежние, вдали простая модель',async()=>{
  const world=city()
  await world.load({x:-3473,z:4742},150)
  const f=world.at(-3472.8,4741.8).find(t=>t.kind===HOUSE&&isKosygina8(t))
  assert.ok(f?.house)
  assert.equal(f.house.levels,5)
  assert.equal(f.height,kosyginaHeight)
  assert.equal(world.at(-3389.7,4685.3).find(t=>t.kind===HOUSE&&t.seed===60691)?.height.toFixed(1),'12.6')
  // Четыре ряда ограждений на снимке, под ними первый этаж.
  assert.equal(decks.length,f.house.levels-1)

  for(const other of [{...f,seed:f.seed+1},{...f,x:f.x+2},{...f,house:{...f.house,no:'6'}}]){
    const empty=new Batch()
    assert.equal(kosygina8(empty,other,[]),false)
    assert.equal(empty.size,0)
  }

  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  near.level=far.level=ground(f.x,f.z)
  assert.ok(kosygina8(near,f,plates)&&kosygina8(far,f))
  assert.ok(near.index.length/3<4500,`${near.index.length/3} треугольников вблизи`)
  assert.ok(far.index.length/3<300,`${far.index.length/3} треугольников вдали`)
  assert.ok(near.pos.every(Number.isFinite))
})

test('Бюст Косыгина стоит на свободной земле, от точки съёмки его не закрывают деревья',async()=>{
  const world=city()
  await world.load({x:bust.x,z:bust.z},100)
  assert.equal(world.blocked(bust.x,bust.z,1.5),false)
  assert.equal(world.onPath(bust.x,bust.z,1.5),false)
  assert.ok(clearOfRoads(roads,bust.x,bust.z,4))

  const plant=(x:number,z:number)=>({x,z,r:1,h:8,type:0}) as unknown as Plant
  const middle=plant((bust.x+camera.x)/2,(bust.z+camera.z)/2),aside=plant(bust.x+20,bust.z)
  const decor:Decor={props:[],plants:[middle,aside],obstacles:[],walks:[],cars:[]}
  const b=new Batch(),i=Math.floor(bust.x/CELL),j=Math.floor(bust.z/CELL)
  for(let x=i-1;x<=i+1;x++)for(let z=j-1;z<=j+1;z++)kosyginaBust(b,gridKey(x,z),decor)
  assert.deepEqual(decor.plants,[aside])
  assert.equal(decor.obstacles.length,1)
  assert.ok(b.index.length/3<450,`${b.index.length/3} треугольников`)
  assert.equal(b.level,null)
})
