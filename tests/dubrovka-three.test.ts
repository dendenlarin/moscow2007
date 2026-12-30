import test from 'node:test'
import assert from 'node:assert/strict'
import {roads} from './fixture'
import {inspectHome,intact,pass,slopes} from './helpers/dubrovka'
import {segmentDistance2} from '../src/math'
import {evidence} from '../src/world/addresses'
import {dubrovkaAnnex,dubrovkaPlan,isDubrovkaThree} from '../src/world/dubrovka-plan'
import {elevation} from '../src/world/relief'
import {HOUSE,PATH,laneWidth,type Feature} from '../src/world/tiles'
import {doorwayOffsets,eachWall} from '../src/render/architecture'
import {Batch,LOGGIA,SASH} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import {dubrovkaThree,dubrovkaThreeYard} from '../src/render/dubrovka-three'
import type {Address} from '../src/render/plates'

test('1-я Дубровская, 3. Один план на карте, северный срез из поиска и четыре свободных подхода',async()=>{
  const {book,h,w,map,f,near,far,yard,plates,decor,view,dest}=await inspectHome('3')
  assert.equal(book.exact('Москва, 1-я Дубровская, д. 3',h)?.no,'3')
  assert.equal(book.exact('1-я Дубровская 3 к2',h),undefined)
  assert.equal(roads.name(dest.target.id),h.street)
  assert.deepEqual([h.year,h.levels,f.height,h.entranceYear],[1927,5,18.5,2026])
  assert.match(evidence(h).note,/2026.*4/)
  assert.ok(isDubrovkaThree(f))
  assert.equal(w.at(h.x,h.z).filter(v=>v.kind===HOUSE&&v.seed===32977).length,1)
  assert.ok(view.cx<f.minX&&view.cz<f.minZ)
  assert.deepEqual(f.entrances,[7,149,7,301,9,172,9,342])
  assert.ok(elevation(3176.6,2500.3)-elevation(3113.1,2465.6)>2.35)
  intact(near,6500)
  intact(far,460)
  intact(yard,1900)
  const roof=slopes(near,f)
  assert.equal(roof.length,22)
  assert.deepEqual(slopes(far,f),roof)
  assert.ok(near.tile.includes(SASH)&&!far.tile.includes(SASH))
  assert.ok(!near.tile.includes(LOGGIA)&&!far.tile.includes(LOGGIA))
  assert.equal(plates.filter(p=>p.name===h.street+'|3').length,1)
  for(const name of ['САЛОН','КРАСОТЫ']){
    const sign=plates.find(p=>p.name.split('|')[3]===name)
    assert.ok(sign&&Math.hypot(sign.x-3115.44,sign.z-2459.91)<.2)
  }
  const pointer=plates.find(p=>p.name.includes('МАГНОЛИЯ'))
  assert.ok(pointer&&pointer.z>2531)
  assert.equal(decor.plants.length,3)
  assert.equal(decor.props.length+decor.cars.length,0)
  assert.equal(decor.obstacles.length,8)

  const north=[3136,2469],south=[3147,2499]
  pass(w,decor,1.8,[[3112,2438.7],[3120.2,2436],[3132,2432],[3138.5,2429.9],[3146.5,2428],
    [3150,2440],[3150,2464],north,south,[3175.9,2494.7],[3186.4,2492.7],[3193.7,2518.8],[3195.5,2522.3]])
  pass(w,decor,.45,[[3105.5,2440.8],[3109.7,2453.8],[3110.6,2468.5],[3118.6,2491.4],[3125,2509.6],
    [3133.6,2526.7],[3135.1,2531.6],[3140,2530.5],[3149,2528.7],[3155,2521.9],[3179,2517]])
  pass(w,decor,.32,[[3106,2454.8],[3111.8,2458.8],[3115.1,2459.73]])
  pass(w,decor,.32,[[3118.6,2491.4],[3118.94,2487.49],[3120.05,2487.87],[3121.05,2489.78]])
  const doors=doorwayOffsets(near,f)
  const expected=[[3161.98,2503.16,146.53],[3147.06,2506.08,145.89],
    [3134.95,2489.09,145.27],[3129.56,2472.96,144.90]]
  let count=0
  eachWall(near,f.p,(a,width,i)=>{
    for(const x of doors(a,width)){
      const [u,,v]=a.pt(x,0,0),[s,,t]=a.pt(x,0,1.1),[p,,q]=a.pt(x,0,6)
      const [rx,rz,y]=expected[count++]
      assert.ok(Math.hypot(u-rx,v-rz)<.05&&Math.abs(elevation(u,v)-y)<.12)
      pass(w,decor,.4,[[s,t],[p,q],i===18?north:south])
    }
  })
  assert.equal(count,4)

  // Малый контур на плане 2010. Повторный вызов не регистрирует дубликат.
  for(const world of [w,map]){
    const all=world.at(3141.6,2437.75),small=all.filter(dubrovkaAnnex)
    assert.equal(small.length,1)
    assert.ok(world.blocked(3141.6,2437.75))
    const path=all.find(p=>p.kind===PATH&&p.seed===4660&&p.style===2)!
    assert.ok(path&&world.onPath(3132,2432,0,true))
    const p=small[0].p
    for(let i=0;i<p.length;i+=2){
      const [x,z,u,v]=path.p
      assert.ok(segmentDistance2(p[i],p[i+1],x,z,u,v)>(laneWidth(path)/2+3)**2)
    }
    const a=new Batch(),b=new Batch(),signs:Address[]=[]
    building(a,small[0],roads,signs,world)
    farBuilding(b,small[0],world)
    intact(a,48)
    assert.equal(signs.length,0)
    assert.deepEqual(a.pos,b.pos)
  }
  const layers:Feature[][]=[[],[],[]]
  layers[2][9]=f
  dubrovkaPlan(layers)
  dubrovkaPlan(layers)
  assert.equal(layers.flat().filter(dubrovkaAnnex).length,1)
  const copy=f.p.slice()
  copy[2]+=.4
  const wrong=[{...f,p:copy},{...f,x:f.x+1},{...f,seed:f.seed+1},{...f,entrances:[7,149]},
    {...f,house:{...f.house!,no:'1А'}},{...f,house:{...f.house!,street:'2-я Дубровская улица'}}]
  for(const other of wrong){
    const b=new Batch(),n=decor.obstacles.length
    assert.ok(!dubrovkaThree(b,other,[])&&!dubrovkaThreeYard(b,decor,other))
    assert.equal(b.size,0)
    assert.equal(decor.obstacles.length,n)
  }
})
