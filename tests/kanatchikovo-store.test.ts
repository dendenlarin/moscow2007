import assert from 'node:assert/strict'
import test from 'node:test'
import {Batch} from '../src/render/batch'
import {isStore,kanatchikovoStoreHouse} from '../src/render/kanatchikovo-store'
import {store} from '../src/world/kanatchikovo'
import {ground} from '../src/world/relief'
import {HOUSE,type Feature} from '../src/world/tiles'
import {city,roads} from './fixture'

test('Пропущенный дом у станции Канатчиково есть в карте и стоит на полке',async()=>{
  const w=city(),found=new Set<Feature>()
  await w.load(store,100)
  for(const f of w.at(store.x,store.z))if(f.kind===HOUSE&&isStore(f))found.add(f)
  assert.equal(found.size,1)
  const f=[...found][0],near=new Batch(),far=new Batch()
  assert.ok(w.blocked(store.x,store.z))
  // Дом не перекрывает проезжую часть и не задевает соседей.
  for(let i=0;i<f.p.length;i+=2){
    const p={x:f.p[i],z:f.p[i+1]},r=roads.nearest(p,40)!
    assert.ok(r.distance>roads.width[r.id]/2+1.5,String(r.distance))
    assert.ok(!w.at(p.x,p.z).some(o=>o.kind===HOUSE&&o!==f&&p.x>o.minX&&p.x<o.maxX&&p.z>o.minZ&&p.z<o.maxZ))
    assert.ok(Math.abs(ground(p.x,p.z)-ground(store.x,store.z))<1,String(ground(p.x,p.z)))
  }
  assert.ok(kanatchikovoStoreHouse(near,f,true)&&kanatchikovoStoreHouse(far,f))
  assert.ok(!kanatchikovoStoreHouse(new Batch(),{...f,x:f.x+300}))
  assert.ok(far.size<near.size*.5,far.size+' '+near.size)
  for(const b of [near,far]){
    assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    let top=-Infinity
    for(let i=0;i<b.pos.length;i+=3){
      top=Math.max(top,b.pos[i+1]-ground(store.x,store.z))
      assert.ok(b.pos[i]>f.minX-1.2&&b.pos[i]<f.maxX+1.2&&b.pos[i+2]>f.minZ-1.2&&b.pos[i+2]<f.maxZ+1.2)
    }
    assert.ok(top>5.8&&top<6.8,String(top))
  }
})
