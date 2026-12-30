import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,places,roads} from './fixture'
import {distance,mix,type Vec} from '../src/math'
import {Router,followRoute} from '../src/world/route'
import {type AccessData} from '../src/world/access'
import {AddressBook,approach} from '../src/world/addresses'
import {Player} from '../src/game/player'
import {Journey} from '../src/game/journey'
import {Save} from '../src/game/save'

const yards=[places.basin,places.lantern,places.fountain,places.rink]
const data:AccessData=json('map/access.bin')
const nodes=data.nodes.map(([x,z])=>({x:x*.1,z:z*.1}))

test('У дворовых линий есть реальный асфальт, свободная ось и выезд на улицу',async()=>{
  const w=city()
  await w.load({x:-2600,z:6710},2250)
  const links=nodes.map(()=>[] as number[])
  let length=0
  for(const [a,b] of data.edges){
    const u=nodes[a],v=nodes[b],d=distance(u,v)
    assert.ok(d>.05)
    length+=d
    links[a].push(b)
    links[b].push(a)
    for(let i=0;i<d;i+=4){
      const x=mix(u.x,v.x,i/d),z=mix(u.z,v.z,i/d)
      assert.ok(w.onPath(x,z,.1,true),'Уехали с асфальта '+x+' '+z)
      assert.ok(!w.blocked(x,z,1.28),'Задели стену '+x+' '+z)
    }
    const p={x:(u.x+v.x)*.5,z:(u.z+v.z)*.5}
    assert.ok(roads.stop(p,3))
  }
  // Несколько привязок к одному звену, например вдоль арки, не дают
  // новых направлений выезда. Считаем разные рёбра уличного графа.
  assert.ok(length>91000)
  assert.ok(new Set(data.gates.map(([,id])=>id)).size>400)
  const reachable=new Set<number>()
  for(const [n,id,t] of data.gates){
    const p=roads.point(id,t)
    assert.ok(!roads.raised(id)&&t>=0&&t<=1)
    assert.ok(distance(p,nodes[n])<roads.width[id]/2+2.1)
    reachable.add(n)
  }
  for(const n of reachable)for(const v of links[n])reachable.add(v)
  assert.equal(reachable.size,nodes.length)
})

test('У каждого дворового ориентира остановка, подъезд и выезд без переноса на улицу',async()=>{
  const world=city(),router=new Router(roads)
  for(const {target:t,title} of yards){
    assert.notEqual(t.court,undefined,title)
    await world.load(t,230)
    const hero=new Player(roads,world,t)
    assert.ok(distance(t,hero.motion)<.1,title)
    const save=new Save()
    save.write(hero,new Journey(hero))
    assert.ok(distance(save.spawn(roads,places.academy.target),t)<.1,title)
    hero.reset()
    assert.ok(distance(t,hero.motion)<.1,title)
    for(const p of [places.academy,...yards]){
      const route=router.navigate(p.target,t)!
      assert.ok(route&&route.points.length>=2)
      assert.ok(distance(route.points[0],p.target)<.1)
      assert.ok(distance(route.points.at(-1)!,t)<.1)
      assert.ok(route.points.at(-1)?.court)
      for(let i=1;i<route.points.length;i++){
        const a=route.points[i-1],b=route.points[i]
        assert.ok(Math.abs(a.left-b.left-distance(a,b))<.001)
      }
      const last=route.points.at(-1)!
      route.index=route.points.length-2
      assert.ok(followRoute(last,route,roads)<.1)
      assert.ok(route.left<.15)
    }
  }
  const short=router.navigate(places.basin.target,places.lantern.target)!
  assert.ok(short.left>240&&short.left<285&&short.points.every(p=>p.court))
  const through=router.navigate(places.academy.target,places.das.target)!
  assert.ok(through.points.every(p=>!p.court))
})

