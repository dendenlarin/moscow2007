import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads,places} from './fixture'
import {Router} from '../src/world/route'
import {HOUSE,PATH,PAVING,YARD,laneWidth,type CityData} from '../src/world/tiles'
import {CELL,localAccess} from '../src/world/roads'
import {SKYBRIDGE} from '../src/world/houses'
import {distance,gridKey,inside,segmentDistance2} from '../src/math'
import {building,farBuilding} from '../src/render/buildings'
import {yardObject} from '../src/render/yard-objects'
import type {Decor} from '../src/render/streets'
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
  ['Спортзал на Новочерёмушкинской, 3',-1981.1,6671.1,-1953.2,6684.8,-1965,6678.57],
  ['Ворота во двор школы',-1944.3,6692.5,-1953.4,6708.1,-1947.4,6697.7],
  ['Школьная ограда и 3А к1',-1929.4,6806.8,-1891.2,6744.7,-1910.3,6775.75],
  ['Дом 18',-1873.7,7462,-1894,7449.5,-1882.22,7456.78,45494],
  ['Дом 22',-1961.5,7604.5,-1983.2,7589.9,-1969.82,7598.94,54440],
  ['Настил 9856',-1985,7644.2,-2005,7633.25,-1994,7638.8,9856],
  ['Настил 5624',-2046.2,7737.7,-2069,7724.9,-2055,7732.7,5624],
  ['Настил 31483',-1593.1,7008.6,-1618,6992.8,-1605,7001,31483]
]

test('Арка, дворы у школы и пять переездов доступны от метро в обе стороны',async()=>{
  const world=city(),router=new Router(roads)
  await world.load({x:-2100,z:6900},1650)
  const gate=world.owned(gridKey(Math.floor(-1947.4/CELL),Math.floor(6697.7/CELL)))
    .find(f=>f.kind===YARD&&f.style===12&&f.seed===17182)
  assert.ok(gate)
  const decor:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  yardObject(new Batch(),decor,world,gate)
  assert.equal(decor.obstacles.length,2)
  const street={parked:[],obstacles:decor.obstacles}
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
        car.update(1/120,{...idle,gas:.61},0,0,street,[])
        assert.ok(!m.lastImpact&&Math.abs((m.x-x0)*v-(m.z-z0)*u)<.14,name+' '+sign)
        if(seed&&Math.hypot(m.x-x,m.z-z)<1)assert.ok(m.y>=.076,name+' под настилом')
        moved=(m.x-x0)*u+(m.z-z0)*v
      }
      assert.ok(moved>=len,name)
    }
  }
})

function barrierDistance(world:CityData,x:number,z:number,style:number,seed:number){
  const u=Math.floor(x/CELL),v=Math.floor(z/CELL)
  let d=Infinity
  for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++)for(const f of world.owned(gridKey(i,j))){
    if(f.kind!==YARD||f.style!==style||f.seed!==seed)continue
    const p=f.p
    for(let k=2;k<p.length;k+=2)d=Math.min(d,segmentDistance2(x,z,p[k-2],p[k-1],p[k],p[k+1]))
  }
  return Math.sqrt(d)
}

