import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads,places} from './fixture'
import {Router} from '../src/world/route'
import {PAVING} from '../src/world/tiles'
import {distance,inside} from '../src/math'
import {terrain} from '../src/render/land'
import {Batch,SLABS,ASPHALT} from '../src/render/batch'
import {shapes} from '../src/models/cars/spec'
import {grade,crossingPose} from '../src/world/grade'
import {tramSlab,yardAsphalt,rampLength} from '../src/world/access'
import {ground} from '../src/world/relief'
import {Player} from '../src/game/player'
import {idle} from '../src/game/physics'

const drives:[string,number,number,number,number,number,number,number?][]=[
  ['Арка у 11А',-2172,6009.14,-2146,6009.26,-2150,6009.38],
  ['Школа 625',-1981.1,6671.1,-1948,6690.36,-1965,6680.5],
  ['Дом 18',-1873.7,7462,-1894,7449.5,-1882.22,7456.78,45494],
  ['Дом 22',-1961.5,7604.5,-1983.2,7589.9,-1969.82,7598.94,54440],
  ['Настил 9856',-1985,7644.2,-2005,7633.25,-1994,7638.8,9856],
  ['Настил 5624',-2046.2,7737.7,-2069,7724.9,-2055,7732.7,5624],
  ['Настил 31483',-1593.1,7008.6,-1618,6992.8,-1605,7001,31483]
]

test('Арка, спортзал и пять переездов доступны от метро в обе стороны',async()=>{
  const world=city(),router=new Router(roads)
  await world.load({x:-2100,z:6900},1650)
  for(const [name,ax,az,bx,bz,x,z,seed] of drives){
    const t=roads.courts!.nearest({x,z},.37)
    assert.ok(t&&t.court!==undefined,name)
    const home=places.academy.target
    for(const [a,b] of [[t,home],[home,t]]){
      const route=router.navigate(a,b)
      assert.ok(route&&route.points.length>2,name)
      assert.ok(distance(route.points[0],a)<.15&&distance(route.points.at(-1)!,b)<.15,name)
    }
    if(seed){
      const plate=world.at(x,z).find(f=>f.seed===seed&&f.kind===PAVING&&f.style===1)
      assert.ok(plate&&world.has(x,z,PAVING)&&world.onTrack(x,z),name)
      const model=new Batch()
      model.level=null
      terrain(model,{props:[],cars:[],obstacles:[],plants:[],walks:[]},roads,world,plate)
      assert.ok(model.size)
      const r=roads.courts!.ramps.get(seed)
      assert.ok(r&&model.tile.includes(ASPHALT)&&model.tile.includes(SLABS))
      for(let j=0;j<model.pos.length;j+=3){
        const a=model.pos[j],b=model.pos[j+2],y=model.pos[j+1]-ground(a,b)
        if(model.tile[j/3]===SLABS)assert.ok(y>.0687&&y<.089,name)
        else {
          const t=((a-r.x)*r.ux+(b-r.z)*r.uz)/rampLength
          assert.ok(Math.abs(y-(tramSlab+(yardAsphalt-tramSlab)*t))<1e-6,name)
        }
      }
    }
    const car=new Player(roads,world,t)
    for(const sign of [-1,1]){
      const [x0,z0]=sign>0?[ax,az]:[bx,bz]
      const len=Math.hypot(ax-bx,az-bz),u=(bx-ax)*sign/len,v=(bz-az)*sign/len
      const m=car.motion
      m.snap({x:x0,z:z0,heading:Math.atan2(u,-v)})
      let moved=0
      for(let i=0;i<1000&&moved<len;i++){
        car.update(1/120,{...idle,gas:.61},0,0,{parked:[],obstacles:[]},[])
        assert.ok(!m.lastImpact&&Math.abs((m.x-x0)*v-(m.z-z0)*u)<.14,name+' '+sign)
        if(seed&&Math.hypot(m.x-x,m.z-z)<1)assert.ok(m.y>=.076,name+' под настилом')
        moved=(m.x-x0)*u+(m.z-z0)*v
      }
      assert.ok(moved>=len,name)
    }
  }
})

