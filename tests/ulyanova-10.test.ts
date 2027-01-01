import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch,GRAIN} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {isUlyanova10,ulyanova10} from '../src/render/ulyanova-10.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Дмитрия Ульянова, 10/1 к1. Аркады и балконы уличного фасада 2008 года',async()=>{
  const world=city()
  await world.load({x:-3356,z:6728},120)
  const found=[]
  for(let x=-3480;x<-3190;x+=6)for(let z=6650;z<6850;z+=6)
    for(const f of world.at(x,z))if(f.kind===HOUSE&&!found.includes(f))found.push(f)
  const own=found.filter(isUlyanova10)
  assert.equal(own.length,1,'дом в округе один')
  const f=own[0]
  assert.equal(f.height,15)
  assert.equal(f.entrances?.length,10,'пять входов со двора сохранены')

  // Улице отвечает сторона контура длиной 51 м на северо-восток.
  const [x,z,u,v]=[...f.p].slice(0,4),w=Math.hypot(u-x,v-z)
  assert.ok(Math.abs(w-51.2)<.1&&u>x&&v>z)
  const off=(px:number,pz:number)=>((px-x)*(v-z)-(pz-z)*(u-x))/w

  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(near.index.length/3<8000)
  assert.ok(far.index.length*10<near.index.length,'дальняя модель проще')

  // Общий фундамент не перекрывает двери ниже уровня дома, остальные стороны на месте.
  let street=0,other=0
  for(let i=0;i<near.index.length;i+=6){
    const q=near.index.slice(i,i+6)
    if(!q.every(k=>near.tile[k]===GRAIN))continue
    if(q.every(k=>Math.abs(off(near.pos[k*3],near.pos[k*3+2]))<.01))street++
    else other++
  }
  assert.equal(street,0)
  assert.ok(other>=12)

  // Одна надпись с листа в витрине, остальное адресные таблички.
  const names=plates.map(p=>p.name)
  assert.equal(names.filter(n=>n.startsWith('@')).length,1)
  assert.ok(names.some(n=>n.startsWith('@')&&n.includes('Продажа')))
  assert.ok(names.includes('Дмитрия Ульянова|10/1 к1'))

  // Соседний корпус и дом с другим ключом модель не получают.
  const next=found.find(t=>t.house?.no==='10/1 к2')
  assert.ok(next)
  for(const t of [next,{...f,seed:f.seed+1}]){
    const b=new Batch()
    assert.equal(ulyanova10(b,t),false)
    assert.equal(b.size,0)
  }
})
