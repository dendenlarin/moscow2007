import assert from 'node:assert/strict'
import test from 'node:test'
import {gridKey} from '../src/math.ts'
import {city,roads as g} from './fixture.ts'
import {CELL} from '../src/world/roads.ts'
import {PATH,STOP,TREE} from '../src/world/tiles.ts'
import {busLines} from '../src/world/bus-lines.ts'
import {CAR_SIZE} from '../src/models/cars/spec.ts'
import {PROP_SIZE} from '../src/models/street.ts'
import {collideBox} from '../src/game/physics.ts'
import {signalRed,Traffic} from '../src/game/traffic.ts'
import {ASPHALT,Batch,SLABS} from '../src/render/batch.ts'
import {terrain} from '../src/render/land.ts'
import {streetFixtures} from '../src/render/street-fixtures.ts'
import {clearOfRoads,roadSegment,type Decor} from '../src/render/streets.ts'

const decor=():Decor=>({walks:[],props:[],cars:[],obstacles:[],plants:[]})

test('Улица Шверника и Винокурова. Три навеса и киоск оставляют проходы и места ожидания',async()=>{
  const w=city()
  await w.load({x:-1800,z:6670},600)
  for(const [id,x,z,kind] of [
    [1819416136,-2019,6501.4,'stop'],[1819416139,-2101.5,6426.1,'stop'],
    [1819416118,-2068.9,6896.7,'stop'],[1253892918,-1508.9,6824.5,'kiosk']
  ] as const){
    const key=gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
    const b=new Batch(),d=decor(),reserved:{x:number;z:number}[]=[]
    streetFixtures(b,key,d,g,w,reserved)
    assert.equal(reserved.filter(p=>'id' in p&&p.id===id).length,1)
    const p=d.props.find(p=>p.x===x&&p.z===z&&p.kind===kind)
    assert.ok(p)
    const {width,depth}=PROP_SIZE[kind],u=Math.cos(p.heading),v=Math.sin(p.heading)
    const box={...p,w:width,d:depth}
    assert.ok(collideBox({push(){}},x,z,.4,box))
    for(const a of [-width/2,0,width/2])for(const c of [-depth/2,0,depth/2]){
      const px=x+a*u-c*v,pz=z+a*v+c*u
      assert.ok(clearOfRoads(g,px,pz,.1)&&!w.onTrack(px,pz,.1)&&!w.onPath(px,pz,.1)&&!w.blocked(px,pz,.1))
    }
    if(kind==='kiosk')continue
    const f=w.owned(key).find(o=>o.kind===STOP&&Math.hypot(o.x-x,o.z-z)<.01)
    assert.ok(f)
    terrain(b,d,g,w,f)
    assert.ok(d.walks.length)
    if(id===1819416118){
      // Винокурова, 7. Перед передней кромкой навеса нужен проход к дороге.
      const bushes=w.owned(key).filter(o=>o.kind===TREE&&o.style===9)
      assert.ok(bushes.some(row=>row.seed===31662))
      for(const row of bushes)terrain(b,d,g,w,row)
      for(const bush of d.plants){
        const dx=bush.x-x,dz=bush.z-z
        const front=u*dz-v*dx
        if(front>0&&front<9)assert.ok(Math.abs(u*dx+v*dz)>bush.r+.6)
      }
    }
    for(const {a} of d.walks)assert.ok(!collideBox({push(){}},a.x,a.z,.32,box))
  }
})

test('Пять пешеходных фрагментов Шверника до трамвая. Асфальт только на линии 105711417',async()=>{
  const w=city()
  await w.load({x:-1730,z:6680},520)
  let count=0,length=0
  for(let i=-16;i<=-12;i++)for(let j=51;j<=53;j++)for(const f of w.owned(gridKey(i,j))){
    if(f.kind!==PATH||f.style!==4||f.seed!==1849)continue
    const b=new Batch(),other=new Batch(),outside=new Batch()
    terrain(b,decor(),g,w,f)
    terrain(other,decor(),g,w,{...f,seed:1850})
    terrain(outside,decor(),g,w,{...f,p:f.p.map((n,j)=>j%2?n:n+500),x:f.x+500,minX:f.minX+500,maxX:f.maxX+500})
    assert.ok(b.size>0&&b.tile.every(t=>t===ASPHALT))
    assert.ok(outside.tile.every(t=>t===SLABS))
    assert.ok(other.tile.every(t=>t===SLABS))
    assert.deepEqual(b.pos,other.pos)
    for(let n=2;n<f.p.length;n+=2)length+=Math.hypot(f.p[n]-f.p[n-2],f.p[n+1]-f.p[n-1])
    count++
  }
  assert.equal(count,5)
  assert.ok(Math.abs(length-528.22)<.1)
})

test('Гримау и Дмитрия Ульянова. По одной зебре на четырёх плечах, без новых сигналов',async()=>{
  const w=city()
  await w.load({x:-2735,z:7013},260)
  for(const [edge,x,z,marks,count] of [[281085,-2727,7000.3,10,13],[279861,-2746.2,7006.8,0,11],
    [279071,-2742.1,7024.9,4,6],[280394,-2724,7019.7,8,11]]){
    const b=new Batch(),d=decor(),paint=g.courts!.paint.get(edge)!
    let dx=0,dz=0,n=0
    b.quad=(a,_,c,__,col)=>{
      if(col!==0xeee9da)return
      dx+=(a[0]+c[0])/2-x
      dz+=(a[2]+c[2])/2-z
      n++
    }
    roadSegment(b,d,g,w,edge)
    assert.equal(n,count)
    assert.ok(Math.hypot(dx,dz)/n<.65)
    assert.equal(paint.marks,marks)
    assert.equal(d.props.filter(o=>o.kind==='signal').length,marks?1:0)
  }
})

test('Перед переходами останавливаются оба потока. Маршрутка 329м видит ту же линию',()=>{
  for(const [edge,reverse] of [[280394,false],[279071,true]] as const){
    const p=g.courts!.paint.get(edge)!,stop=(reverse?p.backward:p.forward)!
    assert.ok(p.crossing&&stop)
    const crossing=reverse?g.len[edge]-p.crossing.at:p.crossing.at
    assert.ok(crossing-stop.line>2.8)
    const start={...g.point(edge,reverse?1:0),heading:g.heading(edge,reverse)}
    const red=signalRed(start.heading,0)?0:11
    for(const kind of ['sedan','bus'] as const){
      const flow=new Traffic(g),hero={...start,x:start.x-48,speed:0}
      flow.density=0
      flow.cars.push({...start,id:1,edge,from:reverse?g.b[edge]:g.a[edge],done:0,lane:0,kind,color:1,
        speed:13,cruise:1,steer:0,stop:0,phase:0,brake:false,active:true,patrol:false})
      const car=flow.cars[0]
      for(let k=0;k<480;k++)flow.simulate([hero],1/60,red+k/60)
      const gap=stop.line-car.done-CAR_SIZE[kind].length/2
      assert.ok(car.active&&car.speed<.04&&gap>.73&&gap<1)
      for(let k=0;k<120;k++)flow.simulate([hero],1/60,red+11+k/60)
      assert.ok(car.speed>4)
    }
  }
  const van=busLines(g).find(l=>l.route==='329м')!
  const line=g.courts!.paint.get(280394)!.forward!.line
  assert.ok(van.signals.some(({s})=>{
    const p=van.at(s),q=g.nearest(p,8,id=>id===280394)
    return q&&Math.abs(q.t*g.len[280394]-line)<1
  }))
})
