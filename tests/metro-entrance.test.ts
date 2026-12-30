import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {city,model,roads} from './fixture.ts'
import {dir,distance,gridKey,type Vec} from '../src/math.ts'
import {CELL} from '../src/world/roads.ts'
import {createMetro} from '../src/world/metro.ts'
import {metroDoors} from '../src/world/metro-doors.ts'
import {registerMouths} from '../src/world/metro-south.ts'
import {registerDeepMouths} from '../src/world/metro-deep-doors.ts'
import {portals} from '../src/world/academic.ts'
import {HOUSE} from '../src/world/tiles.ts'
import {entrances} from '../src/metro/street.ts'
import {stairsRun} from '../src/metro/layout.ts'
import {Batch,LIT} from '../src/render/batch.ts'
import {academicSquare} from '../src/render/academic-square.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {greyEntrances} from '../src/render/metro-street-grey.ts'
import {southMouth} from '../src/render/metro-south.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'

const metro=createMetro(),mouths=registerMouths(model,metro.stations)
registerDeepMouths(model,metro.stations)
const cell=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const patch=():Decor&{plates:Address[]}=>({props:[],cars:[],obstacles:[],plants:[],walks:[],plates:[]})
const material=new MeshBasicMaterial({side:DoubleSide})
const batch=()=>{const b=new Batch();b.level=null;return b}
const down=new Vector3(0,-1,0)
const height=(m:Mesh,x:number,y:number,z:number)=>
  new Raycaster(new Vector3(x,y+1,z),down,0,1.3).intersectObject(m)[0]?.point.y

// Фиксированный исходный участок. Новые станции могут добавлять свои
// выходы и менять порядок на линии, ключи между станциями повторяются.
const ids=new Set(['tretyakovskaya','oktyabrskaya','shabolovskaya','leninsky','akademicheskaya',
  'profsoyuznaya','cheryomushki','kaluzhskaya','belyaevo','konkovo','teplystan','yasenevo',
  'novoyasenevskaya','altufyevo','bibirevo','otradnoe','vladykino','petro','timir','dmit','savel'])
const stations=metro.stations.filter(s=>ids.has(s.id)),doors=metroDoors(stations)

test('92 уличных марша. Линия ступеней, просвет, опора знака и название со стороны тротуара',()=>{
  const flights=[...mouths.values()].filter(p=>ids.has(p.e.station))
  assert.equal(stations.length,21)
  assert.equal(new Set(doors.map(d=>d.entry.id)).size,119)
  assert.equal(flights.length,92)
  for(const p of flights){
    const {e,top,bottom}=p,b=batch(),d=patch(),u=dir(e.inside.heading),run=distance(top,bottom)
    const ak=e.station==='akademicheskaya',covered=e.station==='altufyevo'||e.station==='bibirevo'
    if(ak)academicSquare(b,cell(portals.find(o=>o.seed===e.seed)!),{decor:d,plates:d.plates})
    else if(covered||e.station==='otradnoe')greyEntrances(b,cell(e),d,d.plates)
    else southMouth(b,p,d)
    assert.equal(b.level,null)
    assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite),e.id)
    const m=new Mesh(b.geometry(),material)
    for(const t of [.084,.401,.853,.961]){
      const x=top.x+(bottom.x-top.x)*t,z=top.z+(bottom.z-top.z)*t,y=top.y+(bottom.y-top.y)*t
      const h=height(m,x,y,z)
      assert.ok(h!==undefined&&Math.abs(h-y)<.09,e.id+' '+t)
    }
    const eye=new Vector3(top.x-1.6*u.x,top.y+1.67,top.z-1.6*u.z)
    assert.equal(new Raycaster(eye,new Vector3(u.x,0,u.z),0,3.2).intersectObject(m).length,0,e.id)
    const roof=e.station==='novoyasenevskaya'
    const anchor=ak?10.81:run+.09
    const post={x:top.x+u.x*anchor,z:top.z+u.z*anchor}
    if(!covered){
      const sign=d.props.find(v=>v.kind==='metro'&&distance(v,post)<.01)
      assert.ok(sign,e.id)
      const y=model.ground(sign.x,sign.z)+sign.y
      const h=height(m,sign.x,y,sign.z)
      assert.ok(h!==undefined&&Math.abs(h-y)<.04,e.id+' основание')
    }
    const name=e.name.toUpperCase(),at=covered||roof?top:post
    assert.ok(d.plates.some(q=>q.name.split('|')[3]===name&&distance(at,q)<.4&&
      q.uz*u.x-q.ux*u.z>.999),e.id+' лицевая табличка')
    if(!roof&&!covered)for(const side of [-1,1]){
      const sign=d.plates.find(v=>v.name.includes(side>0?'ВХОД  ←':'→  ВХОД')&&
        distance(v,{x:top.x+run/2*u.x-side*p.half*u.z,z:top.z+run/2*u.z+side*p.half*u.x})<1)
      assert.ok(sign&&sign.y>model.ground(sign.x,sign.z)+.1,e.id+' боковая стрелка')
    }
    m.geometry.dispose()
  }
})