test('У «Горняка» колёса на уровне дворового асфальта и оба ряда проезжаются туда и обратно',async()=>{
  const world=city()
  const t=roads.courts!.nearest({x:-2626.8,z:6058.8},1)
  assert.ok(t)
  await world.load(t,270)
  const car=new Player(roads,world,t)
  const empty={parked:[],obstacles:[]}
  for(const [x,z,u,v] of [[-2571.05,6063.5,-2650.4,6056.73],[-2653.33,6078.62,-2585.77,6084.86]]){
    const len=Math.hypot(u-x,v-z)
    for(const dir of [-1,1]){
      const ax=dir===1?x:u,az=dir===1?z:v
      const dx=dir*(u-x)/len,dz=dir*(v-z)/len
      const m=car.motion
      m.snap({x:ax,z:az,heading:Math.atan2(dx,-dz)})
      let moved=0
      for(let i=0;i<1300&&moved<len;i++){
        const level=m.y
        car.update(1/120,{...idle,gas:.61},0,0,empty,[])
        assert.ok(!m.lastImpact&&Math.abs((m.x-ax)*dz-(m.z-az)*dx)<.14)
        moved=(m.x-ax)*dx+(m.z-az)*dz
        if(moved>9&&moved<len-12){
          assert.ok(!car.offRoad&&m.y>=.006&&m.y<.02,`Высота колёс ${m.y} м`)
        }
        assert.ok(Math.abs(m.y-level)<.011)
      }
      assert.ok(moved>=len)
    }
  }
})

test('На пяти переездах обе оси проходят плиту и съезд передним и задним ходом',async()=>{
  const world=city()
  await world.load({x:-2100,z:6900},1650)
  const street={parked:[],obstacles:[]}
  for(const [name,ax,az,bx,bz,x,z,seed] of drives){
    if(!seed)continue
    const plate=world.at(x,z).find(f=>f.seed===seed&&f.kind===PAVING)!
    const r=roads.courts!.ramps.get(seed)!
    const car=new Player(roads,world,roads.courts!.nearest({x,z},.37)!)
    const len=Math.hypot(ax-bx,az-bz),m=car.motion
    for(const dir of [-1,1])for(const gear of [-1,1]){
      const [x0,z0]=dir>0?[ax,az]:[bx,bz]
      const u=(bx-ax)*dir/len,v=(bz-az)*dir/len
      m.snap({x:x0,z:z0,heading:Math.atan2(u*gear,-v*gear)})
      let moved=0,slab=0,ramp=0
      for(let i=0;i<1000&&moved<len;i++){
        car.update(1/120,{...idle,gas:.61*gear},0,0,street,[])
        moved=(m.x-x0)*u+(m.z-z0)*v
        assert.equal(m.lastImpact,0,name)
        const pose=crossingPose(roads,m.x,m.z,m.heading,car.car.kind)
        const pitch=grade(m.x,m.z,u*gear,v*gear,car.dims.length*.64,roads,m.y)+(pose?.rise??0)
        for(const a of shapes[car.car.kind].axles){
          const x=m.x-a*u*gear,z=m.z-a*v*gear
          const t=((x-r.x)*r.ux+(z-r.z)*r.uz)/rampLength
          const y=ground(m.x,m.z)+m.y-a*pitch-ground(x,z)
          if(inside(x,z,plate.p)){
            assert.ok(y>=tramSlab&&y<tramSlab+.019,name+' плита '+a)
            slab++
          }else if(t>0&&t<1){
            const gap=y-(tramSlab+(yardAsphalt-tramSlab)*t)
            assert.ok(gap>=0&&gap<.019,name+' съезд '+a+' '+gap)
            ramp++
          }
        }
      }
      assert.ok(moved>=len&&slab>30&&ramp>30,name)
    }
  }
})
