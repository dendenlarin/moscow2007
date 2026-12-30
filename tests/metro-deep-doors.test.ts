import assert from 'node:assert/strict'
import test from 'node:test'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {city,model,roads} from './fixture.ts'
import {dir,distance,gridKey,mix,type Vec} from '../src/math.ts'
import {MetroWalk} from '../src/game/metro-walk.ts'
import {collideBox} from '../src/game/physics.ts'
import {pavement,stairsRun} from '../src/metro/layout.ts'
import {lobby} from '../src/metro/lobby.ts'
import {Model} from '../src/metro/model.ts'
import {byStairs,deepSurface,entrances} from '../src/metro/street.ts'
import {PROP_SIZE} from '../src/models/street.ts'
import {Batch} from '../src/render/batch.ts'
import {metroGeometry} from '../src/render/metro.ts'
import {petroBuilding} from '../src/render/petro.ts'
import {terminus} from '../src/render/petro-square.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {drape,type Point} from '../src/render/surface.ts'
import {createMetro} from '../src/world/metro.ts'
import {registerDeepMouths} from '../src/world/metro-deep-doors.ts'
import type {MetroDoor} from '../src/world/metro-doors.ts'
import {CELL} from '../src/world/roads.ts'
import {gates} from '../src/metro/gates.ts'
import {HOUSE} from '../src/world/tiles.ts'

const metro=createMetro(),paths=new MetroWalk(metro)
const stations=metro.stations.filter(s=>s.plan)
const doors=paths.doors.filter(d=>stations.some(s=>s.id===d.entry.station))
const cell=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const at=(d:MetroDoor,t:number,q=0)=>({x:d.x+t*d.ux+q*d.uz,z:d.z+t*d.uz-q*d.ux})
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
registerDeepMouths(model,stations)

test('Вдоль всех уличных лестниц М9 декор отступает и за границей ячейки',()=>{
  let across=0
  for(const g of gates){
    const u=Math.cos(g.yaw),v=Math.sin(g.yaw)
    for(const t of [-3.55,0,g.station===1?1.45:stairsRun+.95])for(const w of [-3.1,3.1]){
      const x=g.x+t*v+w*u,z=g.z+t*u-w*v
      if(cell({x,z})!==cell(g))across++
      assert.ok(byStairs(x,z),g.label)
    }
    const x=g.x+(stairsRun+2)*v,z=g.z+(stairsRun+2)*u
    // У парных спусков здесь может начинаться встречная лестница.
    if(gates.every(other=>other===g||Math.hypot(x-other.x,z-other.z)>11))assert.ok(!byStairs(x,z))
  }
  assert.ok(across>0)
})

test('М9, 22 подхода от тротуара до ровного пола и обратно у обоих поручней',async()=>{
  const world=city(),scene:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  for(const key of new Set(doors.map(cell)))entrances(new Batch(),key,scene)
  assert.equal(doors.length,22)
  assert.equal(scene.obstacles.length,18)
  // Киоск и цветы у торговых рядов раньше перекрывали весь стартовый створ.
  terminus(new Batch(),cell({x:-2780,z:-9644}),{decor:scene,plates:[]})
  for(const p of scene.props)if(['kiosk','flowers','stop','garage','phone'].includes(p.kind))
    scene.obstacles.push({...p,w:PROP_SIZE[p.kind].width,d:PROP_SIZE[p.kind].depth})
  const blocked=(x:number,z:number,r:number)=>world.blocked(x,z,r)||!clearOfRoads(roads,x,z,r)||
    scene.obstacles.some(b=>collideBox({push(){}},x,z,r,b))
  for(const d of doors){
    const e=d.entry,s=stations.find(s=>s.id===e.station)!,l=s.plan!
    await world.load(d,25)
    const start=paths.start(e),axis=dir(start.heading),end=s.id==='petro'?1.5:stairsRun+1
    close(axis.x,d.ux);close(axis.z,d.uz)
    const length=distance(start,d)
    close(distance(start,at(d,-length)),0)
    assert.ok(length> -d.street&&d.hall-d.street<1,e.id)
    for(const q of [-d.half,0,d.half]){
      const label=e.id+' '+q,n=Math.ceil((end+length)/.18)
      let last=at(d,-length,q),y=model.ground(last.x,last.z)+pavement,inside=false,crossings=0
      assert.ok(!blocked(last.x,last.z,.31),label)
      for(const down of [true,false]){
        for(let i=1;i<=n;i++){
          const t=mix(-length,end,down?i/n:1-i/n),p=at(d,t,q)
          const hit=paths.step(last,y,p,inside,blocked)
          assert.notEqual(hit,false,label)
          if(hit&&!!hit.floor!==inside){inside=!!hit.floor;crossings++}
          const floor=hit?hit.floor:inside?metro.floor(p.x,p.z,y):undefined
          if(inside)assert.equal(floor?.station,e.station,label)
          else assert.ok(!blocked(p.x,p.z,.31),label)
          const next=floor?.y??model.ground(p.x,p.z)+pavement
          assert.ok(Math.abs(next-y)<.14,label)
          if(t>=d.hall){
            const u=Math.min(1,(t-d.hall)/(stairsRun-d.hall))
            close(next,mix(d.y,s.y+l.concourse,u))
          }
          y=next;last=p
        }
        assert.equal(inside,down,label)
        if(down)close(y,s.y+l.concourse)
      }
      assert.equal(crossings,2,label)
    }
  }
})

