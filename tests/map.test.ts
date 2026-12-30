import test from 'node:test'
import assert from 'node:assert/strict'
import {distance,project} from '../src/math'
import {mkadRoute,ringEdge} from '../src/world/places'
import {drivable,localAccess,BRIDGE,ONE,roadClass,TECHNICAL} from '../src/world/roads'
import {Router,followRoute} from '../src/world/route'
import {decodeFeature,CityData} from '../src/world/tiles'
import {catalog,city,json,places,roads as g} from './fixture'
import {overheadSign} from '../src/render/streets'

test('Проекция WGS84 сохраняет метры, восток и север',()=>{
  const zero=project(55.75,37.62)
  assert.ok(Math.hypot(zero.x,zero.z)<1e-6)
  const east=project(55.75,37.63)
  const north=project(55.76,37.62)
  assert.ok(Math.abs(east.x-627.96)<.15)
  assert.ok(Math.abs(north.z+1113.36)<.3)
  assert.ok(Math.abs(north.x)<.001)
})
test('Каждое ребро имеет длину, имя из словаря, две смежные точки и исходную линию',()=>{
  let end=0
  for(const [way,offset,count] of json('map/sources.bin')){
    assert.ok(way>0 && count>0)
    assert.equal(offset,end)
    end+=count
  }
  assert.equal(end,g.a.length)
  assert.equal(g.meta.nodes,266149)
  assert.equal(g.meta.edges,281174)
  const visits=new Uint8Array(g.a.length)
  for(let n=0;n<g.x.length;n++){
    for(let k=g.offsets[n];k<g.offsets[n+1];k++){
      const i=g.edges[k]
      assert.ok(g.a[i]===n||g.b[i]===n)
      assert.ok(g.len[i]>.01 && g.len[i]<54.2 && g.width[i]>0)
      assert.ok(g.title[i]<g.meta.names.length)
      visits[i]++
    }
  }
  assert.ok(visits.every((v,i)=>v===(roadClass(g.attr[i])===TECHNICAL?0:2)))
  assert.equal(g.edges.length,g.offsets.at(-1))
})
test('Две стороны МКАД замыкаются и проходят полный круг',()=>{
  const all=new Set<number>()
  for(let i=0;i<g.a.length;i++)if(ringEdge(g,i))all.add(i)
  const laps=[]
  while(all.size){
    const first=all.values().next().value!
    const route=mkadRoute(g,g.point(first,.43))
    const [start,...rest]=route.points
    assert.ok(start.left>108000 && start.left<109000)
    assert.equal(distance(start,rest.at(-1)!),0)
    for(const [k,p] of rest.entries()){
      assert.ok(g.attr[p.edge]&ONE)
      if(k<rest.length-1)assert.ok(all.delete(p.edge))
      if(k>0)assert.equal(g.a[p.edge],g.b[rest[k-1].edge])
      assert.ok(followRoute(p,route,g)<.001)
      assert.ok(Math.abs(route.left-p.left)<.01)
    }
    assert.ok(route.left<.05)
    laps.push(start.left)
  }
  assert.deepEqual(laps.map(Math.round).sort(),[108488,108632])
})
test('От Тверской доступны все адреса и переезд через Москву-реку',()=>{
  const router=new Router(g)
  const origin=places.tverskaya.target
  for(const entry of Object.values(places)) {
    const target=entry.target
    if(['salut','rink','school','lyceum','boxes'].includes(entry.key))assert.ok(target.court!==undefined,entry.title)
    const access=['petro','ikarus','hill','boxes','lyceum','rioParking'].includes(entry.key)?localAccess:drivable
    assert.ok(access(target.id,g.attr[target.id]),entry.title)
    const route=router.navigate(origin,target)
    assert.ok(route,entry.title)
    assert.ok(route.left>distance(origin,target)-35,entry.title)
    assert.ok(route.left<65000,entry.title)
    if(entry.key==='rioParking'){
      assert.equal(target.id,216966,'въезд от Большой Черёмушкинской')
      assert.ok(router.navigate(target,origin),'с местного проезда есть обратный путь')
    }
    if(entry.key==='polyanka'){
      assert.ok(route.points.some(p=>g.attr[p.edge]&BRIDGE))
      assert.ok(route.points.some(p=>g.y[g.a[p.edge]]>4))
    }
  }
})
test('Все блоки декодируются и соответствуют каталогу по числу объектов',()=>{
  for(const [folder,info] of Object.entries(catalog.layers) as [string,{files:string[];count:Record<string,number>}][]) {
    let count=0
    for(const name of info.files){
      const [x,z]=name.split('_').map(Number)
      for(const row of json('map/'+folder+'/'+name+'.bin')){
        const f=decodeFeature(row,x*2048,z*2048)
        assert.ok(f.p.length%2===0 && f.p.length>0 && f.p.every(Number.isFinite))
        assert.ok(f.minX<=f.maxX && f.minZ<=f.maxZ)
        if(f.kind===0)assert.ok(f.height>1.8 && f.p.length>=6)
        count++
      }
    }
    assert.equal(count,Object.values(info.count).reduce((a,b)=>a+b))
  }
})
test('Кэш районов ограничен, параллельные загрузки не дублируют дома',async()=>{
  const w=city(),p=places.tverskaya.target
  await Promise.all([w.load(p),w.load(p)])
  const near=()=>w.at(p.x,p.z).map(f=>f.seed).sort()
  const snapshots=near()
  assert.ok(snapshots.length>0)
  for(const place of [places.vnukovo,places.east,places.mkad,places.north,places.south,places.zelenograd,places.kazan]){
    await w.load(place.target,805)
    assert.ok(w.count<=9)
  }
  await w.load(p)
  assert.deepEqual(near(),snapshots)
  assert.equal(w.pending,0)
})
test('Сетевой сбой не оставляет в очереди повреждённый блок',async()=>{
  let fails=true
  const w=new CityData(catalog,async file=>{
    if(fails)throw Error('Проверка пропажи соединения')
    return json(file)
  })
  const p=places.tverskaya.target
  await assert.rejects(w.load(p))
  fails=false
  await w.load(p)
  assert.ok(w.at(p.x,p.z).length)
})

test('После потери сети загрузка не повторяется каждый кадр и восстанавливается на месте',async()=>{
  let failed=true,calls=0,errors=0
  const w=new CityData(catalog,async file=>{
    calls++
    if(failed)throw Error('Сеть недоступна')
    return json(file)
  })
  const settle=()=>new Promise<void>(resolve=>setImmediate(resolve))
  w.onError=()=>errors++
  const p=places.tverskaya.target
  w.update(p,0)
  await settle()
  const original=calls
  assert.ok(original>0)
  for(let n=1;n<645;n+=15)w.update(p,n)
  assert.equal(calls,original)
  assert.equal(w.readyAround(p),false)
  w.update(p,650)
  await settle()
  assert.equal(calls,original*2)
  assert.equal(errors,1)
  failed=false
  w.update(p,1960)
  await settle()
  assert.ok(w.readyAround(p))
  assert.equal(w.pending,0)
})

test('Указатели обеих сторон МКАД остаются на кольце',()=>{
  let inner=0,outer=0
  for(let i=0;i<g.a.length;i++){
    const row=overheadSign(g,i)
    if(!ringEdge(g,i)){assert.ok(row<6);continue}
    if(row===6)inner+=g.len[i]
    else if(row===7)outer+=g.len[i]
  }
  assert.ok(inner>106000&&outer>106000)
  assert.ok(overheadSign(g,places.tverskaya.target.id)<6)
})
