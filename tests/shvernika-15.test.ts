import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {row,shvernikaRow,slab} from '../src/render/shvernika-15.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {gridKey} from '../src/math.ts'
import {CELL} from '../src/world/roads.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Шверника, 15 к1 и торговый ряд 2010 года у торца 13 к1',async()=>{
  const world=city()
  await world.load({x:-1890,z:6530},120)
  const f=world.at(-1831,6541).find(t=>t.kind===HOUSE&&t.house?.no==='15 к1')
  assert.ok(f)
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(far.index.length*8<near.index.length)
  const other=new Batch()
  assert.equal(slab(other,{...f,house:{...f.house!,no:'15 к2'}}),false)
  assert.equal(other.size,0)

  // Ряд стоит вне проезжей части и не задевает дома.
  for(const p of row){
    const c=Math.cos(p.heading),s=Math.sin(p.heading)
    for(const u of [-p.w/2,0,p.w/2])for(const v of [-p.d/2,p.d/2]){
      const x=p.x+c*u-s*v,z=p.z+s*u+c*v
      assert.ok(clearOfRoads(roads,x,z,.5)&&!world.blocked(x,z,.5))
    }
  }
  // Каждый павильон рисуется один раз вместе со столкновением.
  const d:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]}
  const b=new Batch(),signs:Address[]=[]
  const i=Math.floor(-1950/CELL),j=Math.floor(6520/CELL)
  for(let a=i-2;a<=i+2;a++)for(let k=j-2;k<=j+2;k++)shvernikaRow(b,gridKey(a,k),d,signs)
  assert.equal(d.obstacles.length,row.length+1)
  assert.equal(signs.length,3)
  assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
})
