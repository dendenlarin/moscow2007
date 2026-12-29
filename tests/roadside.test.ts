import test from 'node:test'
import assert from 'node:assert/strict'
import {gridKey,inside} from '../src/math'
import {HOUSE,METRO,PATH,PAVING,STOP,LOT,decodeFeature} from '../src/world/tiles'
import {CELL,ONE} from '../src/world/roads'
import {apron,inSquare,nearExit,portals} from '../src/world/academic'
import {ground} from '../src/world/relief'
import {foundation} from '../src/world/landmarks'
import {city,catalog,json,model,roads} from './fixture'
import {terrain} from '../src/render/land'
import {academicSquare} from '../src/render/academic-square'
import {Batch,ADVERT,POSTER} from '../src/render/batch'
import type {Address} from '../src/render/plates'
import {boards,roadside,spanPosts} from '../src/render/roadside'
import {clearOfRoads,type Decor} from '../src/render/streets'

const decor=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const cell=(x:number,z:number)=>gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
const stationKeys=new Set(boards.map(p=>p.key))
for(let i=-24;i<=-21;i++)for(let j=52;j<=55;j++)stationKeys.add(gridKey(i,j))

test('Обе остановки Шверника стоят на внешнем тротуаре и смотрят на свой проезд',async()=>{
  const world=city()
  await world.load({x:-2760,z:6360},450)
  const d=decor(),b=new Batch(),plates:Address[]=[]
  // Отдельно заданы платформа на тротуаре и место остановки автобуса на оси.
  for(const [x,z,ax,az] of [[-2793.5,6409.8,-2782.5,6411.5],[-2730.6,6304.3,-2737.9,6303.1]]){
    const f=world.owned(cell(x,z)).find(t=>t.kind===STOP&&Math.hypot(t.x-x,t.z-z)<.15)
    assert.ok(f)
    assert.equal(f.stopName,'Улица Шверника')
    const axis=roads.nearest({x:ax,z:az},.2)!
    assert.equal(roads.name(axis.id),'проспект 60-летия Октября')
    assert.ok(roads.attr[axis.id]&ONE)
    for(const point of [f,{...f,x:ax,z:az}]){
      const patch=point===f?d:decor(),n=patch.props.length
      terrain(b,patch,roads,world,point)
      const p=patch.props[n],h=axis.heading
      assert.equal(p.kind,'stop')
      if(point===f)assert.ok(Math.hypot(p.x-x,p.z-z)<.7)
      assert.ok((p.x-ax)*Math.cos(h)+(p.z-az)*Math.sin(h)>roads.width[axis.id]*.5+2)
      assert.ok((ax-p.x)*-Math.sin(p.heading)+(az-p.z)*Math.cos(p.heading)>7)
    }
  }
  roadside(b,0,d,roads,world,plates)
  assert.equal(plates.filter(p=>p.name.includes('УЛИЦА ШВЕРНИКА')).length,2)
  assert.equal(decodeFeature([STOP,0,0,25,5,7],0,0).stopName,undefined)
})

test('В Академическом восстановлены названия остановок 2009 года и исключены поздние площадки',()=>{
  const stops=new Map<number,string>()
  for(const key of ['-2_3','-1_3'])for(const [kind,name,,seed] of json('map/grounds/'+key+'.bin')){
    if(kind===STOP)stops.set(seed,name)
  }
  for(const [name,seeds] of [
    ['64-я городская больница',[65484,65485]],
    ['Улица Ивана Бабушкина',[5612,12297]],
    ['Улица Дмитрия Ульянова',[65304,65317]],
    ['Большая Черёмушкинская улица',[51713]],
    ['Улица Дмитрия Ульянова — Музей Героев',[48084]],
    // Переименование не затрагивает соседние одноимённые площадки.
    ['Дарвиновский музей',[62167]],
    ['Центр детского творчества',[35923,35924,19013]],
    ['Улица Дмитрия Ульянова',[48077]],
    ['Улица Кедрова',[2623,2625]],
  ] as const)for(const seed of seeds)assert.equal(stops.get(seed),name,String(seed))
  // Обе стороны у «МФЦ Академический» и «Новочерёмушкинского пруда».
  for(const seed of [54269,54255,50538,65456])assert.ok(!stops.has(seed),String(seed))
})

