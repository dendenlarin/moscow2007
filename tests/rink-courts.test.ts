import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import {city,places,roads} from './fixture.ts'
import {area,gridKey,inside,segmentDistance2} from '../src/math.ts'
import {collideBox,collidePolygon} from '../src/game/physics.ts'
import {CAR_SIZE} from '../src/models/cars/spec.ts'
import {PROP_SIZE} from '../src/models/street.ts'
import {rinkHome,rinkYards} from '../src/world/rink-courts.ts'
import {ground} from '../src/world/relief.ts'
import {GRASS,HOUSE,LOT,PARK,PATH,PITCH,TREE,YARD,type CityData,type Feature} from '../src/world/tiles.ts'
import {Batch,BRICK_WINDOWS,LIT,LOGGIA,METAL} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {terrain} from '../src/render/land.ts'
import type {Address} from '../src/render/plates.ts'
import {approach} from '../src/render/storefronts.ts'
import type {Block,Decor} from '../src/render/streets.ts'
import {tree} from '../src/render/trees.ts'
import {garden,playground} from '../src/render/yards.ts'

const arrow={x:-2440.66,z:7726.03}
const world=city()
before(()=>world.load(arrow,225))
const decor=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
// Независимая сверка корпуса, выходов и количества палисадников.
const homes=[
  [35036767,-2467.4,7737.35,'23 к4',[11,128,11,385,7,36,3,35],7],
  [35036219,-2402.75,7690.3,'23 к3',[2,148,2,443],8],
  [35036220,-2365.6,7649.9,'23 к2',[6,76,7,166],4],
  [35036223,-2417.5,7604.6,'23 к1',[3,144,3,433],3],
  [35036442,-2390.65,7768.65,'32 к2',[4,8,5,51],4],
  [35036443,-2348.7,7829.3,'32 к1',[2,158,6,197],3],
  [35028159,-2325.2,7727.9,'30 к2',[2,126,2,379,1,158],1],
  [34935550,-2285.9,7790.05,'30 к1',[2,121,2,364,5,284],2]
] as const

function house(w:CityData,way:number,x:number,z:number){
  const f=w.at(x,z).find(o=>o.kind===HOUSE&&o.seed===(way&65535)&&Math.hypot(o.x-x,o.z-z)<.1)
  assert.ok(f?.house,String(way))
  return f
}

test('Стрелка между корпусами 23. На плане и в мире одинаковые входы',async()=>{
  const target=places.rinkCourt.target
  assert.ok(target.court!==undefined&&Math.hypot(target.x-arrow.x,target.z-arrow.z)<1.9)
  const map=world.forMap()
  await map.load(arrow,225)
  for(const [place,u,v] of [[places.rink,375,228],[places.heroes,608,162],[places.sevastopolets,394,526]] as const){
    const p=place.target
    assert.ok(Math.hypot((p.x-arrow.x)*1.00448+420-u,(p.z-arrow.z)*1.00448+313-v)<.8,place.title)
  }
  for(const w of [map,world]){
    assert.ok(w.onPath(arrow.x,arrow.z,0,true))
    for(const [way,x,z,no,entries] of homes){
      const f=house(w,way,x,z)
      assert.equal(rinkHome(f)?.way,way)
      assert.equal(f.house!.no,no)
      assert.equal(f.arcade,undefined)
      assert.deepEqual(f.entrances??f.estimatedDoors,entries,no)
      if(way===35036442){
        assert.deepEqual(f.entrances,[4,8,5,51])
        assert.equal(f.house!.entranceCount,2)
        assert.equal(f.house!.entranceYear,2026)
      }else{
        assert.ok(!f.entrances&&!f.house!.entranceCount&&!f.house!.entranceYear,no)
      }
    }
    // Западный торец 23 к4 после исправления обрезки проезжается целиком.
    assert.ok(w.onPath(-2491.9,7723.85,0,true))
    assert.ok(w.onPath(-2341.9,7763.3)&&w.onPath(-2319.35,7750.1))
    assert.equal(w.has(-2330.6,7756.6,PITCH),w===world)
    const neighbour=w.at(-2256,7634).find(o=>o.seed===39239&&o.house?.no==='26 к4')
    assert.deepEqual(neighbour?.entrances,[5,8,5,265,6,236])
    assert.equal(rinkHome(neighbour!),undefined)
  }
})

