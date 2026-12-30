import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,model,roads} from './fixture.ts'
import {dir,distance,mix,gridKey,type Vec} from '../src/math.ts'
import {createMetro,metroPoint,type MetroStation} from '../src/world/metro.ts'
import {registerMouths,southMouths,southEscalator,southPortals,southStreet} from '../src/world/metro-south.ts'
import {excavate,type Point} from '../src/render/surface.ts'
import {Batch} from '../src/render/batch.ts'
import {clearOfRoads,roadSegment,type Decor,type Prop,type WalkerLine} from '../src/render/streets.ts'
import {localWalks} from '../src/render/residents.ts'
import {sidewalk} from '../src/render/sidewalk.ts'
import {kaluzhskayaColumn,southDecor,southMouth} from '../src/render/metro-south.ts'

const metro=createMetro(),get=(id:string)=>metro.stations.find(s=>s.id===id)!
const prof=get('profsoyuznaya'),ch=get('cheryomushki'),ka=get('kaluzhskaya')
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-5,a+' ≠ '+b)
const local=(s:MetroStation,p:Vec)=>({
  x:(p.x-s.x)*s.tz-(p.z-s.z)*s.tx,z:(p.x-s.x)*s.tx+(p.z-s.z)*s.tz
})

test('Юг. Десять архивных точек дают 18 отдельных лестниц и свободных подходов',async()=>{
  const world=city(),keys=new Set<number>(),entries=[...ch.entrances,...ka.entrances]
  const installed=registerMouths(model,metro.stations)
  const orange=[...installed.values()].filter(p=>metro.lines[6].stations.some(s=>s.id===p.e.station))
  assert.equal(installed.size,92)
  assert.equal(orange.length,70)
  assert.equal(orange.filter(p=>!['akademicheskaya','profsoyuznaya'].includes(p.e.station)).length,56)
  assert.equal(registerMouths(model,metro.stations),installed)
  let nodes=0
  for(const [i,j] of [[-2,4],[-3,4],[-3,5]]){
    for(const [kind,,,seed,u,v] of json('map/archive/'+i+'_'+j+'.bin')){
      if(kind!==14)continue
      const x=(i*20480+u)/10,z=(j*20480+v)/10,flights=southStreet(x,z,seed)
      if(!flights||!entries.some(e=>e.seed===seed))continue
      nodes++
      assert.deepEqual(southMouths(model,x,z,seed)?.map(p=>p.e.seed),flights.map(f=>f.seed))
      assert.equal(southStreet(x+1,z,seed),undefined)
      for(const f of flights){
        const e=metro.entrance(f.x,f.z)
        assert.ok(e&&e.seed===f.seed)
        assert.ok(!keys.has(f.seed))
        keys.add(f.seed)
      }
    }
  }
  assert.equal(nodes,10)
  assert.equal(keys.size,18)
  assert.equal(entries.length,18)
  for(const s of [ch,ka]){
    await world.load(s,245)
    for(const {e,top,bottom,half} of southPortals(s)){
      assert.ok(keys.has(e.seed))
      const midX=(top.x+bottom.x)/2,midZ=(top.z+bottom.z)/2
      assert.ok(model.cuts.blocked(midX,midZ),e.id)
      // Проверка inside не зависит от обхода, а обрезка графики зависит.
      const square:Point[]=[[-.1,-.1],[.1,-.1],[.1,.1],[-.1,.1]].map(([u,v])=>[midX+u,0,midZ+v,0,0])
      const cuts=model.cuts.byCell.get(gridKey(Math.floor(midX/model.cuts.size),Math.floor(midZ/model.cuts.size)))!
      assert.equal(excavate(square,cuts).length,0,e.id)
      assert.ok(!model.cuts.blocked(top.x,top.z),e.id)
      close(distance(e.outside,top),0)
      close(distance(e.inside,top),0)
      close(e.outside.y,model.ground(top.x,top.z))
      close(e.inside.y,e.outside.y)
      assert.equal(metro.exit(top.x,top.z),e)
      const axis=dir(e.inside.heading),run=distance(top,bottom)
      const n=Math.round((top.y-bottom.y)/.155)
      assert.ok(run/n>.28&&run/n<.37)
      close((bottom.x-top.x)/run,axis.x)
      close((bottom.z-top.z)/run,axis.z)
      for(let d=-3;d<=run;d+=.3)for(const side of [-1,0,1]){
        const dx=side*(half+.26)
        const x=top.x+d*axis.x-dx*axis.z,z=top.z+d*axis.z+dx*axis.x
        if(d>0&&side===0)continue // После регистрации здесь вырез.
        assert.ok(!world.blocked(x,z,.1)&&clearOfRoads(roads,x,z,.31),e.id)
      }
    }
  }
})

