import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Vector3} from 'three'
import {city,model,roads} from './fixture.ts'
import {gridKey,type Vec} from '../src/math.ts'
import {academicSquare} from '../src/render/academic-square.ts'
import {shop} from '../src/render/academic-retail.ts'
import {Batch} from '../src/render/batch.ts'
import {exitPoint,exitThings,medianThings,tiled} from '../src/render/details-academy.ts'
import type {Address} from '../src/render/plates.ts'
import {boards} from '../src/render/roadside.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {portals} from '../src/world/academic.ts'
import {ground} from '../src/world/relief.ts'
import {CELL} from '../src/world/roads.ts'

const cell=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const things=[...Object.values(exitThings),...Object.values(medianThings)]
const keys=new Set([...portals,...things.map(p=>exitPoint(p.x,p.d))].map(cell))
const scene=(plants:Decor['plants']=[])=>{
  const b=new Batch(),plates:Address[]=[]
  const decor:Decor={props:[],cars:[],obstacles:[],plants,walks:[]}
  for(const key of keys)academicSquare(b,key,{decor,plates})
  return {b,plates,decor}
}
// Углы предмета в метрах карты.
const corners=(p:{x:number;d:number;w:number;l:number})=>
  [[-1,-1],[-1,1],[1,-1],[1,1],[0,0]].map(([i,j])=>exitPoint(p.x+i*p.w/2,p.d+j*p.l/2))

test('Мелочи у южных выходов не заходят на дорогу, лестницы, проходы и стены',async()=>{
  const world=city()
  await world.load({x:-2955,z:7010},120)
  for(const [name,p] of Object.entries({...exitThings,...medianThings}))for(const q of corners(p)){
    assert.ok(clearOfRoads(roads,q.x,q.z,.05),name+' на проезжей части')
    assert.ok(!world.blocked(q.x,q.z,.05),name+' в стене или на марше')
    assert.ok(!world.onPath(q.x,q.z,.05,true),name+' на дорожке')
    assert.ok(!world.onTrack(q.x,q.z,.5),name+' на рельсах')
  }
  // Между павильоном, лестницами и домом остаётся полоса шириной больше трёх метров.
  for(let d=5;d>-28;d-=.5)for(let x=-9;x<=-6;x+=.5){
    const q=exitPoint(x,d)
    assert.ok(!world.blocked(q.x,q.z,.2),'полоса у дома '+x+' '+d)
    for(const p of things)assert.ok(Math.abs(p.x-x)>p.w/2+.3||Math.abs(p.d-d)>p.l/2+.3)
  }
})

test('Каждый предмет стоит один раз, на земле и с препятствием своего размера',()=>{
  const {b,decor}=scene([{...exitPoint(22.5,11.6),r:2,seed:-1},{...exitPoint(24,3),r:2,seed:-2}])
  assert.equal(decor.obstacles.filter(o=>things.some(p=>{
    const q=exitPoint(p.x,p.d)
    return Math.hypot(o.x-q.x,o.z-q.z)<.01&&o.w===p.w&&o.d===p.l
  })).length,things.length)
  // Дерево внутри вазона убрано, соседнее на газоне осталось.
  assert.deepEqual(decor.plants.filter(p=>p.seed<0).map(p=>p.seed),[-2])
  assert.equal(decor.props.filter(p=>p.kind==='lamp').length,1)
  assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
  const {bin,phone,pylon,advert}=exitThings,{planterA}=medianThings
  const mesh=new Mesh(b.geometry(),new MeshBasicMaterial({side:DoubleSide}))
  for(const [p,h] of [[bin,.85],[phone,2.68],[pylon,4.32],[advert,2.6],[planterA,.63]] as const){
    const q=exitPoint(p.x,p.d),y=model.ground(q.x,q.z)
    const hit=new Raycaster(new Vector3(q.x+.01,y+8,q.z+.01),new Vector3(0,-1,0)).intersectObject(mesh)[0]
    assert.ok(hit&&Math.abs(hit.point.y-ground(q.x,q.z)-h)<.12,JSON.stringify(p)+' '+(hit?.point.y-y))
  }
})

test('У плиточных лестниц «М» на стеле, на парапетах её нет',()=>{
  const {b,decor,plates}=scene()
  for(const p of portals){
    const near=decor.props.filter(q=>q.kind==='metro'&&Math.hypot(q.x-p.x,q.z-p.z)<6)
    assert.equal(near.length,tiled.has(p.seed)?0:1,String(p.seed))
  }
  assert.equal(plates.filter(p=>p.name.includes('СТАНЦИЯ   АКАДЕМИЧЕСКАЯ')).length,2)
  assert.equal(plates.filter(p=>p.name.includes('|АКАДЕМИЧЕСКАЯ|')).length,2)
  // Восемь спусков вместе с мелочами. Запас нужен ради частоты кадров.
  assert.ok(b.index.length/3<14500,String(b.index.length/3))
})

test('Издали рисуются только вазоны, павильон без вывесок',async()=>{
  const far=new Batch(),near=new Batch(),plates:Address[]=[]
  for(const p of [medianThings.planterA])academicSquare(far,cell(exitPoint(p.x,p.d)))
  assert.ok(far.index.length>0)
  const world=city()
  await world.load({x:-2973,z:7050},40)
  const f=world.at(-2973,7050).find(f=>f.seed===32810)!
  const small=new Batch()
  small.level=near.level=ground(f.x,f.z)
  assert.ok(shop(small,f)&&shop(near,f,plates))
  assert.ok(small.index.length*3<near.index.length)
  assert.deepEqual(plates.map(p=>p.name.split('|')[3]).sort(),['БИЛЕТ','ЖУРНАЛЫ','КНИГИ','ПРИНТ'])
  for(const p of plates)assert.ok(p.y>2.3&&p.y<4.2)
})

test('Щиты стоят на лучах снимка от точки съёмки у дома 2/22',()=>{
  const eye={x:-3002.5,z:7018.5}
  // Направление по снимку и расстояние по видимой ширине полотна шесть метров.
  for(const [p,bearing,near,far] of [[boards[0],1.012,35,40],[boards[1],.917,110,125]] as const){
    const dx=p.x-eye.x,dz=p.z-eye.z,r=Math.hypot(dx,dz)
    assert.ok(r>near&&r<far,String(r))
    assert.ok(Math.abs(Math.atan2(dx,-dz)-bearing)<.03,String(Math.atan2(dx,-dz)))
  }
})
