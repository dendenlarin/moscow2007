import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads as g} from './fixture.ts'
import {drivable,laneCount,LINK,roadClass,TECHNICAL} from '../src/world/roads.ts'
import {Router} from '../src/world/route.ts'

const west=267556, east=[267557,267558,267559]
test('Площадь Хо Ши Мина. Два поперечных проезда 2009 года вместо четырёх поздних дуг',async()=>{
  const world=city()
  await world.load({x:-2925,z:6930},250)
  const paint=g.courts!.paint
  for(const [first,last] of [[279357,279365],[280192,280199],[280275,280283],[280324,280330]]){
    for(let i=first;i<=last;i++){
      assert.equal(roadClass(g.attr[i]),TECHNICAL)
      assert.ok(!paint.has(i)&&!drivable(i,g.attr[i]))
    }
  }
  for(const id of [west,...east]){
    assert.ok(drivable(id,g.attr[id])&&(g.attr[id]&LINK)&&paint.has(id))
    for(let k=0;k<=40;k++)for(const d of [0,.38,-.38]){
      const {x,z}=g.point(id,k/40,d*g.width[id])
      assert.ok(!world.blocked(x,z,.33),id+' / '+k)
    }
  }
  const joins=[
    [g.a[west],-2985.5,6921.2],[g.b[west],-2957.4,6880.9],
    [g.a[east[0]],-2867.8,6935.8],[g.b[east[2]],-2892.6,6976.9]
  ]
  for(const [node,x,z] of joins){
    assert.ok(Math.hypot(g.x[node]-x,g.z[node]-z)<2.1)
    assert.equal(g.degree(node),3)
    const lanes=[]
    for(let k=g.offsets[node];k<g.offsets[node+1];k++){
      const flags=g.attr[g.edges[k]]
      if(!(flags&LINK))lanes.push(laneCount(flags))
    }
    assert.deepEqual(lanes,[3,3])
  }
})

test('Улица Дмитрия Ульянова. Сквозные маршруты через обе связи и объезд против хода',()=>{
  const router=new Router(g)
  const route=(a:number,b:number)=>{
    const guide=router.navigate(g.point(a,.33),g.point(b,.7))
    assert.ok(guide)
    return guide.points.map(p=>p.edge)
  }
  assert.ok(g.canGo(west,g.a[west])&&g.canGo(west,g.b[west]))
  for(const id of east)assert.ok(g.canGo(id,g.a[id])&&!g.canGo(id,g.b[id]))
  assert.ok(route(280406,280395).includes(west))
  assert.ok(route(279139,280407).includes(west))
  assert.deepEqual(route(279897,279900).filter(id=>east.includes(id)),east)
  assert.ok(!route(279143,279898).some(id=>east.includes(id)))
})
