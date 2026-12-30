import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads} from './fixture.ts'
import {gridKey,segmentDistance2} from '../src/math.ts'
import {shapes} from '../src/models/cars/spec.ts'
import {PROP_SIZE} from '../src/models/street.ts'
import {profQuarterHome,profQuarterWalks} from '../src/world/prof-quarter.ts'
import {ground} from '../src/world/relief.ts'
import {HOUSE,PATH,laneWidth,type CityData,type Feature} from '../src/world/tiles.ts'
import {Batch,BRICK_WINDOWS,FELT,LIT,PARAPET,WINDOWS} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {roadSegment,type Decor} from '../src/render/streets.ts'
import {courtyardLane,garden} from '../src/render/yards.ts'

const homes=[
  [24,29093439,'36 к1',-3834.15,8217.55,[129,256,470,616]],
  [23,29093438,'38 к1',-3861.15,8266.55,[85,217,420,588]],
  [22,29093437,'40 к1',-3900.15,8316.75,[161,313,487,644]]
] as const
const world=city(),map=world.forMap(),paths:Feature[]=[]
before(async()=>{
  for(const w of [world,map])await w.load({x:-3861,z:8267},165)
  for(let i=-31;i<=-30;i++)for(let j=63;j<=65;j++)
    for(const f of world.owned(gridKey(i,j)))if(f.kind===PATH)paths.push(f)
})
function house(w:CityData,x:number,z:number){
  const found=w.at(x,z).filter(f=>f.kind===HOUSE&&Math.hypot(f.x-x,f.z-z)<.06)
  assert.equal(found.length,1)
  return found[0]
}

test('Профсоюзная 36–40. Все двенадцать исходных входов на плане и в игре',()=>{
  const archive=json('map/archive/-2_4.bin')
  for(const [index,way,no,x,z,doors] of homes){
    assert.equal(archive[index][3],way&65535)
    for(const w of [world,map]){
      const f=house(w,x,z)
      assert.equal(profQuarterHome(f)?.way,way)
      assert.equal(f.house!.no,no)
      assert.equal(f.house!.entranceYear,2026)
      assert.deepEqual(f.entrances,doors.flatMap(dm=>[2,dm]))
      assert.equal(f.estimatedDoors,undefined)
      assert.ok(w.blocked(x,z))
    }
  }
})

test('У другого корпуса, сменившейся стены, входа или проезда нет старой привязки',()=>{
  const archive:Feature[]=[],grounds:Feature[]=[]
  for(const [i,,,x,z] of homes)archive[i]=house(world,x,z)
  const f=archive[24],p=f.p.slice()
  p[7]+=.3
  for(const changed of [{...f,x:f.x+1},{...f,p},{...f,seed:f.seed-1},
    {...f,house:{...f.house!,no:'36 к2'}},{...f,entrances:undefined},
    {...f,entrances:[2,130,...f.entrances!.slice(2)]}]){
    assert.equal(profQuarterHome(changed),undefined)
  }
  grounds[95]=paths.find(o=>o.style===2&&o.seed===38475)!
  const layers=[archive,[],[],grounds]
  assert.equal(profQuarterWalks(layers).length,15)
  assert.equal(grounds.length,96)
  grounds[95]={...grounds[95],height:6}
  assert.deepEqual(profQuarterWalks(layers),[])
})

function entry(f:Feature,dm:number,d:number){
  const p=f.p,dx=p[4]-p[2],dz=p[5]-p[3],w=Math.hypot(dx,dz)
  return [p[2]+(dx*dm*.1+dz*d)/w,p[3]+(dz*dm*.1-dx*d)/w] as const
}
function onLine(f:Feature,x:number,z:number){
  for(let i=2;i<f.p.length;i+=2)
    if(segmentDistance2(x,z,f.p[i-2],f.p[i-1],f.p[i],f.p[i+1])<.11**2)return true
  return false
}

