import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {ferro,isFerro,isRound} from '../src/render/ferro.ts'
import {HOUSE,type Feature} from '../src/world/tiles.ts'

test('«Ферро» на Кржижановского, 14 к3 и круглый корпус 16 к3',async()=>{
  const world=city()
  await world.load({x:-3290,z:7820},120)
  const find=(x:number,z:number,no:string)=>world.at(x,z).find(t=>t.kind===HOUSE&&t.house?.no===no)!
  const red=find(-3334,7831,'14 к3'),round=find(-3240,7803,'16 к3')
  assert.ok(isFerro(red)&&isRound(round))
  const build=(f:Feature)=>{
    const near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
    assert.ok(far.index.length*2<near.index.length)
    assert.ok(near.index.length/3<5000,'ближняя модель '+near.index.length/3)
    return plates
  }
  const signs=build(red)
  build(round)
  // Название банка и табличка висят на стене, снятой в 2011 году, у её северного угла.
  const bank=signs.filter(p=>/Сосьете|Женераль|BSGV/.test(p.name))
  assert.equal(bank.length,4)
  const v=red.volumes![0].p,n=[v[10],v[11]],w=[v[0],v[1]]
  const l=Math.hypot(w[0]-n[0],w[1]-n[1]),ux=(w[0]-n[0])/l,uz=(w[1]-n[1])/l
  assert.ok(Math.abs(l-67.8)<.2)
  for(const p of bank){
    const s=(p.x-n[0])*ux+(p.z-n[1])*uz,d=(p.x-n[0])*uz-(p.z-n[1])*ux
    assert.ok(s>1.9&&s<24.1&&Math.abs(d)<.4,p.name+' '+s.toFixed(1)+' '+d.toFixed(2))
  }
  // Въезд во двор под домом по-прежнему открыт.
  assert.equal(red.arcade!.openings.length,2)

  // Соседние корпуса и чужой номер с тем же ключом не меняются.
  const other=new Batch()
  assert.equal(ferro(other,{...red,house:{...red.house!,no:'14 к2'}}),false)
  assert.equal(ferro(other,{...round,house:{...round.house!,no:'16 к1'}}),false)
  assert.equal(ferro(other,find(-3186,7793,'16 к1')),false)
  assert.equal(other.size,0)
})
