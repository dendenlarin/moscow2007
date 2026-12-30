import {metroDwell} from '../src/world/metro-time.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,model,roads} from './fixture.ts'
import {area,dir,distance,gridKey,mix} from '../src/math.ts'
import {createMetro,metroPoint} from '../src/world/metro.ts'
import {registerMouths,southMouths,southPortals,southStreet} from '../src/world/metro-south.ts'
import {TransitRide} from '../src/game/transit.ts'
import {Batch} from '../src/render/batch.ts'
import {clearOfRoads,type Decor,type Prop} from '../src/render/streets.ts'
import {PATH} from '../src/world/tiles.ts'
import {terrain} from '../src/render/land.ts'
import {drape,type Point} from '../src/render/surface.ts'
import {southMouth} from '../src/render/metro-south.ts'
import {belyaevoDecor,konkovoPlatform} from '../src/render/metro-belyaevo.ts'

const metro=createMetro(),get=(id:string)=>metro.stations.find(s=>s.id===id)!
const ka=get('kaluzhskaya'),be=get('belyaevo'),ko=get('konkovo')
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-5,a+' ≠ '+b)

test('Беляево и Коньково. 11 узлов карты, 18 открытых маршей и подходов',async()=>{
  const world=city(),keys=new Set<number>(),props:Prop[]=[],stairs=new Batch()
  const expected=new Set([...be.entrances,...ko.entrances].map(e=>e.seed))
  registerMouths(model,metro.stations)
  let count=0
  for(const [i,j] of [[-3,5],[-4,6]]){
    for(const [kind,,,seed,u,v] of json('map/archive/'+i+'_'+j+'.bin')){
      if(kind!==14)continue
      const x=(20480*i+u)/10,z=(20480*j+v)/10
      const group=southStreet(x,z,seed)
      if(!group||!expected.has(seed))continue
      count++
      assert.equal(southStreet(x+1,z,seed),undefined)
      assert.deepEqual(southMouths(model,x,z,seed)?.map(p=>p.e.seed),group.map(f=>f.seed))
      for(const f of group){
        assert.equal(metro.entrance(f.x,f.z)?.seed,f.seed)
        keys.add(f.seed)
      }
    }
  }
  assert.equal(count,11)
  assert.deepEqual(keys,expected)
  assert.equal(keys.size,18)
  for(const s of [be,ko]){
    await world.load(s,245)
    assert.equal(s.entrances.length,s===be?8:10)
    for(const p of southPortals(s)){
      const {top,bottom,e,ring,half}=p,axis=dir(e.inside.heading),run=distance(top,bottom)
      assert.ok(keys.has(e.seed)&&area(ring)<0,e.id)
      close(distance(e.inside,top),0)
      close(distance(e.outside,top),0)
      close(e.outside.y,model.ground(top.x,top.z))
      close(e.inside.y,e.outside.y)
      close((bottom.x-top.x)/run,axis.x)
      close((bottom.z-top.z)/run,axis.z)
      const tread=run/Math.round((top.y-bottom.y)/.155)
      assert.ok(tread>.28&&tread<.37,e.id)
      assert.equal(metro.exit(top.x,top.z),e)
      assert.ok(roads.stop(e.outside,160,0),e.id)
      const x=(top.x+bottom.x)/2,z=(top.z+bottom.z)/2,c=model.cuts
      assert.ok(c.blocked(x,z)&&!c.blocked(top.x,top.z),e.id)
      assert.ok(c.byCell.get(gridKey(Math.floor(x/c.size),Math.floor(z/c.size)))?.some(q=>q.stairs&&q.ring.length===8))
      // И грунт, и приподнятый тротуар должны исчезнуть внутри марша.
      for(const y of [0,.024]){
        const square:Point[]=[[-.1,-.1],[.1,-.1],[.1,.1],[-.1,.1]].map(([u,v])=>[x+u,y,z+v,0,0])
        const b=new Batch()
        b.level=null
        drape(b,square,0xffffff,0)
        assert.equal(b.index.length,0,e.id)
      }
      for(let d=-3;d<=run;d+=.3)for(const edge of [-1,0,1]){
        if(d>0&&edge===0)continue
        const w=edge*(half+.3),u=top.x+d*axis.x-w*axis.z,v=top.z+d*axis.z+w*axis.x
        assert.ok(!world.blocked(u,v,.31)&&!world.onPath(u,v,.31,true)&&clearOfRoads(roads,u,v,.31),e.id)
      }
      southMouth(stairs,p,{props})
      close(distance(props.at(-1)!,bottom),.09)
    }
  }
  assert.equal(props.length,18)
  assert.equal(stairs.level,0)
})

test('Коньково. Круглые стыки дорожек обрезаются по обоим краям лестницы 11969',async()=>{
  const world=city(),{top,bottom,e,half}=registerMouths(model,metro.stations).get(11969)!
  await world.load(top,180)
  const paths=world.at(top.x,top.z).filter(f=>f.kind===PATH&&f.style===4&&[44165,44163,30543,7208].includes(f.seed))
  assert.equal(paths.length,4)
  const d:Decor={walks:[],props:[],cars:[],plants:[],obstacles:[]}
  const axis=dir(e.inside.heading),run=distance(top,bottom)
  for(const f of paths){
    const b=new Batch()
    b.level=null
    terrain(b,d,roads,world,f)
    assert.ok(b.index.length>0)
    for(const i of b.index){
      const x=b.pos[3*i]-top.x,z=b.pos[3*i+2]-top.z
      const s=x*axis.x+z*axis.z,w=z*axis.x-x*axis.z
      assert.ok(s<=.151||s>=run-.001||Math.abs(w)>=half+.119,String(f.seed))
    }
  }
})