test('Тот же короткий ключ, новый вход, арка или другая версия слоя не получают старую правку',()=>{
  const f=house(world,35036767,-2467.4,7737.35)
  const old=[11,128,11,385],base={...f,estimatedDoors:old}
  const shifted=new Float32Array([...f.p.slice(2),...f.p.slice(0,2)])
  const houses:(Feature|undefined)[]=[]
  const lanes=world.at(arrow.x,arrow.z).filter(o=>o.kind===PATH&&o.seed===39979)
  for(const other of [{...base,x:f.x+1},{...base,seed:f.seed+1},{...base,p:shifted},{...base,house:{...f.house!,no:'23 к3'}},
    {...base,house:{...f.house!,street:'улица Кедрова'}},{...base,arcade:{walls:[f.p],openings:[]}},
    {...base,entrances:[3,35],estimatedDoors:undefined},{...base,estimatedDoors:[11,132]}]){
    houses[496]=other
    const d=other.estimatedDoors,layer=[undefined,...lanes]
    rinkYards(houses,layer)
    assert.equal(other.estimatedDoors,d)
    assert.equal(layer.length,lanes.length+1)
  }
  houses[496]=base
  rinkYards(houses,[undefined])
  assert.deepEqual(base.estimatedDoors,old)
  const layer=[undefined,...lanes]
  rinkYards(houses,layer)
  assert.deepEqual(base.estimatedDoors,homes[0][4])
  const count=layer.length
  rinkYards(houses,layer)
  assert.equal(layer.length,count)
  // Новый контур площадки имеет приоритет над реконструкцией из точки.
  houses[477]=house(world,35028159,-2325.2,7727.9)
  const mapped=world.at(-2330.6,7756.6).filter(o=>o.kind===PITCH||o.kind===PARK||o.kind===PATH&&o.seed!==31954)
  const n=mapped.length
  rinkYards(houses,mapped)
  assert.equal(mapped.length,n)
})

function* district(){
  for(let i=-20;i<=-18;i++)for(let j=59;j<=61;j++)yield* world.owned(gridKey(i,j))
}

function surroundings(){
  const d=decor(),b=new Batch()
  b.level=null
  for(const f of district()){
    if(f.maxX< -2517||f.minX> -2249||f.maxZ<7568||f.minZ>7879)continue
    if(f.kind===HOUSE)garden(b,d,roads,world,f)
    else if([YARD,LOT,TREE,PITCH,PARK,GRASS].includes(f.kind))terrain(b,d,roads,world,f)
  }
  const boxes:Block[]=[...d.obstacles]
  for(const c of d.cars)boxes.push({...c,w:CAR_SIZE[c.kind].width,d:CAR_SIZE[c.kind].length})
  for(const p of d.props){
    const size=PROP_SIZE[p.kind]
    boxes.push({...p,w:size.width,d:p.kind==='lamp'?.24:size.depth})
  }
  const trunks=d.plants.filter(p=>p.type!==8&&!world.onPaving(p.x,p.z,.47)&&!world.has(p.x,p.z,PITCH,.36)&&!approach(p.x,p.z))
  return (points:number[],label:string)=>{
    for(let i=2;i<points.length;i+=2){
      const ax=points[i-2],az=points[i-1],dx=points[i]-ax,dz=points[i+1]-az
      const steps=Math.ceil(Math.hypot(dx,dz)/.2)
      for(let j=0;j<=steps;j++){
        const x=ax+dx*j/steps,z=az+dz*j/steps
        const hit={push(){assert.fail(label+' препятствие '+x+' / '+z)}}
        assert.ok(world.onPath(x,z)||world.has(x,z,PITCH),label+' разрыв покрытия')
        assert.ok(!approach(x,z),label+' витрина')
        for(const f of world.at(x,z))if(f.kind===HOUSE){
          if(f.arcade)for(const p of f.arcade.walls)collidePolygon(hit,x,z,.52,p)
          else collidePolygon(hit,x,z,.52,f.p,f.holes)
        }
        for(const o of boxes)collideBox(hit,x,z,.85,o)
        assert.ok(trunks.every(p=>(p.x-x)**2+(p.z-z)**2>1.2**2),label+' дерево')
      }
    }
  }
}