test('К адресу в глубине квартала можно подъехать, прежние метки улиц остаются на дороге',()=>{
  const book=new AddressBook(json('map/addresses.bin'))
  const find=(text:string,near:Vec)=>approach(roads,book.search(text,near)[0])!
  const home=find('Шверника 13 к4',places.basin)
  assert.ok(home.house.no.includes('4'))
  assert.ok(home.target.court!==undefined)
  assert.ok(distance(home.target,home.house)<53)
  assert.equal(find('Тверская 15',places.tverskaya).target.court,undefined)
  // Важен выход дорожки на проезд, в том числе когда глухой участок
  // ограды или сама улица ближе к центру корпуса.
  const gates:[string,number,number][]=[
    ['Шверника 16А',-1867.1,6711.1],
    ['Новочерёмушкинская 3',-1953.2,6684.8],
    ['Вавилова 51',-3431.4,6393.2],
    ['Новочерёмушкинская 39 к3',-2780.9,8343.8],
    ['Винокурова 13А',-1781.7,6910.8],
    ['Большая Черёмушкинская 14А',-1978.8,7252.8],
    ['Ферсмана 7А',-2939.8,6218],
    ['Кедрова 22 к1',-2791.1,7717.9]
  ]
  for(const [name,x,z] of gates){
    const house=book.exact(name,{x,z})
    assert.ok(house,name)
    const p=approach(roads,house)?.target
    assert.ok(p&&p.court!==undefined&&distance(p,{x,z})<.1,name)
  }
})

test('Навигатор замечает прямой угол даже с коротким стыком двух планов',()=>{
  const start=places.basin.target,end=places.lantern.target
  const route=new Router(roads).navigate(start,end)!
  followRoute(start,route,roads)
  assert.ok(route.nextTurn>26&&route.nextTurn<31)
  assert.equal(route.street,'Дворовый проезд')
  assert.equal(route.direction,-1)
})

test('Сопоставленные адреса получают остановки на физическом проезде',async()=>{
  const w=city()
  await w.load({x:-2600,z:6710},2250)
  assert.ok(data.houses.length>=330)
  for(const [x,z,u,v] of data.houses){
    const p=roads.courts!.address({x,z})!
    assert.ok(p&&distance(p,{x:u*.1,z:v*.1})<.1)
    assert.ok(w.onPath(p.x,p.z,0,true)&&!w.blocked(p.x,p.z,1.35))
  }
})

test('У фонаря навигация учитывает курс машины и не требует разворота между стоянками',()=>{
  const from=places.lantern.target,to=places.fountain.target
  const router=new Router(roads)
  for(const heading of [1.73,1.73-Math.PI]){
    const route=router.navigate(from,to,heading)!
    const next=route.points[1]
    assert.ok((next.x-from.x)*Math.sin(heading)-(next.z-from.z)*Math.cos(heading)>2)
    assert.ok(distance(route.points.at(-1)!,to)<.01)
    assert.ok(route.left<470)
    assert.ok(Math.abs(route.left-route.points.slice(1).reduce((d,p,i)=>d+distance(p,route.points[i]),0))<.01)
  }
  const car=new Player(roads,city(),from),j=new Journey(car)
  j.job=10
  j.leg=1
  j.target=from
  car.motion.heading=1.77
  j.update(.1)
  assert.equal(j.leg,2)
  assert.ok(j.route!.points[1].x>from.x)
})

test('Сохранение в арке нового дома на Кедрова переносится на ближайшую доступную дорогу',async()=>{
  const world=city()
  const origin=roads.point(280893,.5)
  await world.load(origin,320)
  const driver=new Player(roads,world,places.academy.target)
  driver.road=origin
  const save=new Save()
  save.write(driver,new Journey(driver))
  const stop=save.spawn(roads,places.academy.target)
  assert.notEqual(stop.id,origin.id)
  assert.ok(distance(stop,origin)<135)
  assert.ok(!world.blocked(stop.x,stop.z,1.14))
  assert.ok(new Router(roads).navigate(places.academy.target,stop))
})

test('Дмитрия Ульянова. Разворот по дуге заметен с прямого участка и до выхода на встречную сторону',()=>{
  const path=new Router(roads).navigate(places.heroes.target,places.pyramid.target)!
  const first=path.points.findIndex(p=>p.edge===280546)-1
  const last=path.points.findIndex(p=>p.edge===280553)
  assert.ok(first>1&&last-first===8)
  const before=path.points[first-2]
  path.index=first-2
  followRoute(before,path,roads)
  assert.equal(path.direction,-1)
  assert.equal(path.street,'Разворот')
  assert.equal(path.turnaround,true)
  assert.ok(path.nextTurn>39&&path.nextTurn<43)
  for(const p of path.points.slice(first,last)){
    followRoute(p,path,roads)
    assert.equal(path.direction,-1)
    assert.equal(path.street,'Разворот')
    assert.ok(path.nextTurn<1)
  }
  followRoute(path.points[last+1],path,roads)
  assert.notEqual(path.street,'Разворот')
  assert.equal(path.turnaround,false)
})
