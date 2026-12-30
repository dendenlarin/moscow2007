import {metroDwell} from '../src/world/metro-time.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {city,fixture,json,model,roads} from './fixture.ts'
import {area,dir,distance,mix} from '../src/math.ts'
import {Commute} from '../src/game/commute.ts'
import {TransitRide} from '../src/game/transit.ts'
import {createMetro,metroPoint} from '../src/world/metro.ts'
import {registerMouths,southMouths,southPortals,southStreet} from '../src/world/metro-south.ts'
import {Batch} from '../src/render/batch.ts'
import {southMouth} from '../src/render/metro-south.ts'
import {yasenevoDecor,yasenevoFinish} from '../src/render/metro-yasenevo.ts'
import {clearOfRoads,type Prop} from '../src/render/streets.ts'
import {drape,type Point} from '../src/render/surface.ts'

const metro=createMetro(),get=(id:string)=>metro.stations.find(s=>s.id===id)!
const ko=get('konkovo'),ts=get('teplystan'),ya=get('yasenevo')
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-5,a+' ≠ '+b)

test('Девять точек archive дают 17 разных входов, включая длинный переход под Тарусской',async()=>{
  const world=city(),props:Prop[]=[],stairs=new Batch(),keys=new Set<number>()
  registerMouths(model,metro.stations)
  for(const [s,i,count] of [[ts,-4,9],[ya,-3,8]] as const){
    await world.load(s,250)
    const refs:number[]=[]
    let nodes=0
    for(const [kind,,,seed,u,v] of json('map/archive/'+i+'_7.bin')){
      if(kind!==14)continue
      const x=(20480*i+u)/10,z=(20480*7+v)/10,group=southStreet(x,z,seed)
      assert.ok(group)
      assert.equal(southStreet(x+1,z,seed),undefined)
      assert.deepEqual(southMouths(model,x,z,seed)?.map(p=>p.e.seed),group.map(f=>f.seed))
      nodes++
      for(const f of group){
        const e=metro.entrance(f.x,f.z)
        assert.ok(e&&e.seed===f.seed&&e.station===s.id)
        assert.ok(!keys.has(e.seed))
        keys.add(e.seed)
        refs.push(f.ref)
      }
    }
    assert.equal(nodes,s===ts?5:4)
    assert.deepEqual(refs.sort((a,b)=>a-b),Array.from({length:count},(_,i)=>i+1))
    const portals=southPortals(s)
    assert.equal(portals.length,count)
    for(const p of portals){
      const {e,top,bottom,half,ring}=p,axis=dir(e.inside.heading),run=distance(top,bottom)
      assert.ok(keys.has(e.seed)&&area(ring)<0,e.id)
      assert.equal(metro.exit(top.x,top.z),e)
      close(distance(e.inside,top),0)
      close(distance(e.outside,top),0)
      close(e.inside.y,model.ground(top.x,top.z))
      close(e.outside.y,e.inside.y)
      assert.ok(roads.stop(top,160,0),e.id)
      close((bottom.x-top.x)/run,axis.x)
      close((bottom.z-top.z)/run,axis.z)
      const tread=run/Math.round((top.y-bottom.y)/.155)
      assert.ok(tread>.28&&tread<.37,e.id)
      // Три метра перед порогом и оба парапета целиком вне зданий и проездов.
      for(let d=-3;d<run+.3;d+=.25)for(const edge of [-1,0,1]){
        if(d>0&&edge===0)continue
        const w=edge*(half+.3),x=top.x+d*axis.x-w*axis.z,z=top.z+d*axis.z+w*axis.x
        assert.ok(!world.blocked(x,z,.31)&&!world.onPath(x,z,.31,true)&&clearOfRoads(roads,x,z,.31),e.id)
      }
      const x=(top.x+bottom.x)/2,z=(top.z+bottom.z)/2
      assert.ok(model.cuts.blocked(x,z)&&!model.cuts.blocked(top.x,top.z))
      for(const y of [0,.024]){
        const patch:Point[]=[[-.1,-.1],[.1,-.1],[.1,.1],[-.1,.1]].map(([u,v])=>[x+u,y,z+v,0,0])
        const b=new Batch()
        b.level=null
        drape(b,patch,0xffffff,0)
        assert.equal(b.index.length,0,e.id)
      }
      southMouth(stairs,p,{props})
      close(distance(props.at(-1)!,bottom),.09)
    }
  }
  assert.equal(keys.size,17)
  assert.equal(props.length,17)
  assert.equal(stairs.level,0)
})

test('На обоих склонах перекрытия под грунтом, все марши доступны в обе стороны',()=>{
  for(const s of [ts,ya]){
    close(model.ground(s.x,s.z)-s.y,s===ts?10.5:9.5)
    for(const r of s.rooms){
      if(r.zone==='stairs'&&r.a.y>s.y||r.zone==='passage'&&Math.abs(r.a.z-r.b.z)<1)continue
      const n=Math.ceil(r.half) // Шаг поперёк перехода не больше двух метров.
      for(let j=0;j<=n;j++)for(const t of [0,.25,.5,.75,1]){
        const p=metroPoint(s,r.a.x+r.half*(2*j/n-1),mix(r.a.z,r.b.z,t))
        assert.ok(model.ground(p.x,p.z)>mix(r.a.y,r.b.y,t)+r.height+.3,s.name+' '+r.zone)
      }
    }
    for(const e of s.entrances){
      const dx=e.x-s.x,dz=e.z-s.z,x=dx*s.tz-dz*s.tx,z=dx*s.tx+dz*s.tz
      const hall=s.rooms.find(r=>r.zone==='passage'&&r.half>10&&r.a.z*z>0)!
      const cross=(hall.a.z+hall.b.z)/2
      const points=[{x,z},{x,z:cross},{x:0,z:cross},{x:0,z:0}]
      let y=e.inside.y
      for(const path of [points,[...points].reverse()]){
        for(let i=1;i<path.length;i++){
          const a=path[i-1],b=path[i],n=Math.ceil(distance(a,b)/.18)
          for(let j=0;j<=n;j++){
            const p=metroPoint(s,mix(a.x,b.x,j/n),mix(a.z,b.z,j/n))
            const f=metro.floor(p.x,p.z,y)
            assert.ok(f&&f.station===s.id&&Math.abs(f.y-y)<.12&&f.ceiling-f.y>2.3,e.id)
            y=f.y
          }
        }
        close(y,path===points?s.y:e.inside.y)
      }
    }
  }
})

