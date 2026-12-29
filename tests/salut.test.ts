import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,Raycaster,Vector3} from 'three'
import {city,roads} from './fixture'
import {segmentDistance2} from '../src/math'
import {CURRENT,inFeature} from '../src/world/houses'
import {HOUSE} from '../src/world/tiles'
import {ground} from '../src/world/relief'
import {Batch,BRICK_WINDOWS,CURTAIN,PANE,SLABS} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import type {Address} from '../src/render/plates'

function distanceToWall(p:Float32Array,x:number,z:number){
  let d=Infinity
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)
    d=Math.min(d,segmentDistance2(x,z,p[j],p[j+1],p[i],p[i+1]))
  return Math.sqrt(d)
}

test('Кедрова, 14 к3. Один портал на входе OSM, оба крыла прилегают к дому',async()=>{
  const world=city(),entry={x:-3061.587,z:7484.991}
  await world.load(entry,250)
  const f=world.at(entry.x,entry.z).find(o=>o.kind===HOUSE&&o.seed===(375707907&65535))
  assert.ok(f?.house&&(f.house.flags&CURRENT))
  assert.equal(f.house.no,'14 к3')
  for(const near of [false,true]){
    const b=new Batch(),plates:Address[]=[]
    if(near)building(b,f,roads,plates,world)
    else farBuilding(b,f,world)
    assert.equal(b.level,null)
    assert.ok(b.pos.every(Number.isFinite))
    for(let k=0;k<b.size;k++){
      if(b.tile[k]===SLABS)continue
      const x=b.pos[3*k],z=b.pos[3*k+2]
      assert.ok(distanceToWall(f.p,x,z)<1.7,`Деталь вне фасада в ${x}, ${z}`)
    }
    const mesh=new Mesh(b.geometry())
    const u=Math.cos(.5372),v=Math.sin(.5372)
    const visible=(side:number,h:number)=>{
      const origin=new Vector3(entry.x+u*side-5*v,ground(entry.x,entry.z)+h,entry.z+v*side+5*u)
      const hit=new Raycaster(origin,new Vector3(v,0,-u).normalize()).intersectObject(mesh)[0]
      assert.ok(hit?.face)
      return b.tile[hit.face.a]
    }
    for(const s of [-1,1]){
      assert.equal(visible(s*.4,1.4),PANE,'Створка закрыта типовой дверью')
      assert.equal(visible(s*2,9),BRICK_WINDOWS,'Облицовка провалилась за кирпич')
    }
    if(!near)continue
    const signs=plates.filter(a=>a.name.includes('|Салют|'))
    assert.equal(signs.length,1)
    const a=signs[0]
    assert.ok(Math.abs((a.x-entry.x)*u+(a.z-entry.z)*v)<.02)
    assert.ok(a.ux*u+a.uz*v>.999)
    assert.ok(inFeature(f,a.x+a.uz,a.z-a.ux)&&!inFeature(f,a.x,a.z))
    const eye=new Vector3(-3068.11,ground(-3068.11,7495.94)+1.6,7495.94)
    for(const sign of plates.filter(p=>p.name.startsWith('@'))){
      const target=new Vector3(sign.x,sign.y+sign.h!/2,sign.z)
      const d=eye.distanceTo(target)
      const hit=new Raycaster(eye,target.sub(eye).normalize()).intersectObject(mesh)[0]
      assert.ok(hit&&hit.distance>d&&hit.distance<d+.05,sign.name)
    }
  }
})

test('Напротив «Салюта» лестничные окна примыкают к стенам своих секций школы',async()=>{
  const world=city()
  await world.load({x:-3080,z:7518},300)
  const school=world.at(-3080,7518).find(f=>f.kind===HOUSE&&f.seed===44124)
  assert.ok(school?.volumes&&inFeature(school,-3080,7518))
  const b=new Batch(),base=ground(school.x,school.z)
  building(b,school,roads,[],world)
  assert.ok(b.tile.includes(CURTAIN))
  for(let k=0;k<b.size;k++){
    if(b.tile[k]!==CURTAIN)continue
    const x=b.pos[3*k],y=b.pos[3*k+1]-base,z=b.pos[3*k+2]
    assert.ok(school.volumes.some(v=>y>=v.bottom&&y<=v.top&&distanceToWall(v.p,x,z)<.35),
      `Нет стены за лестничным окном в ${x}, ${y}, ${z}`)
  }
})
