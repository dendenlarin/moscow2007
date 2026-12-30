import assert from 'node:assert/strict'
import {before,test} from 'node:test'
import {city,json,roads} from './fixture.ts'
import {inside,segmentDistance2} from '../src/math.ts'
import {ground} from '../src/world/relief.ts'
import {decodeFeature,HOUSE,laneWidth,PATH,PITCH,type CityData} from '../src/world/tiles.ts'
import {Batch,LIT,LOGGIA,METAL,PARAPET,SLABS} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {leninskyGarden,leninskyPlay,leninskyQuarter} from '../src/render/leninsky-quarter.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'
import {garden,playground} from '../src/render/yards.ts'

const world=city(),map=world.forMap()
const homes=[
  ['14 к1','housing',57,32565699,-2296.55,5038.15,[86,256,426],14798],
  ['16','archive',171,32565702,-2340.95,5086.7,[104,274,444],5223],
  ['18','housing',52,32565703,-2385.7,5126.8,[86,256,427],38917],
  ['20','archive',173,32565705,-2431.2,5175.5,[143,286,436],30873]
] as const
before(async()=>{
  for(const w of [world,map])await w.load({x:-2364,z:5102},190)
})
const decor=():Decor=>({obstacles:[],plants:[],props:[],cars:[],walks:[]})
function house(w:CityData,x:number,z:number){
  const found=w.at(x,z).filter(f=>f.kind===HOUSE&&Math.hypot(f.x-x,f.z-z)<.1)
  assert.equal(found.length,1)
  return found[0]
}

test('Вавилова, 14 к1 – 20. Привязка на карте и в мире, отказ при изменении контура или входов',()=>{
  const rows={archive:json('map/archive/-2_2.bin'),housing:json('map/housing/-2_2.bin')[0]}
  for(const [no,layer,index,way,x,z,offsets] of homes){
    const raw=decodeFeature(rows[layer][index],-4096,4096)
    assert.equal(raw.seed,way&65535)
    for(const w of [world,map]){
      const f=house(w,x,z),h=f.house
      assert.ok(h)
      assert.equal(h.street,'улица Вавилова')
      assert.equal(h.no,no)
      assert.equal(f.seed,raw.seed)
      assert.deepEqual(f.p,raw.p)
      assert.deepEqual(f.entrances,offsets.flatMap(d=>[3,d]))
      assert.ok(leninskyGarden(f))
      const p=f.p.slice(),entrances=f.entrances!.slice()
      p[6]+=.2
      entrances[3]++
      const b=new Batch()
      for(const other of [{...f,p},{...f,entrances},{...f,x:x+2},{...f,seed:f.seed+1},
        {...f,house:{...h,no:'12'}},{...f,house:{...h,roof:1}},{...f,entrances:undefined,estimatedDoors:f.entrances}]){
        assert.equal(leninskyGarden(other),undefined)
        assert.equal(leninskyQuarter(b,other),false)
      }
      assert.equal(b.size,0)
    }
  }
  assert.equal(leninskyGarden(house(world,-2250.9,4992.65)),undefined)
})

// Перехватываем начало и конец полос до разбиения по сетке рельефа.
class Court extends Batch{
  walks:number[][]=[]
  override strip(...args:Parameters<Batch['strip']>){
    const [x,z,u,v,,,width,,tile]=args
    if(tile===SLABS&&width===1.89)this.walks.push([x,z,u,v])
    super.strip(...args)
  }
}
const vertices=(b:Batch,tile:number)=>b.tile.flatMap((id,k)=>id===tile?[b.pos.slice(k*3,k*3+3)]:[])

test('Двенадцать крылец на рельефе, свободные подходы к проездам и общий конёк для обоих расстояний',()=>{
  for(const [no,,,,x,z,offsets,lane] of homes){
    const f=house(world,x,z),p=f.p,near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    assert.ok(near.pos.every(Number.isFinite)&&far.pos.every(Number.isFinite))
    assert.deepEqual(plates.map(a=>a.name),['улица Вавилова|'+no])
    assert.ok(near.tile.includes(PARAPET)&&far.tile.includes(LOGGIA))
    assert.ok(!far.tile.includes(LIT)&&!far.tile.includes(PARAPET)&&far.index.length/3<=90)
    const roof=vertices(far,METAL)
    assert.equal(roof.length,8)
    assert.deepEqual(roof,vertices(near,METAL))
    assert.ok(Math.abs(Math.max(...roof.map(v=>v[1]))-ground(x,z)-f.height)<.01)
    const court=new Court(),d=decor(),lamps=vertices(near,LIT)
    garden(court,d,roads,world,f)
    assert.equal(lamps.length,12)
    assert.equal(court.walks.length,3)
    assert.equal(d.obstacles.length,2)
    assert.ok(d.plants.filter(p=>p.type===8).length>=4)
    const dx=p[6]-p[4],dz=p[7]-p[5],w=Math.hypot(dx,dz)
    for(const offset of offsets){
      const at=(s:number)=>[p[4]+(dx*offset*.1+dz*s)/w,p[5]+(dz*offset*.1-dx*s)/w] as const
      const [u,v]=at(.315),light=lamps.filter(([x,,z])=>Math.hypot(x-u,z-v)<.2)
      assert.equal(light.length,4)
      assert.ok(Math.abs(Math.min(...light.map(t=>t[1]))-ground(...at(.7))-2.39)<.01)
      const [a,b]=at(1.31)
      const link=court.walks.find(([x,z])=>Math.hypot(a-x,b-z)<.01)
      assert.ok(link)
      const [,,r,s]=link
      for(const w of [world,map]){
        assert.ok(w.at(r,s).some(o=>o.kind===PATH&&o.style===2&&o.seed===lane&&
          segmentDistance2(r,s,o.p[0],o.p[1],o.p[2],o.p[3])<(laneWidth(o)/2)**2))
        for(let k=0;k<=40;k++)assert.ok(!w.blocked(a+(r-a)*k/40,b+(s-b)*k/40,.85))
      }
      for(const o of d.obstacles)for(const t of [-.5,0,.5]){
        const x=o.x+t*o.w*Math.cos(o.heading),z=o.z+t*o.w*Math.sin(o.heading)
        assert.ok(!world.onPaving(x,z,.7)&&segmentDistance2(x,z,a,b,r,s)>2**2)
      }
      for(const o of [...d.props,...d.plants])assert.ok(segmentDistance2(o.x,o.z,a,b,r,s)>1.5**2)
    }
  }
})

test('Во дворе №16 домик и качели помещаются внутри треугольника за дорожкой',()=>{
  const f=world.at(-2373.75,5058.65).find(o=>o.kind===PITCH&&o.seed===30889)!
  assert.ok(leninskyPlay(f))
  assert.equal(leninskyPlay({...f,x:f.x+1}),undefined)
  assert.equal(leninskyPlay({...f,p:f.p.slice(2)}),undefined)
  const d=decor(),b=new Batch()
  b.level=null
  playground(b,d,roads,world,f)
  assert.equal(d.obstacles.length,2)
  assert.equal(d.props.filter(p=>p.kind==='bench').length,2)
  for(const o of d.obstacles)for(const a of [-.5,.5])for(const b of [-.5,.5]){
    const c=Math.cos(o.heading),s=Math.sin(o.heading)
    const x=o.x+c*a*o.w-s*b*o.d,z=o.z+s*a*o.w+c*b*o.d
    assert.ok(inside(x,z,f.p)&&!world.onPath(x,z,.55))
  }
})
