import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,city,json,places,roads} from './fixture'
import {approach} from '../src/world/addresses'
import {Router} from '../src/world/route'
import {inside} from '../src/math'
import {CURRENT} from '../src/world/houses'
import {drivable,ONE} from '../src/world/roads'

test('Академический район. От метро есть путь до каждой адресной остановки и обратно',async()=>{
  const nav=new Router(roads),world=city(),station=places.academy.target
  await world.load({x:-2600,z:6710},2250)
  let count=0,yards=0
  for(const [street,list] of json('map/addresses.bin'))for(const [no,x,z,year,levels,flags,h] of list){
    if(!(flags&CURRENT)&&!inside(x,z,catalog.districts.academic.outline))continue
    const name=street+', '+no
    const trip=approach(roads,{street,no,x,z,year,levels,flags,height:h/10})
    assert.ok(trip,name)
    const stop=trip.target
    assert.ok(!world.blocked(stop.x,stop.z,1.14),name)
    assert.ok(nav.navigate(station,stop),name)
    assert.ok(nav.navigate(stop,station),name+' — обратно')
    if(stop.court!==undefined)yards++
    count++
  }
  assert.ok(count>=897&&yards>=505)
})

test('Улицы современного района связаны с основной картой в обе стороны с учётом одностороннего движения',()=>{
  // В исходном графе сохранена нумерация мостов, тоннелей и улиц вне района.
  const baseEdges=278838,baseNodes=263981
  const nodes=new Set<number>(),exits=new Set<number>()
  for(let i=baseEdges;i<roads.a.length;i++){
    if(!drivable(i,roads.attr[i]))continue
    for(const n of [roads.a[i],roads.b[i]]){
      if(n<baseNodes)exits.add(n)
      nodes.add(n)
    }
  }
  assert.equal(exits.size,31)
  // У четырёх заменённых дуг на площади было 29 внутренних узлов.
  // Две точки на восстановленном проезде лежат в исходной части графа.
  assert.equal(nodes.size,1873-29)
  for(const id of [267556,267557,267558,267559]){
    assert.ok(drivable(id,roads.attr[id]))
    nodes.add(roads.a[id])
    nodes.add(roads.b[id])
  }
  assert.equal(nodes.size,1846)
  for(const reverse of [false,true]){
    const visited=new Set([roads.a[places.academy.target.id]])
    for(const n of visited)for(let k=roads.offsets[n];k<roads.offsets[n+1];k++){
      const i=roads.edges[k],flags=roads.attr[i]
      if(!drivable(i,flags))continue
      if(flags&ONE&&n!==(reverse?roads.b[i]:roads.a[i]))continue
      visited.add(roads.other(i,n))
    }
    for(const n of nodes)assert.ok(visited.has(n),(reverse?'Нет выезда из ':'Нет въезда в ')+n)
  }
})
