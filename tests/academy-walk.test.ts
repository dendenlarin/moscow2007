import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {city,roads} from './fixture.ts'
import {distance,gridKey,project,segmentDistance2} from '../src/math.ts'
import {busLines} from '../src/world/bus-lines.ts'
import {createMetro} from '../src/world/metro.ts'
import {ground} from '../src/world/relief.ts'
import {CELL} from '../src/world/roads.ts'
import {STOP,TREE,YARD} from '../src/world/tiles.ts'
import {academyWalks} from '../src/render/academy-walk.ts'
import {academicSquare} from '../src/render/academic-square.ts'
import {Batch} from '../src/render/batch.ts'
import {terrain} from '../src/render/land.ts'
import {onPlaza} from '../src/render/plazas.ts'
import {localWalks,Residents} from '../src/render/residents.ts'
import type {Stage} from '../src/render/stage.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'

const door=createMetro().entrances.find(e=>e.id==='akademicheskaya-18820')!

test('От северного спуска к № 196 по дорожкам 2012 года, мимо оград и места выхода игрока',async()=>{
  const world=city(),at=door.outside
  await world.load(at,80)
  const i=Math.floor(door.x/CELL),j=Math.floor(door.z/CELL)
  const patch:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  const b=new Batch()
  academicSquare(b,gridKey(i,j),{decor:patch,plates:[]})
  const nearby=[...world.owned(gridKey(i,j)),...world.owned(gridKey(i,j-1))]
  for(const f of nearby){
    if(distance(f,at)>45)continue
    if(f.kind===TREE||f.kind===STOP||f.kind===YARD&&f.style>=14)terrain(b,patch,roads,world,f)
  }
  localWalks(patch.walks,at,patch.cars,patch.props,patch.plants)
  for(const l of academyWalks)assert.equal(patch.walks.filter(p=>p===l).length,1)
  const rails=nearby.filter(f=>f.kind===YARD&&f.style>=7&&f.style<=13)
  const stop=nearby.find(f=>f.kind===STOP&&f.seed===53081&&distance(f,at)<45)!
  const line=busLines(roads).find(l=>l.route==='196')!
  const bus=line.at(line.stops.find(s=>s.name.includes('северный вход'))!.s)
  // Узлы 1997570620, 1997570627, 1997570636 из правки OSM 13752325.
  const path=[project(55.6888482,37.5741834),project(55.6888890,37.5740670),project(55.6890280,37.5742107)]
  const [approach,along,wait]=academyWalks
  assert.ok(distance(approach.a,at)<1.6&&distance(approach.b,along.a)<1.5)
  assert.ok(patch.walks.some(l=>l.kind==='walk'&&distance(l.a,along.b)<2.1&&distance(l.b,stop)<5))
  assert.ok(onPlaza(wait.a.x,wait.a.z)&&distance(wait.b,door)<distance(wait.a,door))
  for(const [index,l] of academyWalks.entries()){
    const {a,b}=l,n=l.kind==='wait'?0:Math.ceil(distance(a,b)/.25)
    if(n)assert.ok(segmentDistance2(wait.a.x,wait.a.z,a.x,a.z,b.x,b.z)>1.5**2)
    for(let k=0;k<=n;k++){
      const t=n?k/n:0,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
      assert.ok(!world.blocked(x,z,.65)&&!world.onPath(x,z,.65,true)&&clearOfRoads(roads,x,z,2))
      assert.ok(distance({x,z},at)>1.3&&distance({x,z},bus)>17)
      for(const {p} of rails)for(let r=2;r<p.length;r+=2)
        assert.ok(segmentDistance2(x,z,p[r-2],p[r-1],p[r],p[r+1])>1)
      if(!n)continue
      const u=path[index],v=path[index+1]
      assert.ok(world.onPath(x,z,-.5)&&segmentDistance2(x,z,u.x,u.z,v.x,v.z)<.5**2)
      if(l===approach)assert.ok(segmentDistance2(x,z,along.a.x,along.a.z,along.b.x,along.b.z)>1)
    }
  }
})

test('У спуска двое разворачиваются, третий ждёт днём. Ночью остаётся один',()=>{
  const stage={scene:new Scene(),city:{walkers:[...academyWalks]},night:0,rain:0,lowDetail:true}
  const pool=new Residents()
  const frame=(time:number)=>{
    pool.update(stage as unknown as Stage,door.outside,time,{add(){}})
    return stage.scene.children.filter(c=>c.visible)
  }
  const seen=academyWalks.map(()=>({a:Infinity,b:Infinity}))
  for(let t=0;t<=32;t++){
    const people=frame(t)
    assert.equal(people.length,3)
    for(const [i,{position:p}] of people.entries()){
      const l=academyWalks[i]
      const level=p.y-ground(p.x,p.z)
      assert.ok(Math.abs(level)<.03&&Math.abs(level-l.y!)<.001)
      if(l.kind==='wait')assert.equal(distance(p,l.a),0)
      seen[i].a=Math.min(seen[i].a,distance(p,l.a))
      seen[i].b=Math.min(seen[i].b,distance(p,l.b))
    }
  }
  for(const s of seen.slice(0,2))assert.ok(s.a<.2&&s.b<.2)
  stage.lowDetail=false
  assert.equal(frame(33).length,3)
  stage.night=1
  assert.equal(frame(34).length,1)
  assert.equal(stage.scene.children.length,3)
})
