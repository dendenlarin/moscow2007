import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {gridKey,mix} from '../src/math.ts'
import {CELL} from '../src/world/roads.ts'
import {PATH,STOP} from '../src/world/tiles.ts'
import {Batch,KERB} from '../src/render/batch.ts'
import {roadSegment} from '../src/render/streets.ts'

test('Кольцо Вавилова, Ивана Бабушкина и площадь Тито. Бордюр не пересекает пути и выход на зебру',async()=>{
  const world=city()
  await world.load({x:-3800,z:7610},530)
  for(const [x,z] of [[-3994,7276.2],[-3929.7,7315.6],[-3799.6,7382.9],[-3790.6,7382.6]]){
    assert.ok(world.onTrack(x,z))
  }
  assert.ok(world.onPath(-3553.45,8011.56))
  for(const id of [280616,280617,280619,281127,281128,279269]){
    const b=new Batch()
    b.level=null
    roadSegment(b,{props:[],cars:[],obstacles:[],plants:[],walks:[]},roads,world,id)
    // У 281127 весь остаток после перекрёстка занят путями. У соседей кромка остаётся.
    assert.equal(b.tile.includes(KERB),id!==281127)
    for(let i=0;i<b.index.length;i+=3)for(let k=0;k<3;k++){
      const a=b.index[i+k],c=b.index[i+(k+1)%3]
      if(b.tile[a]!==KERB)continue
      for(let j=0;j<=32;j++){
        const x=mix(b.pos[3*a],b.pos[3*c],j/32),z=mix(b.pos[3*a+2],b.pos[3*c+2],j/32)
        assert.ok(!(id===279269?world.onPath(x,z):world.onTrack(x,z)),String(id))
      }
    }
  }
  assert.ok(roads.courts!.curbs.get(280616)?.some(v=>v.side===1&&v.lo===0&&v.hi===4))
  assert.ok(roads.courts!.paint.get(279268)!.marks&2)
})

test('У арки Профсоюзной, 16/10 дорожка доходит до торца проезда в мире и на карте',async()=>{
  const world=city(),end=roads.point(279580,1)
  for(const w of [world,world.forMap()]){
    await w.load(end,160)
    const paths=w.at(end.x,end.z).filter(f=>f.kind===PATH&&f.style===4&&f.seed===(1153973011&65535))
    assert.equal(paths.length,1)
    const p=paths[0].p
    assert.ok(Math.hypot(p.at(-2)!-end.x,p.at(-1)!-end.z)<.01)
    for(let k=0;k<=32;k++){
      const x=mix(-3223.9,end.x,k/32),z=mix(7365.9,end.z,k/32)
      assert.ok(w.onPath(x,z)&&!w.onPath(x,z,0,true)&&!w.blocked(x,z,.31))
    }
  }
})

test('Обе точки у «Морозко» остаются на своих сторонах Кедрова без дополнительных площадок',async()=>{
  const w=city()
  await w.load({x:-3230,z:7244},160)
  const old=w.owned(gridKey(Math.floor(-3213.1/CELL),Math.floor(7242.9/CELL)))
  assert.ok(!old.some(f=>f.kind===STOP&&Math.hypot(f.x+3213.1,f.z-7242.9)<.01))
  for(const [id,x,z] of [[940730317,-3200.6,7245.6],[940730319,-3245.8,7248.9]]){
    assert.ok(!w.blocked(x,z,.4)&&!w.onTrack(x,z,.4)&&!w.onPath(x,z,.4,true))
    const key=gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
    const found=w.owned(key).filter(f=>f.kind===STOP&&f.seed===(id&65535)&&Math.hypot(f.x-x,f.z-z)<.01)
    assert.equal(found.length,1)
    assert.equal(found[0].p.length,2)
    assert.equal(found[0].stopName,'Магазин «Морозко»')
  }
})
