import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,model,roads} from './fixture.ts'
import {area,dir,distance,mix,project} from '../src/math.ts'
import {createMetro,metroPoint,trackOffset} from '../src/world/metro.ts'
import {registerMouths,southMouths,southPortals,southStreet} from '../src/world/metro-south.ts'
import {TransitRide} from '../src/game/transit.ts'
import {Batch} from '../src/render/batch.ts'
import {clearOfRoads,type Prop} from '../src/render/streets.ts'
import {southMouth} from '../src/render/metro-south.ts'
import {bitzaPlatform} from '../src/render/metro-bitza.ts'

const metro=createMetro(),bi=metro.stations.find(s=>s.id==='novoyasenevskaya')!
const ya=metro.stations.find(s=>s.id==='yasenevo')!
const close=(x:number,y:number,tolerance=1e-5)=>assert.ok(Math.abs(x-y)<tolerance,x+' ≠ '+y)

test('Один знак 2009 года, два старых павильона и независимые пороги',async()=>{
  const world=city(),props:Prop[]=[],batch=new Batch()
  await world.load(bi,240)
  const nodes=json('map/archive/-3_8.bin').filter(([kind]:number[])=>kind===14)
  assert.deepEqual(nodes,[[14,0,0,11380,19081,1488]])
  const [,,,seed,u,v]=nodes[0],x=(u-3*20480)/10,z=(v+8*20480)/10
  const keys=[11380,76916]
  assert.deepEqual(southStreet(x,z,seed)?.map(e=>[e.ref,e.seed]),[[2,11380],[3,76916]])
  assert.equal(southStreet(x+.2,z,seed),undefined)
  assert.equal(southStreet(x,z+.2,seed),undefined)
  registerMouths(model,metro.stations)
  const mouths=southMouths(model,x,z,seed)!
  assert.deepEqual(mouths.map(p=>p.e.seed),keys)
  assert.deepEqual(bi.entrances.map(e=>e.seed),keys)
  const upper=[project(55.6014492,37.5529567),project(55.6019462,37.5527661)]
  for(const [i,p] of mouths.entries()){
    const {e,top,bottom,half,ring}=p,axis=dir(e.inside.heading),run=distance(top,bottom)
    close(distance(top,upper[i]),0,.01)
    close(top.y,model.ground(top.x,top.z))
    for(const door of [e.inside,e.outside]){
      close(distance(top,door),0)
      close(top.y,door.y)
    }
    assert.equal(metro.entrance(top.x,top.z),e)
    assert.equal(metro.exit(top.x,top.z),e)
    assert.ok(roads.stop(top,160,0))
    close((bottom.x-top.x)/run,axis.x)
    close((bottom.z-top.z)/run,axis.z)
    close(run/Math.round((top.y-bottom.y)/.155),.325)
    assert.ok(area(ring)<0&&!model.cuts.blocked(top.x,top.z))
    assert.ok(model.cuts.blocked((top.x+bottom.x)/2,(top.z+bottom.z)/2))
    for(let d=-3;d<=run;d+=.25)for(const edge of [-1,0,1]){
      if(d>0&&!edge)continue
      const w=edge*(half+.3),a=top.x+d*axis.x-w*axis.z,b=top.z+d*axis.z+w*axis.x
      assert.ok(!world.blocked(a,b,.31)&&!world.onPath(a,b,.31,true)&&clearOfRoads(roads,a,b,.31),e.id)
    }
    const first=batch.pos.length
    southMouth(batch,p,{props})
    assert.ok(batch.pos.slice(first).some((v,j)=>j%3===1&&v>top.y+2.7),'Нет кровли '+e.id)
    close(distance(props.at(-1)!,bottom),.09)
  }
  assert.equal(props.length,2)
  assert.ok(batch.level===0&&batch.pos.every(Number.isFinite))
})