test('От Шверника, 16А до 3А к1 оси на карте, в мире и маршруте совпадают',async()=>{
  const world=city(),map=world.forMap(),courts=roads.courts!
  const arrow={x:-1858.2,z:6698.6}
  await Promise.all([world.load(arrow,175),map.load(arrow,175)])
  const a=courts.nearest(arrow,1.4),b=courts.nearest({x:-1929.4,z:6806.8},.1)
  assert.ok(a&&b)
  const path=courts.routes(a,b).direct
  assert.ok(path)
  let length=0
  for(let i=1;i<path.length;i++)length+=distance(path[i-1],path[i])
  assert.ok(length>129&&length<131)
  for(const [seed,x,z] of [[50757,-1910.3,6775.75],[32067,-1965,6678.57],[4311,arrow.x,arrow.z]]){
    const lane=(data:CityData)=>data.at(x,z).find(f=>f.kind===PATH&&f.style===2&&f.seed===seed)
    const f=lane(world)
    assert.ok(f)
    assert.equal(laneWidth(f),4.32)
    assert.deepEqual(lane(map)?.p,f.p)
    for(let i=2;i<f.p.length;i+=2){
      const u=f.p[i-2],v=f.p[i-1],dx=f.p[i]-u,dz=f.p[i+1]-v
      const len=Math.hypot(dx,dz),steps=Math.ceil(len)
      let h=ground(u,v)
      for(let j=0;j<=steps;j++){
        const x=u+dx*j/steps,z=v+dz*j/steps,y=ground(x,z)
        const at=seed+' '+x+' '+z
        assert.ok(courts.nearest({x,z},.12)&&world.onPath(x,z,-2,true),at)
        assert.ok(!world.blocked(x,z,2.2),at)
        assert.ok(Math.abs(y-h)<(seed===4311?.09:.035)*len/steps,at)
        h=y
      }
    }
  }
  // Между двумя северными входами остаётся секция забора.
  assert.ok(barrierDistance(world,-1952.5,6694.75,9,31206)<.12)
  assert.ok(barrierDistance(world,-1947.4,6697.7,12,17182)<.12)
  assert.ok(barrierDistance(world,-1957.6,6691.8,9,31206)<2.6)
  for(const [x,z,seed] of [[-1957.6,6691.8,31206],[-1974.9,6775.1,31206],[-1862.9,6713.6,12237]]){
    const d=barrierDistance(world,x,z,9,seed)
    assert.ok(d>1.3&&d<3.6)
    assert.ok(world.onPath(x,z)&&!world.onPath(x,z,0,true))
  }
  assert.ok(barrierDistance(world,-1947.4,6697.7,9,31206)>3)
  assert.ok(world.onPath(-1947.4,6697.7,0,true))
})

