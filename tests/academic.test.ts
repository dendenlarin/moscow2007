import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,city,roads} from './fixture'
import {academicBases,courtyardMonument,pools,portals} from '../src/world/academic'
import {foundation} from '../src/world/landmarks'
import {portal,siteBases} from '../src/world/site-bases'
import {HOUSE,LOT,PITCH} from '../src/world/tiles'
import {sportsField,terrain} from '../src/render/land'
import {HAS_HEIGHT,INDUSTRIAL,TOWER} from '../src/world/houses'
import {Batch,RIPPLE} from '../src/render/batch'
import {ninthBlock} from '../src/render/ninth-block'
import {gridKey} from '../src/math'
import {CELL} from '../src/world/roads'
import {ground} from '../src/world/relief'
import type {Decor} from '../src/render/streets'
import {building,farBuilding} from '../src/render/buildings'
import {clearOfRoads} from '../src/render/streets'

test('Академический район, сводка районной выборки и дом на Ивана Бабушкина',async()=>{
  const {area,counts,ground}=catalog.districts.academic
  assert.ok(area>5.69e6&&area<5.72e6)
  assert.equal(counts.register,339)
  // Включая 13 утраченных адресов и корпусов с повторно использованным номером.
  assert.equal(counts.registerYear,counts.register)
  assert.equal(counts.registerLevels,counts.registerYear)
  assert.equal(counts.homes,1211)
  assert.equal(counts.overlapPairs,0)
  assert.equal(counts.roadConflicts,0)
  assert.ok(counts.levels>=1000&&counts.doors>=765)
  assert.ok(ground.accessMetres>91000&&ground.walkMetres>96000)
  const w=city()
  await w.load({x:-3519,z:6995},250)
  const f=w.at(-3519,6995).find(v=>v.kind===HOUSE&&v.seed===40320)!
  assert.equal(f.house!.street,'улица Ивана Бабушкина')
  assert.equal(f.house!.no,'9')
  assert.equal(f.house!.year,2000)
  assert.equal(f.house!.levels,16)
  assert.equal(f.entrances!.length,4*2)
  const streets:number[]=[]
  roads.nearby(f.x,f.z,65,id=>{
    if(roads.name(id)==='улица Ивана Бабушкина'&&(roads.attr[id]&15)<7)streets.push(id)
  })
  assert.ok(streets.length>=4)
  for(const id of streets){
    for(let i=0;i<=32;i++){
      const p=roads.point(id,i/32)
      assert.ok(!w.blocked(p.x,p.z,roads.width[id]/2),JSON.stringify(p))
    }
  }
})

test('Башня, крылья «Пирамиды» и два флигеля Конного двора имеют геометрию вблизи и вдали',async()=>{
  const w=city()
  for(const [x,z,id,h] of [[-2792,6087,17483,74],[-2168,7258,64923,77],[-2165,7889,1583,18],[-2189,7904,4568,18]]){
    await w.load({x,z},180)
    const f=w.at(x,z).find(v=>v.seed===id&&v.kind===HOUSE)!
    assert.ok(f.house?.street)
    for(const near of [true,false]){
      const b=new Batch()
      if(near)building(b,f,roads,[])
      else farBuilding(b,f)
      assert.ok(b.pos.length&&b.pos.every(Number.isFinite))
      const g=b.geometry()
      g.computeBoundingBox()
      const box=g.boundingBox!
      assert.ok(box.max.y-box.min.y>h&&box.max.y-box.min.y<h+10,id+' '+(box.max.y-box.min.y))
      g.dispose()
    }
  }
})

test('Входы в метро, опоры флигелей и теплотрасс оставляют улицы свободными',async()=>{
  const w=city()
  assert.equal(portals.length,8)
  for(const base of [...academicBases,...siteBases]){
    await w.load(base,135)
    assert.ok(w.blocked(base.x,base.z))
    for(let i=0;i<base.p.length;i+=2){
      const x=base.p[i],z=base.p[i+1]
      assert.ok(clearOfRoads(roads,x,z,.075),x+','+z)
    }
  }
})

test('Открыты проходы между колоннами у парка, ДАС, Таганской и концертного зала',async()=>{
  const w=city()
  const check=async(base:typeof portal,u:number,d:number,end:number,padding:number)=>{
    await w.load(base,160)
    for(let v=d;v<end;v+=.25){
      const {x,z}=foundation(base,u,v,1,1,0)
      assert.ok(!w.blocked(x,z,padding),x+','+z)
    }
  }
  for(const u of [-12.04,-6.02,0,6.02,12.04])await check(portal,u,-9,9,1.05)
  await check({x:-1554.99,z:6660.5,rotation:-.514166},0,10,19,.4)
  await check({x:2092.53,z:841.92,rotation:1.225719},0,17,26,.42)
  await check({x:-1505.46,z:-2117.78,rotation:-2.32147},0,-1.7,3,.43)
  await w.load({x:-887,z:1670},220)
  const gallery=w.at(-887,1670).find(f=>f.house?.street==='улица Крымский Вал'&&f.house.no==='10')!
  assert.ok(gallery.house!.flags&TOWER)
  assert.equal(gallery.holes!.length,2)
})