test('Из каждой двери на существующую дорожку. Обход обоих торцов и переход из двора в двор',()=>{
  const walk=surroundings()
  let count=0
  for(const [way,x,z,no,entries] of homes){
    const f=house(world,way,x,z),p=f.p,b=new Batch()
    building(b,f,roads,[],world)
    const doors=[...entries,...(way===35036442?[5,0]:way===35036443?[6,0]:[])]
    for(let k=0;k<doors.length;k+=2){
      const j=doors[k]*2,i=(j+p.length-2)%p.length,dm=doors[k+1]
      const dx=p[j]-p[i],dz=p[j+1]-p[i+1],w=Math.hypot(dx,dz),sign=Math.sign(area(p))
      const u=p[i]+dx*dm*.1/w,v=p[i+1]+dz*dm*.1/w,nx=sign*dz/w,nz=-sign*dx/w
      if(dm===0)assert.ok((way===35036442?Math.hypot(u+2385.8,v-7760.7):Math.hypot(u+2328.3,v-7837))<.05,no+' нежилой вход')
      const a=u+1.35*nx,c=v+1.35*nz,label=no+' стена '+j/2+' / '+dm
      const paths=world.at(a,c).filter(o=>o.kind===PATH&&o.style===4&&o.seed===f.seed&&Math.hypot(o.p[0]-a,o.p[1]-c)<.1)
      assert.equal(paths.length,1,label)
      const [,,tx,tz]=paths[0].p
      assert.ok(world.at(tx,tz).some(o=>o.kind===PATH&&o.seed!==f.seed&&o.p.some((px,l,q)=>
        l>=2&&l%2===0&&segmentDistance2(tx,tz,q[l-2],q[l-1],px,q[l+1])<.12**2)),label+' тупик')
      // Отдельно проверяем светильник под козырьком. Запись в слое
      // не гарантирует, что дверь действительно попала в геометрию.
      assert.ok(b.tile.some((tile,l)=>tile===LIT&&Math.hypot(b.pos[l*3]-u,b.pos[l*3+2]-v)<.45&&
        Math.abs(b.pos[l*3+1]-ground(u+.7*nx,v+.7*nz)-2.46)<.18),label+' крыльцо')
      walk([u+.67*nx,v+.67*nz,...paths[0].p],label)
      count++
    }
  }
  assert.equal(count,22)
  walk([arrow.x,arrow.z,-2434.8,7729.4,-2442,7755.1,
    -2454.6,7766.4,-2499.8,7739.4,-2497.7,7733.8,-2486.1,7713.9,-2478.9,7704.4,arrow.x,arrow.z],'вокруг 23 к4')
  walk([-2434.8,7729.4,-2443.5,7714.9,-2447.8,7697.3,-2462.4,7688.7,-2465.1,7687.2,-2479.9,7678.4],'к коробке')
  walk([-2434.8,7729.4,-2427.6,7723.8,-2366.1,7692.3,-2369.5,7685.8,-2379.9,7666.3,-2383.7,7659],'между 23 к2 и к3')
  walk([-2427.6,7723.8,-2385.3,7736.6,-2369.3,7727.1,-2355.9,7748.8,-2386.1,7766],'к 32 к2')
  walk([-2345.8,7765.6,-2338.2,7761,-2323,7752.2,-2315.7,7748],'через площадку')
})