test('Уличные маршруты обходят проём и борт, соседний тротуар остаётся',async()=>{
  const world=city(),mouths=registerMouths(model,metro.stations)
  // 81765 пересекает лестницу между контрольными точками. На 267928 задевает только габарит тела.
  // На 239301 в проём заходил короткий участок у конца линии.
  for(const [seed,id,minLength] of [[20736,81765,29],[20636,267928,16],[20636,267929,33],[82766,239301,45],[87608,251964,48]]){
    const {top}=mouths.get(seed)!
    await world.load(top,220)
    const d:Decor={walks:[],props:[],cars:[],plants:[],obstacles:[]},b=new Batch()
    b.level=null
    roadSegment(b,d,roads,world,id)
    assert.equal(d.walks.length,1)
    assert.equal(d.walks[0].kind,undefined)
    // Как при сборке квартала. Сначала обход предметов, затем проверка у лестницы.
    d.walks=d.walks.flatMap(l=>sidewalk(l,d,(x,z)=>world.blocked(x,z,.3),(x,z)=>!clearOfRoads(roads,x,z,.3))??[])
    localWalks(d.walks,top,d.cars,d.props,d.plants)
    assert.equal(d.walks.length,1,String(id))
    assert.ok(distance(d.walks[0].a,d.walks[0].b)>=minLength,String(id))
    for(const {a,b} of d.walks)assert.ok(!model.cuts.nearStairs(a.x,a.z,b.x,b.z,.66),String(id))
  }
})

test('У парапета учитываем ширину пары, у ожидающего только место ног',()=>{
  const {top,e,half}=registerMouths(model,metro.stations).get(20736)!
  const {x,z}=dir(e.inside.heading)
  const pt=(s:number,w:number)=>({x:top.x+s*x-w*z,z:top.z+s*z+w*x})
  const one:WalkerLine={a:pt(1,half+.9),b:pt(7,half+.9),style:2,phase:.5,kind:'walk'}
  const pair:WalkerLine={...one,kind:'pair'},wait:WalkerLine={...one,kind:'wait',b:pt(1,0)}
  const lines=[one,pair,wait,{...wait,a:pt(1,0)}]
  localWalks(lines,top,[],[],[])
  assert.deepEqual(lines,[wait,one])
})

test('Юг. С улицы до платформы и обратно, включая дальнюю пару за Обручева',()=>{
  for(const s of [ch,ka]){
    const halls=s.rooms.filter(r=>r.zone==='passage'&&r.half>10)
    assert.equal(halls.length,s===ch?2:3)
    for(const e of s.entrances){
      const start=local(s,e.inside),path=[start],zones=new Set<string>()
      const hall=halls.reduce((a,b)=>Math.abs(a.a.z-start.z)<Math.abs(b.a.z-start.z)?a:b)
      const z=(hall.a.z+hall.b.z)/2
      path.push({x:start.x,z},{x:0,z},{x:0,z:0})
      let y=e.inside.y
      for(const route of [path,path.slice().reverse()]){
        for(let i=1;i<route.length;i++){
          const a=route[i-1],b=route[i],n=Math.ceil(distance(a,b)/.19)
          for(let j=0;j<=n;j++){
            const p=metroPoint(s,mix(a.x,b.x,j/n),mix(a.z,b.z,j/n))
            const f=metro.floor(p.x,p.z,y)
            assert.ok(f&&f.station===s.id&&Math.abs(f.y-y)<.12,e.id+' '+JSON.stringify(p))
            assert.ok(f.ceiling-f.y>2.3)
            y=f.y;zones.add(f.zone)
          }
        }
        close(y,route===path?s.y:e.inside.y)
      }
      assert.equal(zones.size,4)
    }
  }
})

