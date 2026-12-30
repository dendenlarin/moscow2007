import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads} from './fixture.ts'
import {AddressBook,evidence} from '../src/world/addresses.ts'
import {RESIDENTIAL,SCHOOL} from '../src/world/houses.ts'
import {kotlovkaEast,kotlovkaEastHome,kotlovkaEastHeight} from '../src/world/kotlovka-east.ts'
import {decodeFeature,type Feature} from '../src/world/tiles.ts'
import {Batch,FELT,LIT,PANE,SHOPS,WINDOWS} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'

const world=city(),map=world.forMap(),center={x:-1530,z:7630}
const street='улица Дмитрия Ульянова',avenue='Севастопольский проспект'
const homes=[
  [0,75,street,'45К1',32724369,1962,5,16.2],
  [0,76,street,'47К1',32724374,1961,5,16.2],
  [0,95,street,'49К1',32724357,1961,5,16.2],
  [0,93,street,'47К2',32724277,1962,5,16.2],
  [0,94,street,'49К2',32724316,1962,5,16.2],
  [0,96,avenue,'20',37125184,1962,5,16.2],
  [0,97,avenue,'22',32930091,1961,5,16.2],
  [0,77,street,'51',32887063,1963,2,8.5],
  [1,128,avenue,'20Б',122226924,1976,2,7],
  [1,129,avenue,'20А',123099149,1965,5,15.6]
] as const
const source=[json('map/archive/-1_3.bin'),json('map/infill/-1_3.bin')]
const original=(l:number,i:number)=>decodeFeature(source[l][i],-2048,6144)

before(async()=>{
  for(const w of [world,map])await w.load(center,210)
})

test('Квартал 18. Контуры исходной карты и адресные сведения без новых входов',()=>{
  const book=new AddressBook(json('map/addresses.bin'))
  for(const [l,i,name,no,way,year,levels,height] of homes){
    const address=book.exact(name+' '+no,center),raw=original(l,i)
    assert.deepEqual([address?.levels,address?.year],[levels,year])
    assert.doesNotMatch(evidence(address!).note,/undefined/)
    assert.ok(!address?.entranceCount&&!address?.entranceYear)
    for(const w of [world,map]){
      const f=w.at(raw.x,raw.z).find(o=>o.seed===(way&65535)&&o.house?.street===name&&o.house.no===no)
      assert.ok(f?.house)
      if(!l&&levels===5)assert.equal(kotlovkaEastHome(f)?.way,way)
      else assert.ok(!kotlovkaEastHome(f))
      assert.deepEqual(f.p,raw.p)
      assert.ok(Math.abs(f.height-height)<.01)
      assert.deepEqual([f.house.year,f.house.levels],[year,levels])
      if(l===0&&levels===5)assert.ok(f.house.flags&RESIDENTIAL)
      if(no==='20А')assert.ok(f.house.flags&SCHOOL)
      assert.ok(!f.estimatedDoors&&!f.entrances&&!f.volumes&&!f.arcade&&!f.house.entranceCount)
    }
  }
})

test('Привязка домов не меняет ни один исходный отрезок и не создаёт обстановку',()=>{
  const archive:Feature[]=[],infill:Feature[]=[],g:Feature[]=[]
  const raw=json('map/grounds/-1_3.bin')
  for(const i of [73,781,782,783,784,785,786,787,788,789,893,894,895,900,901])
    g[i]=decodeFeature(raw[i],-2048,6144)
  const before=structuredClone(g)
  const flags=new Map([[93,132],[94,644],[96,132],[128,2577],[129,2577]])
  for(const [l,i,name,no,,year,levels,height] of homes){
    const f=original(l,i),bits=flags.get(i)??0
    f.house={street:name,no,levels:l?levels:0,year:bits?year:0,flags:bits,material:0,roof:l,walls:0,cover:0}
    if(l)f.height=height
    if(i===93||i===94)f.height=27.2
    if(l)infill[i]=f
    else archive[i]=f
  }
  kotlovkaEast([archive,infill,[],g])
  for(const [l,i,,,way,,levels] of homes)if(!l&&levels===5)assert.equal(kotlovkaEastHome(archive[i])?.way,way)
  assert.ok(infill[129].house!.flags&SCHOOL)
  assert.ok(!archive[77].estimatedDoors&&!infill[128].estimatedDoors&&!infill[129].estimatedDoors)
  assert.deepEqual(g,before)
  const f=original(0,75)
  f.house={street,no:'45К1',levels:0,year:0,flags:0,material:0,roof:0,walls:0,cover:0}
  f.height=28.1
  for(const other of [{...f,x:f.x+1},{...f,seed:21910},{...f,entrances:[0,121]},
    {...f,house:{...f.house,no:'45К2'}},{...f,p:f.p.slice(2)}]){
    archive[75]=other
    kotlovkaEast([archive])
    assert.ok(!kotlovkaEastHome(other))
    assert.equal(other.height,28.1)
  }
})