test('Уличные отверстия, ступени обеих копий и свободный витраж Петровско-Разумовской',async()=>{
  const world=city(),street=new Batch(),material=new MeshBasicMaterial({side:DoubleSide})
  for(const key of new Set(doors.map(cell)))entrances(street,key)
  const petro=stations.find(s=>s.id==='petro')!
  const p=petro.entrances[0]
  await world.load(p,40)
  const house=world.at(p.x,p.z).find(f=>f.kind===HOUSE&&f.seed===18256&&Math.hypot(f.x+2781.25,f.z+9629.3)<.1)!
  street.level=model.ground(house.x,house.z)
  assert.ok(petroBuilding(street,house,[]))
  const near=new Mesh(metroGeometry(street),material)
  const m=new Model({put(){}},true)
  lobby(m,petro.plan!)
  const hall=m.group()
  hall.position.set(petro.x,petro.y,petro.z)
  hall.rotation.y=Math.atan2(petro.tx,petro.tz)
  hall.updateMatrixWorld(true)
  for(const s of stations){
    const b=new Batch()
    deepSurface(b,s)
    const far=new Mesh(metroGeometry(b),material)
    far.position.set(s.x,0,s.z)
    far.rotation.y=Math.atan2(s.tx,s.tz)
    far.updateMatrixWorld(true)
    for(const d of doors.filter(d=>d.entry.station===s.id)){
      for(const q of [-d.half-.31,0,d.half+.31]){
        const a=at(d,-1.85,q)
        const eye=new Raycaster(new Vector3(a.x,d.y+1.5,a.z),new Vector3(d.ux,0,d.uz),0,3.3)
        assert.equal(eye.intersectObjects(s===petro?[near,hall]:[near]).length,0,d.entry.id)
      }
      if(s===petro)continue
      for(const t of [.4,4.55,stairsRun-.15]){
        const {x,z}=at(d,t),y=metro.floor(x,z)!.y
        const square:Point[]=[[-.03,-.03],[.03,-.03],[.03,.03],[-.03,.03]].map(([u,v])=>[x+u,.024,z+v,0,0])
        const cut=new Batch()
        cut.level=null
        drape(cut,square,0xffffff,0)
        assert.equal(cut.index.length,0,d.entry.id)
        const ray=new Raycaster(new Vector3(x,y+1.8,z),new Vector3(0,-1,0),0,2.1)
        for(const mesh of [near,far]){
          const hit=ray.intersectObject(mesh)[0]
          assert.ok(hit&&Math.abs(hit.point.y-y)<.09,d.entry.id)
        }
      }
    }
    far.geometry.dispose()
  }
  near.geometry.dispose();material.dispose()
})
