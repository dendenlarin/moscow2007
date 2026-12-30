import assert from 'node:assert/strict'
import test from 'node:test'
import {gridKey} from '../src/math'
import {Batch} from '../src/render/batch'
import {atOffice,isOffice,kanatchikovoOffice,office,officeYard} from '../src/render/kanatchikovo-office'
import type {Address} from '../src/render/plates'
import {clearOfRoads,type Decor} from '../src/render/streets'
import {ground} from '../src/world/relief'
import {CELL} from '../src/world/roads'
import {HOUSE,type Feature} from '../src/world/tiles'
import {city,roads} from './fixture'

test('Синее здание у станции Канатчиково стоит в контуре карты',async()=>{
  const w=city(),found=new Set<Feature>()
  await w.load(office,100)
  for(let x=-30;x<0;x+=3){const p=atOffice(x,-4);for(const f of w.at(p.x,p.z))if(f.kind===HOUSE&&isOffice(f))found.add(f)}
  assert.equal(found.size,1)
  const f=[...found][0],near=new Batch(),far=new Batch(),plates:Address[]=[],p=atOffice(-6,1.5),base=ground(p.x,p.z)
  assert.ok(kanatchikovoOffice(near,f,plates)&&kanatchikovoOffice(far,f))
  assert.ok(!kanatchikovoOffice(new Batch(),{...f,x:f.x+300}))
  // Углы модели совпадают с контуром.
  for(const [x,d] of [[0,0],[-32,0],[-32,-7.6],[0,-7.6]]){
    const q=atOffice(x,d)
    let best=9
    for(let i=0;i<f.p.length;i+=2)best=Math.min(best,Math.hypot(f.p[i]-q.x,f.p[i+1]-q.z))
    assert.ok(best<.3,String(best))
  }
  const c=Math.cos(office.turn),s=Math.sin(office.turn)
  for(const b of [near,far]){
    assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    let tall=-Infinity,low=-Infinity
    for(let i=0;i<b.pos.length;i+=3){
      const u=b.pos[i]-office.x,v=b.pos[i+2]-office.z,x=u*c-v*s,d=u*s+v*c,y=b.pos[i+1]-base
      assert.ok(x>-32.6&&x<.6&&d>-8.2&&d<1.1,x+' '+d)
      if(x>-10.5)tall=Math.max(tall,y);else low=Math.max(low,y)
    }
    assert.ok(tall>11.6&&tall<13.4,String(tall))
    assert.ok(low>4.5&&low<5,String(low))
  }
  assert.ok(far.size<near.size*.5,far.size+' '+near.size)
  assert.ok(plates.some(p=>p.name.includes('|КАНАТЧИКОВО|')))
})
test('Ограда синего здания стоит между фасадом и проездом',async()=>{
  await city().load(office,100)
  const cells=new Set<number>(),all:Decor['obstacles']=[]
  for(let x=-44;x<=16;x+=4)for(let d=-12;d<=16;d+=4){const p=atOffice(x,d);cells.add(gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL)))}
  for(const key of cells){
    const decor={plants:[],obstacles:[]} as unknown as Decor,b=new Batch()
    officeYard(b,key,{decor,roads})
    assert.ok(b.pos.every(Number.isFinite))
    all.push(...decor.obstacles)
  }
  // 14 секций и ворота.
  assert.equal(all.length,15)
  assert.equal(new Set(all.map(o=>o.x+','+o.z)).size,15)
  for(const o of all)assert.ok(clearOfRoads(roads,o.x,o.z,.3))
})