test('Юг. Ряды колонн, ограждения и непрерывные ленты у обоих торцов Калужской',()=>{
  for(const s of [ch,ka]){
    close(s.y,model.ground(s.x,s.z)-(s===ch?8.5:10))
    for(const side of [-1,1]){
      const row=s.blocks.filter(o=>o.kind==='column'&&side*o.x>0)
      assert.equal(row.length,s===ch?38:26)
      for(let i=1;i<row.length;i++)close(row[i].z-row[i-1].z,s===ch?4:6)
    }
    const lifts=s.rooms.filter(r=>southEscalator(s,r))
    assert.equal(lifts.length,s===ka?4:0)
    for(const r of lifts)for(let i=1;i<20;i++){
      const {x,z}=metroPoint(s,r.a.x,mix(r.a.z,r.b.z,i/20))
      close(metro.floor(x,z)!.y,mix(r.a.y,r.b.y,i/20))
      const rail=metroPoint(s,r.a.x-Math.sign(r.a.x)*r.half,mix(r.a.z,r.b.z,i/20))
      assert.equal(metro.floor(rail.x,rail.z),undefined)
    }
    for(const r of s.rooms){
      if(r.zone==='stairs'&&r.a.y>s.y||r.zone==='passage'&&Math.abs(r.a.z-r.b.z)<1)continue
      for(const t of [0,.5,1])for(const x of [-r.half,0,r.half]){
        const p=metroPoint(s,r.a.x+x,mix(r.a.z,r.b.z,t))
        assert.ok(mix(r.a.y,r.b.y,t)+r.height<model.ground(p.x,p.z),s.name)
      }
    }
  }
})

test('Юг. Две пары путей, уклон, габарит и 128 доступных дверей',()=>{
  for(const [a,b,metres] of [[prof,ch,1000],[ch,ka,1713]] as const){
    const link=metro.tunnels.find(t=>t.north===a&&t.south===b)!
    assert.ok(Math.abs(link.length-metres)<2)
    const south=metro.trains.find(t=>t.tunnel===link&&t.side===-1)!
    const north=metro.trains.find(t=>t.tunnel===link&&t.side===1)!
    assert.equal(south.from,a);assert.equal(north.from,b)
    for(const [i,p] of link.sections.entries()){
      const u=south.at(p.distance),v=north.at(link.length-p.distance)
      close(distance(u,v),2*p.offset)
      assert.ok(u.x<v.x&&u.z<v.z)
      close(dir(u.heading).z,p.tz);close(dir(v.heading).z,-p.tz)
      if(i){
        const prev=link.sections[i-1]
        assert.ok(p.distance>prev.distance&&Math.abs(p.y-prev.y)<.04*(p.distance-prev.distance))
      }
      for(const q of [u,v]){
        assert.ok(model.ground(q.x,q.z)>q.y+3.38)
        const floor=metro.floor(q.x,q.z)
        if(floor)assert.ok(floor.y-q.y>3.45)
      }
    }
    for(const train of [south,north]){
      const rides=metro.rides.filter(r=>r.train===train)
      assert.equal(rides.length,32)
      for(const r of rides){
        assert.equal(metro.board(r.departure.x,r.departure.z),r)
        assert.equal(metro.floor(r.arrival.x,r.arrival.z)?.station,train.to.id)
        close(distance(r.pose(r.duration),r.arrival),2.34)
      }
    }
  }
})

test('Юг. Наружные и внутренние марши совпадают, указатели соответствуют концу 2009 года',()=>{
  for(const s of [ch,ka]){
    const b=new Batch(),labels=new Set<string>(),props:Prop[]=[]
    southDecor(b,{put(_x,_y,_z,_angle,_w,_h,text){labels.add(text)}},s,metro)
    if(s===ka)for(const o of s.blocks)if(o.kind==='column')kaluzhskayaColumn(b,o)
    assert.ok(labels.has('К ст. МЕДВЕДКОВО'))
    assert.equal(labels.has('К ст. НОВОЯСЕНЕВСКАЯ'),metro.trains.some(t=>t.from===s&&t.side<0))
    assert.ok(![...labels].some(l=>/Воронцовская|БКЛ/i.test(l)))
    for(const p of southPortals(s)){
      southMouth(b,p,{props})
      close(distance(props.at(-1)!,p.bottom),.09)
    }
    assert.equal(props.length,s===ch?8:10)
    assert.ok(b.pos.every(Number.isFinite)&&b.color.every(Number.isFinite))
    assert.equal(b.level,0)
  }
})