test('Основные секции отличаются по этажности от соседних и пристроек того же адреса',async()=>{
  const w=city()
  for(const [x,z,id,no,floors,year] of [
    [-2792,6087,17483,'8',25,2003],[-2779,6062,22651,'8',2,2003],[-2786,6109,22650,'8',2,2003],
    [-2608,7404,39154,'30 к3',14,1997],[-2608,7349,39162,'30 к2',3,1998],
    [-2281,6219,42406,'5',17,2000],[-2341,6168,42405,'5 к2',9,1964],[-3328,7024,54568,'5 к1',16,2001]
  ] as const){
    await w.load({x,z},150)
    const f=w.at(x,z).find(v=>v.kind===HOUSE&&v.seed===id)
    assert.ok(f?.house)
    assert.deepEqual([f.house.no,f.house.levels,f.house.year],[no,floors,year])
  }
})

test('Этажность учреждений, домов на Гримау, Ферсмана и двух сторон Ивана Бабушкина',async()=>{
  const w=city()
  await w.load({x:-2820,z:6710},1280)
  const check=(oid:number,x:number,z:number,n:number)=>{
    const f=w.at(x,z).find(v=>v.kind===HOUSE&&v.seed===oid%65536)!
    assert.equal(f.house!.levels,n,String(oid))
    if(f.house!.flags&HAS_HEIGHT)assert.ok(f.height>1.8,String(oid))
    else assert.ok(f.height>=n*2.7&&f.height<=n*4.1,String(oid))
    return f
  }
  for(const [oid,x,z,no] of [[35575084,-3361,6924,'3 к1'],[40607358,-3505,6839,'6']] as const){
    const f=check(oid,x,z,2)
    assert.equal(f.house!.street,'улица Ивана Бабушкина')
    assert.equal(f.house!.no,no)
    assert.notEqual(f.house!.year,1957)
  }
  assert.equal(check(30385898,-1962,6740,5).height,22)
  assert.equal(check(35559674,-2608,7348,3).house!.material,1)
  check(36455492,-2580,6260,14)
  check(36455484,-3188,6895,16)
  check(30350699,-3390,6887,16)
  check(35575020,-2925,7295,5)
  for(const [oid,x,z] of [[30415232,-2807,5994],[30415228,-2858,5956],[36455497,-3027,6298],
    [35604073,-3085,6312],[35604071,-3170,6337],[35604070,-3232,6350]]){
    const house=check(oid,x,z,5).house!
    assert.equal(house.material,1)
    assert.equal(house.street,'улица Ферсмана')
  }
  assert.equal(check(30415226,-2969,6167,8).house!.material,1)
  assert.equal(check(30415233,-2880,6076,8).house!.material,1)
  for(const [id,x,z] of [[30350947,-2601,6886],[30350950,-2526,6932],[30350951,-2658,6979],
    [30350956,-2593,6957],[30350953,-2571,7034],[30350955,-2636,7044]]){
    const block=check(id,x,z,5)
    assert.equal(block.height,15.8)
    assert.equal(block.house!.flags&3,0)
    assert.equal(block.house!.street,'улица Гримау')
    if(id===30350950)assert.equal(block.house!.year,1958)
  }
  for(const [id,x,z] of [[351694016,-2209,7269],[351694017,-2159,7297],[351694018,-2130,7249],[351694019,-2179,7220]]){
    assert.ok(check(id,x,z,5).height<17)
  }
})

test('Архив РАН, школа № 197 и дом на Кржижановского имеют отдельные высоты крыльев и основного корпуса',async()=>{
  const world=city()
  for(const [x,z,id,no,levels,wing,main] of [
    [-3001,8131,54318,'34',8,7.2,28],
    [-2114,7132,6178,'11А',5,3.2,16.2],
    [-3161,7680,26750,'13 к2',5,9.4,23]
  ] as const){
    await world.load({x,z},150)
    const f=world.at(x,z).find(v=>v.seed===id&&v.kind===HOUSE)!
    assert.equal(f.house?.no,no)
    assert.equal(f.house?.levels,levels)
    assert.ok(f.volumes&&f.volumes.length>=2,no)
    const heights=f.volumes.map(v=>v.top)
    assert.ok(Math.abs(Math.max(...heights)-main)<.1,no)
    assert.ok(heights.some(y=>Math.abs(y-wing)<.11),no)
    for(const near of [true,false]){
      const b=new Batch()
      if(near)building(b,f,roads,[])
      else farBuilding(b,f)
      assert.ok(b.pos.length&&b.pos.every(Number.isFinite))
    }
  }
})

