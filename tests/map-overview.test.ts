import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {ungrid} from '../src/math'
import {inFeature} from '../src/world/houses'
import {CELL} from '../src/world/roads'
import {CHUNK,CityData,HOUSE,PATH} from '../src/world/tiles'

// Считаем ссылки и полезные байты координат, без оценки размера JS-объектов.
function stats(city:CityData){
  let items=0,bytes=0,owners=0,nearby=0
  for(const region of city['regions'].values())for(const f of region.items){
    items++
    bytes+=f.p.byteLength
  }
  for(const group of city['owners'].values())owners+=group.length
  for(const group of city['nearby'].values())nearby+=group.length
  return {items,bytes,owners,nearby}
}

test('Обзорная карта сохраняет контуры, пути и порядок выбора дома на границе районов',async t=>{
  const catalog=JSON.parse(readFileSync('public/map/catalog.json','utf8'))
  const world=new CityData(catalog,async path=>JSON.parse(gunzipSync(readFileSync('public/'+path)).toString()))
  const map=world.forMap()
  async function load(x:number,z:number){
    await world.load({x,z},0)
    await map.load({x,z},0)
  }
  function compare(){
    const keys=new Set([...world['nearby'].keys(),...map['nearby'].keys()])
    for(const key of keys){
      const [i,j]=ungrid(key),x=i*CELL,z=j*CELL
      assert.equal(map.ready(i,j),world.ready(i,j))
      assert.deepEqual(map.at(x,z),world.at(x,z).filter(f=>f.kind===HOUSE||f.kind===PATH),i+','+j)
    }
  }
  await load(-2675,6143)
  await load(-2675,6144)
  await load(-710,-1252)
  await load(-1353,6526)
  compare()
  const candidates=(city:CityData,x:number,z:number)=>city.at(x,z)
    .filter(f=>f.kind===HOUSE&&f.house?.no&&inFeature(f,x,z))
  const hit=[...world['regions'].values()].map(r=>r.items.find(f=>f.house?.no&&candidates(world,f.x,f.z).length))
    .find(f=>f!==undefined)
  assert.ok(hit)
  for(const [x,z] of [[hit.x,hit.z],[-1353,6526],[-710,-1252],[-866.8,-1549.8],[-2675,6143.9],[-2675,6144],[-3080,7518]]){
    assert.deepEqual(candidates(map,x,z),candidates(world,x,z))
  }
  const before=stats(world),after=stats(map)
  assert.ok(before.owners>0&&after.owners===0)
  assert.ok(after.items<before.items&&after.bytes<before.bytes&&after.nearby<before.nearby)
  t.diagnostic(JSON.stringify({before,after}))

  // Пять пустых регионов и Триумфальная арка вытесняют первый из четырёх.
  for(let i=40;i<45;i++)await load(i*CHUNK,0)
  await load(-6280,1467)
  assert.equal(map.count,9)
  assert.equal(map.ready(-2*CHUNK/CELL,2*CHUNK/CELL),false)
  compare()
  await load(-2675,6143)
  compare()
})