test('Оси крылец совпадают со светильниками и дорожками. Вдали сохранены три разных крыши',()=>{
  const roof=(b:Batch)=>b.tile.flatMap((t,i)=>t===FELT?b.pos.slice(3*i,3*i+3):[])
  const peak=(b:Batch)=>Math.max(...b.pos.filter((_,k)=>k%3===1))
  const lane=paths.find(f=>f.style===2&&f.seed===38475)!
  for(const [,way,no,x,z,doors] of homes){
    const f=house(world,x,z),near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    assert.ok(near.pos.every(Number.isFinite)&&far.pos.every(Number.isFinite))
    assert.ok(near.index.length/3<1800&&far.index.length/3<=128)
    assert.ok(near.tile.includes(no==='40 к1'?BRICK_WINDOWS:WINDOWS)&&near.tile.includes(PARAPET))
    assert.equal(plates.length,2)
    assert.ok(plates.every(p=>p.name==='Профсоюзная|'+no&&p.y>ground(p.x,p.z)+2.6))
    assert.ok(!far.tile.includes(LIT)&&!far.tile.includes(PARAPET))
    assert.deepEqual(roof(near),roof(far))
    assert.equal(roof(far).length/3,no==='38 к1'?4:no==='36 к1'?8:14)
    assert.ok(far.tile.every((t,i)=>t!==FELT||far.normal[3*i+1]>.95))
    assert.ok(Math.abs(peak(near)-peak(far))<.001)
    assert.equal(near.level,null)
    assert.equal(far.level,null)
    const lights=near.tile.flatMap((t,i)=>t===LIT?[3*i]:[])
    assert.equal(lights.length,16)
    const own=paths.filter(o=>o.style===4&&o.seed===(way&65535))
    const link=no==='38 к1'?lane:own.find(o=>o.p.length===8)!
    assert.ok(onLine(lane,link.p[0],link.p[1])&&onLine(lane,link.p.at(-2)!,link.p.at(-1)!))
    for(const dm of doors){
      const [u,v]=entry(f,dm,.165),y=ground(...entry(f,dm,.7))+2.39
      assert.ok(lights.some((i,k)=>k%4===0&&Math.hypot(
        (near.pos[i]+near.pos[i+3])/2-u,near.pos[i+1]-y,(near.pos[i+2]+near.pos[i+5])/2-v)<.002))
      const [a,b]=entry(f,dm,1.65)
      const spur=own.find(o=>o.p.length===4&&Math.hypot(o.p[0]-a,o.p[1]-b)<.08)
      assert.ok(spur&&onLine(link,spur.p[2],spur.p[3]))
    }
  }
})

test('Между тротуаром, палисадниками и столом свободны проходы и вся ширина проездов',()=>{
  const d:Decor={plants:[],props:[],cars:[],obstacles:[],walks:[]}
  const yard=new Batch()
  for(const [,,,x,z] of homes)garden(yard,d,roads,world,house(world,x,z))
  assert.equal(d.obstacles.filter(o=>o.d<.1).length,6)
  assert.equal(d.obstacles.filter(o=>o.w===2.74).length,1)
  assert.ok(d.plants.some(p=>p.type===8)&&d.plants.some(p=>p.type===1))
  assert.ok(yard.pos.every(Number.isFinite))
  for(const id of [267945,267946,267947])roadSegment(yard,d,roads,world,id)
  const objects=[...d.obstacles,
    ...d.props.map(o=>({...o,w:PROP_SIZE[o.kind].width,d:PROP_SIZE[o.kind].depth})),
    ...d.cars.map(o=>{
      const {body,mirror,length}=shapes[o.kind]
      return {...o,w:body+2*mirror,d:length}
    })]
  const walks=paths.filter(o=>o.style===4&&[60989,60990,60991,38475].includes(o.seed))
  const lanes=paths.filter(o=>o.style===2&&[38473,38475,52370].includes(o.seed))
  assert.equal(walks.length,15)
  assert.equal(lanes.length,3)
  const street=walks.find(o=>o.seed===38475)!,p=roads.point(267946,.805,11.6)
  assert.ok(onLine(street,p.x,p.z)&&onLine(lanes.find(o=>o.seed===38475)!,street.p[0],street.p[1]))
  for(const f of [...walks,...lanes]){
    const radius=f.style===2?laneWidth(f)/2:.94,b=new Batch()
    b.level=null
    courtyardLane(b,f)
    assert.ok(b.size>0)
    if(f.style===4)for(let k=0;k<b.pos.length;k+=3)
      assert.ok(Math.abs(b.pos[k+1]-ground(b.pos[k],b.pos[k+2])+.023)<.001)
    for(let i=2;i<f.p.length;i+=2){
      const [x,z,u,v]=f.p.slice(i-2,i+2),n=Math.ceil(Math.hypot(u-x,v-z)/.25)
      for(let j=0;j<=n;j++){
        const a=x+(u-x)*j/n,c=z+(v-z)*j/n
        for(const w of [world,map])assert.ok(w.onPath(a,c,0,f.style===2)&&!w.blocked(a,c,radius))
        for(const t of d.plants)assert.ok(Math.hypot(a-t.x,c-t.z)>radius+t.r)
        for(const o of objects){
          const dx=a-o.x,dz=c-o.z,cs=Math.cos(o.heading),sn=Math.sin(o.heading)
          assert.ok(Math.hypot(Math.max(0,Math.abs(dx*cs+dz*sn)-o.w/2),
            Math.max(0,Math.abs(dz*cs-dx*sn)-o.d/2))>radius+.15)
        }
      }
    }
  }
})
