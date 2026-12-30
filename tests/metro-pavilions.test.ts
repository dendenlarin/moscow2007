import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,model,roads} from './fixture.ts'
import {distance} from '../src/math.ts'
import {createMetro,streetEntrance} from '../src/world/metro.ts'
import {pavilionAt,pavilionPlan} from '../src/world/metro-pavilions.ts'
import {decodeFeature,HOUSE} from '../src/world/tiles.ts'
import {Batch,CURTAIN,LIT,POSTER,SLABS} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {terrain} from '../src/render/land.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'

const sites=[
  ['shabolovskaya',338,301,34641,34508,-737.22287,3478.94688,2.622],
  ['oktyabrskaya',399,303,16678,2511,-461.36962,2085.10846,1.086]
] as const
const metro=createMetro(),archive=json('map/archive/-1_1.bin'),infill=json('map/infill/-1_1.bin')
const decor=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const close=(a:number,b:number,eps=.002)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)

for(const [id,index,node,seed,key,x,z,gap] of sites){
  test(id+' · порог перед сплошной стеной, без второй стойки М',async()=>{
    const world=city(),e=metro.entrances.find(e=>e.station===id)!
    await world.load(e.outside,30)
    const house=world.at(x,z).find(f=>f.kind===HOUSE&&f.seed===seed)!
    const pin=decodeFeature(archive[node],-2048,2048)
    assert.equal(pin.seed,key)
    assert.deepEqual(house.p,decodeFeature(infill[index],-2048,2048).p)
    const p=pavilionPlan(house)!
    assert.equal(p.entry.id,e.id)
    assert.equal(metro.entrance(x,z),e)
    close(distance(e.outside,{x,z}),0)
    close(distance(e.outside,e.inside),0)
    close(p.gap,gap)
    const nx=Math.sin(p.turn),nz=Math.cos(p.turn)
    close(p.x+nx*gap,x)
    close(p.z+nz*gap,z)
    const dx=Math.sin(e.inside.heading),dz=-Math.cos(e.inside.heading)
    const travel=(.073-p.gap)/(dx*nx+dz*nz)
    assert.ok(travel>0&&Math.abs(travel*(dx*nz-dz*nx))<2.38)
    assert.ok(world.blocked(p.x-.5*nx,p.z-.5*nz))
    for(let d=.34;d<gap+1;d+=.19)assert.ok(!world.blocked(p.x+d*nx,p.z+d*nz,.31))
    if(id==='oktyabrskaya')assert.ok(world.blocked(pin.x,pin.z))
    assert.ok(pavilionAt(world,e))
    assert.ok(!pavilionAt(city(),e))
    assert.equal(pavilionPlan({...house,x:house.x+1}),undefined)
    assert.equal(pavilionPlan({...house,seed:seed+1}),undefined)
    assert.equal(pavilionPlan({...house,p:house.p.slice(2)}),undefined)
    const moved=house.p.slice()
    moved[id==='shabolovskaya'?8:0]+=.5
    assert.equal(pavilionPlan({...house,p:moved}),undefined)
    if(id==='shabolovskaya')
      assert.equal(pavilionPlan({...house,house:{...house.house!,no:'30Б'}}),undefined)
    const scene=decor(),fallback=decor()
    terrain(new Batch(),scene,roads,world,pin)
    terrain(new Batch(),fallback,roads,city(),pin)
    assert.equal(scene.props.length,0)
    assert.deepEqual(fallback.props.map(o=>o.kind),['metro'])
  })

  test(id+' · створки, надписи, рельеф и буква на двух дальностях',async()=>{
    const world=city()
    await world.load({x,z},30)
    const house=world.at(x,z).find(f=>f.kind===HOUSE&&f.seed===seed)!
    const original=house.p.slice(),height=house.height,p=pavilionPlan(house)!
    const near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,house,roads,plates,world)
    farBuilding(far,house,world)
    assert.deepEqual(house.p,original)
    assert.equal(house.height,height)
    const nx=Math.sin(p.turn),nz=Math.cos(p.turn),base=model.ground(p.x,p.z)
    const label=(s:string)=>plates.find(q=>q.name.split('|')[3]?.replaceAll(' ','')===s)
    const entrance=label('ВХОДВМЕТРО')!
    assert.ok(entrance&&label(p.entry.name.toUpperCase())&&label('СТАНЦИЯ'))
    assert.ok(plates.length<=(id==='oktyabrskaya'?7:5))
    close(entrance.y,base+.045+2.365)
    close(entrance.ux,nz)
    close(entrance.uz,-nx)
    close(entrance.x,p.x+.108*nx)
    close(entrance.z,p.z+.108*nz)
    for(const b of [near,far]){
      assert.equal(b.level,null)
      assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
      assert.ok(b.tile.includes(CURTAIN)&&b.tile.includes(SLABS))
      assert.ok(b.tile.includes(POSTER))
      let red=0,slabs=0
      for(let i=0;i<b.size;i++){
        const px=b.pos[3*i],py=b.pos[3*i+1],pz=b.pos[3*i+2]
        if(b.tile[i]===SLABS){
          close(py,model.ground(px,pz)-.018)
          slabs++
        }else if(py<base+2.25){
          const outward=(px-p.x)*nx+(pz-p.z)*nz
          assert.ok(outward<.31,'Низ фасада выступил за пределы коллизии')
        }
        if(b.tile[i]===LIT&&b.color[3*i]>b.color[3*i+1]*4){
          assert.ok(Math.hypot(px-x,pz-z)<1&&py>base+5)
          red++
        }
      }
      assert.equal(red,16)
      assert.ok(slabs>0)
    }
    assert.ok(near.index.length/3<1650&&far.index.length/3<540)
    assert.ok(far.size<near.size)
  })
}

test('Отдельный вестибюль Кольцевой остаётся у своего узла',()=>{
  const f=decodeFeature(archive[302],-2048,2048)
  assert.equal(f.seed,15795)
  assert.equal(streetEntrance(f.x,f.z,f.seed),undefined)
})
