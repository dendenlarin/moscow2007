import test from 'node:test'
import assert from 'node:assert/strict'
import {roads as g} from './fixture.ts'
import {distance} from '../src/math.ts'
import {Router} from '../src/world/route.ts'

test('Площадь Тито. С Профсоюзной только прямо, второй вход в узел остаётся открытым',()=>{
  const from=279158,via=g.b[from],straight=279159,left=278838,other=279269
  assert.equal(via,g.a[left])
  assert.equal(via,g.b[other])
  assert.ok(g.canGo(straight,via,from)&&!g.canGo(left,via,from))
  assert.ok(g.canGo(left,via,other)&&g.canGo(left,via))
  const nav=new Router(g)
  const path=(a:number,b:number)=>{
    const start=g.point(a,.68),end=g.point(b,.3),trip=nav.navigate(start,end)!
    assert.ok(trip)
    const points=trip.points
    assert.ok(distance(points[0],start)<.01&&distance(points.at(-1)!,end)<.01)
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i]
      assert.ok(Math.abs(p.left-q.left-distance(p,q))<.01)
      assert.ok(p.edge!==from||q.edge===from||q.edge===straight)
    }
    return points.map(p=>p.edge)
  }
  assert.deepEqual(path(from,straight),[from,from,straight])
  assert.deepEqual(path(other,left),[other,other,left])
  const detour=path(from,left)
  assert.deepEqual(detour.slice(0,3),[from,from,straight])
  assert.deepEqual(detour.slice(-2),[other,left])
  // Обязательная пара оказалась в середине, а не в начале маршрута.
  const cross=path(280266,280676)
  assert.deepEqual(cross.slice(-3),[from,straight,280676])
  assert.deepEqual(path(other,left),[other,other,left])
})


test('Нахимовский у Новочерёмушкинской. Можно закончить поездку на узле или проехать прямо',()=>{
  const from=279419,to=279406,left=278917,other=280901,via=g.b[from]
  const nav=new Router(g)
  const path=(a:number,b:number,t=.3)=>{
    const start=g.point(a,.6),end=g.point(b,t),trip=nav.navigate(start,end)!
    assert.ok(trip)
    const points=trip.points
    assert.ok(distance(points[0],start)<.01&&distance(points.at(-1)!,end)<.01)
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i]
      assert.ok(Math.abs(p.left-q.left-distance(p,q))<.01)
      if(i>1&&distance(p,q)>.01){
        const node=g.b[p.edge]
        assert.ok(g.canGo(q.edge,node,p.edge))
        assert.ok(g.a[q.edge]===node||g.b[q.edge]===node)
      }
    }
    return points.map(p=>p.edge)
  }
  assert.ok(!g.canGo(left,via,from)&&g.canGo(left,via,other))
  assert.deepEqual(path(from,to),[from,from,to])
  assert.deepEqual(path(other,left),[other,other,left])
  assert.deepEqual(path(from,left,0),[from,from,left])
  const trip=path(from,left)
  assert.deepEqual(trip.slice(0,3),[from,from,to])
  assert.deepEqual(trip.slice(-2),[other,left])
  assert.deepEqual(path(from,from,.1).slice(0,3),[from,from,to])
  assert.deepEqual(path(from,to),[from,from,to])
})