test('У «Академической» по одному навесу на платформу, проезды и лестницы свободны',async()=>{
  const world=city(),b=new Batch(),d=decor(),plates:Address[]=[]
  await world.load({x:-2925,z:6930},630)
  const platforms=[]
  for(const key of stationKeys){
    const patch=decor()
    for(const f of world.owned(key))if(f.kind===STOP&&f.stopName?.includes('Академическая')){
      platforms.push(f)
      terrain(b,patch,roads,world,f)
    }
    const occupied=roadside(b,key,patch,roads,world,plates)
    d.props.push(...patch.props)
    d.obstacles.push(...patch.obstacles)
    for(const p of boards)if(p.key===key)assert.ok(occupied(p.x,p.z,.8))
    // Платформа на Профсоюзной лежит в соседней ячейке за швом z = 7040.
    if(key===cell(-3019.6,7040))assert.ok(occupied(-3019.6,7040,3))
  }
  assert.equal(boards.length,5)
  assert.equal(spanPosts.length,6)
  assert.equal(d.obstacles.length,boards.length+spanPosts.length)
  const stands=d.props.filter(p=>p.kind==='stop')
  assert.deepEqual(platforms.map(f=>f.seed).sort((a,b)=>a-b),[10983,10985,26567,26568,26595,53080,53081,53082])
  assert.equal(stands.length,8)
  assert.equal(d.props.filter(p=>p.kind==='busSign').length,8)
  assert.equal(plates.filter(p=>p.name.includes('АКАДЕМИЧЕСКАЯ')).length,8)
  for(const f of platforms){
    const match=stands.filter(p=>Math.hypot(p.x-f.x,p.z-f.z)<1.2)
    assert.equal(match.length,1,String(f.seed))
    const p=match[0],axis=roads.nearest(p,20)!
    assert.equal(p.stopName,f.stopName)
    assert.ok(Math.sin(p.heading-axis.heading)>.999)
    assert.ok((axis.x-p.x)*-Math.sin(p.heading)+(axis.z-p.z)*Math.cos(p.heading)>roads.width[axis.id]/2+2)
  }
  assert.equal(b.tile.filter(t=>t===ADVERT).length,8*4)
  const adverts=b.tile.flatMap((m,i)=>m===POSTER?[i]:[])
  // Две поверхности щитов, три двусторонних полотна.
  assert.equal(adverts.length,8*4)
  for(const i of adverts){
    assert.ok(b.uv[2*i+1]<.375)
    if(b.uv[2*i+1]>.25){
      const x=b.pos[3*i],z=b.pos[3*i+2]
      assert.ok(b.pos[3*i+1]-ground(x,z)>6.21)
    }
  }
  assert.ok(b.index.length/3<1950)
  for(const p of d.obstacles){
    assert.ok(!world.has(p.x,p.z,LOT)&&!world.onPath(p.x,p.z,.82))
    assert.ok(clearOfRoads(roads,p.x,p.z,p.w===.23?.58:3.35))
    assert.ok(!world.blocked(p.x,p.z,.49)&&!nearExit(p.x,p.z))
  }
  for(const p of d.props){
    for(const side of p.kind==='stop'?[-2.35,0,2.35]:[0]){
      const x=p.x+side*Math.cos(p.heading),z=p.z+side*Math.sin(p.heading)
      const r=p.kind==='stop'?1.21:.31
      if(p.kind!=='metro')assert.ok(!nearExit(x,z))
      assert.ok(!inSquare(x,z)&&!world.onTrack(x,z,r)&&!world.blocked(x,z,r))
      assert.ok(!world.onPath(x,z,r,true)&&clearOfRoads(roads,x,z,r))
    }
  }
})

