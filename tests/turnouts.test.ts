import test from 'node:test'
import assert from 'node:assert/strict'
import {segmentDistance2} from '../src/math'
import {Batch,type P3} from '../src/render/batch'
import {track} from '../src/render/railway'
import {tramHeight,tramDeck,tramRise} from '../src/world/railway'
import {ground} from '../src/world/relief'
import {decodeFeature,TRAMLINE,type CityData,type Feature} from '../src/world/tiles'
import {singleTrack,tramBridges} from '../src/world/tramways'
import {tramSections} from '../src/world/turnouts'
import {catalog,json,city,roads} from './fixture'

function render(world:CityData,features:Feature[],detail=false){
  const b=new Batch()
  const decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  for(const f of features)track(b,f,true,roads,world,detail?decor:undefined)
  assert.equal(b.profile,undefined)
  return b
}

function corners(b:Batch,x:number,y:number,z:number){
  let count=0
  for(let i=0;i<b.pos.length;i+=3){
    if(Math.hypot(b.pos[i]-x,b.pos[i+1]-y,b.pos[i+2]-z)<1e-5)count++
  }
  return count
}

const rails=[-2.43,-.91,.91,2.43]
test('Одинаковые края всех четырёх рельсов на повороте внутри линии и на шве с обратным порядком точек',()=>{
  const way=(...coords:number[])=>decodeFeature([TRAMLINE,0,0,42,...coords],0,0)
  for(const list of [[way(100,0,100,0,0,100)],[way(100,0,100,0),way(200,100,0,-100)]]){
    const world=city()
    world.at=()=>list
    const b=render(world,list)
    for(const mid of rails)for(const edge of [-.114,.114]){
      const s=mid+edge,x=20-s,z=s
      assert.equal(corners(b,x,ground(x,z)+.089,z),2)
    }
  }
})

test('У параллельных линий, дубликата луча и пересечения без развилки нет стрелок',()=>{
  const ray=(seed:number,...coords:number[])=>decodeFeature([TRAMLINE,0,0,seed,...coords],0,0)
  const world=city()
  const lines=[ray(10,0,0,200,0),ray(11,0,0,-200,0),ray(12,0,0,200,0),ray(13,0,35,200,0),
    ray(14,0,-150,0,300)]
  world.at=()=>lines
  const blades=()=>lines.flatMap(f=>tramSections(f,world)).filter(v=>v.blade).length
  assert.equal(blades(),0)
  lines.push(ray(15,0,0,160,80))
  assert.equal(blades(),1)
  lines.push(ray(16,0,0,-160,-80))
  assert.equal(blades(),0)
})

test('На шве изогнутой линии 36882 перевод строит только отделяющийся путь 57114',async()=>{
  const world=city()
  await world.load({x:1665.2,z:-8581.8},140)
  const lines=world.at(1665.2,-8581.8).filter(f=>f.kind===TRAMLINE&&f.p.includes(Math.fround(1665.2)))
  const through=lines.filter(f=>f.seed===36882).map(f=>tramSections(f,world))
  assert.equal(through.length,2)
  through.sort((a,b)=>a[0].x-b[0].x)
  assert.deepEqual(through[0].at(-1),through[1][0])
  assert.deepEqual(lines.filter(f=>tramSections(f,world).some(v=>v.blade)).map(f=>f.seed),[57114])
})

// Одиночные линии из current_tram.py по улицам и петле Вавилова.
const current=[
  27847,10295,28349,10294,10292,10291,10293,27856,10296,27848,
  27864,27861,27853,27860,27865,27854,27867,27850,27869,
  27862,27863,39948,39953,39957,26261,26258,10297,26263,26262,10298,26259,26260,40197,
]
const ringWays=[27855,28169,28170,28171,28173,28175,28176,28178,28348,17725,10287,10288,10289,10290]
const network=tramNetwork()

test('Оба направления Вавилова и Кржижановского непрерывны, у перекрёстка шесть стрелок, на петле четыре',()=>{
  const {w,lines}=network
  for(const seed of [15593,15595,15596,15598,34741,20202]){
    assert.ok(!singleTrack.has(seed)&&!lines.some(f=>f.seed===seed),String(seed))
  }
  const starts:number[]=[],ends:number[]=[]
  for(const seed of current){
    const pieces=lines.filter(f=>f.seed===seed).map(f=>tramSections(f,w))
    assert.ok(singleTrack.has(seed)&&pieces.length,String(seed))
    for(const p of pieces){
      if(p[0].blade)starts.push(seed)
      if(p.at(-1)!.blade)ends.push(seed)
      assert.ok(!p.slice(1,-1).some(v=>v.blade),String(seed))
    }
    if(![27847,27848,26258,26259].includes(seed))continue
    const direction=seed===27847||seed===26259?1:-1
    pieces.sort((a,b)=>direction*(a[0].x-b[0].x))
    assert.ok(pieces.length>1)
    for(const [j,line] of pieces.entries()){
      if(j)assert.deepEqual(pieces[j-1].at(-1),line[0],String(seed))
      for(let i=1;i<line.length;i++)assert.ok(direction*(line[i].x-line[i-1].x)>0,String(seed))
    }
  }
  assert.deepEqual(starts,[27864,27861,27863,39948,39953])
  assert.deepEqual(ends,[27867,27869,27862,27863,39948])
})