test('Детали и бюджет ближнего и дальнего планов, сквер 30–32',()=>{
  let total=0,distant=0
  const stems=new Batch(),leaves=new Batch(),paths=new Batch()
  paths.level=null
  for(const [way,x,z,no,,beds] of homes){
    const f=house(world,way,x,z),near=new Batch(),far=new Batch(),plot=new Batch(),d=decor(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    garden(plot,d,roads,world,f)
    for(const b of [near,far,plot]){
      assert.ok(b.size>0&&b.level===null&&b.pos.every(Number.isFinite)&&b.uv.every(Number.isFinite),no)
      assert.ok(b.index.every(i=>i>=0&&i<b.size),no)
    }
    assert.ok(near.index.length<2350*3&&far.index.length<180*3&&plot.index.length<1200*3,no)
    assert.ok(near.index.length>far.index.length&&!far.tile.includes(LIT),no)
    if(f.house!.levels===5){
      assert.ok(near.tile.includes(BRICK_WINDOWS)&&far.tile.includes(METAL),no)
      assert.ok(far.tile.some((t,k)=>t===METAL&&far.pos[3*k+1]>ground(x,z)+f.height+2.6),no+' конёк')
    }else assert.ok(near.tile.includes(LOGGIA)&&far.tile.includes(LOGGIA),no)
    assert.ok(plates.some(o=>o.name===f.house!.street+'|'+no),no)
    if(way===35028159)assert.equal(plates.filter(o=>o.name.includes('ПРОДУКТЫ')).length,1)
    assert.equal(d.obstacles.length,beds,no)
    for(const p of d.plants){
      assert.ok(!world.onPaving(p.x,p.z,p.r),no+' посадки')
      tree(stems,leaves,p)
    }
    for(const o of d.obstacles)for(let k=-10;k<=10;k++){
      const u=o.x+o.w*k/20*Math.cos(o.heading),v=o.z+o.w*k/20*Math.sin(o.heading)
      assert.ok(!world.onPaving(u,v,.4)&&!world.blocked(u,v,.4)&&!approach(u,v),no+' ограда')
    }
    total+=(near.index.length+plot.index.length)/3
    distant+=far.index.length/3
  }
  const f=world.at(-2330.6,7756.6).find(o=>o.kind===PITCH&&o.seed===31954)
  assert.ok(f)
  const b=new Batch(),d=decor()
  b.level=null
  playground(b,d,roads,world,f)
  assert.equal(d.obstacles.length,4)
  assert.equal(d.props.filter(o=>o.kind==='bench').length,2)
  for(const o of d.obstacles)for(const u of [-.5,.5])for(const v of [-.5,.5]){
    const x=o.x+o.w*u*Math.cos(o.heading)-o.d*v*Math.sin(o.heading)
    const z=o.z+o.w*u*Math.sin(o.heading)+o.d*v*Math.cos(o.heading)
    assert.ok(inside(x,z,f.p)&&!world.onPaving(x,z,.5)&&!world.blocked(x,z,.5))
  }
  const seeds=new Set([...homes.map(([way])=>way&65535),31954])
  for(const o of district()){
    if(o.maxX< -2500||o.minX> -2250||o.maxZ<7560||o.minZ>7860)continue
    if(o.kind===PATH&&o.style===4&&seeds.has(o.seed)||
       o.kind===YARD&&o.style===10&&o.seed===32062&&o.z>7708&&o.z<7722)terrain(paths,decor(),roads,world,o)
  }
  total+=(b.index.length+paths.index.length+stems.index.length+leaves.index.length)/3
  assert.ok(b.index.length<800*3&&total<21000&&distant<800,`ближний ${total}, дальний ${distant}`)
})
