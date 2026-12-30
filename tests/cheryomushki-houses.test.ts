import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {area,gridKey,inside,project,segmentDistance2} from '../src/math.ts'
import {cheryomushkiHouses,cheryomushkiSite} from '../src/world/cheryomushki-houses.ts'
import {ground} from '../src/world/relief.ts'
import {southPortals,southStations} from '../src/world/metro-south.ts'
import {HOUSE,PATH,type CityData,type Feature} from '../src/world/tiles.ts'
import {Batch,LIT} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {courtyardLane} from '../src/render/yards.ts'
import type {Address} from '../src/render/plates.ts'

const world=city(),center={x:-3990,z:8810}
before(()=>world.load(center,176))
const addresses=[
  [29093451,-3970.25,8759.35,'37',5,[2,89,2,268,2,446,2,625]],
  [29093453,-3942.25,8836.6,'25 к3',5,[0,89,0,268,0,446,0,625]],
  [82587538,-4018,8811.6,'39',2,[0,58,0,178]],
  [82587539,-4011.6,8843.5,'25 к1',1,[0,120,0,410]]
] as const
function house(data:CityData,way:number,x:number,z:number){
  const f=data.at(x,z).find(o=>o.kind===HOUSE&&o.seed===(way&65535)&&Math.hypot(o.x-x,o.z-z)<.08)
  assert.ok(f?.house,String(way))
  return f
}

test('Новые Черёмушки. В игре и на плане одинаковые четыре контура и расчётные входы',async()=>{
  const map=world.forMap()
  await map.load(center,176)
  for(const data of [map,world])for(const [way,x,z,no,n,doors] of addresses){
    const f=house(data,way,x,z)
    assert.equal(cheryomushkiSite(f)?.way,way)
    assert.equal(f.house!.no,no)
    assert.equal(f.house!.levels,n)
    assert.deepEqual(f.estimatedDoors,doors)
    assert.ok(!f.entrances&&!f.house!.entranceCount&&!f.house!.entranceYear)
    assert.ok(data.blocked(x,z))
  }
  const other=world.at(-3991,8825).find(o=>o.kind===HOUSE&&o.seed===12180)
  assert.ok(other&&!cheryomushkiSite(other)&&!other.estimatedDoors)
})

test('Одного ключа недостаточно. Другая строка, корпус и новые метки защищены',()=>{
  const f=house(world,29093451,-3970.25,8759.35)
  const base={...f,estimatedDoors:undefined}
  for(const obj of [{...base,x:f.x+1},{...base,house:{...f.house!,no:'37 к1'}},
    {...base,entrances:[0,80]},{...base,p:f.p.slice(2)},{...base,seed:61005}]){
    const archive:Feature[]=[]
    archive[30]=obj
    cheryomushkiHouses([archive])
    assert.equal(cheryomushkiSite(obj),undefined)
    assert.equal(obj.estimatedDoors,undefined)
  }
  const archive:Feature[]=[]
  archive[31]=base
  cheryomushkiHouses([archive])
  assert.equal(base.estimatedDoors,undefined)
})

function sample(p:Float32Array,visit:(x:number,z:number)=>void){
  for(let i=2;i<p.length;i+=2){
    const dx=p[i]-p[i-2],dz=p[i+1]-p[i-1],n=Math.ceil(Math.hypot(dx,dz)/.2)
    for(let j=0;j<=n;j++)visit(p[i-2]+dx*j/n,p[i-1]+dz*j/n)
  }
}

