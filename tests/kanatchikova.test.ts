import assert from 'node:assert/strict'
import test from 'node:test'
import {gridKey} from '../src/math'
import {Batch} from '../src/render/batch'
import {atHospital,gate,hospital,hospitalPlan,hospitalYard} from '../src/render/kanatchikova'
import type {Decor} from '../src/render/streets'
import {ground} from '../src/world/relief'
import {CELL} from '../src/world/roads'
import {HOUSE,type Feature} from '../src/world/tiles'
import {city,places,roads} from './fixture'

const centre={x:-930,z:5780}
async function site(){
  const w=city(),houses=new Set<Feature>()
  await w.load(centre,300)
  for(let x=-1060;x<-820;x+=5)for(let z=5640;z<5940;z+=5)
    for(const f of w.at(x,z))if(f.kind===HOUSE&&hospitalPlan(f))houses.add(f)
  return {w,houses:[...houses]}
}
test('Корпуса больницы собраны по контурам карты',async()=>{
  const {houses}=await site()
  assert.deepEqual(houses.map(f=>f.seed).sort((a,b)=>a-b),[31789,48131,48132,48137,57108,57109])
  for(const f of houses){
    const near=new Batch(),far=new Batch(),base=ground(f.x,f.z)
    near.level=far.level=base
    assert.ok(hospital(near,f,[])&&hospital(far,f))
    assert.ok(!hospital(new Batch(),{...f,house:{...f.house!,no:'3'}}))
    for(const b of [near,far]){
      assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
      let top=-Infinity
      for(let i=0;i<b.pos.length;i+=3){
        top=Math.max(top,b.pos[i+1]-base)
        assert.ok(b.pos[i]>f.minX-3&&b.pos[i]<f.maxX+3&&b.pos[i+2]>f.minZ-3&&b.pos[i+2]<f.maxZ+3)
      }
      assert.ok(top>5&&top<26,f.seed+' '+top)
    }
    assert.ok(far.size<near.size*.5,f.seed+' '+far.size+' '+near.size)
    // Стена с карнизом есть у каждого угла контура, а не только внутри него.
    for(let i=0;i<f.p.length;i+=2){
      let gap=Infinity
      for(let k=0;k<near.pos.length;k+=3)gap=Math.min(gap,Math.hypot(near.pos[k]-f.p[i],near.pos[k+2]-f.p[i+1]))
      assert.ok(gap<1.5,f.seed+' угол '+i/2+' '+gap)
    }
  }
})
test('Главный вход обращён к свободному двору',async()=>{
  const {w}=await site()
  const inner=atHospital(3.8,22),outer=atHospital(3.8,24)
  assert.ok(w.blocked(inner.x,inner.z,.1)&&!w.blocked(outer.x,outer.z,.1))
  const all:Decor={props:[],cars:[],walks:[],plants:[],obstacles:[]},keys=new Set<number>()
  for(let x=-1060;x<-780;x+=32)for(let z=5600;z<5900;z+=32)keys.add(gridKey(Math.floor(x/CELL),Math.floor(z/CELL)))
  for(const key of keys)hospitalYard(new Batch(),key,{decor:all,roads})
  // Семь вазонов, две чаши, таксофон и два устоя арки.
  assert.equal(all.obstacles.length,12)
  assert.equal(all.walks.length,2)
  // На снимках 2006–2007 годов сосна и две ели, других деревьев не добавлять.
  assert.deepEqual(all.plants.map(p=>p.type).sort(),[4,4,7])
  const piers=all.obstacles.filter(o=>o.d===gate.depth)
  assert.equal(piers.length,2)
  for(const p of [...all.obstacles.filter(o=>!piers.includes(o)),...all.plants])assert.ok(!w.blocked(p.x,p.z,.3),p.x+' '+p.z)
  // Через арку с иконой можно пройти насквозь.
  for(let d=gate.d-gate.depth-2;d<=gate.d+2;d+=.5){
    const p=atHospital(gate.x,d)
    assert.ok(!w.blocked(p.x,p.z,.4),'дорожка под аркой '+d)
    assert.ok(all.plants.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>2))
  }
  // По подъезду можно доехать от дороги до площадки.
  for(let t=0;t<=1;t+=.05){
    const p=atHospital(-49.4+27.4*t,52.1-9.1*t)
    assert.ok(!w.blocked(p.x,p.z,1.2))
    assert.ok([...all.plants,...all.obstacles].every(q=>Math.hypot(q.x-p.x,q.z-p.z)>3.4))
  }
  const start=places.kanatchikova.target,door=atHospital(3.8,23)
  assert.ok(Math.hypot(start.x-door.x,start.z-door.z)<90)
})
