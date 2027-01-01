import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {area,inside} from '../src/math.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {cemi,isCemi,plates47} from '../src/render/cemi.ts'
import type {Address} from '../src/render/plates.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('ЦЭМИ на Нахимовском, 47: две пластины и надпись к проспекту',async()=>{
  const world=city()
  await world.load({x:-3290,z:8370},120)
  const f=world.at(-3290,8370).find(t=>t.kind===HOUSE&&t.house?.no==='47')
  assert.ok(f&&isCemi(f))
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(near.index.length/3<9000)
  assert.ok(far.index.length*4<near.index.length)

  // Пластины лежат внутри контура карты и почти целиком его занимают.
  const {west,east,link}=plates47(f)
  const sum=[west,east,link].reduce((n,p)=>n+Math.abs(area(p)),0)
  assert.ok(sum<=Math.abs(area(f.p))*1.01&&sum>Math.abs(area(f.p))*.96)
  for(const p of [west,east,link]){
    let x=0,z=0
    for(let i=0;i<p.length;i+=2){x+=p[i]*2/p.length;z+=p[i+1]*2/p.length}
    assert.ok(inside(x,z,f.p))
  }

  // Красные буквы стоят перед северным торцом западной пластины.
  const letters=new Set<number>()
  for(let i=0;i<near.size;i++){
    const [r,g,b]=near.color.slice(i*3,i*3+3)
    if(r>.4&&g<.04&&b<.06)letters.add(i)
  }
  assert.ok(letters.size>150)
  const [ax,az,bx,bz]=f.p,l=Math.hypot(bx-ax,bz-az)
  for(const i of letters){
    const x=near.pos[i*3]-ax,z=near.pos[i*3+2]-az
    const along=(x*(bx-ax)+z*(bz-az))/l,out=(x*(bz-az)-z*(bx-ax))/l
    assert.ok(along>0&&along<l&&Math.abs(out)<.3)
  }

  // Соседний дом с тем же ключом, но другим номером остаётся прежним.
  const other=new Batch()
  assert.equal(cemi(other,{...f,house:{...f.house!,no:'47 к2'}}),false)
  assert.equal(other.size,0)
})
