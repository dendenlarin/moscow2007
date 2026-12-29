import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,model,roads} from './fixture.ts'
import {dir,distance,mix,type Vec} from '../src/math.ts'
import {createMetro,metroPoint,streetEntrance,trackOffset,type MetroStation} from '../src/world/metro.ts'
import {northBelt} from '../src/world/metro-north.ts'
import {clearOfRoads} from '../src/render/streets.ts'
import {Batch} from '../src/render/batch.ts'
import {northPlatform} from '../src/render/metro-north.ts'
import {MetroView} from '../src/render/metro.ts'

const metro=createMetro()
const find=(id:string)=>metro.stations.find(s=>s.id===id)!
const ok=find('oktyabrskaya'),sh=find('shabolovskaya'),len=find('leninsky')
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const sides=[-1,1] as const

test('Один павильон на станцию, ключи карты и свободная улица со стойкой М',async()=>{
  const world=city(),rows=json('map/archive/-1_1.bin')
  const shifted=createMetro((x,z)=>model.ground(x,z)+13)
  for(const [s,i,seed,depth] of [[sh,301,34508,46.5],[ok,303,2511,50]] as const){
    const [kind,,,key,u,v]=rows[i],e=s.entrances[0],{x,y,z,heading:h}=e.outside
    assert.deepEqual([kind,key,s.entrances.length,e.seed,e.x,e.z],[14,seed,1,seed,(u-20480)/10,(v+20480)/10])
    assert.equal(streetEntrance(e.x,e.z,seed)?.id,e.id)
    assert.equal(streetEntrance(e.x+1,e.z,seed),undefined)
    assert.equal(metro.entrance(x,z),e)
    assert.equal(metro.exit(e.inside.x,e.inside.z),e)
    close(distance(e.inside,e.outside),0)
    close(e.inside.y,y)
    close(Math.cos(h-e.inside.heading),-1)
    assert.ok((s===sh?1:-1)*dir(h).x>0)
    assert.equal(s.walls.filter(w=>w.glass).length,1)
    close(y,model.ground(x,z))
    close(s.y,model.ground(s.x,s.z)-depth)
    const moved=shifted.stations.find(t=>t.id===s.id)!
    close(moved.y,s.y+13)
    close(moved.entrances[0].inside.y,e.inside.y+13)
    await world.load(e.outside,100)
    assert.ok(!world.blocked(x,z,.31)&&clearOfRoads(roads,x,z,.31)&&roads.stop(e.outside,160,0))
    const curb=s===sh?{x:-695.19,z:3488.08}:{x:-471.83,z:2084.58}
    const n=Math.ceil(distance(curb,e.outside)/.18)
    for(let i=0;i<=n;i++){
      const a=mix(curb.x,x,i/n),b=mix(curb.z,z,i/n)
      assert.ok(!world.blocked(a,b,.31)&&!world.onTrack(a,b,.31)&&clearOfRoads(roads,a,b,.31))
    }
    assert.ok(sides.some(side=>{
      const a=x+side*1.86*Math.cos(h)-1.48*Math.sin(h),b=z+side*1.86*Math.sin(h)+1.48*Math.cos(h)
      return !world.blocked(a,b,.64)&&clearOfRoads(roads,a,b,.56)
    }))
  }
  assert.ok(!ok.entrances.some(e=>e.seed===15795))
  assert.ok(sh.tx>0&&ok.tx<0&&sh.tz>0&&ok.tz>0)
  assert.ok(distance(metroPoint(sh,trackOffset(sh),0),{x:-761.4,z:3340.3})<.05)
})

function walk(s:MetroStation,points:Vec[],y:number){
  const zones=new Set<string>()
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(distance(a,b)/.18))
    for(let j=0;j<=n;j++){
      const p=metroPoint(s,mix(a.x,b.x,j/n),mix(a.z,b.z,j/n)),f=metro.floor(p.x,p.z,y)
      assert.ok(f&&f.station===s.id&&Math.abs(f.y-y)<.35&&f.ceiling-f.y>2.3,s.name+' '+p.x+' '+p.z)
      zones.add(f.zone)
      y=f.y
    }
  }
  assert.equal(zones.size,4)
  return y
}