test('На местах реновации старые корпуса, у Гримау, 12 кинотеатр, детский сад сохранён',async()=>{
  const world=city()
  for(const [x,z,seed,levels] of [[-2614,6727,18121,2],[-3037,6567,10,3],
    [-2358,6982,28576,5],[-2897,8275,16897,5],[-3026,7604,7373,5],[-2257,7713,40216,5]]){
    await world.load({x,z},150)
    const f=world.at(x,z).find(o=>o.kind===HOUSE&&o.seed===seed)!
    assert.equal(f.house?.levels,levels)
    assert.ok(f.house!.year<=2012)
    if(seed===18121){
      assert.equal(f.height,11.8)
      assert.equal(f.house!.year,1959)
      assert.ok(world.blocked(x,z))
    }else assert.ok(f.height<levels*4.5)
  }
})

test('В девятом квартале три горизонтальные чаши на склоне, места у дорожек и свободные проходы',async()=>{
  const world=city()
  await world.load(courtyardMonument,420)
  const d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  for(const {x,z,height,p} of pools){
    assert.ok(world.blocked(x,z))
    const key=gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
    const y=ground(x,z)+height
    const levels=[]
    for(let i=0;i<p.length;i+=2)levels.push(ground(p[i],p[i+1]))
    assert.ok(Math.max(...levels)-Math.min(...levels)>.18)
    assert.ok(Math.max(...levels)<y-.17&&Math.min(...levels)>y-height-.47)
    for(const detail of [false,true]){
      const b=new Batch()
      ninthBlock(b,key,detail?d:undefined)
      assert.ok(b.pos.every(Number.isFinite))
      const ys=b.tile.flatMap((kind,i)=>kind===RIPPLE?[b.pos[3*i+1]]:[])
      assert.ok(ys.length>=6&&ys.every(v=>Math.abs(v-(y-.17))<1e-6))
      assert.equal(b.level,null)
    }
  }
  assert.equal(d.props.filter(p=>p.kind==='bench').length,14)
  for(const p of d.props){
    assert.ok(!world.onPath(p.x,p.z,.8))
    assert.ok(!world.blocked(p.x,p.z,1.05))
  }
  assert.equal(d.plants.filter(p=>p.type===6&&!world.onPath(p.x,p.z,.47)).length,2)
  assert.ok(d.plants.every(p=>!world.blocked(p.x,p.z,1)))
})

test('Стадион, коробка и стоянка не закрыты стенами старого слоя',async()=>{
  const world=city()
  for(const [x,z,id,kind] of [
    [-3688,7685,29128010,PITCH],[-2831,7436,35559619,LOT],[-2454,7662,35042908,PITCH]
  ]){
    await world.load({x,z},240)
    assert.ok(!world.blocked(x,z,2)&&world.has(x,z,kind))
    const f=world.at(x,z).find(v=>v.kind===kind&&v.seed===id%65536)!
    const d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
    const b=new Batch()
    terrain(b,d,roads,world,f)
    assert.ok(b.size>0&&b.pos.every(Number.isFinite))
    if(kind===LOT){
      assert.ok(d.cars.length>=6&&d.cars.length<=25)
      for(const car of d.cars){
        assert.ok(!world.onPath(car.x,car.z,1.05)&&!world.blocked(car.x,car.z,1.1))
      }
    }else if(id===35042908){
      const far=new Batch()
      sportsField(far,f)
      assert.ok(far.size>0&&far.size<b.size)
      assert.equal(d.obstacles.length,8)
      for(const o of d.obstacles)assert.ok(!world.onPath(o.x,o.z,o.d/2,true))
    }
  }
})

test('У гаражей Шверника один этаж, у котельной и резервуаров нет фиктивных квартир',async()=>{
  const w=city()
  await w.load({x:-2010,z:6019},930)
  for(const [x,z,seed,height] of [
    [-2158,6120,19175,3.1],[-2128,6139,19170,3.1],[-2193,6134,19174,3.1],
    [-1754,5845,15425,22],[-1571,6115,15423,19],[-1625,6077,15424,19],
    [-1670,6009,55109,9],[-1635,5939,55107,9],[-2707,5714,29839,6]
  ]){
    const f=w.at(x,z).find(o=>o.kind===HOUSE&&o.seed===seed)!
    assert.ok(Math.abs(f.height-height)<.05)
    if(height===3.1)assert.equal(f.house!.levels,1)
    else{
      assert.ok(f.house!.flags&INDUSTRIAL)
      assert.equal(!!(f.house!.flags&HAS_HEIGHT),height>=19)
    }
    const a=new Batch(),b=new Batch()
    farBuilding(a,f)
    building(b,f,roads,[])
    assert.ok(a.size&&a.size<b.size&&a.pos.every(Number.isFinite)&&b.pos.every(Number.isFinite))
  }
})