test('Подземные уровни, переход за Островитянова и обратный путь по каждому маршу',()=>{
  for(const s of [be,ko]){
    close(model.ground(s.x,s.z)-s.y,s===be?12:10.6)
    const halls=s.rooms.filter(r=>r.zone==='passage'&&r.half>3)
    assert.equal(halls.length,s===be?2:3)
    for(const r of s.rooms){
      if(r.zone==='stairs'&&r.a.y>s.y||r.zone==='passage'&&Math.abs(r.a.z-r.b.z)<1)continue
      for(const t of [0,.5,1])for(const u of [-1,-.5,0,.5,1]){
        const p=metroPoint(s,r.a.x+u*r.half,mix(r.a.z,r.b.z,t))
        assert.ok(model.ground(p.x,p.z)>mix(r.a.y,r.b.y,t)+r.height+.3,s.name)
      }
    }
    for(const e of s.entrances){
      const dx=e.x-s.x,dz=e.z-s.z,x=dx*s.tz-dz*s.tx,z=dx*s.tx+dz*s.tz
      const r=halls.reduce((a,b)=>Math.abs(a.a.z-z)<Math.abs(b.a.z-z)?a:b)
      const cross=(r.a.z+r.b.z)/2,way=[{x,z},{x,z:cross},{x:0,z:cross},{x:0,z:0}]
      let y=e.inside.y
      for(const path of [way,[...way].reverse()]){
        for(let i=1;i<path.length;i++){
          const a=path[i-1],b=path[i],n=Math.ceil(distance(a,b)/.19)
          for(let j=0;j<=n;j++){
            const p=metroPoint(s,mix(a.x,b.x,j/n),mix(a.z,b.z,j/n))
            const f=metro.floor(p.x,p.z,y)
            assert.ok(f&&f.station===s.id&&Math.abs(y-f.y)<.12&&f.ceiling-f.y>2.3,e.id)
            y=f.y
          }
        }
        close(y,path===way?s.y:e.inside.y)
      }
    }
  }
})

test('Калужская — Беляево — Коньково. Оба пути, 128 дверей и тот же вагон через Беляево',()=>{
  for(const [a,b,length] of [[ka,be,1855],[be,ko,1152]] as const){
    const link=metro.tunnels.find(t=>t.north===a&&t.south===b)!
    assert.ok(Math.abs(link.length-length)<1)
    const trains=metro.trains.filter(t=>t.tunnel===link)
    assert.equal(trains.length,2)
    for(const t of trains){
      assert.equal(t.from,t.side<0?a:b)
      for(const [i,p] of link.sections.entries()){
        const q=t.at(t.side<0?p.distance:link.length-p.distance)
        close(distance(p,q),p.offset)
        close(dir(q.heading).z,-t.side*p.tz)
        close(q.y,p.y)
        assert.ok(model.ground(q.x,q.z)>q.y+3.38)
        const f=metro.floor(q.x,q.z)
        if(f)assert.ok(f.y-q.y>3.45)
        if(i){
          const prev=link.sections[i-1]
          assert.ok(Math.abs(p.y-prev.y)<.04*(p.distance-prev.distance))
        }
      }
      const rides=metro.rides.filter(r=>r.train===t)
      assert.equal(rides.length,32)
      for(const r of rides){
        assert.equal(metro.board(r.departure.x,r.departure.z),r)
        assert.equal(metro.floor(r.arrival.x,r.arrival.z)?.station,r.to)
        close(distance(r.pose(r.duration),r.arrival),2.34)
        if(r.to!==be.id)continue
        const ride=new TransitRide(),frame={...r.departure,walking:true,metro:{board:metro.board,departure:()=>0},through:true}
        assert.ok(ride.interact(frame))
        ride.update(r.duration,frame)
        const onward=ride.metroRide!
        assert.equal(onward.to,t.side<0?ko.id:ka.id)
        assert.equal(onward.car,r.car)
        close(distance(r.pose(r.duration),onward.pose(0)),0)
        close(ride.elapsed,-metroDwell)
        ride.update(metroDwell+onward.duration+.01,{...frame,through:false})
        assert.equal(ride.active,false)
        close(distance(ride.pose!,onward.arrival),0)
      }
    }
  }
})

test('Два ряда по 26 опор, три ленты на севере Беляева и единый свод Конькова',()=>{
  assert.equal(be.blocks.filter(o=>o.kind==='column').length,52)
  assert.ok(!ko.blocks.some(o=>o.kind==='column'))
  const lifts=be.rooms.filter(r=>r.zone==='stairs'&&r.a.y===be.y&&r.a.z<0)
  assert.equal(lifts.length,3)
  for(const r of lifts){
    const z=(r.a.z+r.b.z)/2,p=metroPoint(be,r.a.x,z),rail=metroPoint(be,r.a.x+r.half,z)
    close(metro.floor(p.x,p.z)!.y,(r.a.y+r.b.y)/2)
    assert.equal(metro.floor(rail.x,rail.z),undefined)
  }
  const b=new Batch(),tiles=new Batch(),labels=new Set<string>()
  const signs={put(_x:number,_y:number,_z:number,_a:number,_w:number,_h:number,text:string){labels.add(text)}}
  belyaevoDecor(b,signs,be)
  assert.ok(labels.has('1974'))
  assert.ok(konkovoPlatform(b,tiles,signs,ko,metro,()=>{}))
  assert.ok(labels.has('КОНЬКОВО')&&labels.has('БЕЛЯЕВО'))
  assert.ok(b.pos.every(Number.isFinite)&&b.color.every(Number.isFinite)&&tiles.size>0)
})
