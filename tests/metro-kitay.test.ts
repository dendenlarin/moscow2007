import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,InstancedMesh,Matrix4,MeshBasicMaterial} from 'three'
import {city,json,model,roads} from './fixture.ts'
import {dir,distance,mix,type Vec} from '../src/math.ts'
import {createMetro,metroCars,metroPoint,trackOffset,type MetroStation} from '../src/world/metro.ts'
import {kitayFlights,kitayGate,kitayStreet} from '../src/world/metro-kitay-entrances.ts'
import {east,west} from '../src/world/metro-kitay.ts'
import {northBelt,northLanes} from '../src/world/metro-north.ts'
import {registerMouths,southMouths} from '../src/world/metro-south.ts'
import {bridgeZ,islandHalf,tretyakovHint} from '../src/world/metro-tretyakov.ts'
import {metroDwell,metroTime} from '../src/world/metro-time.ts'
import {CHUNK,HOUSE} from '../src/world/tiles.ts'
import {clearOfRoads} from '../src/render/streets.ts'
import {Batch} from '../src/render/batch.ts'
import {kitayPlatform,kitayRoom} from '../src/render/metro-kitay.ts'
import {metroDoorPair} from '../src/render/metro-tretyakov.ts'
import {kitayPath} from './helpers/metro-kitay.ts'

const metro=createMetro(),[kg,tr,ok]=metro.lines[6].stations,time=metroTime(metro)
const link=metro.tunnels.find(t=>t.north===kg&&t.south===tr)!
const trains=metro.trains.filter(t=>t.tunnel===link)
const point=(x:number,z:number)=>metroPoint(kg,x,z)
const across=(s:MetroStation,p:Vec)=>(p.x-s.x)*s.tz-(p.z-s.z)*s.tx
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-5,a+' ≠ '+b)

test('Шесть узлов конца 2009 года. Вырез, порог и подход на той же стороне улицы',async()=>{
  const world=city().forMap(),mouths=registerMouths(model,metro.stations)
  const archive=json('map/archive/0_-1.bin') as number[][]
  assert.deepEqual(kg.entrances.map(e=>e.seed),[36802,37289,36452,31114,31090,31174])
  // Лубянский проезд, Маросейка, Ильинские Ворота, Китайгородский
  // проезд, Солянский тупик у дома 1/4 и Славянская площадь.
  const edges=[310,8019,8655,320,143014,161074]
  for(const [i,e] of kg.entrances.entries()){
    const {mx:x,mz:z,seed}=kitayFlights[i]
    // В 0_-1 координаты записаны в дециметрах от угла (0, −CHUNK).
    assert.ok(archive.some(r=>r[0]===14&&r[3]===seed&&r[4]===Math.round(x*10)&&r[5]===Math.round((z+CHUNK)*10)),e.id)
    assert.equal(kitayStreet(x+1,z,seed),undefined)
    assert.equal(kitayStreet(x,z,seed+1),undefined)
    const [pin]=kitayStreet(x,z,seed)!
    close(distance(pin,e),0)
    const edge=edges[i],a=roads.a[edge],b=roads.b[edge]
    const side=(p:Vec)=>((p.x-roads.x[a])*(roads.z[b]-roads.z[a])-
      (p.z-roads.z[a])*(roads.x[b]-roads.x[a]))/roads.len[edge]
    assert.ok(side({x,z})*side(e)>0,e.id)
    assert.ok(distance(e,{x,z})<(seed===31090?5.8:8.1),e.id)
    const [p]=southMouths(model,x,z,seed)!
    assert.equal(p,mouths.get(seed))
    assert.equal(p.e,e)
    assert.equal(metro.entrance(e.x,e.z),e)
    assert.equal(metro.exit(e.x,e.z),e)
    assert.ok(roads.byStop(e,true))
    await world.load(e,45)
    const u=dir(e.inside.heading),run=distance(p.top,p.bottom)
    close(p.top.y,model.ground(e.x,e.z))
    assert.ok(!model.cuts.blocked(e.x,e.z))
    assert.ok(model.cuts.blocked(e.x+u.x*run*.5,e.z+u.z*run*.5))
    for(const k of [-1,0,1])for(let j=0;j<=32;j++){
      const d=mix(-2.3,run+.3,j/32),q=k*(p.half+.35)
      const x=e.x+u.x*d+u.z*q,z=e.z+u.z*d-u.x*q
      assert.ok(!world.has(x,z,HOUSE,.1)&&clearOfRoads(roads,x,z,.1),e.id)
      assert.ok(side({x,z})*side(e)>0,e.id)
    }
  }
})