test('15 навесов М9 и две ротонды. Световой короб над свободным створом',()=>{
  const entries=doors.filter(d=>['vladykino','timir','dmit','savel'].includes(d.entry.station))
  assert.equal(entries.length,17)
  for(const d of entries){
    const b=batch(),a=patch(),rotunda=d.entry.station==='vladykino'
    if(rotunda)greyEntrances(b,cell(d),a,a.plates)
    else entrances(b,cell(d),a,a.plates)
    assert.equal(b.level,null)
    const m=new Mesh(b.geometry(),material)
    const name=a.plates.find(q=>q.name.includes(d.entry.name.toUpperCase())&&distance(q,d)<2)
    assert.ok(name&&name.y>d.y+2.2&&name.uz*d.ux-name.ux*d.uz>.999,d.entry.id)
    for(const k of [-1,0,1]){
      const x=d.x-2*d.ux+k*d.half*d.uz,z=d.z-2*d.uz-k*d.half*d.ux
      const ray=new Raycaster(new Vector3(x,d.y+1.7,z),new Vector3(d.ux,0,d.uz),0,3.6)
      assert.equal(ray.intersectObject(m).length,0,d.entry.id)
    }
    if(!rotunda){
      assert.ok(b.tile.includes(LIT))
      const q=stairsRun*.65
      assert.ok(height(m,d.x+q*d.ux,d.y+2.97,d.z+q*d.uz)!>d.y+2.91,d.entry.id)
    }
    m.geometry.dispose()
  }
})

test('Петровско-Разумовская. Обе дальности оставляют открытыми четыре группы дверей',async()=>{
  const world=city(),entries=doors.filter(d=>d.entry.station==='petro')
  assert.equal(entries.length,4)
  const p=entries[0]
  await world.load(p,60)
  const f=world.at(p.x,p.z).find(f=>f.kind===HOUSE&&f.seed===18256&&Math.hypot(f.x+2781.25,f.z+9629.3)<.1)!
  for(const near of [false,true]){
    const b=batch(),plates:Address[]=[]
    if(near)building(b,f,roads,plates,world)
    else farBuilding(b,f,world)
    const m=new Mesh(b.geometry(),material)
    if(near)assert.equal(plates.filter(q=>q.name.includes('ВХОД  В  МЕТРО')).length,4)
    for(const d of entries)for(const k of [-1.96,0,1.96]){
      const x=d.x-1.85*d.ux+k*d.uz,z=d.z-1.85*d.uz-k*d.ux
      const ray=new Raycaster(new Vector3(x,d.y+1.55,z),new Vector3(d.ux,0,d.uz),0,3.4)
      assert.equal(ray.intersectObject(m).length,0,d.entry.id)
    }
    m.geometry.dispose()
  }
})

test('Шесть входов М6 со стеклянным тамбуром. Порог каждой группы на своей высоте',async()=>{
  const world=city()
  const entries=doors.filter(d=>['oktyabrskaya','shabolovskaya','leninsky'].includes(d.entry.station))
  assert.equal(entries.length,6)
  for(const d of entries){
    await world.load(d,45)
    const f=world.at(d.x,d.z).find(f=>f.kind===HOUSE&&[16678,34641,29938,48338].includes(f.seed))!
    const b=batch(),plates:Address[]=[]
    building(b,f,roads,plates,world)
    const q=plates.find(q=>q.name.includes('ВХОД В МЕТРО')&&distance(q,d)<.6)
    assert.ok(q&&q.uz*d.ux-q.ux*d.uz>.99,d.entry.id)
    const x=q.x-.11*q.uz,z=q.z+.11*q.ux,y=model.ground(x,z)
    const m=new Mesh(b.geometry(),material),h=height(m,x,y,z)
    assert.ok(h!==undefined&&Math.abs(h-y-.065)<.025,d.entry.id)
    m.geometry.dispose()
  }
})
