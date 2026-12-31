import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture'
import {gridKey,type Vec} from '../src/math'
import {ground} from '../src/world/relief'
import {Batch} from '../src/render/batch'
import {terrain} from '../src/render/land'
import {clearOfRoads,roadSegment,type Decor,type Prop} from '../src/render/streets'
import {localWalks} from '../src/render/residents'
import type {Address} from '../src/render/plates'
import {at,bin,cabinet,detailsNakhimStop,kerb,kiosk,poles,queue,shelter,zigzag} from '../src/render/details-nakhim-stop'

const empty=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const home=gridKey(-24,65)
/** Расстояние от точки до края повёрнутого прямоугольника, внутри ноль. */
const gap=(p:Vec,o:Decor['obstacles'][number])=>{
  const c=Math.cos(o.heading),s=Math.sin(o.heading),x=p.x-o.x,z=p.z-o.z
  return Math.hypot(Math.max(0,Math.abs(x*c+z*s)-o.w/2),Math.max(0,Math.abs(z*c-x*s)-o.d/2))
}

test('Предметы остановки стоят вне проезжей части, домов и дорожек',async()=>{
  const world=city()
  await world.load({x:-2985,z:8405},200)
  for(const p of [...Object.values(poles),cabinet,bin,kiosk,at(97.1,10.75),at(101.9,10),...queue]){
    assert.ok(clearOfRoads(roads,p.x,p.z,.6),`${p.x} ${p.z}`)
    assert.ok(!world.blocked(p.x,p.z,.3)&&!world.onPath(p.x,p.z,.2,true),`${p.x} ${p.z}`)
  }
  // Зигзаг целиком на крайней полосе, между бордюром и разделителем.
  for(const d of [zigzag.near,zigzag.far])for(let s=zigzag.from;s<=zigzag.to;s+=1){
    const p=at(s,d)
    assert.ok(!clearOfRoads(roads,p.x,p.z,0),`${s} ${d}`)
  }
})

test('Пассажиры ждут на свободной площадке, проход вдоль бордюра открыт',async()=>{
  const world=city(),b=new Batch(),d=empty(),plates:Address[]=[]
  await world.load({x:-2985,z:8405},200)
  for(const f of world.owned(home))if(f.stopName?.startsWith('Новочерёмушкинская'))terrain(b,d,roads,world,f)
  assert.equal(d.walks.filter(w=>w.kind==='wait').length,2)
  detailsNakhimStop(b,home,d,plates,roads)
  assert.equal(d.walks.length,2)
  for(const w of d.walks){
    assert.ok(clearOfRoads(roads,w.a.x,w.a.z,1.5))
    for(const o of d.obstacles)assert.ok(gap(w.a,o)>.45,`${w.a.x} ${w.a.z}`)
  }
  assert.ok(Math.hypot(d.walks[0].a.x-d.walks[1].a.x,d.walks[0].a.z-d.walks[1].a.z)>2)
  const lines=[...d.walks]
  localWalks(lines,kiosk,[],d.props,[])
  assert.equal(lines.length,2)
  // Полоса у дверей троллейбуса шириной больше метра без препятствий.
  for(let s=68;s<111;s+=.5)if(Math.abs(s-82)>.8)for(const o of d.obstacles)
    assert.ok(gap(at(s,7.4),o)>.55,String(s))
})

test('Фонари заменены только между опорами со снимков, провода держатся',()=>{
  const b=new Batch(),d=empty(),plates:Address[]=[]
  for(const i of roads.grid.get(home)??[])roadSegment(new Batch(),d,roads,city(),i)
  const lamps=(list:Prop[])=>list.filter(p=>p.kind==='lamp'&&!p.bare).length
  const was=lamps(d.props),signals=d.props.filter(p=>p.kind==='signal').length
  d.plants=[{...at(90,8),r:2,seed:1},{...at(90,14),r:2,seed:2}]
  b.level=4
  detailsNakhimStop(b,home,d,plates,roads)
  assert.equal(b.level,4)
  assert.deepEqual(d.plants.map(p=>p.seed),[2])
  assert.equal(was-lamps(d.props),4)
  assert.equal(d.props.filter(p=>p.kind==='signal').length,signals)
  assert.equal(d.props.filter(p=>p.bare&&p.kind==='lamp').length,2)
  // Навес, киоск и урна игры рядом не появились, вторых экземпляров нет.
  assert.ok(!d.props.some(p=>['stop','kiosk','bin','busSign'].includes(p.kind)&&Math.hypot(p.x-kiosk.x,p.z-kiosk.z)<60))
  // Кронштейны доходят до контактной пары над крайней полосой.
  let arm=0
  for(let i=0;i<b.pos.length;i+=3){
    const x=b.pos[i],z=b.pos[i+2],h=b.pos[i+1]-ground(x,z)
    if(h>5.8&&h<6.6&&!clearOfRoads(roads,x,z,0))arm++
    assert.ok(h>-1&&h<13.2,String(h))
  }
  assert.ok(arm>40)
  // Повторный проход соседней клетки ничего не добавляет.
  const next=empty(),spare=new Batch()
  detailsNakhimStop(spare,gridKey(-23,65),next,plates,roads)
  assert.equal(spare.size+next.props.length+next.obstacles.length,0)
})

test('Надписи только прочитанные, геометрия экономна',()=>{
  const b=new Batch(),d=empty(),plates:Address[]=[]
  detailsNakhimStop(b,home,d,plates,roads)
  assert.deepEqual(plates.map(p=>p.name.split('|')[3]),['ПРОЕЗДНЫЕ БИЛЕТЫ','КАРТЫ ЭКСПРЕСС-ОПЛАТЫ'])
  for(const p of plates){
    const h=p.y-ground(p.x,p.z)
    assert.ok(h>2.6&&h<3,String(h))
  }
  assert.ok(b.index.length/3<2600,String(b.index.length/3))
  assert.ok(kerb.to-kerb.from<50&&shelter.length<4)
})
