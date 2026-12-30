import assert from 'node:assert/strict'
import test from 'node:test'
import {city,places,roads} from './fixture'
import {Batch} from '../src/render/batch'
import type {Address} from '../src/render/plates'
import {rioMall,rioParking} from '../src/render/rio'
import type {Decor} from '../src/render/streets'
import {inside} from '../src/math'
import {zis,zisMonument} from '../src/render/zis'
import {atFront,cellOf,isRio,rioLot} from '../src/world/rio'
import {HOUSE,LOT} from '../src/world/tiles'
import {ground} from '../src/world/relief'

const centre={x:-1160,z:6690}
async function site(){
  const w=city()
  await w.load(centre,300)
  const p=atFront(60,-10)
  return {w,house:w.at(p.x,p.z).find(f=>f.kind===HOUSE&&isRio(f))!}
}
function parking(w:Awaited<ReturnType<typeof site>>['w']){
  const all:{key:number;decor:Decor;plates:Address[]}[]=[],keys=new Set<number>()
  for(let x=-1500;x<=-900;x+=32)for(let z=6400;z<=7000;z+=32)keys.add(cellOf({x,z}))
  for(const key of keys){
    const decor:Decor={props:[],cars:[],walks:[],plants:[],obstacles:[]},plates:Address[]=[]
    rioParking(new Batch(),key,{decor,plates,roads,world:w})
    all.push({key,decor,plates})
  }
  return all
}

test('РИО собирается по контуру дома 1 и стоит на земле',async()=>{
  const {house}=await site()
  assert.ok(house,'корпус найден по номеру и улице')
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  assert.ok(rioMall(near,house,plates)&&rioMall(far,house))
  assert.ok(!rioMall(new Batch(),{...house,house:{...house.house!,no:'2'}}))
  for(const b of [near,far]){
    assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    assert.equal(b.level,null)
    let top=-Infinity
    for(let i=0;i<b.pos.length;i+=3){
      top=Math.max(top,b.pos[i+1])
      assert.ok(b.pos[i]>house.minX-5&&b.pos[i]<house.maxX+5&&b.pos[i+2]>house.minZ-5&&b.pos[i+2]<house.maxZ+5)
    }
    assert.ok(top>30&&top<34,String(top))
    // Под каждой вершиной контура есть стена ниже поверхности земли.
    for(let i=0;i<house.p.length;i+=2){
      const x=house.p[i],z=house.p[i+1]
      let low=Infinity
      for(let k=0;k<b.pos.length;k+=3)if(Math.hypot(b.pos[k]-x,b.pos[k+2]-z)<13)low=Math.min(low,b.pos[k+1]-ground(b.pos[k],b.pos[k+2]))
      assert.ok(low<-.9,x+' '+z+' '+low)
    }
  }
  assert.ok(far.size<near.size*.25,'дальний план проще: '+far.size+' '+near.size)
  // Места вывесок арендаторов на фасаде не подтверждены, есть только буквы на крыше.
  assert.equal(plates.length,0)
})
test('Стоянка РИО не заходит на дороги и в дома, детали не повторяются',async()=>{
  const {w}=await site(),all=parking(w)
  const cars=all.flatMap(v=>v.decor.cars)
  assert.ok(cars.length>50&&cars.length<200,String(cars.length))
  assert.equal(new Set(cars.map(v=>v.key)).size,cars.length)
  for(const v of all)for(const c of v.decor.cars)assert.equal(cellOf(c),v.key)
  for(const c of cars){
    assert.ok(inside(c.x,c.z,rioLot)&&w.has(c.x,c.z,LOT))
    assert.ok(!w.blocked(c.x,c.z,2.4))
    const r=roads.nearest(c,60)
    assert.ok(!r||r.distance>roads.width[r.id]/2+2.2)
  }
  // Свет, кусты, ограда и флагштоки на площадке не подтверждены снимками 2005–2012 годов.
  for(const {decor:d} of all)assert.equal(d.props.length+d.plants.length+d.obstacles.length,0)
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)
    assert.ok(Math.hypot(cars[i].x-cars[j].x,cars[i].z-cars[j].z)>2.1,cars[i].key+' '+cars[j].key)
  for(const l of all.flatMap(v=>v.decor.walks))for(let t=0;t<=1;t+=.1)
    assert.ok(!w.blocked(l.a.x+(l.b.x-l.a.x)*t,l.a.z+(l.b.z-l.a.z)*t,.2),'пешеход в стене')
})
test('Со старта у РИО корпус впереди по ходу',()=>{
  const {target,view}=places.rio
  assert.equal(roads.name(target.id),'Загородное шоссе')
  assert.ok(view)
  const dx=view.x-target.x,dz=view.z-target.z
  const d=(dx*Math.sin(target.heading)-dz*Math.cos(target.heading))/Math.hypot(dx,dz)
  assert.ok(d>.4,String(d))
})
test('ЗиС-5 стоит на постаменте у въезда и собирается один раз',async()=>{
  const w=city()
  await w.load(zis,150)
  assert.ok(!w.blocked(zis.x,zis.z,3.5)&&!w.onPath(zis.x,zis.z,3.5)&&!w.onTrack(zis.x,zis.z,3.5))
  const r=roads.nearest(zis,60)!
  assert.ok(r.distance>roads.width[r.id]/2+4)
  let built=0
  for(let x=-128;x<=128;x+=64)for(let z=-128;z<=128;z+=64){
    const key=cellOf({x:zis.x+x,z:zis.z+z})
    if(key===cellOf(zis)&&(x||z))continue
    const b=new Batch(),decor:Decor={props:[],cars:[],walks:[],plants:[],obstacles:[]}
    const plates:Address[]=[]
    zisMonument(b,key,decor,plates)
    if(!b.size)continue
    built++
    assert.ok(b.pos.every(Number.isFinite))
    // Постамент и один фонарь, как на снимке 2013 года.
    assert.equal(decor.obstacles.length,2)
    let top=-Infinity
    for(let i=1;i<b.pos.length;i+=3)top=Math.max(top,b.pos[i])
    const height=top-ground(zis.x,zis.z)
    assert.ok(height>4.5&&height<5.2,String(height))
    assert.deepEqual(plates.map(p=>p.name.split('|')[3]),['ВОДИТЕЛЯМ-ВОИНАМ','ВОДИТЕЛЯМ-','ТРУЖЕНИКАМ'])
  }
  assert.equal(built,1)
})