test('От каждого порога через единственный вестибюль на остров и обратно',()=>{
  close(model.ground(bi.x,bi.z)-bi.y,7)
  const lobbies=bi.rooms.filter(r=>r.zone==='lobby')
  assert.equal(lobbies.length,1)
  assert.ok(lobbies[0].a.z<0)
  const hall=bi.rooms.find(r=>r.zone==='passage'&&r.half>5)!
  const cross=(hall.a.z+hall.b.z)/2
  for(const r of bi.rooms){
    const {a,b,half,height}=r
    // Улица и площадка за её порогом находятся внутри павильона.
    if(r.zone==='stairs'&&a.y>bi.y||r.zone==='passage'&&distance(a,b)<1)continue
    const n=Math.ceil(distance(a,b)),m=Math.ceil(2*half)
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const p=metroPoint(bi,mix(a.x,b.x,i/n)+half*(2*j/m-1),mix(a.z,b.z,i/n))
      assert.ok(model.ground(p.x,p.z)>mix(a.y,b.y,i/n)+height+.3,r.zone)
    }
  }
  const runs=bi.rooms.filter(r=>r.zone==='stairs'&&r.a.y>bi.y)
  assert.equal(runs.length,2)
  for(const [i,{e}] of southPortals(bi).entries()){
    const {a,b}=runs[i],path=[a,b,{x:b.x,z:cross},{x:0,z:cross},{x:0,z:0}]
    close(distance(e,metroPoint(bi,a.x,a.z)),0)
    const zones=new Set<string>()
    let y=e.inside.y
    for(const way of [path,[...path].reverse()]){
      for(let j=1;j<way.length;j++){
        const u=way[j-1],v=way[j],n=Math.ceil(distance(u,v)/.18)
        for(let k=0;k<=n;k++){
          const p=metroPoint(bi,mix(u.x,v.x,k/n),mix(u.z,v.z,k/n)),f=metro.floor(p.x,p.z,y)
          assert.ok(f&&f.station===bi.id&&Math.abs(f.y-y)<.12&&f.ceiling-f.y>2.3,e.id)
          zones.add(f.zone)
          y=f.y
        }
      }
      close(y,way===path?bi.y:e.outside.y)
    }
    assert.equal(zones.size,4)
  }
  const closed=metroPoint(bi,0,bi.halfLength+.1)
  assert.equal(metro.floor(closed.x,closed.z),undefined)
})

test('Ясенево — Новоясеневская. Оба пути, 64 двери и высадка на конечной',()=>{
  const link=metro.tunnels.find(t=>t.north===ya&&t.south===bi)!
  assert.equal(metro.lines[6].stations.at(-1),bi)
  assert.ok(!metro.tunnels.some(t=>t.north===bi))
  close(link.length,1449,.5)
  const trains=metro.trains.filter(t=>t.tunnel===link)
  assert.equal(trains.length,2)
  for(const t of trains){
    for(const [i,p] of link.sections.entries()){
      const q=t.at(t.side<0?p.distance:link.length-p.distance)
      close(distance(p,q),trackOffset(bi))
      close(q.y,p.y)
      close(dir(q.heading).x,-t.side*p.tx)
      close(dir(q.heading).z,-t.side*p.tz)
      for(const w of [-2.47,0,2.47]){
        const x=q.x+w*p.tz,z=q.z-w*p.tx
        assert.ok(model.ground(x,z)>q.y+3.68)
      }
      const f=metro.floor(q.x,q.z)
      if(f)assert.ok(f.y-q.y>3.45)
      if(!i)continue
      const prev=link.sections[i-1],span=p.distance-prev.distance
      assert.ok(Math.abs(p.y-prev.y)<span*.04)
      assert.ok(Math.hypot(p.tx-prev.tx,p.tz-prev.tz)<span/300)
    }
    const rides=metro.rides.filter(r=>r.train===t)
    assert.equal(rides.length,32)
    for(const r of rides){
      assert.equal(metro.board(r.departure.x,r.departure.z),r)
      assert.equal(metro.floor(r.arrival.x,r.arrival.z)?.station,r.to)
      close(distance(r.pose(r.duration),r.arrival),2.34)
      const ride=new TransitRide(),frame={...r.departure,walking:true,metro:{board:metro.board,departure:()=>0},through:true}
      assert.ok(ride.interact(frame))
      ride.update(r.duration,frame)
      if(t.to===bi){
        assert.equal(ride.active,false)
        close(distance(ride.pose!,r.arrival),0)
      }else{
        const onward=ride.metroRide!
        assert.equal(onward.from,ya.id)
        assert.equal(onward.to,metro.stations[metro.stations.indexOf(ya)-1].id)
        assert.equal(onward.car,r.car)
        close(distance(r.pose(r.duration),onward.pose(0)),0)
      }
    }
  }
})

test('Два ряда по 26 опор, тупик и ограда юго-восточного торца',()=>{
  for(const side of [-1,1]){
    const row=bi.blocks.filter(o=>o.kind==='column'&&o.x===side*2.95)
    assert.equal(row.length,26)
    row.forEach((o,i)=>{close(o.z,6*i-75);close(o.w,.6)})
  }
  const b=new Batch(),tiles=new Batch(),labels=new Set<string>(),segments:number[][]=[]
  const signs={put(_x:number,_y:number,_z:number,_turn:number,_w:number,_h:number,text:string){labels.add(text)}}
  assert.ok(bitzaPlatform(b,tiles,signs,bi,(_,a,d,covered)=>segments.push([a.z,d.z,+covered])))
  const l=bi.halfLength
  assert.deepEqual(segments,[[-l,l,0],[l,l+45,1]])
  assert.ok(labels.has('НОВОЯСЕНЕВСКАЯ')&&labels.has('ПРОХОД ЗАКРЫТ')&&labels.has('ПОСАДКИ НЕТ'))
  assert.ok((b.index.length+tiles.index.length)/3<1000)
  for(const mesh of [b,tiles])assert.ok(mesh.size>0&&mesh.pos.every(Number.isFinite)&&mesh.color.every(Number.isFinite))
})