test('У каждого входа одна «М», марши направлены к выходам и не пересекают здания',async()=>{
  const world=city(),b=new Batch(),d=decor(),plates:Address[]=[]
  await world.load({x:-2925,z:6930},630)
  const nodes=[]
  for(const key of stationKeys){
    const patch=decor()
    for(const f of world.owned(key))if(f.kind===METRO){
      nodes.push(f)
      terrain(b,patch,roads,world,f)
    }
    roadside(b,key,patch,roads,world,plates)
    academicSquare(b,key,{decor:patch,plates})
    d.props.push(...patch.props)
  }
  const signs=d.props.filter(p=>p.kind==='metro')
  assert.equal(nodes.length,8)
  assert.equal(signs.length,nodes.length)
  assert.equal(portals.length,8)
  // После снятия современных входов нельзя оставлять отверстия и
  // невидимые стены возле будущей станции Троицкой линии.
  for(const [x,z] of [[-2819.6,6946.2],[-2673.6,7033.5],[-2832.3,6936.6]]){
    assert.ok(!model.cuts.blocked(x,z))
    assert.ok(!world.blocked(x,z))
  }
  for(const f of nodes){
    const p=portals.find(p=>p.seed===f.seed)
    const sign=p?foundation(p,0,-5.55,0,0,0):f
    assert.equal(signs.filter(s=>Math.hypot(s.x-sign.x,s.z-sign.z)<2.1).length,1,String(f.seed))
    if(!p)continue
    const top=foundation(p,0,5.26,0,0,0)
    assert.ok(Math.hypot(top.x-f.x,top.z-f.z)<.81)
    assert.ok(model.cuts.blocked(p.x,p.z)&&world.blocked(p.x,p.z))
    const flight=world.at(p.x,p.z).find(v=>v.kind===PATH&&v.p.length===4&&
      Math.min(Math.hypot(v.p[0]-f.x,v.p[1]-f.z),Math.hypot(v.p[2]-f.x,v.p[3]-f.z))<.15)
    assert.ok(flight)
    const [ax,az,bx,bz]=flight.p
    const [dx,dz]=Math.hypot(ax-f.x,az-f.z)<.15?[ax-bx,az-bz]:[bx-ax,bz-az]
    assert.ok(Math.cos(Math.atan2(dx,dz)-p.rotation)>.99999)
    for(const side of [-5.1,5.1])for(const depth of [-10.8,10.8]){
      const {x,z}=foundation(p,side,depth,0,0,0)
      assert.ok(clearOfRoads(roads,x,z,.3))
    }
    for(const side of [-3.21,0,3.21])for(const depth of [-5.485,0,5.485]){
      const {x,z}=foundation(p,side,depth,0,0,0)
      assert.ok(clearOfRoads(roads,x,z,2)&&!world.onPath(x,z,.1,true)&&!inSquare(x,z))
      assert.ok(!world.at(x,z).some(v=>v.kind===HOUSE&&v.seed&&inside(x,z,v.p)))
    }
  }
  const square=world.at(-2840,6910).find(f=>f.kind===PAVING&&f.seed===15383)!
  assert.deepEqual(new Float32Array(apron),square.p)
})

test('Каждая площадка имеет свободную посадку за габаритом рельсов и улицы',async()=>{
  const {boarding}=await import('../src/render/tram-stop')
  const world=city()
  const outline=catalog.districts.academic.outline
  await world.load({x:-2600,z:6710},2250)
  let trams=0,buses=0,signs=0
  for(let i=-34;i<=-9;i++)for(let j=37;j<=67;j++)for(const f of world.owned(gridKey(i,j))){
    if(f.kind!==STOP||!inside(f.x,f.z,outline))continue
    const d=decor(),b=new Batch(),plates:Address[]=[]
    terrain(b,d,roads,world,f)
    if(f.p.length===2){
      const stand=d.props.find(p=>p.kind==='stop'||p.kind==='busSign'&&p.stopName)
      assert.ok(stand,f.stopName)
      assert.equal(stand.stopName,f.stopName)
      if(stand.kind==='stop')buses++
      else signs++
      continue
    }
    assert.equal(f.p.length,10)
    assert.equal(d.props.length,0)
    const p=boarding(b,d,plates,f,world)
    const {x,z,half,width,u,v,poleX,poleZ}=p
    assert.ok(half>2.4&&width>.68&&b.index.length/3<200)
    assert.ok(clearOfRoads(roads,poleX,poleZ,.28)&&!world.onTrack(poleX,poleZ,.28))
    assert.ok(plates.length===2&&plates.every(o=>o.name.includes(f.stopName!.toUpperCase())))
    assert.ok(d.walks.length&&d.walks.every(w=>w.kind==='wait'))
    assert.equal(new Set(d.walks.map(w=>w.style)).size,d.walks.length)
    for(const {a} of d.walks){
      assert.ok(clearOfRoads(roads,a.x,a.z,.34)&&!world.onTrack(a.x,a.z,.34),'Пассажир '+f.seed)
    }
    for(let n=0;n<=32;n++)for(const side of [-.5,.5]){
      const t=half*(n/16-1),a=x+u*t+v*side*width,c=z+v*t-u*side*width
      assert.ok(clearOfRoads(roads,a,c,0)&&!world.onTrack(a,c)&&!world.blocked(a,c,.01)&&!world.onPath(a,c,.01,true),'Кромка '+f.seed)
    }
    trams++
  }
  assert.deepEqual({trams,buses,signs},{trams:26,buses:64,signs:1})
})