test('Из павильона по всем трём лентам через пилоны к обоим краям острова и обратно',()=>{
  for(const s of [ok,sh]){
    const r=s.rooms.find(r=>r.zone==='stairs')!,inside=s.entrances[0].inside
    const dx=inside.x-s.x,dz=inside.z-s.z
    const start={x:dx*s.tz-dz*s.tx,z:dx*s.tx+dz*s.tz}
    const sign=Math.sign(r.b.z),top=r.b.z+sign*1.1,foot=r.a.z-sign*1.1
    assert.equal(sign,s===sh?1:-1)
    const slope=Math.abs((r.b.y-r.a.y)/(r.b.z-r.a.z))
    assert.ok(slope>.52&&slope<.64)
    for(const lane of [-1,0,1]){
      const x=lane*r.half*2/3
      const way=[start,{x:0,z:start.z},{x:0,z:top},{x,z:top},{x,z:foot},{x:0,z:foot},{x:0,z:0}]
      for(const side of sides){
        const x=side*(s.halfWidth-.87)
        way.push({x,z:0},{x,z:-75},{x,z:75},{x,z:0},{x:0,z:0})
      }
      close(walk(s,way,inside.y),s.y)
      close(walk(s,way.reverse(),s.y),inside.y)
    }
    // Угол у кассы выходит за пределы старой отсечки 150 м.
    const q=metroPoint(s,3,start.z-1.6)
    if(s===ok)assert.ok(q.x-s.x>150)
    assert.equal(metro.floor(q.x,q.z,inside.y)?.zone,'passage')
    for(const o of s.blocks){
      const p=metroPoint(s,o.x,o.z)
      assert.equal(metro.floor(p.x,p.z,o.y),undefined)
    }
  }
  const behind=metroPoint(sh,0,sh.rooms[0].a.z-2)
  assert.equal(metro.floor(behind.x,behind.z),undefined)
})

test('Поручни непроходимы, боковые ленты довозят стоящего пассажира до площадки',()=>{
  for(const s of [ok,sh]){
    const r=s.rooms.find(r=>r.zone==='stairs')!,sign=Math.sign(r.b.z)
    const mid=(r.a.z+r.b.z)/2
    assert.equal(northBelt(s,metroPoint(s,0,mid)),0)
    for(const side of sides){
      const rail=metroPoint(s,side*r.half/3,mid)
      assert.equal(metro.floor(rail.x,rail.z),undefined)
      const p=metroPoint(s,side*r.half*2/3,mid)
      const up=side*sign<0
      let y=(r.a.y+r.b.y)/2
      for(let i=0;i<400;i++){
        const step=northBelt(s,p)*.25
        if(!step)break
        p.x+=s.tx*step
        p.z+=s.tz*step
        const f=metro.floor(p.x,p.z,y)
        assert.ok(f&&Math.abs(f.y-y)<.35&&(up?f.y>y:f.y<y))
        y=f.y
        if(f.zone!=='stairs')break
      }
      close(y,up?r.b.y:r.a.y)
    }
  }
})

test('Оба перегона идут на юг по +Z, на север по −Z, без разворотов и смены пути',()=>{
  for(const [north,south] of [[ok,sh],[sh,len]]){
    const link=metro.tunnels.find(t=>t.north===north&&t.south===south)!
    const trains=metro.trains.filter(t=>t.tunnel===link)
    assert.equal(trains.length,2)
    for(const [i,p] of link.sections.entries()){
      assert.ok(p.tz>0)
      if(i){
        const prev=link.sections[i-1],span=p.distance-prev.distance
        const angle=Math.atan2(p.tx*prev.tz-prev.tx*p.tz,p.tz*prev.tz+p.tx*prev.tx)
        assert.ok(p.z>prev.z&&span>0&&span<20&&Math.abs(p.y-prev.y)<span*.04)
        assert.ok(Math.abs(angle)<span/275)
      }
      for(const t of trains){
        const q=t.at(t.side<0?p.distance:link.length-p.distance)
        close(q.x,p.x+t.side*p.offset*p.tz)
        close(q.z,p.z-t.side*p.offset*p.tx)
        close(q.y,p.y)
        close(dir(q.heading).z,-t.side*p.tz)
      }
    }
    for(const t of trains){
      assert.equal(t.from,t.side<0?north:south)
      assert.equal(t.to,t.side<0?south:north)
      const rides=metro.rides.filter(r=>r.train===t)
      assert.equal(rides.length,32)
      for(const r of rides){
        assert.equal(metro.board(r.departure.x,r.departure.z),r)
        assert.equal(metro.floor(r.arrival.x,r.arrival.z)?.station,r.to)
      }
    }
  }
})

test('В пределах дальности виден один зал, указатели умещаются в атлас и ведут к действующим поездам',()=>{
  const view=new MetroView(metro)
  try{
    for(const s of [ok,sh]){
      const b=new Batch(),tiles=new Batch(),labels=new Set<string>()
      const signs={put(_x:number,_y:number,_z:number,_turn:number,_w:number,_h:number,text:string,bg?:string,ink?:string){
        labels.add([text,bg,ink].join('|'))
      }}
      assert.ok(northPlatform(b,tiles,signs,s,metro,()=>{}))
      assert.ok(b.pos.every(Number.isFinite)&&tiles.size>0)
      assert.ok(labels.size<=12) // 4 строки оставлены общим кассам, выходу и турникетам.
      for(const t of metro.trains.filter(t=>t.from===s))
        assert.ok([...labels].some(k=>k.startsWith(t.to.name.toUpperCase()+'|')))
      for(const p of [s.entrances[0].inside,s]){
        view.update(p.x,p.z,true)
        for(const other of metro.stations)assert.equal(!!view.scene.getObjectByName(other.name),s===other)
      }
    }
  }finally{view.dispose()}
})
