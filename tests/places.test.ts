import assert from 'node:assert/strict'
import test from 'node:test'
import {Box3, Vector3} from 'three'
import {city,places,roads} from './fixture'
import {bases,founder} from '../src/world/landmarks'
import {Router} from '../src/world/route'
import {sights} from '../src/models/sights'
import {angleDiff,distance} from '../src/math'
import {wallDistance} from '../src/render/camera'
import {HOUSE,WATER} from '../src/world/tiles'
import {ground} from '../src/world/relief'

test('С площади есть маршрут обратно, все точки обзора находятся на улице',async()=>{
  const router=new Router(roads),w=city()
  for(const place of Object.values(places)) {
    if(!place.view)continue
    await w.load(place.target)
    const p=place.target
    if(w.has(p.x,p.z,WATER)){
      assert.ok(roads.raised(p.id)&&p.y>2.5,place.title+' проезд над водой')
      assert.ok(!w.has(p.x,p.z,HOUSE),place.title+' на мосту нет зданий')
    }else assert.ok(!w.blocked(p.x,p.z,.8),place.title+' перекрыта')
    const route=router.navigate(p,places.tverskaya.target)
    assert.ok(route,place.title)
    const d=distance(place.view,p)
    assert.ok(d>5 && d<800,place.title+' '+d+' м')
    assert.ok(place.view.facts&&place.view.note)
  }
})
test('Памятник находится в пределах Тверской площади, сквозь основание нельзя пройти камерой',async()=>{
  const w=city()
  await w.load(places.square.target)
  const sight=sights.find(s=>s.id==='founder')!
  const model=sight.build()
  assert.ok(Math.abs(new Box3().setFromObject(model).max.y-founder.height)<.04)
  assert.ok(model.children.length===1)
  const view=places.square.view!
  assert.ok(distance(view,sight)<.001)
  assert.ok(bases.filter(p=>distance(p,view)<12).length===5)
  for(const p of bases.filter(p=>distance(p,view)<12)){
    assert.ok(w.blocked(p.x,p.z))
    const r=roads.nearest(p,65)
    assert.ok(r&&r.distance>roads.width[r.id]/2+2)
  }
  const p={x:view.x-8,z:view.z}
  const wall=wallDistance(w,p,ground(p.x,p.z)+1.4,-1,0,15)
  assert.ok(wall>3&&wall<6, String(wall))
})
test('Верхняя и нижняя границы геометрии ориентиров конечны',()=>{
  for(const s of sights){
    const box=new Box3().setFromObject(s.build())
    assert.ok(box.getSize(new Vector3()).y<600,s.name)
    assert.ok(box.min.y<1,s.name)
  }
})

test('Передача геометрии ориентиров сохраняет атрибуты, границы и индексы без копирования',async()=>{
  const {serializeGeometry,deserializeGeometry,buffers}=await import('../src/models/mesh-data')
  const {Mesh}=await import('three')
  for(const s of sights){
    const group=s.build()
    assert.equal(group.children.length,1,s.id)
    const mesh=group.children[0]
    assert.ok(mesh instanceof Mesh,s.id)
    const src=mesh.geometry,data=serializeGeometry(src)
    const index=src.index!.count
    const values=Object.entries(src.attributes).map(([name,a])=>[name,a.count,a.normalized,a.array[5]])
    const out=deserializeGeometry(structuredClone(data,{transfer:buffers(data)}))
    assert.equal(src.getAttribute('position').array.byteLength,0,s.id)
    assert.equal(out.getIndex()!.count,index,s.id)
    assert.ok(out.boundingSphere!.equals(src.boundingSphere!),s.id)
    assert.ok(out.boundingBox!.equals(src.boundingBox!),s.id)
    assert.deepEqual(Object.entries(out.attributes).map(([name,a])=>[name,a.count,a.normalized,a.array[5]]),values,s.id)
  }
})

test('Уличный старт не стоит на перекрёстке поперёк следующей улицы',()=>{
  const wrong:string[]=[]
  for(const place of Object.values(places)){
    const p=place.target
    // У дворов и памятников точка у конца проезда выбрана намеренно.
    if(place.view||p.court!==undefined||!roads.name(p.id))continue
    if((1-p.t)*roads.len[p.id]>12)continue
    const end=roads.b[p.id]
    let turn=Math.PI
    for(let k=roads.offsets[end];k<roads.offsets[end+1];k++){
      const i=roads.edges[k]
      if(i!==p.id&&roads.canGo(i,end))turn=Math.min(turn,Math.abs(angleDiff(p.heading,roads.heading(i,roads.b[i]===end))))
    }
    if(turn>Math.PI/4)wrong.push(place.key)
  }
  assert.deepEqual(wrong,[])
})
