import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {area,gridKey} from '../src/math.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {loopHouse,loopYard,shelter} from '../src/render/cheryomushki-loop.ts'
import type {Address} from '../src/render/plates.ts'
import {track} from '../src/render/railway.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {loopTrack} from '../src/world/cheryomushki-loop.ts'
import {CELL} from '../src/world/roads.ts'
import {HOUSE,PATH,TRAMLINE,type Feature} from '../src/world/tiles.ts'

test('Кольцо «Черёмушки»: дом 26 к1, плиты у рельсов и навес',async()=>{
  const world=city()
  await world.load({x:-2165,z:7780},150)
  const near:Set<Feature>=new Set()
  for(let x=-2260;x<=-2090;x+=5)for(let z=7690;z<=7830;z+=5)for(const f of world.at(x,z))near.add(f)
  const f=[...near].find(f=>f.kind===HOUSE&&f.house?.no==='26 к1')
  assert.ok(f)

  // Все подъезды на дворовой стене, дорожки не выходят к трамваю.
  assert.equal(f.estimatedDoors?.length,8)
  assert.ok(f.estimatedDoors.every((v,i)=>i%2||v===0))
  const links=[...near].filter(p=>p.kind===PATH&&p.seed===f.seed)
  assert.equal(links.length,4)
  const [x0,z0]=[(f.p[0]+f.p[6])/2,(f.p[1]+f.p[7])/2],nx=f.p[6]-f.p[4],nz=f.p[7]-f.p[5]
  for(const p of links)for(let i=0;i<p.p.length;i+=2){
    assert.ok((p.p[i]-x0)*nx+(p.p[i+1]-z0)*nz>0)
    assert.ok(!world.blocked(p.p[i],p.p[i+1],.3))
  }
  assert.ok(area(f.p)!==0)

  const a=new Batch(),c=new Batch(),plates:Address[]=[]
  building(a,f,roads,plates,world)
  farBuilding(c,f,world)
  for(const b of [a,c])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(c.index.length*4<a.index.length)
  assert.equal(loopHouse(new Batch(),{...f,house:{...f.house!,no:'26 к2'}}),false)

  // Девять звеньев кольца в плитах. Подходы и чужие пути не тронуты.
  const lines=[...near].filter(p=>p.kind===TRAMLINE)
  assert.equal(new Set(lines.filter(loopTrack).map(p=>p.seed)).size,9)
  assert.equal(lines.find(p=>p.seed===10291)&&loopTrack(lines.find(p=>p.seed===10291)!),undefined)
  const decor=():Decor=>({props:[],plants:[],obstacles:[],walks:[],cars:[]})
  for(const line of lines.filter(loopTrack))for(const d of [decor(),undefined]){
    const b=new Batch()
    track(b,line,true,roads,world,d)
    assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  }

  // Навес не мешает вагонам, улице и дорожкам и строится один раз.
  const {x,z,turn,w,d:depth}=shelter
  for(const u of [-w/2,0,w/2])for(const v of [-depth/2,depth/2]){
    const px=x+Math.cos(turn)*u+Math.sin(turn)*v,pz=z-Math.sin(turn)*u+Math.cos(turn)*v
    assert.ok(!world.onTrack(px,pz,1.5)&&!world.onPath(px,pz,.3)&&!world.blocked(px,pz,.5)&&clearOfRoads(roads,px,pz,1))
  }
  const d=decor(),b=new Batch(),i=Math.floor(x/CELL),j=Math.floor(z/CELL)
  for(let k=i-2;k<=i+2;k++)for(let l=j-2;l<=j+2;l++)loopYard(b,gridKey(k,l),d)
  assert.equal(d.obstacles.length,2)
  assert.ok(d.plants.length>8&&d.plants.every(p=>!world.onTrack(p.x,p.z,1.2)))
  // Уровень буфера возвращается к исходному.
  assert.ok(b.level===new Batch().level&&b.size&&b.pos.every(Number.isFinite))
})