test('Одиночные линии выходят на правую колею обоих подходов Вавилова и Черёмушкинского кольца',()=>{
  const {w}=network
  for(const [px,pz,main,from,to] of [
    [-3010,5826.7,15590,39957,40197],[-4231.4,7299.9,21199,26262,26263],[-2037,7706.8,45385,10287,10288],
  ]){
    const x=Math.fround(px),z=Math.fround(pz),links=w.at(x,z)
    assert.ok(links.some(g=>g.seed===main)&&!singleTrack.has(main))
    for(const [seed,end] of [[from,0],[to,-1]]){
      const f=links.find(g=>g.seed===seed)!
      const p=tramSections(f,w).at(end)!
      assert.ok(Math.hypot(p.x-x-1.67*p.nx,p.z-z-1.67*p.nz)<1e-5,String(seed))
    }
  }
})

test('В Академическом обе кромки каждого рельса и головки продолжаются на стыках, съездах и подходах',()=>{
  const {w,lines}=network
  const district=new Set([...current,...ringWays,15590,21199,45385])
  // Продольные края реальных полос. На стрелке остряк попадает внутрь
  // соседнего звена, на обычном стыке должны совпасть сами вершины.
  type Edge=[P3,P3,Batch['profile']]
  class Survey extends Batch{
    edges:Edge[]=[]
    override quad(...[a,b,c,d,paint]:Parameters<Batch['quad']>){
      if(paint!==0x423e37&&paint!==0xd3cfc3)return
      // Обе грани обращены вверх даже на самых коротких хордах.
      assert.ok((c[0]-a[0])*(b[2]-a[2])>(c[2]-a[2])*(b[0]-a[0]))
      assert.ok((d[0]-a[0])*(c[2]-a[2])>(d[2]-a[2])*(c[0]-a[0]))
      this.edges.push([a,d,this.profile],[b,c,this.profile])
    }
  }
  const cache=new Map<Feature,Edge[]>()
  function edges(f:Feature){
    if(!cache.has(f)){
      const b=new Survey()
      track(b,f,true,roads,w,{props:[],cars:[],obstacles:[],plants:[],walks:[]})
      cache.set(f,b.edges)
    }
    return cache.get(f)!
  }
  for(const f of lines)if(district.has(f.seed)){
    const path=tramSections(f,w),n=singleTrack.has(f.seed)?8:16
    const strips=edges(f)
    assert.equal(strips.length,n*(path.length-1),String(f.seed))
    for(const end of [0,1] as const){
      const i=end?f.p.length-2:0,cut=end?path.at(-1)!:path[0]
      const adjacent=w.at(f.p[i],f.p[i+1]).filter(g=>g!==f).flatMap(edges)
      for(const side of end?strips.slice(-n):strips.slice(0,n)){
        const [x,h,z]=side[end],y=h+(side[2]?.(x,z)??0)
        assert.ok(adjacent.some(([a,b,profile])=>{
          // Отметка земли общая, профиль подхода вычисляется в точке стыка.
          if(Math.abs(y-a[1]-(profile?.(x,z)??0))>=1e-5)return false
          return cut.blade?segmentDistance2(x,z,a[0],a[2],b[0],b[2])<1e-10
            :[a,b].some(p=>Math.hypot(x-p[0],z-p[2])<1e-5)
        }),[f.seed,x,y,z].join(' '))
      }
    }
  }
})

test('В Черёмушках есть сквозной ход в обе стороны и независимые петли отстоя',()=>{
  const {w,lines}=network
  const path=(seed:number)=>tramSections(lines.find(f=>f.seed===seed)!,w)
  for(const seed of ringWays)assert.ok(singleTrack.has(seed)&&path(seed).length>=2,String(seed))
  for(const seed of [38537,17898,17900,17901,17904])assert.ok(!lines.some(f=>f.seed===seed))
  for(const sequence of [[10292,27855,28176,10289,10288],[10287,10290,28175,17725,28170,10291]]){
    for(let i=1;i<sequence.length;i++){
      const left=path(sequence[i-1]),right=path(sequence[i])
      const end=left.at(-1)!,head=right[0]
      if(head.blade){
        const prev=left.at(-2)!
        assert.ok(segmentDistance2(head.x,head.z,prev.x,prev.z,end.x,end.z)<1e-8)
      }else assert.ok(Math.hypot(end.x-head.x,end.z-head.z)<1e-5)
    }
  }
  assert.ok(path(28178).at(-1)?.blade)
})

