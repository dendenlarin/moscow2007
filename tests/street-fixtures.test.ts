import test from 'node:test'
import assert from 'node:assert/strict'
import {gridKey} from '../src/math.ts'
import {CELL} from '../src/world/roads.ts'
import {KIOSK,STOP,YARD,decodeFeature} from '../src/world/tiles.ts'
import archive from '../src/world/street-fixtures.json' with {type:'json'}
import {Batch} from '../src/render/batch.ts'
import {terrain} from '../src/render/land.ts'
import {clearOfRoads,roadSegment,type Decor} from '../src/render/streets.ts'
import {streetFixtures} from '../src/render/street-fixtures.ts'
import {makeProp} from '../src/models/street.ts'
import {city,roads} from './fixture.ts'

const key=(x:number,z:number)=>gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
const patch=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})

test('Уличные предметы остаются ровно на архивном месте, с одним владельцем на шве',async()=>{
  const world=city(),seen=new Set<number>(),keys=new Map<number,{x:number;z:number}>()
  const records=new Map<number,{kind:string;x:number;z:number}>()
  for(const [kind,rows] of Object.entries(archive))for(const [id,version,...p] of rows){
    assert.ok(id>65535&&version>=1&&p.length%2===0)
    const n=p.length/2
    let x=0,z=0
    for(let i=0;i<p.length;i+=2){x+=p[i];z+=p[i+1]}
    x/=n
    z/=n
    keys.set(key(x,z),{x,z})
    records.set(id,{kind:kind==='shelter'?'stop':kind,x,z})
  }
  const counts={stop:0,kiosk:0,outline:0,bench:0,bin:0}
  for(const [k,at] of keys){
    await world.load(at,210)
    const d=patch(),b=new Batch(),reserved:{x:number;z:number}[]=[]
    streetFixtures(b,k,d,roads,world,reserved)
    assert.equal(d.props.length+d.obstacles.length,reserved.length)
    assert.equal(b.size>0,d.obstacles.length>0)
    for(const o of [...d.props,...d.obstacles]){
      const source=reserved.find(r=>r.x===o.x&&r.z===o.z)
      assert.ok(source&&'id' in source&&typeof source.id==='number')
      const row=records.get(source.id)!
      assert.ok(!seen.has(source.id))
      seen.add(source.id)
      assert.equal(key(o.x,o.z),k)
      const kind='kind' in o?o.kind:'outline'
      assert.equal(row.kind,kind)
      assert.ok(Math.hypot(o.x-row.x,o.z-row.z)<1e-6)
      assert.ok(clearOfRoads(roads,o.x,o.z,.1)&&!world.blocked(o.x,o.z,.1))
      assert.ok(!world.onTrack(o.x,o.z,.1)&&!world.onPath(o.x,o.z,.1,true))
      counts[kind as keyof typeof counts]++
    }
  }
  assert.deepEqual(counts,{stop:37,kiosk:5,outline:11,bench:4,bin:3})
  assert.ok(seen.has(303703878)&&seen.has(303703879))
  assert.ok(!seen.has(261701669)&&!seen.has(425056440)) // Оба узла Шверника на проезжей части.
  assert.ok(!seen.has(45740434)) // Контур уже занят зданием.
})

test('Метка пути, тип магазина и современная дворовая точка не подменяют свидетельство',async()=>{
  const world=city(),b=new Batch(),d=patch()
  await world.load({x:-2900,z:7000},400)
  for(const kind of [STOP,KIOSK,YARD])for(const style of [1,2])
    terrain(b,d,roads,world,decodeFeature([kind,style,0,303703878&65535,0,0,4,0],-2900,7000))
  assert.equal(d.props.length,0)
  assert.equal(d.obstacles.length,0)
  const ids=new Set<number>()
  roads.nearby(-2900,7000,185,i=>ids.add(i))
  for(const i of ids)roadSegment(b,d,roads,world,i)
  assert.ok(ids.size>50&&d.props.length)
  assert.deepEqual(d.props.filter(o=>['kiosk','flowers','bin','bench','stop','busSign'].includes(o.kind)),[])
})

test('Без свидетельств о рекламе у павильона нет плакатов и надписей',()=>{
  for(const kind of ['kiosk','stop'] as const)assert.deepEqual(makeProp(kind).children.map(o=>o.name),[kind+'.body'])
})
