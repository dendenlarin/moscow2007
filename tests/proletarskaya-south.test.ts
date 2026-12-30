import test from 'node:test'
import assert from 'node:assert/strict'
import {roads as g} from './fixture.ts'
import {Router} from '../src/world/route.ts'

test('Велозаводская и Восточная. Два прямых проезда через узел 44290',()=>{
  const nav=new Router(g)
  for(const [from,to,turn] of [[44008,195431,255918],[255917,255918,195431]]){
    const via=g.b[from]
    assert.equal(via,44290)
    assert.equal(via,g.a[to])
    assert.equal(via,g.a[turn])
    assert.ok(g.canGo(to,via,from)&&!g.canGo(turn,via,from))
    assert.ok(g.canGo(turn,via))
    const path=(edge:number,t:number)=>{
      const start=g.point(from,.8),end=g.point(edge,t)
      const route=nav.navigate(start,end)
      assert.ok(route)
      const last=route.points.at(-1)!
      assert.ok(Math.hypot(last.x-end.x,last.z-end.z)<.01)
      return route.points.map(p=>p.edge)
    }
    assert.deepEqual(path(to,.7),[from,from,to])
    const detour=path(turn,.7)
    assert.deepEqual(detour.slice(0,3),[from,from,to])
    assert.equal(detour.at(-1),turn)
    assert.ok(path(turn,0).length<=3)
  }
})