test('Оба вестибюля соединены с обоими залами. Марши, эскалаторы и мостик проходимы туда и обратно',()=>{
  assert.equal(kg.rooms.filter(r=>r.zone==='lobby').length,2)
  assert.deepEqual(kg.rooms.map(r=>northLanes(kg,r)).filter(Boolean).sort(),[3,3,4])
  assert.equal(kg.blocks.filter(o=>o.kind==='column'&&o.y>kg.y&&o.z>0).length,4)
  for(const x of [0,-1.89,1.89]){
    const p=point(kitayGate+x,-110)
    assert.equal(metro.floor(p.x,p.z),undefined)
  }
  for(const x of [-2.835,-.945,.945,2.835])assert.ok(x*northBelt(kg,point(kitayGate+x,-110))<0)
  close(kg.y,model.ground(kg.x,kg.z)-29)
  const walk=(path:Vec[],h:number)=>{
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],n=Math.ceil(distance(a,b)/.19)
      for(let j=0;j<=n;j++){
        const f=metro.floor(mix(a.x,b.x,j/n),mix(a.z,b.z,j/n),h)
        assert.ok(f&&f.station===kg.id&&f.ceiling-f.y>2.3&&Math.abs(f.y-h)<.14)
        h=f.y
      }
    }
    return h
  }
  for(const hall of [west,east]){
    for(const e of kg.entrances){
      const path=kitayPath(kg,e,hall)
      close(walk(path,e.inside.y),kg.y)
      close(walk(path.reverse(),kg.y),e.inside.y)
      close(northBelt(kg,e),0)
    }
    for(const side of [-1,1]){
      close(northBelt(kg,point(hall+side*1.86,-83)),0)
      assert.ok(side*northBelt(kg,point(hall+side*1.86,90))<0)
    }
    const other=hall===west?east:west
    close(walk([point(hall,bridgeZ),point(other,bridgeZ)],kg.y),kg.y)
    close(walk([point(hall,-91.5),point(other,-91.5)],kg.y+5.4),kg.y+5.4)
    assert.match(tretyakovHint(kg,point(hall,0),'platform')!,hall===west?/Западный/:/Восточный/)
  }
  const p=point(west+islandHalf-.87,bridgeZ)
  assert.equal(metro.floor(p.x,p.z,kg.y)?.zone,'platform')
  assert.equal(metro.floor(p.x,p.z,kg.y+5)?.zone,'passage')
})