test('Узкие проезды района не теряют стыки, ограды и проходы под галереями',async()=>{
  const world=city()
  await world.load({x:-2610,z:6970},1450)
  for(const [x,z,seed] of [[-3428.8,6395.7,52872],[-2760.7,8347.1,63823],
    [-1776.8,6913.8,36122],[-1977.2,7249.7,47861]]){
    const gap=barrierDistance(world,x,z,9,seed)
    assert.ok(gap>2.8&&gap<3.7&&world.onPath(x,z)&&!world.onPath(x,z,0,true),String(seed))
  }
  // Вторая калитка детсада на Винокурова размечена как kissing_gate.
  const wicket=barrierDistance(world,-1746.9,6927.1,9,36122)
  assert.ok(wicket>2.1&&wicket<2.6)
  assert.ok(world.onPath(-1746.9,6927.1)&&!world.onPath(-1746.9,6927.1,0,true))
  assert.ok(barrierDistance(world,-1746,6925.6,10,38319)>1.2)
  // Вершины на месте прежних срезов у углов домов и гаражей.
  for(const [x,z] of [[-1814.3,6865.7],[-2176.5,6226.3],[-2058.7,6361.7],
    [-2607.3,7775],[-3805,7626.1],[-3378.3,6303.3],[-2823.3,7310.1],
    [-2492,7724],[-3050.2,7526.8],[-3567.7,6831.5],[-1868,5566],
    [-2630.1,6952.6],[-2631.1,6944.1],[-2623.3,6926.4],[-2601.2,6940.1]]){
    const at=x+' '+z
    assert.ok(world.onPath(x,z,-2,true)&&!world.blocked(x,z,2.16),at)
    assert.ok(roads.courts!.nearest({x,z},.15),at)
  }
  const fence=barrierDistance(world,-2492,7724,7,9861)
  assert.ok(fence>2.2&&fence<2.5)
  // В этих просветах два ряда машин не поместятся. Проверяем ось
  // и обе кромки, в том числе у старого проезда на Кедрова, 16.
  for(const [x,z,seed,width] of [[-2927.65,7722.25,43084,3],[-2237.3,7278.6,47377,3],
    [-2342.4,7008.05,35669,3],[-2193.95,7279.35,35140,3.6],[-2172.4,7285.8,25082,3]]){
    const lane=world.at(x,z).find(f=>f.kind===PATH&&f.style===2&&f.seed===seed)
    assert.ok(lane&&laneWidth(lane)===width)
    assert.ok(world.onPath(x,z,.1-width/2,true)&&!world.blocked(x,z,width/2))
    assert.ok(roads.courts!.nearest({x,z},.15))
  }
  // В глубине двора 31 между корпусами всего 2,48 м. Два въезда
  // не должны превращаться в сквозной маршрут через стену.
  assert.ok(!world.onPath(-2152,7281.3,0,true))
  assert.equal(roads.courts!.nearest({x:-2152,z:7281.3},1),null)
  for(const s of [-1,1]){
    const on=(r:number)=>world.onPath(-2927.65-.499*r*s,7722.25+.866*r*s,0,true)
    assert.ok(on(1.43)&&!on(1.57))
  }
  for(const id of [281094,279621]){
    const entries=roads.courts!.entries.get(id)
    assert.ok(entries?.some(e=>Math.abs(e.half/Math.hypot(1,e.slope)-1.5)<.01))
  }
  const rail=barrierDistance(world,-2237.3,7278.6,7,47376)
  assert.ok(rail>1.6&&rail<1.95)
  // На подходе к арке 11А есть улица. Старой параллельной линии во дворах нет.
  const entry={x:-2180,z:6010.5}
  assert.ok(roads.nearest(entry,2,localAccess))
  assert.equal(roads.courts!.nearest(entry,2),null)
  assert.ok(!world.onPath(entry.x,entry.z,0,true))
  assert.ok(barrierDistance(world,-3438.7,6298,13,43356)<.25)

  for(const [x,z,seed] of [[-2723.3,5638.4,59672],[-2944.6,5825.6,43335]]){
    const f=world.owned(gridKey(Math.floor(x/CELL),Math.floor(z/CELL)))
      .find(f=>f.kind===HOUSE&&f.seed===seed)
    assert.ok(f?.house&&f.house.flags&SKYBRIDGE)
    for(const far of [false,true]){
      const b=new Batch()
      if(far)farBuilding(b,f,world)
      else building(b,f,roads,[],world)
      assert.ok(b.size>0)
      for(let i=0;i<b.pos.length;i+=3)assert.ok(b.pos[i+1]-ground(b.pos[i],b.pos[i+2])>4.5)
    }
  }
  for(const [x,z] of [[-2722.3,5637.3],[-2952.4,5818.1],[-2938.9,5831.2]]){
    assert.ok(world.onPath(x,z,-2,true)&&!world.blocked(x,z,2.16))
    assert.ok(roads.courts!.nearest({x,z},.15))
  }
  // Внутренний ряд АЗС 19А между стойками навеса.
  for(const [x,z] of [[-2674,6134.6],[-2673.05,6128.9],[-2672.1,6123.2],[-2674.5,6119.7]]){
    assert.ok(world.onPath(x,z,-2,true)&&!world.blocked(x,z,2.16))
    assert.ok(roads.courts!.nearest({x,z},.15))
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

test('Отметка на карте ведёт в проезд между 14/1 к2 и детским садом на Шверника',()=>{
  const p=places.schoolLane.target
  assert.ok(p.court!==undefined)
  assert.ok(distance(p,{x:-1858.2,z:6698.6})<2)
  const router=new Router(roads)
  assert.ok(router.navigate(places.academy.target,p))
  assert.ok(router.navigate(p,places.academy.target))
})
