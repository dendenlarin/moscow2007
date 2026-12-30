import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {dietBlock,dietYard} from '../src/render/cheryomushkinskaya-11.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'
import {gridKey} from '../src/math.ts'
import {diet,isDiet,isDietTower} from '../src/world/cheryomushkinskaya-11.ts'
import {CELL} from '../src/world/roads.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Большая Черёмушкинская, 11 к3. Башня, магазин с вывесками 2005 года и ларёк',async()=>{
  const world=city()
  await world.load({x:-1470,z:6880},120)
  const near=world.at(-1471,6880).filter(f=>f.kind===HOUSE)
  const shop=near.find(isDiet),tower=near.find(isDietTower)
  assert.ok(shop&&tower)
  assert.equal(shop.height,diet.height)
  for(const f of [shop,tower]){
    const a=new Batch(),b=new Batch(),plates:Address[]=[]
    building(a,f,roads,plates,world)
    farBuilding(b,f,world)
    for(const x of [a,b])assert.ok(x.level===null&&x.size&&x.pos.every(Number.isFinite))
    assert.ok(b.index.length*2<a.index.length,'дальняя модель проще')
    const names=plates.map(p=>p.name)
    if(f===shop)for(const t of ['САМОХВАЛ','ДИЕТА','КУРЫ-ГРИЛЬ'])assert.ok(names.some(n=>n.includes(t)),t)
    else assert.equal(names.length,0)
    const other=new Batch()
    assert.equal(dietBlock(other,{...f,seed:f.seed+1}),false)
    assert.equal(other.size,0)
  }
  const d:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]}
  dietYard(gridKey(Math.floor(-1467.6/CELL),Math.floor(6846.5/CELL)),d)
  assert.equal(d.obstacles.length,1)
  dietYard(gridKey(0,0),d)
  assert.equal(d.obstacles.length,1)
  // Ларёк стоит на тротуаре, а не на проезжей части.
  assert.ok(!world.onPath(-1467.6,6846.5,.2,true))
})
