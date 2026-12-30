import test from 'node:test'
import assert from 'node:assert/strict'
import {InstancedMesh,Matrix4} from 'three'
import {city,fixture,json,model,roads} from './fixture.ts'
import {dir,distance,gridKey,type Vec} from '../src/math.ts'
import {Commute} from '../src/game/commute.ts'
import {idle} from '../src/game/physics.ts'
import {createMetro,metroPoint,trackOffset} from '../src/world/metro.ts'
import {northBelt} from '../src/world/metro-north.ts'
import {registerMouths,southMouths} from '../src/world/metro-south.ts'
import {bridgeZ,hallNorth,hallSouth,islandHalf,tretyakovStreet} from '../src/world/metro-tretyakov.ts'
import {excavate,type Point} from '../src/render/surface.ts'
import {clearOfRoads} from '../src/render/streets.ts'
import {Batch} from '../src/render/batch.ts'
import {MetroView} from '../src/render/metro.ts'
import {tretyakovPlatform,tretyakovRoom} from '../src/render/metro-tretyakov.ts'

const metro=createMetro(),tr=metro.stations.find(s=>s.id==='tretyakovskaya')!
const ok=metro.stations.find(s=>s.id==='oktyabrskaya')!
const point=(x:number,z:number)=>metroPoint(tr,x,z)
const local=(p:Vec)=>({x:(p.x-tr.x)*tr.tz-(p.z-tr.z)*tr.tx,z:(p.x-tr.x)*tr.tx+(p.z-tr.z)*tr.tz})
const close=(a:number,b:number,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
const offset=trackOffset

test('Один спуск у Климентовского переулка, верхняя ступень и вырез совпадают',async()=>{
  const [kind,,,seed,u,v]=json('map/archive/0_0.bin')[336]
  assert.deepEqual([kind,seed,u,v],[14,317,3573,10466])
  assert.equal(tretyakovStreet(357.3,1047.6,317),undefined)
  assert.equal(tretyakovStreet(583.8,854.7,21319),undefined)
  assert.equal(tr.entrances.length,1)
  const [e]=tr.entrances,{x,y,z}=e.outside
  assert.equal(metro.entrance(x,z),e)
  assert.equal(metro.entrance(u/10,v/10),undefined)
  assert.equal(metro.exit(x,z),e)
  close(distance(e.inside,e.outside),0)
  close(e.inside.y,y)
  close(Math.cos(e.inside.heading-e.outside.heading),-1)
  close(y,model.ground(x,z))
  close(tr.y,model.ground(tr.x,tr.z)-46)
  const shifted=createMetro((x,z)=>model.ground(x,z)+13).stations.find(s=>s.id===tr.id)!
  close(shifted.y,tr.y+13)
  close(shifted.entrances[0].inside.y,y+13)
  registerMouths(model,metro.stations)
  const [mouth]=southMouths(model,u/10,v/10,seed)!
  assert.equal(mouth.e,e)
  const {bottom,top}=mouth
  close(distance(top,e.inside),0)
  close((bottom.z-top.z)/distance(top,bottom),dir(e.inside.heading).z)
  const mx=(top.x+bottom.x)/2,mz=(top.z+bottom.z)/2
  assert.ok(model.cuts.blocked(mx,mz)&&!model.cuts.blocked(x,z))
  const {size,byCell}=model.cuts
  const cuts=byCell.get(gridKey(Math.floor(mx/size),Math.floor(mz/size)))!
  const square:Point[]=[[-.1,-.1],[.1,-.1],[.1,.1],[-.1,.1]].map(([u,v])=>[mx+u,0,mz+v,0,0])
  assert.equal(excavate(square,cuts).length,0)
  const world=city()
  await world.load(e.outside,100)
  assert.ok(roads.stop(e.outside,160,0))
  for(let d=0;d<=7;d+=.2)
    assert.ok(!world.blocked(x,z-d,.31)&&!world.onTrack(x,z-d,.31)&&clearOfRoads(roads,x,z-d,.31))
})

test('Перегон к Октябрьской, две колеи, 32 дверных проёма на направление',()=>{
  assert.deepEqual(metro.stations.slice(1,3),[tr,ok])
  const links=metro.tunnels.filter(t=>t.north===tr&&t.south===ok)
  assert.equal(links.length,1)
  const [link]=links
  assert.equal(link.north,tr)
  assert.equal(link.south,ok)
  assert.ok(link.length>1700&&link.length<1840)
  close(link.sections[0].offset,offset(tr))
  close(link.sections.at(-1)!.offset,offset(ok))
  for(let i=1;i<link.sections.length;i++){
    const p=link.sections[i],q=link.sections[i-1],len=p.distance-q.distance
    const turn=Math.atan2(p.tx*q.tz-q.tx*p.tz,p.tz*q.tz+p.tx*q.tx)
    assert.ok(p.tz>0&&len>0&&len<20&&Math.abs(turn)<len/275)
    assert.ok(Math.abs(p.y-q.y)<len*.04)
  }
  const trains=metro.trains.filter(t=>t.tunnel===link)
  assert.equal(trains.length,2)
  for(const t of trains){
    const outbound=t.from===tr
    assert.equal(t.side,outbound?-1:1)
    const rides=metro.rides.filter(r=>r.train===t)
    assert.equal(rides.length,32)
    for(const ride of rides){
      const {arrival:a,departure:d}=ride
      assert.equal(metro.board(d.x,d.z),ride)
      assert.equal(metro.floor(a.x,a.z,a.y)?.station,ride.to)
      close(distance(ride.pose(0),d),2.34)
      close(distance(ride.pose(ride.duration),a),2.34)
      const p=local(outbound?d:a)
      close(p.x,(outbound?hallNorth:hallSouth)+islandHalf-.87)
      const other=point((outbound?hallNorth:hallSouth)-islandHalf+.87,p.z)
      assert.equal(metro.board(other.x,other.z),undefined)
      if(!outbound)assert.equal(metro.board(a.x,a.z)?.to,'kitaygorod')
    }
  }
})

test('Переход над путями не перекрывает нижний зал, обе пары лент движутся независимо',()=>{
  const edge=point(-offset(tr)-2.34,bridgeZ)
  assert.equal(metro.floor(edge.x,edge.z,tr.y)?.zone,'platform')
  const high=metro.floor(edge.x,edge.z,tr.y+5)!
  assert.equal(high.zone,'passage')
  assert.ok(high.y-tr.y>3.7)
  for(const c of [hallNorth,hallSouth]){
    const rail=point(c+2.84/3,80)
    assert.equal(metro.floor(rail.x,rail.z),undefined)
    close(northBelt(tr,point(c,80)),0)
    for(const k of [-1,1]){
      assert.ok(k*northBelt(tr,point(c+k*1.86,80))<0)
      for(let z=-75;z<=75;z+=.25){
        const p=point(c+k*(islandHalf-.87),z)
        assert.equal(metro.floor(p.x,p.z,tr.y)?.zone,'platform')
      }
    }
  }
})

function walk(trip:Commute,...path:Vec[]){
  const m=trip.hero.motion
  for(const p of path){
    for(let i=0;i<1800&&distance(m,p)>.065;i++){
      const d=distance(m,p),h=Math.atan2(p.x-m.x,m.z-p.z),y=trip.y
      trip.walk({...idle,gas:Math.min(1,d*3),boost:d>1},h,1/60)
      assert.ok(trip.floor&&Math.abs(trip.y-y)<.35&&trip.floor.ceiling-trip.y>2.3)
    }
    assert.ok(distance(m,p)<.07,JSON.stringify([local(m),local(p)]))
    m.stop()
  }
  trip.update(.01)
}

test('Октябрьская → южный зал → пешком в оба зала → город → северный зал → Октябрьская',()=>{
  const {hero}=fixture(),trip=new Commute(hero),m=hero.motion
  assert.ok(trip.start(ok.id,tr.id,0)&&trip.interact())
  trip.update(trip.ride.metroRide!.duration-trip.ride.elapsed+.02)
  assert.equal(trip.station?.id,tr.id)
  assert.equal(trip.nextAction,'')
  close(local(m).x,hallSouth+islandHalf-.87)
  const south=point(hallSouth,bridgeZ),north=point(hallNorth,bridgeZ)
  walk(trip,point(local(m).x,17.6),point(hallSouth,17.6),south,north)
  close(trip.y,tr.y)
  walk(trip,south,point(hallSouth,130),point(0,130))
  const e=trip.station!.entrances[0]
  const street=[point(0,142),point(35.4,142),point(35.4,local(e.inside).z),e.inside]
  walk(trip,...street)
  assert.equal(trip.exit,e)
  trip.leave(e)
  assert.ok(!hero.inMetro&&trip.entrance===e&&trip.interact())
  walk(trip,...street.reverse(),point(0,130),point(-22.6,130),point(-22.6,127),
    point(hallNorth,118.6),point(hallNorth,1.6),point(-offset(tr)-2.34,1.6),point(-offset(tr)-2.34,2.76))
  const train=trip.ride.boarding!.train
  trip.update(trip.time.at(train.from,train.side,trip.now)!.wait)
  assert.ok(trip.hint.includes('Октябрьская')&&trip.interact())
  assert.equal(trip.ride.metroRide?.to,ok.id)
  trip.update(trip.ride.metroRide!.duration-trip.ride.elapsed+.02)
  assert.ok(!hero.riding&&hero.inMetro)
  assert.equal(trip.station?.id,ok.id)
  assert.equal(trip.floor?.zone,'platform')
})

test('На подходе к мостику можно идти в 30 см от оси без упора в невидимую кромку',()=>{
  const {hero}=fixture(),trip=new Commute(hero)
  for(const [x,sign] of [[hallSouth,-1],[hallNorth,1]]){
    assert.ok(trip.start(tr.id,ok.id,0))
    const u=x+sign*.30
    // От двери до южного зала идём по настоящему маршруту над путями.
    walk(trip,point(-offset(tr)-2.34,1.6),point(hallNorth,1.6),point(hallNorth,bridgeZ))
    if(x===hallSouth)walk(trip,point(hallSouth,bridgeZ))
    walk(trip,point(u,bridgeZ+4),point(u,bridgeZ-4),point(u,bridgeZ+4))
    close(trip.y,tr.y)
  }
})

test('Атлас не предлагает пересадок, нужный борт открывается у каждого из двух островов',()=>{
  const b=new Batch(),tiles=new Batch(),labels=new Set<string>()
  let atStreet=false
  const signs={put(_x:number,_y:number,_z:number,_turn:number,_w:number,_h:number,text:string,bg?:string,ink?:string){
    if(text==='К ПОЕЗДАМ  →'&&_turn===-Math.PI/2){
      const e=tr.entrances[0],start=local(e.inside)
      // Табличка висит за нижней ступенью, под перекрытием перехода.
      assert.ok(_x-start.x>9.36&&_x-start.x<10.5&&Math.abs(_z-start.z)<.01)
      assert.ok(_y<e.inside.y-1.6&&_y>e.inside.y-2.6)
      atStreet=true
    }
    labels.add([text,bg,ink].join('|'))
  }}
  assert.ok(tretyakovPlatform(b,tiles,signs,tr,metro,()=>{}))
  for(const r of tr.rooms)tretyakovRoom(b,r)
  assert.ok(tiles.size>0&&b.pos.every(Number.isFinite)&&tiles.pos.every(Number.isFinite))
  assert.ok(atStreet)
  assert.ok(labels.size<=12&&[...labels].some(l=>l.startsWith('ОКТЯБРЬСКАЯ|')))
  assert.ok([...labels].some(l=>l.startsWith('КИТАЙ-ГОРОД|')))
  assert.ok(![...labels].some(l=>/ПЕРЕСАД|КАЛИНИНСК|МАРКСИСТ|НОВОКУЗНЕЦ|ТОЛЬКО ВЫСАДКА/.test(l)))
  const view=new MetroView(metro)
  try{
    for(const from of [tr,ok]){
      const ride=metro.rides.find(r=>r.from===from.id&&r.to===(from===tr?ok:tr).id)!
      for(const t of [0,ride.duration]){
        const p=ride.pose(t)
        view.update(p.x,p.z,true,ride,t)
        const car=view.scene.getObjectByName('Вагоны'),leaf=view.scene.getObjectByName('Левые створки')
        assert.ok(car instanceof InstancedMesh&&leaf instanceof InstancedMesh)
        assert.equal(leaf.count,car.count*2)
        const inv=new Matrix4(),open=new Matrix4(),closed=new Matrix4()
        car.getMatrixAt(0,inv);inv.invert()
        leaf.getMatrixAt(0,open);leaf.getMatrixAt(1,closed)
        open.premultiply(inv);closed.premultiply(inv)
        close(open.elements[14],-.68,.003)
        close(closed.elements[14],0,.003)
        const reverse=from===tr&&t===0
        close(open.elements[12],reverse?-2.66:0,.003)
        close(closed.elements[12],reverse?0:-2.66,.003)
      }
    }
  }finally{view.dispose()}
})
