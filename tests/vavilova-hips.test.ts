import assert from 'node:assert/strict'
import {test} from 'node:test'
import {city,json,roads} from './fixture.ts'
import {area} from '../src/math.ts'
import {decodeFeature,HOUSE} from '../src/world/tiles.ts'
import {Batch,METAL} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {vavilovaHip} from '../src/render/vavilova-hips.ts'

const sites=[
  ['37',-3248.25,6100.8,'-2_2',75,128,14,300,58],
  ['39',-3264.8,6152.6,'-2_3',180,649,10,1050,85],
  ['41/5',-3320.9,6181.75,'-2_3',183,653,8,240,36]
] as const
const roof=(b:Batch)=>b.tile.flatMap((id,k)=>id===METAL?b.pos.slice(k*3,k*3+3):[])

test('Вавилова, 37–41/5. Крыши повторяют контуры с нишами на обеих дистанциях',async()=>{
  const world=city()
  await world.load({x:-3280,z:6144},150)
  for(const [no,x,z,key,old,idx,count,nearLimit,farLimit] of sites){
    const f=world.at(x,z).find(o=>o.kind===HOUSE&&Math.hypot(o.x-x,o.z-z)<.1)
    assert.ok(f&&f.house)
    const origin=key==='-2_2'?4096:6144
    assert.equal(f.house.no,no)
    assert.equal(f.seed,decodeFeature(json('map/archive/'+key+'.bin')[old],-4096,origin).seed)
    assert.deepEqual(f.p,decodeFeature(json('map/housing/'+key+'.bin')[0][idx],-4096,origin).p)
    const patch=new Batch(),p=f.p.slice()
    p[2]+=.2
    for(const other of [{...f,p},{...f,x:x+2},{...f,seed:f.seed+1},
      {...f,house:{...f.house,roof:1}},{...f,house:{...f.house,street:'улица Ферсмана'}}]){
      assert.equal(vavilovaHip(patch,other),false)
    }
    assert.equal(patch.size,0)
    assert.ok(vavilovaHip(patch,f))
    assert.equal(patch.index.length,count*3)
    let sum=0
    for(let i=0;i<patch.index.length;i+=3){
      const [a,c,d]=patch.index.slice(i,i+3).map(k=>patch.pos.slice(k*3,k*3+3))
      const half=((c[2]-a[2])*(d[0]-a[0])-(c[0]-a[0])*(d[2]-a[2]))*.5
      assert.ok(half>0)
      sum+=half
    }
    assert.ok(Math.abs(sum-Math.abs(area(f.p)))<.001)

    const near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    assert.equal(roof(near).length,patch.pos.length)
    assert.deepEqual(roof(near),roof(far))
    assert.ok(near.index.length<=3*nearLimit&&far.index.length<=3*farLimit)
    assert.ok(!plates.some(a=>a.name.includes('Ферсмана')))
    if(no==='39')assert.ok(plates.some(a=>a.name.includes('БОТИК ПЕТРА')))
    if(no==='37')assert.ok(plates.filter(a=>a.name==='улица Вавилова|37').length<=1)
  }
})
