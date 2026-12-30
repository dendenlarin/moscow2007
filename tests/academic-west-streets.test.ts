import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads as g} from './fixture.ts'
import {Batch,MARKING,type P3} from '../src/render/batch.ts'
import {roadSegment,type Decor} from '../src/render/streets.ts'
import {track} from '../src/render/railway.ts'
import {TRAMLINE} from '../src/world/tiles.ts'
import {ground} from '../src/world/relief.ts'

class Sample extends Batch {
  level=null
  paint:P3[][]=[]
  kerbs:P3[][]=[]
  pair:P3[][]=[]
  tram=0
  poles=0
  override quad(...args:Parameters<Batch['quad']>){
    const [a,b,c,d,,tile]=args
    if(tile===MARKING)this.paint.push([a,b,c,d])
    super.quad(...args)
  }
  override beam(...args:Parameters<Batch['beam']>){
    const [a,b,w]=args
    if(w===.185)this.kerbs.push([a,b])
    if(w===.032)this.pair.push([a,b])
    if(w===.036)this.tram++
    if(w===.109)this.poles++
    super.beam(...args)
  }
}
function draw(world:ReturnType<typeof city>,i:number){
  const b=new Sample(),d:Decor={props:[],cars:[],plants:[],walks:[],obstacles:[]}
  roadSegment(b,d,g,world,i)
  assert.ok(b.size>0&&b.pos.every(Number.isFinite))
  return {b,d}
}

test('Дмитрия Ульянова. Две дорожки бульвара пересекают западный разворот',async()=>{
  const world=city(),i=267556
  await world.load(g.point(i,.5),120)
  const {b,d}=draw(world,i),h=g.heading(i)
  const along=([x,,z]:P3)=>(x-g.x[g.a[i]])*Math.sin(h)-(z-g.z[g.a[i]])*Math.cos(h)
  const zebra=b.paint.filter(p=>p[0][1]===.081)
  assert.equal(zebra.length,14)
  for(const [x,z] of [[-2976.52,6908.24],[-2964.54,6890.99]]){
    const t=along([x,0,z])
    assert.equal(zebra.filter(p=>Math.abs((along(p[0])+along(p[2]))*.5-t)<.03).length,7)
    for(const p of [...b.kerbs,...b.paint.filter(p=>!zebra.includes(p))]){
      assert.ok(Math.max(...p.map(along))<t-1.9||Math.min(...p.map(along))>t+1.9)
    }
    for(const offset of [-4.6,0,4.6]){
      const q=g.point(i,t/g.len[i],offset)
      assert.ok(world.onPath(q.x,q.z,.1)&&!world.blocked(q.x,q.z,.35))
    }
  }
  assert.ok(g.canGo(i,g.a[i])&&g.canGo(i,g.b[i]))
  assert.ok(b.kerbs.length>0&&!d.props.length)
  for(const k of [267557,267558,267559])assert.ok(!draw(world,k).b.paint.some(p=>p[0][1]===.081))
})

test('У Академической остаётся трамвайная подвеска, у Тито троллейбус пересекает Профсоюзную',async()=>{
  const world=city()
  await world.load({x:-3040,z:7080},1720)
  for(const i of [279338,280698,280699,278900,279952,280469,280866,280863,280865,
    280140,280150,279470,279158,279161,279160,280266,279242]){
    const {b}=draw(world,i)
    assert.equal(b.pair.length+b.poles,0,String(i))
  }
  for(const i of [257127,81780,267942,280454,279297,279333,280385])assert.equal(draw(world,i).b.pair.length,4)
  const t=new Sample()
  for(const f of world.at(-3682,6499))if(f.kind===TRAMLINE)track(t,f,true,g,world,{props:[],cars:[],obstacles:[],plants:[],walks:[]})
  assert.ok(t.tram>0)
  for(const run of [[279268,279269,278838,279154,279155],[279258,279156,279157,280434,280435]]){
    let ends:P3[]=[]
    for(const i of run){
      const {b,d}=draw(world,i)
      assert.equal(b.pair.length,4)
      assert.equal(b.poles,0)
      if(ends.length)assert.deepEqual([b.pair[0][0],b.pair[2][0]],ends)
      ends=[b.pair[1][1],b.pair[3][1]]
      for(const p of d.props)if(p.wires){
        assert.equal(p.kind,'lamp')
        for(const [x,y,z]of p.wires)assert.ok(Math.abs(y-ground(x,z)-5.9)<.25)
      }
    }
  }
  assert.ok(draw(world,279269).d.props.some(p=>p.wires?.length===2))
  const lamps=draw(world,279398).d.props.filter(p=>p.kind==='lamp')
  assert.deepEqual(lamps.map(p=>!!p.wires),[false,true])
})
