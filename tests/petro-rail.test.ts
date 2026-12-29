import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {city,roads} from './fixture'
import {gridKey} from '../src/math'
import {ground} from '../src/world/relief'
import {RAIL,type CityData} from '../src/world/tiles'
import {upperTracks,lowerTracks,linkAt,railY,ox,oz,east,south} from '../src/world/petro-rail'
import {boarding} from '../src/render/petro-station'
import {track} from '../src/render/railway'
import {Batch} from '../src/render/batch'
import {clearOfRoads,roadSegment,type Decor} from '../src/render/streets'

const decor=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
function* railSections(world:CityData,match:typeof upperTracks){
  for(let i=-30;i<=-15;i++)for(let j=-88;j<=-64;j++)
    for(const f of world.owned(gridKey(i,j)))if(f.kind===RAIL&&match(f.seed,f.x,f.z))yield f
}

test('Савёловский путепровод. Подходы сходятся на границах тайлов без ступенек и резких уклонов',async()=>{
  const world=city()
  await world.load({x:ox,z:oz},1520)
  const segments=Array.from(railSections(world,upperTracks)).sort((a,b)=>a.p[1]-b.p[1])
  const parts=segments.flatMap(f=>Array.from({length:f.p.length/2-1},(_,i)=>linkAt(f.p[i*2+1])).flat())
  assert.equal(parts.length,19)
  assert.equal(parts.filter(p=>p.open).length,2)
  let min=0,max=0
  for(let i=0;i<parts.length;i++){
    const {a,b}=parts[i]
    if(i>0)assert.equal(a,parts[i-1].b)
    const slope=(railY(b,0)-railY(a,0))/Math.hypot(a.x-b.x,a.z-b.z)
    min=Math.min(min,slope)
    max=Math.max(max,slope)
    for(const p of [a,b])if(!p.spacing)assert.equal(railY(p,0),ground(p.x,p.z))
  }
  assert.ok(min<-.015&&min>-.019&&max>.015&&max<.019)
  for(const detail of [true,false]){
    const b=new Batch()
    for(const f of segments)track(b,f,false,roads,world,detail?decor():undefined)
    assert.ok(b.pos.every(Number.isFinite)&&b.uv.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    assert.ok(!b.profile&&b.level===null)
    assert.ok(b.index.length/3<(detail?16400:1500),String(b.index.length/3))
  }
})

test('Три нижних пути свободны под обеими половинами Дмитровского шоссе и Савёловским ходом',async()=>{
  const world=city()
  await world.load({x:ox,z:oz},1520)
  const mat=new MeshBasicMaterial({side:DoubleSide})
  const d=decor(),span=new Batch(),highway=new Batch(),rail=new Batch()
  for(const f of railSections(world,upperTracks)){
    if(f.seed===39927)track(span,f,false,roads,world,d)
  }
  for(const f of railSections(world,lowerTracks))track(rail,f,false,roads,world,d)
  highway.level=null
  for(let i=26805;i<=26837;i++)roadSegment(highway,d,roads,world,i)
  for(const o of d.obstacles)assert.ok(!world.onTrack(o.x,o.z,1.4,true),JSON.stringify(o))
  const up=new Vector3(0,1,0),ray=new Raycaster()
  const check=(b:Batch,start:number,end:number,min:number)=>{
    const mesh=new Mesh(b.geometry(),mat)
    let low=Infinity
    for(const shift of [-4.52,0,4.52]){
      let hits=0
      for(let t=start;t<=end;t++)for(const r of [-1.4,0,1.4]){
        const x=ox+t*east+(shift+r)*south,z=oz+t*south-(shift+r)*east
        assert.ok(!world.blocked(x,z,.1),[x,z].join(' '))
        ray.set(new Vector3(x,ground(x,z)+.021,z),up)
        const hit=ray.intersectObject(mesh)[0]
        if(!hit)continue
        hits++
        low=Math.min(low,hit.distance)
        assert.ok(hit.distance>min,[t,shift,r,hit.distance].join(' '))
      }
      assert.ok(hits>24)
    }
    mesh.geometry.dispose()
    return low
  }
  const main=check(span,-16,16,6.45),road=check(highway,-481,-361,5.63)
  assert.ok(Math.abs(main-6.84)<.04&&Math.abs(road-6.57)<.04)
  assert.ok(rail.index.length/3<24000, String(rail.index.length/3))
  assert.ok(rail.pos.every(Number.isFinite))
  mat.dispose()
})

test('Три платформы и лестницы не пересекают стены касс. Три коридора электричек свободны',async()=>{
  const world=city(),b=new Batch(),d=decor()
  await world.load({x:-3198,z:-9971},620)
  for(let i=-29;i<-21;i++)for(let j=-82;j<-74;j++)boarding(b,gridKey(i,j),d,[])
  assert.equal(d.obstacles.length,11)
  assert.ok(b.pos.every(Number.isFinite)&&b.index.length/3<11000)
  for(const p of d.obstacles){
    const c=Math.cos(p.heading),s=Math.sin(p.heading)
    for(let j=0;j<=p.d;j++)for(const r of [-p.w/2,0,p.w/2]){
      const x=p.x-(j-p.d/2)*s+r*c,z=p.z+(j-p.d/2)*c+r*s
      assert.ok(!world.blocked(x,z,.05)&&clearOfRoads(roads,x,z,.14))
    }
  }
  const mesh=new Mesh(b.geometry(),new MeshBasicMaterial({side:DoubleSide}))
  const up=new Vector3(0,1,0),ray=new Raycaster()
  for(let i=-780;i< -550;i+=2)for(const d of [-4.43,.09,8.45]){
    const x=ox+i*east+d*south,z=oz+i*south-d*east
    ray.set(new Vector3(x,ground(x,z)+.04,z),up)
    const hit=ray.intersectObject(mesh)[0]
    if(Math.abs(i+727)<1.9)assert.ok(hit)
    assert.ok(!hit||hit.distance>6.48)
  }
  mesh.geometry.dispose()
  mesh.material.dispose()
})
