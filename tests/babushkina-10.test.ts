import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {isVector,levels,vectorHouse} from '../src/render/babushkina-10.ts'
import type {Address} from '../src/render/plates.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Ивана Бабушкина, 10: ступенчатая башня по снимку 24 апреля 2009 года',async()=>{
  const world=city()
  await world.load({x:-3623,z:6972},120)
  const f=world.at(-3618,6975).find(t=>t.kind===HOUSE&&t.house?.no==='10')
  assert.ok(f&&isVector(f))
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  // Этажей много, поэтому следим за числом треугольников.
  assert.ok(near.index.length/3<6000,`вблизи ${near.index.length/3}`)
  assert.ok(far.index.length/3<450,`вдали ${far.index.length/3}`)
  assert.ok(plates.some(p=>p.name.endsWith('|10')))

  // Северное крыло ниже ядра, но выше южного. Ни одна часть не выше карты.
  assert.ok(levels.south<levels.north&&levels.north<levels.west&&levels.west<levels.core)
  assert.equal(levels.core,Math.round(f.height*10)/10)
  const flat=new Batch()
  flat.level=0
  assert.ok(vectorHouse(flat,f))
  const top=(x:number,z:number,r:number)=>{
    let h=-9
    for(let i=0;i<flat.size;i++)if(Math.hypot(flat.pos[i*3]-x,flat.pos[i*3+2]-z)<r)h=Math.max(h,flat.pos[i*3+1])
    return h
  }
  assert.ok(top(-3614.1,7000.4,2)<60)
  assert.ok(Math.abs(top(-3601.1,6953,2)-levels.north)<1.5)
  assert.ok(Math.max(...flat.pos.filter((_,i)=>i%3===1))<levels.core+.1)

  // Соседние дома и похожий контур с другим адресом не меняются.
  for(const other of [{...f,house:{...f.house!,no:'12'}},{...f,height:80},{...f,seed:f.seed+1}]){
    const b=new Batch()
    assert.equal(vectorHouse(b,other),false)
    assert.equal(b.size,0)
  }
})