test('Обе кромки головок рельсов совпадают по XYZ с подходами к путепроводу на Загородном',async()=>{
  const world=city()
  await world.load({x:-1155,z:6506},150)
  assert.ok(tramBridges.has(45384)&&!singleTrack.has(45384))
  const bridge=world.at(-1155,6506).find(f=>f.kind===TRAMLINE&&f.seed===45384)!
  const deck=render(world,[bridge],true)
  for(const [i,p] of tramSections(bridge,world).entries()){
    const approach=world.at(p.x,p.z).find(f=>f.kind===TRAMLINE&&f.seed===(i?45385:46815)
      &&f.p.includes(p.x))!
    const land=render(world,[approach],true)
    for(const mid of rails)for(const edge of [-.047,.047]){
      const x=p.x+(mid+edge)*p.nx,z=p.z+(mid+edge)*p.nz
      const y=ground(x,z)+tramHeight(x,z)+.1
      assert.ok(corners(deck,x,y,z)&&corners(land,x,y,z))
    }
  }
})

test('Самостоятельные пролёты над Варшавским шоссе, улицами и железной дорогой не перекрывают нижний путь',()=>{
  for(const [x,z,height] of [
    [181,9612,7.4],[-12,9618,6.6],[-7285,-7249,6.4],
    [-8108.56,-6628.57,7.2],[-8144.4,-6612.8,8.1],[-9196.7,-7020.9,7.5],
  ]){
    const deck=tramDeck(x,z)
    assert.ok(deck&&deck.level>height,[x,z,deck?.level].join(' '))
    assert.equal(tramHeight(x,z),deck.level)
  }
  assert.equal(tramRise(56539,-8108.56,-6628.57),0)
  assert.ok(tramRise(31133,-8108.56,-6628.57)>7.2)
  assert.ok(!tramDeck(-3360,6937))
})

function tramNetwork(){
  const w=city(),lines:Feature[]=[],links=new Map<string,Feature[]>()
  for(const key of catalog.layers.archive.files){
    const [a,b]=key.split('_').map(Number)
    for(const row of json('map/archive/'+key+'.bin')){
      if(row[0]!==TRAMLINE)continue
      const f=decodeFeature(row,a*2048,b*2048)
      lines.push(f)
      for(let i=0;i<f.p.length;i+=2){
        const id=f.p[i]+' '+f.p[i+1],list=links.get(id)??[]
        if(!list.includes(f))list.push(f)
        links.set(id,list)
      }
    }
  }
  w.at=(x,z)=>links.get(x+' '+z)??[]
  return {w,lines}
}

test('У всей сети трамвая обе кромки рельсов по высоте сопряжены с продолжением и подходами',()=>{
  const {w,lines}=network
  const corners=new Map<string,number>()
  let count=0
  class Survey extends Batch{
    override quad(...[a,b,c,d,paint]:Parameters<Batch['quad']>){
      if(paint!==0x423e37)return
      for(const [x,h,z] of [a,b,c,d]){
        const y=ground(x,z)+h+(this.profile?.(x,z)??0)
        const key=x.toFixed(3)+' '+z.toFixed(3)
        const previous=corners.get(key)
        if(previous!==undefined){
          assert.ok(Math.abs(y-previous)<.02,key)
          count++
        }
        corners.set(key,y)
      }
    }
  }
  for(const f of lines)track(new Survey(),f,true,roads,w)
  assert.ok(count>29000)
})

test('Контактная сеть на Большой Черёмушкинской не ставит опоры на соседний путь',async()=>{
  const world=city(),x=-2090,z=7762
  await world.load({x,z},360)
  const decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  let count=0,sleepers=0
  class Survey extends Batch{
    override box(...args:Parameters<Batch['box']>){
      const [x0,,z0,,,,col]=args
      if(col===0x757b73){
        count++
        assert.ok(!world.onTrack(x0,z0,.33),'опора в колее '+[x0,z0])
      }
      super.box(...args)
    }
    override quad(...args:Parameters<Batch['quad']>){
      if(args[4]===0x6a5849)sleepers++
      super.quad(...args)
    }
  }
  for(const f of world.at(x,z))if(f.kind===TRAMLINE)track(new Survey(),f,true,roads,world,decor)
  assert.ok(count>=3&&sleepers>55,'опор '+count+', шпал '+sleepers)
})
