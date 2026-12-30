import assert from 'node:assert/strict'
import test from 'node:test'
import {city,roads} from './fixture'
import {Batch,LOGGIA} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import type {Address} from '../src/render/plates'
import {HOUSE} from '../src/world/tiles'

test('1-я Дубровская, 1 к2 · лоджии выходят на площадь и оставляют три входа свободными',async()=>{
  const world=city()
  await world.load({x:3056,z:2139},180)
  const f=world.at(3056,2139).find(f=>f.kind===HOUSE&&f.house?.street==='1-я Дубровская улица'&&f.house.no==='1 к2')!
  assert.equal(f.seed,30382)
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  assert.equal(plates.filter(p=>p.name==='1-я Дубровская улица|1 к2').length,1)
  // Ось от северо-восточного угла вдоль длинной стены к юго-западу.
  const [,,x,z,u,v]=f.p,w=Math.hypot(u-x,v-z)
  const dx=(u-x)/w,dz=(v-z)/w
  const balconySpans=(b:Batch)=>{
    const spans=new Map<number,number>()
    for(let i=0;i<b.size;i++){
      if(b.tile[i]!==LOGGIA||b.normal[3*i]*(-dz)+b.normal[3*i+2]*dx<.99)continue
      const t=(k:number)=>(b.pos[3*k]-x)*dx+(b.pos[3*k+2]-z)*dz
      spans.set(t(i),t(i+1))
      i+=3
    }
    return [...spans].sort((a,b)=>a[0]-b[0])
  }
  const spans=balconySpans(near)
  assert.equal(spans.length,8,'две крайние лоджии и две группы по три плоскости')
  assert.deepEqual(balconySpans(far),spans)
  for(const entry of [14.7,38.7,67.1]){
    assert.ok(spans.every(([l,r])=>r<entry-2||l>entry+2))
  }
  for(const b of [near,far]){
    assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    assert.equal(b.level,null)
  }
  assert.ok(far.size<near.size)
  const other=new Batch()
  farBuilding(other,{...f,house:{...f.house!,no:'1К1'}},world)
  assert.equal(balconySpans(other).length,0,'совпадение короткого ключа не меняет другой корпус')
})