test('КРЛ на восточных кромках обоих островов. На юг двери справа, на север слева. М7 без посадки',()=>{
  assert.deepEqual([kg.id,tr.id,ok.id],['kitaygorod','tretyakovskaya','oktyabrskaya'])
  close(distance(metroPoint(tr,0,-tr.halfLength),{x:537.8,z:996.15}),0)
  close(distance(metroPoint(tr,0,tr.halfLength),{x:379.2,z:1007.05}),0)
  assert.equal(trains.length,2)
  const geometry=new BufferGeometry(),material=new MeshBasicMaterial()
  const left=new InstancedMesh(geometry,material,2),right=new InstancedMesh(geometry,material,2)
  const m=new Matrix4()
  for(const train of trains){
    const south=train.from===kg,c=south?west:east
    assert.equal(train.side,south?-1:1)
    const rides=metro.platformDoors(train.from.id).filter(r=>r.train===train)
    assert.equal(rides.length,32)
    for(const r of rides){
      const p=south?r.departure:r.arrival
      close(across(kg,p),c+islandHalf-.87)
      close(across(tr,south?r.arrival:r.departure),c+islandHalf-.87)
      const z=(p.x-kg.x)*kg.tx+(p.z-kg.z)*kg.tz
      const other=point(c-islandHalf+.87,z)
      assert.equal(metro.board(other.x,other.z),undefined)
      assert.equal(metro.board(r.departure.x,r.departure.z),r)
      assert.equal(metro.board(r.arrival.x,r.arrival.z)?.to,south?ok.id:undefined)
    }
    for(const distance of [0,link.length]){
      metroDoorPair(left,right,m,new Matrix4(),0,train,distance,1)
      for(const [mesh,k] of [[left,-1],[right,1]] as const){
        mesh.getMatrixAt(0,m)
        close(m.elements[12],south?-2.66:0)
        close(m.elements[14],k*.68)
        mesh.getMatrixAt(1,m)
        close(m.elements[12],south?0:-2.66)
        close(m.elements[14],0)
      }
    }
  }
  left.dispose();right.dispose();geometry.dispose();material.dispose()
})

test('Перегон под рекой. Плавная ось, зазор под переходами и сквозной ход через Третьяковскую',()=>{
  assert.ok(link.length>2063&&link.length<2065)
  for(const [i,p] of link.sections.entries()){
    if(!i)continue
    const a=link.sections[i-1],d=p.distance-a.distance
    const turn=Math.atan2(p.tx*a.tz-p.tz*a.tx,p.tx*a.tx+p.tz*a.tz)
    assert.ok(d>0&&d<18&&Math.abs(turn)<d/300&&Math.abs(p.y-a.y)<d*.025)
    for(const train of trains){
      const q=train.at(train.side<0?p.distance:link.length-p.distance)
      assert.ok(model.ground(q.x,q.z)-q.y>12)
      const f=metro.floor(q.x,q.z)
      if(f)assert.ok(f.y-q.y>3.45)
    }
  }
  for(const train of trains){
    const adj=metro.trains.find(t=>t.tunnel!==link&&t.side===train.side&&(t.from===tr||t.to===tr))!
    const [before,after]=train.from===kg?[train,adj]:[adj,train]
    const now=time.start(before)+metroDwell+before.duration
    assert.equal(time.at(tr,train.side,now)?.train,after)
    for(const d of metroCars){
      const p=before.at(before.tunnel.length+d),q=after.at(d)
      close(distance(p,q),0);close(p.y,q.y)
    }
  }
})

test('Два зала, четыре пути, отдельные наклонные галереи и закрытая копия марша Маросейки',()=>{
  const b=new Batch(),tiles=new Batch(),lid=new Batch(),offset=trackOffset(kg)
  const labels=new Set<string>(),tracks:number[][]=[]
  const signs={put(_x:number,_y:number,_z:number,_turn:number,_w:number,_h:number,t:string){labels.add(t)}}
  assert.ok(kitayPlatform(b,tiles,signs,kg,(_,a,d,covered)=>{
    if(!covered)tracks.push([a.x-a.offset,d.x+d.offset])
  }))
  assert.deepEqual(tracks,[[-offset,offset],[-2*offset,0]])
  assert.deepEqual([...labels],['КИТАЙ-ГОРОД'])
  assert.equal(kg.rooms.filter(r=>kitayRoom(b,r,lid)).length,6)
  for(const batch of [b,tiles,lid]){
    assert.ok(batch.size>0&&batch.pos.every(Number.isFinite)&&batch.normal.every(Number.isFinite))
    assert.ok(batch.index.every(n=>n>=0&&n<batch.size))
  }
})
