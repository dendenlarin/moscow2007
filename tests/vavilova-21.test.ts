import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {gridKey,inside} from '../src/math.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {academyGarage,garageFence,panels,posts} from '../src/render/vavilova-21.ts'
import {CELL} from '../src/world/roads.ts'
import {HOUSE} from '../src/world/tiles.ts'
import {annex,fence,garage,isGarage,isVent,raiseGarage,spot} from '../src/world/vavilova-21.ts'

test('Гараж с двумя башнями на Вавилова, 21 и ограда 2012 года',async()=>{
  const world=city()
  await world.load({x:-2768,z:5696},150)
  const f=world.at(-2768,5696).find(isGarage)
  assert.ok(f&&f.kind===HOUSE&&f.height===garage.hall)
  // Пристройка вошла в контур, а вход остался на стене у южного крыла.
  assert.equal(f.p.length,60)
  assert.deepEqual(f.entrances,[15,88])
  const [x,z]=spot(0,annex.v-1)
  assert.ok(inside(x,z,f.p)&&world.blocked(x,z,.2))
  const p=f.p
  raiseGarage(f)
  assert.equal(f.p,p)
  const [u,v]=[p[30],p[31]],[q,w]=spot(-47.4,17.5)
  assert.ok(Math.hypot(u-q,v-w)<.2)

  // До крючка в purpose() дом доходит: ближняя и дальняя модели совпадают с прямым вызовом.
  const near=new Batch(),far=new Batch(),own=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  assert.ok(academyGarage(own,f,plates))
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(near.size>=own.size&&near.size-own.size<400)
  assert.ok(near.index.length/3<6000&&far.index.length/3<700)
  let top=-Infinity,base=Infinity
  for(let i=1;i<own.pos.length;i+=3){top=Math.max(top,own.pos[i]);base=Math.min(base,own.pos[i])}
  assert.ok(top-base>garage.tower&&top-base<garage.tower+1)
  const other=new Batch()
  assert.equal(academyGarage(other,{...f,house:{...f.house!,no:'21 с2'}}),false)
  assert.equal(other.size,0)
  const vents=[[-2748.8,5636.2],[-2830.6,5716.9]].map(([a,b])=>world.at(a,b).find(isVent))
  assert.ok(vents.every(f=>f?.height===garage.vent))

  // Ограда заменила линию карты. Она не задевает дома, дорогу и проезды.
  assert.ok(![...world.at(...spot(0,64.4))].some(f=>f.kind===16&&f.style===7&&f.seed===48300&&f.p.length===6))
  assert.ok(Math.abs(posts[0]-fence.from)+Math.abs(posts[posts.length-1]-fence.to)<.01)
  for(const p of panels)assert.ok(clearOfRoads(roads,p.x,p.z,1)&&!world.onTrack(p.x,p.z,1)&&!world.blocked(p.x,p.z,.1)&&
    !world.onPath(p.x,p.z,.1),`${p.x} ${p.z}`)
  const d:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]},b=new Batch(),signs:Address[]=[]
  b.level=null
  const i=Math.floor(-2768/CELL),j=Math.floor(5650/CELL)
  for(let a=i-3;a<=i+3;a++)for(let k=j-3;k<=j+3;k++)garageFence(b,gridKey(a,k),d,signs)
  assert.equal(d.obstacles.length,panels.length)
  assert.deepEqual(signs.map(s=>s.name.split('|')[3]),['ТОНИРОВКА','КУЗОВНОЙ РЕМОНТ БЕЗ ОЧЕРЕДИ'])
  assert.ok(b.level===null&&b.pos.every(Number.isFinite))
  assert.ok(b.index.length/3<5500)
})