test('Обход обеих лестниц, стыки плитки с рельефом и свободные дворовые проезды',()=>{
  const portals=southPortals(southStations(ground)[0]).filter(p=>(p.e.seed&65535)===20736)
  assert.equal(portals.length,2)
  for(const {top} of portals)assert.ok(world.onPath(top.x,top.z,.15))
  const lines:Feature[]=[]
  for(let i=-32;i<=-31;i++)for(let j=67;j<=69;j++)
    for(const f of world.owned(gridKey(i,j)))if(f.kind===PATH)lines.push(f)
  const lanes=lines.filter(f=>f.style===2&&[4145,4149].includes(f.seed))
  assert.equal(lanes.length,2)
  for(const f of lanes)sample(f.p,(x,z)=>{
    assert.ok(world.onPath(x,z,0,true)&&!world.blocked(x,z,2.1))
  })
  const walks=lines.filter(f=>f.style===4&&[20736,29135,61003,61005,12178,12179].includes(f.seed))
  assert.equal(walks.length,16)
  for(const f of walks){
    const p=f.p,x=p[p.length-2],z=p[p.length-1]
    assert.ok(lines.some(o=>o!==f&&o.p.some((u,k,q)=>k%2===0&&k>=2&&
      segmentDistance2(x,z,q[k-2],q[k-1],u,q[k+1])<.09**2)),String(f.seed))
    sample(p,(u,v)=>{
      assert.ok(!world.blocked(u,v,.75))
      for(const {ring} of portals){
        assert.ok(!inside(u,v,ring))
        for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2)
          assert.ok(segmentDistance2(u,v,ring[j],ring[j+1],ring[i],ring[i+1])>.95**2)
      }
    })
    const b=new Batch()
    b.level=null
    courtyardLane(b,f)
    assert.ok(b.size>0)
    for(let i=0;i<b.pos.length;i+=3)
      assert.ok(Math.abs(b.pos[i+1]-ground(b.pos[i],b.pos[i+2])+.023)<.001)
  }
})

test('Фасады, крыльца и вывески у метро. Дальний план совпадает по высоте',()=>{
  for(const [way,x,z,no,n,doors] of addresses){
    const f=house(world,way,x,z),p=f.p,near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    const lamps=near.tile.flatMap((tile,i)=>tile===LIT?[near.pos[3*i+1]]:[])
    assert.equal(lamps.length,2*doors.length,no)
    assert.ok(near.pos.every(Number.isFinite)&&far.pos.every(Number.isFinite))
    assert.ok(far.index.length<=128*3&&far.size*3<near.size)
    const heights=(b:Batch)=>b.pos.filter((_,i)=>i%3===1)
    assert.ok(Math.min(...heights(near))>45)
    assert.ok(Math.abs(Math.max(...heights(near))-Math.max(...heights(far)))<.02)
    assert.ok(plates.some(o=>o.name.endsWith('|'+no)))
    assert.ok(plates.every(o=>o.y>ground(o.x,o.z)+1.8&&o.y<ground(o.x,o.z)+8))
    if(n===2)assert.ok(plates.some(o=>o.name.replaceAll(' ','').includes('ОХОТНИК')))
    if(n===1)assert.ok(plates.some(o=>o.name.includes('КРУЖКА')))
    for(let k=0;k<doors.length;k+=2){
      const j=2*doors[k],i=(j+p.length-2)%p.length,dm=doors[k+1]
      const dx=p[j]-p[i],dz=p[j+1]-p[i+1],w=Math.hypot(dx,dz),d=Math.sign(area(p))*1.35
      const u=p[i]+(dx*dm*.1+dz*d)/w,v=p[i+1]+(dz*dm*.1-dx*d)/w
      const step=ground(u-dz/w*Math.sign(d)*.65,v+dx/w*Math.sign(d)*.65)
      assert.ok(lamps.some(y=>Math.abs(y-step-(n===5?2.39:2.32))<.002),no+' светильник от местной земли')
      const path=world.at(u,v).find(o=>o.kind===PATH&&o.style===4&&o.seed===f.seed&&
        Math.hypot(o.p[0]-u,o.p[1]-v)<.09)
      assert.ok(path)
      if(n===5)assert.ok(world.onPath(path.p[2],path.p[3],0,true))
      if(n===1&&dm===410){
        const node=project(55.67055,37.55595)
        assert.ok(Math.hypot(u-node.x,v-node.z)<.25)
      }
    }
  }
})
