import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads,places,json} from './fixture'
import {businessGeometry,bagration} from '../src/render/business'
import {TOWER,WORKSITE,HAS_HEIGHT,STUDY} from '../src/world/houses'
import {AddressBook,evidence} from '../src/world/addresses'
import {Batch,CURTAIN,VACANT} from '../src/render/batch'
import {HOUSE} from '../src/world/tiles'
import {ground} from '../src/world/relief'

test('Сити в 2009 году сохраняет стройки, а также габариты и силуэт в обоих режимах',async()=>{
  const w=city()
  const data=w.plans!
  assert.ok(data.moscow.height===302&&data.peter.height===257)
  assert.ok(data.east.levels===64&&data.east.construction&&data.east.height<260)
  await w.load(places.city.target,950)
  for(const key of ['east','west','moscow','peter','quayA','quayB','quayC','lobby','center','north','tower2k','imperia']){
    const plan=data[key],x=plan.p[0],z=plan.p[1]
    const home=w.at(x,z).find(o=>o.kind===HOUSE&&o.seed===Math.abs(plan.ref)%65536)
    assert.ok(home?.house,key)
    assert.equal(Math.round(home.height*10),plan.height*10,key)
    assert.equal(home.house.flags&(STUDY|TOWER),STUDY|TOWER)
    assert.equal(!!(home.house.flags&WORKSITE),plan.construction)
    if(plan.construction)assert.equal(home.house.flags&HAS_HEIGHT,0)
    assert.equal(home.p.length,plan.p.length)
    for(let i=0;i<home.p.length;i++)assert.ok(Math.abs(home.p[i]-plan.p[i])<.001)
  }
  for(const [x,z] of [[-4909,181],[-5261,-70],[-5339,282]]){
    assert.ok(!w.has(x,z,HOUSE),'Позднее здание '+x+' '+z)
  }
  const main=new AddressBook(json('map/addresses.bin')).search('Пресненская набережная 12Б',places.city.target)[0]
  assert.ok(evidence(main).facts.includes('Строительство'))
  assert.ok(!evidence(main).facts.includes('374'))
  for(const detail of [false,true]){
    const mesh=businessGeometry(data,detail)
    mesh.computeBoundingBox()
    const maxY=mesh.boundingBox!.max.y
    assert.ok(maxY>276&&maxY<289,'Верхняя отметка '+maxY)
    assert.ok(mesh.getAttribute('position').array.every(Number.isFinite))
    assert.ok(mesh.getAttribute('tile').array.includes(CURTAIN))
    assert.ok(mesh.getAttribute('tile').array.includes(VACANT))
    assert.ok(mesh.getIndex()!.count<(detail?195000:55000))
    mesh.dispose()
  }
})

test('У Багратиона над проезжей частью остаётся просвет для движения',()=>{
  const b=new Batch()
  bagration(b,true)
  const p=roads.nearest({x:-4753,z:229},9)!
  assert.ok(p&&roads.name(p.id)==='Пресненская набережная')
  const ids=b.tile.map((_,i)=>i).filter(i=>Math.hypot(b.pos[i*3]-p.x,b.pos[i*3+2]-p.z)<14)
  assert.ok(ids.length>30)
  const lowest=Math.min(...ids.map(i=>b.pos[i*3+1]))
  assert.ok(lowest>ground(p.x,p.z)+p.y+5)
})
