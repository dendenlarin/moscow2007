import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {gridKey} from '../src/math.ts'
import {PATH} from '../src/world/tiles.ts'
import {CELL} from '../src/world/roads.ts'
import {Batch,MARKING,SLABS} from '../src/render/batch.ts'
import {terrain} from '../src/render/land.ts'
import {clearOfRoads,roadSegment,type Decor} from '../src/render/streets.ts'
import {streetFixtures} from '../src/render/street-fixtures.ts'
import {PROP_SIZE} from '../src/models/street.ts'

const patch=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const crossing={x:-2588.7,z:7628}

test('Кедрова. Через бульвар проходит одна дорожка на карте и в игре',async()=>{
  const w=city()
  for(const world of [w,w.forMap()]){
    await world.load(crossing,170)
    const paths=world.at(crossing.x,crossing.z).filter(f=>f.kind===PATH&&f.style===4)
    const middle=paths.filter(f=>f.seed===(37772430&65535)&&Math.abs(f.p[0]+2597.1)<.01)
    assert.equal(middle.length,1)
    const f=middle[0],p=f.p
    assert.deepEqual(Array.from(p,n=>Math.round(n*10)),[-25971,76429,-25887,76280,-25849,76212,-25780,76091])
    for(const seed of [22898,64586])assert.ok(paths.some(g=>g.seed===seed))
    for(let i=2;i<p.length;i+=2)for(let j=0;j<=40;j++){
      const x=p[i-2]+(p[i]-p[i-2])*j/40,z=p[i-1]+(p[i+1]-p[i-1])*j/40
      assert.ok(world.onPath(x,z,-.49)&&!world.onPath(x,z,.31,true))
      assert.ok(!world.blocked(x,z,.31)&&!world.onTrack(x,z,.31))
    }
    if(world===w){
      const b=new Batch()
      terrain(b,patch(),roads,w,f)
      assert.ok(b.tile.includes(SLABS)&&b.pos.every(Number.isFinite)&&b.index.every(n=>n<b.size))
    }
  }
})

test('Кедрова. Один переход внутри звена, прежние направления и соседняя разметка',async()=>{
  const w=city()
  await w.load(crossing,170)
  const id=279170
  assert.deepEqual([roads.a[id],roads.b[id],roads.courts?.paint.get(id)?.marks],[264339,264340,0])
  assert.ok(roads.canGo(id,264339)&&!roads.canGo(id,264340))
  const stripes=(edge:number)=>{
    const b=new Batch(),d=patch(),quad=b.quad.bind(b)
    let count=0
    b.quad=(...args:Parameters<Batch['quad']>)=>{
      if(args[4]===0xeee9da&&args[5]===MARKING){
        count++
        if(edge===id){
          const [a,,c]=args
          assert.ok(w.onPath((a[0]+c[0])/2,(a[2]+c[2])/2,-.5))
        }
      }
      quad(...args)
    }
    roadSegment(b,d,roads,w,edge)
    assert.ok(b.pos.every(Number.isFinite)&&b.index.every(n=>n<b.size))
    if(edge===id)assert.ok(!d.props.some(p=>p.kind==='signal'))
    return count
  }
  assert.deepEqual([id,280043,280042].map(stripes),[6,0,4])
})

test('Кедрова, сторона дома 20. Киоск стоит вне путей на месте узла 1748515475',async()=>{
  const w=city(),d=patch(),x=-2813.8,z=7515
  await w.load({x,z},190)
  const reserved:{x:number;z:number}[]=[]
  streetFixtures(new Batch(),gridKey(Math.floor(x/CELL),Math.floor(z/CELL)),d,roads,w,reserved)
  assert.equal(reserved.filter(p=>'id'in p&&p.id===1748515475).length,1)
  const kiosks=d.props.filter(p=>p.kind==='kiosk'&&p.x===x&&p.z===z)
  assert.equal(kiosks.length,1)
  const h=kiosks[0].heading,u=Math.cos(h),v=Math.sin(h)
  const {width,depth}=PROP_SIZE.kiosk
  for(let i=-5;i<=5;i++)for(let j=-4;j<=4;j++){
    const a=width*i/10,b=depth*j/8
    const px=x+u*a-v*b,pz=z+v*a+u*b
    assert.ok(clearOfRoads(roads,px,pz,.31)&&!w.blocked(px,pz,.31))
    assert.ok(!w.onTrack(px,pz,.31)&&!w.onPath(px,pz,.31))
  }
})
