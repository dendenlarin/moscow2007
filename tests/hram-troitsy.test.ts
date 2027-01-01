import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {gridKey} from '../src/math.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {court,inOpen,temple,templeYard} from '../src/render/hram-troitsy.ts'
import type {Address} from '../src/render/plates.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {east,isTemple,plan,south} from '../src/world/hram-troitsy.ts'
import {ground} from '../src/world/relief.ts'
import {CELL} from '../src/world/roads.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Храм Троицы на Шверника, 17 к1 собран по снимкам 2010 и 2011 годов',async()=>{
  const world=city()
  await world.load({x:-1621,z:6519},120)
  const f=world.at(-1621,6519).find(t=>t.kind===HOUSE&&isTemple(t))
  assert.ok(f)

  // Контур: западная часть с карты, восточная с тремя апсидами.
  assert.ok(world.blocked(east(29),south(0),.1)&&!world.blocked(east(30.5),south(0),.3))
  assert.ok(world.blocked(east(26),south(-3.6),.1)&&world.blocked(east(20),south(7),.1))
  assert.ok(!world.blocked(east(-6.6),south(0),.3),'подход к крыльцу свободен')
  for(let i=0;i<f.p.length;i+=2)assert.ok(clearOfRoads(roads,f.p[i],f.p[i+1],.5)&&!world.onPath(f.p[i],f.p[i+1],0))
  // Соседние корпуса храма остались на месте.
  for(const [seed,x,z] of [[37007,-1647,6545],[37011,-1622,6553],[37027,-1607,6540]])
    assert.ok(world.at(x,z).some(t=>t.seed===seed&&!isTemple(t)))

  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  const top=(b:Batch)=>b.pos.reduce((h,y,i)=>i%3===1?Math.max(h,y):h,-Infinity)-ground(f.x,f.z)
  for(const b of [near,far]){
    assert.ok(b.level===null&&b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    assert.ok(Math.abs(top(b)-34.6)<.2,'крест главной главы виден вблизи и издали')
  }
  assert.ok(near.index.length/3<14500)
  assert.ok(far.index.length/3<2000&&far.index.length*6<near.index.length)
  assert.deepEqual(plates.map(p=>p.name.split('|')[3]),['Храм','Живоначальной Троицы','в Старых Черёмушках'])
  const other=new Batch()
  assert.equal(temple(other,{...f,house:{...f.house!,no:'17 к1 с2'}}),false)
  assert.equal(other.size,0)

  // Площадка перед входом рисуется один раз и не заходит на дома и дороги.
  const [s0,s1,w0,w1]=court,b=new Batch()
  const tree=(x:number,z:number)=>({x,z,r:1,type:0}) as Decor['plants'][number]
  const d:Decor={props:[],plants:[tree(east(-8),south(0)),tree(east(15),south(-60))],obstacles:[],walks:[],cars:[]}
  let drawn=0
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
    const size=b.size
    templeYard(b,gridKey(Math.floor(east(0)/CELL)+i,Math.floor(south(0)/CELL)+j),d)
    if(b.size>size)drawn++
  }
  assert.equal(drawn,1)
  assert.equal(d.plants.length,1)
  assert.ok(inOpen(east(10),south(-15))&&!inOpen(east(10),south(15)))
  for(let s=s0;s<plan.porch-1;s+=2)for(let w=w0+.5;w<w1;w+=2)
    assert.ok(clearOfRoads(roads,east(s),south(w),.2)&&!world.blocked(east(s),south(w),.1),`${s} ${w}`)
  assert.ok(s1===0)
})