test('Семь пятиэтажек и школа 522. Сохраняются окна и крыши без витрин, крылец и надписей',()=>{
  for(const [l,i,,no,way,,levels] of homes){
    if(levels!==5)continue
    const raw=original(l,i),near=new Batch(),far=new Batch(),plates:Address[]=[]
    const f=world.at(raw.x,raw.z).find(o=>o.seed===(way&65535)&&o.house?.no===no)!
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    const peak=(b:Batch)=>b.pos.reduce((max,y,k)=>k%3===1?Math.max(max,y):max,-Infinity)
    for(const b of [near,far]){
      assert.ok(b.pos.length&&b.pos.every(Number.isFinite))
      if(!l)assert.ok(b.tile.includes(WINDOWS))
      assert.ok(!b.tile.includes(LIT)&&!b.tile.includes(SHOPS))
    }
    assert.ok(Math.abs(peak(near)-peak(far))<.001)
    assert.equal(plates.length,0)
    assert.ok(far.index.length<=3*320&&near.index.length<=3*1650)
  }
  assert.equal(kotlovkaEastHeight(-1622,7641,64,13,28,170),16.2)
  assert.equal(kotlovkaEastHeight(-1583,7664,63,14,36,171),16.2)
  assert.equal(kotlovkaEastHeight(-1543,7687,64,13,28,170),16.2)
  assert.equal(kotlovkaEastHeight(-1560,7581,72,15,27,178),16.2)
  assert.equal(kotlovkaEastHeight(-1521,7608,73,16,27,170),16.2)
  assert.equal(kotlovkaEastHeight(-1477,7642,55,13,36,178),16.2)
  assert.equal(kotlovkaEastHeight(-1501,7704,49,13,28,170),16.2)
  assert.equal(kotlovkaEastHeight(-1583,7664,63,15,36,171),36)
  assert.equal(kotlovkaEastHeight(-1530,7727,26,16,36,43),8.5)
  assert.equal(kotlovkaEastHeight(-1530,7727,26,16,36,42),36)
  assert.equal(kotlovkaEastHeight(-1452,7610,25,13,7,178),7)
  assert.equal(kotlovkaEastHeight(-1445,7539,35,34,16,171),16)
})

test('Ульянова 51. Два этажа на исходном кольце без входов и надписей',()=>{
  const f=world.at(-1530,7727).find(v=>v.seed===53527&&v.house?.no==='51')!
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  assert.deepEqual(near.pos,far.pos)
  assert.equal(plates.length,0)
  assert.ok(near.tile.includes(PANE)&&near.tile.includes(FELT))
  assert.ok(!near.tile.includes(LIT)&&!near.tile.includes(SHOPS))
  assert.ok(near.index.length<=3*18)
  assert.ok(!(f.house!.flags&RESIDENTIAL))
})

test('Винокурова. Три дома 1962 года за школой, исходные входы и скаты 1-515',async()=>{
  const north={x:-1455,z:7426}
  const book=new AddressBook(json('map/addresses.bin'))
  const row=[
    ['24 к3',54237175,-1495.5,7407.05,undefined],
    ['26 к2',32724271,-1455,7426.15,[3,62,3,245,3,444,3,608]],
    ['28 к3',32724268,-1417.6,7449.45,[0,44,0,204,0,374,0,607]]
  ] as const
  for(const w of [world,map]){
    await w.load(north,120)
    for(const [no,way,x,z,doors] of row){
      const f=w.at(x,z).find(o=>o.seed===(way&65535)&&o.house?.street==='улица Винокурова'&&o.house.no===no)!
      const a=book.exact('улица Винокурова '+no,north)
      assert.equal(kotlovkaEastHome(f)?.way,way)
      assert.deepEqual([f.house?.design,a?.design],Array(2).fill(doors?'1-515-4/М':'II-32'))
      assert.doesNotMatch(evidence(a!).note,/undefined/)
      assert.deepEqual([a?.year,a?.levels,f.height],[1962,5,16.2])
      assert.deepEqual(f.entrances,doors)
      assert.ok(!f.estimatedDoors&&!f.volumes&&!f.arcade)
      if(w!==world)continue
      const near=new Batch(),far=new Batch(),plates:Address[]=[]
      building(near,f,roads,plates,world)
      farBuilding(far,f,world)
      assert.ok(plates.length<=(doors?1:0))
      for(const b of [near,far]){
        assert.ok(b.tile.includes(WINDOWS)&&b.tile.includes(FELT)&&!b.tile.includes(SHOPS))
        const ys=new Set(b.tile.flatMap((t,i)=>t===FELT?[Math.round(100*b.pos[i*3+1])]:[]))
        if(doors){
          assert.ok(ys.size>=4)
          for(const y of ys)assert.ok([93,94,95].some(d=>ys.has(y-d)||ys.has(y+d)))
        }
      }
      assert.ok(far.index.length<=3*320&&near.index.length<=3*1800)
    }
  }
})