test('Поворот к Ясеневу, продольный уклон и просвет над обеими колеями',()=>{
  for(const [a,b,length] of [[ko,ts,1831],[ts,ya,2195]] as const){
    const link=metro.tunnels.find(t=>t.north===a&&t.south===b)!
    assert.ok(Math.abs(link.length-length)<1)
    const trains=metro.trains.filter(t=>t.tunnel===link)
    assert.equal(trains.length,2)
    for(const [i,p] of link.sections.entries()){
      const prev=link.sections[i-1]??p
      if(i)assert.ok(Math.abs(p.y-prev.y)<.04*(p.distance-prev.distance))
      for(const t of trains)for(const f of [.25,.5,.75,1]){
        const d=mix(prev.distance,p.distance,f),q=t.at(t.side<0?d:link.length-d)
        assert.ok(model.ground(q.x,q.z)>q.y+3.38)
        const floor=metro.floor(q.x,q.z)
        if(floor)assert.ok(floor.y-q.y>3.45)
      }
    }
  }
})

test('Коньково — Тёплый Стан — Ясенево и обратно. Все 128 позиций у дверей и тот же вагон',()=>{
  for(const [from,to] of [[ko,ya],[ya,ko]]){
    const rides=metro.rides.filter(r=>r.from===from.id&&r.to===ts.id)
    assert.equal(rides.length,32)
    const onward=new Set<string>()
    for(const r of rides){
      const trip=new TransitRide(),frame={...r.departure,walking:true,metro:{board:metro.board,departure:()=>0},through:true}
      assert.equal(metro.board(r.departure.x,r.departure.z),r)
      assert.ok(trip.interact(frame))
      trip.update(r.duration,frame)
      const next=trip.metroRide!
      assert.equal(next.from,ts.id)
      assert.equal(next.to,to.id)
      assert.equal(next.car,r.car)
      assert.equal(metro.board(r.arrival.x,r.arrival.z),next)
      onward.add(next.id)
      close(trip.elapsed,-metroDwell)
      close(distance(r.pose(r.duration),next.pose(0)),0)
      close(r.pose(r.duration).y,next.pose(0).y)
      trip.update(metroDwell+next.duration+.01,{...frame,through:false})
      assert.ok(!trip.active)
      close(distance(trip.pose!,next.arrival),0)
      assert.equal(metro.floor(trip.pose!.x,trip.pose!.z)?.station,to.id)
    }
    assert.equal(onward.size,32)
  }
})

test('Ссылка на два перегона останавливает поездку точно на заказанной станции',()=>{
  const trip=new Commute(fixture().hero)
  for(const [from,to] of [[ko,ya],[ya,ko]]){
    assert.ok(trip.start(from.id,to.id,0))
    assert.ok(trip.hint.includes(to.name))
    assert.ok(trip.interact())
    const first=trip.ride.metroRide!
    assert.equal(first.to,ts.id)
    trip.update(first.duration-trip.ride.elapsed)
    const next=trip.ride.metroRide!
    assert.equal(next.to,to.id)
    assert.equal(trip.nextAction,'Выйти здесь')
    trip.update(metroDwell+next.duration+.01)
    assert.ok(!trip.ride.active&&trip.hero.inMetro)
    assert.equal(trip.station?.id,to.id)
    assert.equal(trip.floor?.zone,'platform')
  }
})

test('Колонны, облицовка и надписи у торцов конца 2009 года',()=>{
  for(const s of [ts,ya]){
    for(const sign of [-1,1]){
      const row=s.blocks.filter(o=>o.kind==='column'&&o.x===sign*2.95)
      assert.equal(row.length,26)
      for(const [i,o] of row.entries())close(o.z,6*i-75)
    }
    const b=new Batch(),tiles=new Batch(),labels=new Set<string>()
    yasenevoDecor(b,tiles,{put(_x,_y,_z,_a,_w,_h,text){labels.add(text)}},s)
    assert.ok(labels.has('К ПОЕЗДАМ  ↑')&&labels.has('ВЫХОД В ГОРОД  ↑'))
    assert.equal(labels.has('6 НОЯБРЯ 1987'),s===ts)
    assert.match([...labels].join(' '),s===ts?/Профсоюзная.*398/:/Тарусская.*Ясногорская/)
    assert.ok(b.pos.every(Number.isFinite)&&b.color.every(Number.isFinite))
    assert.ok(b.index.length>0&&b.index.length+tiles.index.length<30000)
    assert.equal(tiles.size>0,s===ts)
  }
  assert.notEqual(yasenevoFinish.teplystan.shade(16,16),yasenevoFinish.yasenevo.shade(16,16))
})
