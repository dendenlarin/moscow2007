import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {tramWays2009,tramRelations2009} from '../src/world/tram-streets-map'
import {tramNodes2009,tramStopForms2009} from '../src/world/tram-streets-stations'
import {tramStopLinks2009} from '../src/world/tram-streets-links'

const byId=new Map(tramNodes2009.map(p=>[p.id,p]))
const ways26=new Set<number>(tramRelations2009[0].ways)
const on26=new Set(tramWays2009.filter(w=>ways26.has(w.id)).flatMap(w=>w.nodes.map(p=>p[0])))

test('Архивная линия №26 содержит 49 разных узлов остановок. Пути кольца учитываются отдельно',()=>{
  assert.equal(ways26.size,19)
  assert.equal(tramNodes2009.filter(p=>on26.has(p.id)).length,49)
  assert.equal(byId.size,tramNodes2009.length)
  for(const route of tramRelations2009)for(const id of route.ways)
    assert.ok(tramWays2009.some(p=>p.id===id))
  for(const w of tramWays2009)for(const [id,x,z] of w.nodes){
    const p=byId.get(id)
    if(p)assert.deepEqual([p.x,p.z],[x,z],String(id))
  }
  assert.equal(ways26.has(26318473),false)
  assert.equal(on26.has(288342606),false)
  assert.equal(on26.has(288439116),true)
})

test('Оба направления и 33 точки grounds. Одноимённые узлы не становятся павильонами',()=>{
  const game=JSON.parse(readFileSync('src/world/line26.json','utf8')) as {stops:[number,number][]}
  const links=tramStopLinks2009.filter(p=>p[0]!==null)
  assert.equal(links.length,51)
  assert.deepEqual(links.map(p=>[p[0],p[1]]),game.stops.map(([seed],i)=>[i+1,seed]))
  assert.equal(tramStopLinks2009.filter(p=>p[4]!=='exact').length,33)
  assert.equal(links.filter(p=>p[4]==='exact').length,33)
  assert.equal(links.filter(p=>p[4]==='near').length,12)
  for(const [,seed,x,z,kind,node] of tramStopLinks2009){
    if(node===null){assert.equal(kind,'none');continue}
    const p=byId.get(node)
    assert.ok(p)
    if(kind==='exact')assert.deepEqual([p.id%65536,p.x,p.z],[seed,x,z])
    if(kind==='near')assert.ok(on26.has(p.id)&&Math.hypot(p.x-x,p.z-z)<=15)
  }
  assert.deepEqual(links.filter(p=>p[1]===41805).map(p=>p[5]),[288334669,288334669])
  assert.deepEqual([links[20][5],links[29][5]],[297362761,288334673])
  assert.equal(byId.get(288334673)?.highway,'crossing')
  assert.equal(tramStopForms2009.length,0)
})
