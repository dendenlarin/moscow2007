import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {city,json,model,roads} from './fixture.ts'
import {dir,distance,mix,type Vec} from '../src/math.ts'
import {portals} from '../src/world/academic.ts'
import {createMetro,metroDoors,metroPoint,trackOffset,type MetroStation} from '../src/world/metro.ts'
import {clearOfRoads} from '../src/render/streets.ts'
import {MetroView} from '../src/render/metro.ts'
import {route} from './helpers/metro-deep.ts'
import {kitayPath} from './helpers/metro-kitay.ts'

const metro=createMetro(),[kg,tr,ok,sh,len,ak,prof,ch,ka,be,ko,ts,ya,bi]=metro.stations
const close=(a:number,b:number,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)

test('Оси платформ по локальной карте, глубина от рельефа и независимость от высотного нуля',()=>{
  assert.deepEqual(metro.stations.map(s=>[s.id,s.depth,s.entrances.length]),[
    ['kitaygorod',29,6],['tretyakovskaya',46,1],['oktyabrskaya',50,1],['shabolovskaya',46.5,1],
    ['leninsky',16,4],['akademicheskaya',8.5,8],['profsoyuznaya',7,6],
    ['cheryomushki',8.5,8],['kaluzhskaya',10,10],['belyaevo',12,8],['konkovo',10.6,10],
    ['teplystan',10.5,9],['yasenevo',9.5,8],['novoyasenevskaya',7,2],
    ['altufyevo',9,8],['bibirevo',9.5,6],['otradnoe',9,8],['vladykino',10.5,2],
    ['petro',61,4],['timir',63.5,6],['dmit',59,4],['savel',52,5],['mendeleevskaya',48.5,3]
  ])
  for(const [s,north,south] of [
    [ak,{x:-2882.7,z:6856.4},{x:-2965.9,z:6992.3}],
    [prof,{x:-3549.2,z:7951.4},{x:-3634.9,z:8092.9}]
  ] as const){
    close(distance(metroPoint(s,0,-s.halfLength),north),0)
    close(distance(metroPoint(s,0,s.halfLength),south),0)
  }
  const shifted=createMetro((x,z)=>model.ground(x,z)+13)
  for(const [i,s] of metro.stations.entries()){
    close(s.y,model.ground(s.x,s.z)-s.depth)
    close(shifted.stations[i].y,s.y+13)
    close(dir(s.heading).x,s.tx);close(dir(s.heading).z,s.tz)
    assert.ok(([kg,sh,ts,ya,bi].includes(s)||['bibirevo','timir','dmit','savel','mendeleevskaya'].includes(s.id)?s.tx>0:s.tx<0)&&s.tz>0)
    // У обеих двухзальных станций центр между островами.
    assert.equal(metro.floor(s.x,s.z)?.zone,s===kg||s===tr||s.id==='timir'?undefined:'platform')
    assert.equal(metro.exit(s.x,s.z),undefined)
    assert.equal(metro.board(s.x,s.z),undefined)
  }
  assert.equal(ak.blocks.filter(o=>o.kind==='column').length,76)
  assert.equal(metro.floor(NaN,0),undefined)
  assert.equal(metro.entrance(0,0),undefined)
})

test('Каждый вход соответствует точке карты, выход ставит ноги вне стен, вырезов и асфальта',async()=>{
  const world=city(),nodes=new Set<string>()
  for(const [layer,i,j] of [['grounds',-2,3],['archive',-2,3],['archive',-1,2],['archive',-2,2],['archive',-1,1]] as const){
    for(const [kind,,,seed,x,z] of json('map/'+layer+'/'+i+'_'+j+'.bin')){
      if(kind===14)nodes.add([seed,(20480*i+x)/10,(20480*j+z)/10].join())
    }
  }
  assert.equal(new Set(metro.entrances.map(e=>e.id)).size,128)
  for(const e of metro.entrances){
    // Для сгруппированных маршей и смещённого входа Третьяковской
    // сверка с архивом есть в тестах соответствующих участков.
    if(e.station==='leninsky'&&e.seed>=65536){
      assert.ok(metro.entrances.some(v=>v.station===e.station&&v.seed===e.seed-65536))
    }else if([ok,sh,len,ak,prof].some(s=>s.id===e.station)){
      const {x,z}=e.marker??e
      assert.ok(nodes.has([e.seed,x,z].join()),e.id)
    }
    assert.equal(metro.entrance(e.x,e.z),e)
    assert.equal(metro.exit(e.inside.x,e.inside.z),e)
    const {x,y,z}=e.outside
    assert.equal(metro.entrance(x,z),e)
    close(y,model.ground(x,z))
    await world.load(e.outside,100)
    assert.ok(!world.blocked(x,z,.31),e.id)
    assert.ok(clearOfRoads(roads,x,z,.31),e.id)
  }
  for(const p of portals){
    const e=metro.entrance(p.node.x,p.node.z)!
    assert.equal(e.seed,p.seed)
    const outward=dir(e.outside.heading)
    close(outward.x,Math.sin(p.rotation))
    close(outward.z,Math.cos(p.rotation))
  }
})

function local(s:MetroStation,p:Vec){
  return {x:(p.x-s.x)*s.tz-(p.z-s.z)*s.tx,z:(p.x-s.x)*s.tx+(p.z-s.z)*s.tz}
}

test('С каждой верхней ступени через переход, кассы и открытый турникет до центра платформы и обратно',()=>{
  for(const s of metro.stations)for(const e of s.entrances){
    // Два зала и переход между ними проверяются в metro-tretyakov.test.ts.
    if(s===tr)continue
    const start=local(s,e.inside)
    if(s.plan){
      let y=e.inside.y
      for(const out of [false,true]){
        const path=route(s.plan.entrances[e.seed-1],out)
        if(!out)path.unshift(start)
        for(let i=1;i<path.length;i++){
          const a=path[i-1],b=path[i],n=Math.ceil(distance(a,b)/.19)
          for(let j=1;j<=n;j++){
            const p=metroPoint(s,mix(a.x,b.x,j/n),mix(a.z,b.z,j/n))
            const floor=metro.floor(p.x,p.z,y)
            assert.ok(floor&&Math.abs(floor.y-y)<.35,e.id+' '+JSON.stringify(p))
            y=floor.y
          }
        }
        close(y,out?e.inside.y:s.y)
      }
      continue
    }
    const cross=s.rooms.filter(r=>r.half>3&&r.zone==='passage'&&r.a.z*start.z>0)
      .reduce((a,b)=>Math.abs(a.a.z-start.z)<Math.abs(b.a.z-start.z)?a:b)
    const z=(cross.a.z+cross.b.z)/2
    const turn=s===bi?s.rooms.find(r=>r.zone==='stairs'&&distance(r.a,start)<.01)?.b:undefined
    const way=s===kg?kitayPath(s,e).map(p=>local(s,p)):s.id==='bibirevo'&&start.z>0?
      [start,{x:37,z:start.z},{x:37,z:97},{x:0,z:97},{x:0,z:0}]:
      [start,...(turn?[turn]:[]),{x:turn?.x??start.x,z},{x:0,z},{x:0,z:0}]
    if(s.id==='altufyevo'||s.id==='otradnoe')way.splice(-1,0,{x:0,z:Math.sign(z)*78},{x:1.55,z:Math.sign(z)*78},{x:1.55,z:0})
    const zones=new Set<string>()
    let y=e.inside.y
    for(const points of [way,[...way].reverse()]){
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(distance(a,b)/.19))
        for(let j=0;j<=n;j++){
          const p=metroPoint(s,mix(a.x,b.x,j/n),mix(a.z,b.z,j/n))
          const floor=metro.floor(p.x,p.z,y)
          assert.ok(floor,e.id+' '+JSON.stringify(p))
          assert.equal(floor.station,s.id)
          assert.ok(floor.ceiling-floor.y>2.3)
          assert.ok(Math.abs(floor.y-y)<.35,e.id)
          zones.add(floor.zone);y=floor.y
        }
      }
      close(y,points===way?s.y:e.inside.y)
    }
    assert.equal(zones.size,4)
  }
})

test('Пути, зазор вдоль края, все сплошные предметы и стены закрыты для ног',()=>{
  for(const s of metro.stations){
    for(const o of s.blocks){
      const p=metroPoint(s,o.x,o.z)
      assert.equal(metro.floor(p.x,p.z,o.y),undefined,s.name+' '+o.kind)
    }
    for(const w of s.walls){
      const p=metroPoint(s,(w.a.x+w.b.x)/2,(w.a.z+w.b.z)/2)
      const floor=metro.floor(p.x,p.z,w.a.y)
      assert.ok(!floor||(s===tr||s===kg)&&floor.zone==='passage'&&floor.y>w.a.y+2.4,s.name+' '+JSON.stringify(w))
    }
    for(const sign of [-1,1])for(let z=-75;z<=75;z+=.75){
      const at=(d:number)=>{
        const x=sign*trackOffset(s)-(s===tr||s===kg?1:sign)*d
        const p=metroPoint(s,x,z),floor=metro.floor(p.x,p.z,s.y)
        if(floor&&Math.abs(floor.y-s.y)<.35)return floor
      }
      assert.equal(at(2.34)?.zone,'platform')
      assert.equal(at(1.57),undefined)
      assert.equal(at(0),undefined)
    }
  }
})

test('Два непрерывных пути на перегон, касательные, высоты и рельсы совпадают на торцах',()=>{
  assert.equal(metro.tunnels.length,21)
  assert.deepEqual(metro.tunnels.map(t=>[t.north.id,t.south.id]),[[kg.id,tr.id],[tr.id,ok.id],[ok.id,sh.id],[sh.id,len.id],[len.id,ak.id],[ak.id,prof.id],[prof.id,ch.id],[ch.id,ka.id],[ka.id,be.id],[be.id,ko.id],[ko.id,ts.id],[ts.id,ya.id],[ya.id,bi.id],
    ['altufyevo','bibirevo'],['bibirevo','otradnoe'],['otradnoe','vladykino'],
    ['vladykino','petro'],['petro','timir'],['timir','dmit'],['dmit','savel'],['savel','mendeleevskaya']])
  for(const link of metro.tunnels){
    const [south,north]=metro.trains.filter(t=>t.tunnel===link)
    assert.equal(south.from,link.north);assert.equal(north.from,link.south)
    const path=link.sections
    close(path[0].distance,link.north.halfLength)
    close(path.at(-1)!.distance,link.length-link.south.halfLength)
    for(const [i,p] of path.entries()){
      const a=south.at(p.distance),b=north.at(link.length-p.distance)
      close(distance(a,b),2*p.offset)
      close(a.y,p.y);close(b.y,p.y)
      close(dir(a.heading).x,p.tx);close(dir(a.heading).z,p.tz)
      close(dir(b.heading).x,-p.tx);close(dir(b.heading).z,-p.tz)
      // Над путями проходит поперечный переход. В плане он пересекает
      // оси тоннелей, поэтому проверяем и вертикальный просвет.
      for(const q of [a,b]){
        const floor=metro.floor(q.x,q.z)
        if(floor)assert.ok(floor.y-q.y>3.45)
      }
      if(i){
        const prev=path[i-1]
        assert.ok(p.distance>prev.distance&&p.distance-prev.distance<20)
        assert.ok(Math.abs((p.y-prev.y)/(p.distance-prev.distance))<.04)
      }
    }
    for(const t of [south,north]){
      for(const [station,d,end] of [[t.from,t.from.halfLength,-t.side],[t.to,link.length-t.to.halfLength,t.side]] as const){
        const expected=metroPoint(station,t.side*trackOffset(station),end*station.halfLength)
        close(distance(t.at(d),expected),0)
        close(t.at(d).y,station.y)
        assert.ok(distance(t.at(d-.001),t.at(d+.001))<.003)
      }
    }
  }
})

test('Посадка в обе стороны, разгон после закрытия дверей и высадка на доступную сторону',()=>{
  assert.equal(metro.trains.length,42)
  assert.equal(metro.rides.length,42*8*4)
  assert.equal(new Set(metro.rides.map(r=>r.id)).size,metro.rides.length)
  for(const train of metro.trains){
    assert.equal(train.state(0).doors,1)
    assert.equal(train.state(train.duration).doors,1)
    let prev=0
    for(let i=0;i<=200;i++){
      const {distance:d,doors}=train.state(train.duration*i/200)
      assert.ok(d>=prev&&d<=train.tunnel.length&&doors>=0&&doors<=1)
      if(d>.001&&d<train.tunnel.length-.001)assert.equal(doors,0)
      prev=d
    }
    close(prev,train.tunnel.length)
  }
  for(const ride of metro.rides){
    const {departure:a,arrival:b,duration}=ride
    assert.equal(metro.board(a.x,a.z),ride)
    assert.equal(metro.floor(a.x,a.z)?.station,ride.from)
    assert.equal(metro.floor(b.x,b.z)?.station,ride.to)
    const start=ride.pose(0),end=ride.pose(duration)
    close(distance(start,a),2.34);close(distance(end,b),2.34)
    close(start.y,a.y+.025);close(end.y,b.y+.025)
    assert.equal(metro.board(start.x,start.z),undefined)
    const mid=ride.pose(duration/2)
    assert.ok(Object.values(mid).every(Number.isFinite))
    assert.equal(metro.floor(mid.x,mid.z),undefined)
    assert.ok(distance(mid,start)>480&&distance(mid,end)>480)
  }
})

// Считаем полную геометрию даже за спиной камеры. WebGL и DOM не нужны.
function sceneCost(view:MetroView){
  let draws=0,triangles=0
  view.scene.updateMatrixWorld(true)
  view.scene.traverseVisible(o=>{
    if(!(o instanceof T.Mesh))return
    const g=o.geometry as T.BufferGeometry
    assert.ok(g.getAttribute('position').array.every(Number.isFinite))
    assert.ok(o.matrixWorld.elements.every(Number.isFinite))
    const count=o instanceof T.InstancedMesh?o.count:1
    if(o instanceof T.InstancedMesh){
      assert.ok(count<=o.instanceMatrix.count)
      assert.ok(o.instanceMatrix.array.every(Number.isFinite))
    }
    draws++
    triangles+=g.index!.count/3*count
  })
  return {draws,triangles}
}

test('Сцена загружает только ближайший зал и видимые звенья, сохраняет внешних актёров',()=>{
  const view=new MetroView(metro),actor=new T.Group()
  view.scene.add(actor)
  try{
    assert.ok(view.camera.isPerspectiveCamera&&view.camera.near<.1)
    for(const s of metro.stations){
      view.update(s.x,s.z,true)
      const lite=sceneCost(view)
      assert.ok(lite.draws<=18&&lite.triangles<42000&&lite.triangles>1000,JSON.stringify(lite))
      view.update(s.x,s.z,false)
      const full=sceneCost(view)
      assert.ok(full.triangles>lite.triangles&&full.triangles<70000,JSON.stringify(full))
      view.update(s.x,s.z,true)
      assert.deepEqual(sceneCost(view),lite)
      for(const other of metro.stations)assert.equal(!!view.scene.getObjectByName(other.name),s===other)
      assert.equal(actor.parent,view.scene)
    }
    for(const link of metro.tunnels){
      const ride=metro.rides.find(r=>r.train.tunnel===link)!
      const t=ride.duration*.5,p=ride.pose(t)
      view.update(p.x,p.z,true,ride,t)
      for(const s of metro.stations)assert.equal(view.scene.getObjectByName(s.name),undefined)
      const cost=sceneCost(view)
      assert.ok(cost.draws<=16&&cost.triangles>500&&cost.triangles<25000,JSON.stringify(cost))
    }
  }finally{view.dispose()}
  assert.deepEqual(view.scene.children,[actor])
})

test('Пассажир сохраняет место у своей двери на кривой, створки раздвигаются вдоль вагона',()=>{
  const view=new MetroView(metro)
  const matrix=(name:string)=>{
    const obj=view.scene.getObjectByName(name),m=new T.Matrix4()
    assert.ok(obj instanceof T.InstancedMesh&&obj.count>0)
    obj.getMatrixAt(0,m)
    return m
  }
  try{
    for(const train of metro.trains){
      const ride=metro.rides.find(r=>r.train===train)!
      for(const f of [0,.28,.53,.78,1]){
        const t=f*ride.duration,p=ride.pose(t)
        view.update(p.x,p.z,true,ride,t)
        const inv=matrix('Вагоны').invert()
        const feet=new T.Vector3(p.x,p.y,p.z).applyMatrix4(inv)
        close(feet.x,0,.003);close(feet.y,.025,.003);close(feet.z,metroDoors[0],.003)
        const shift=train.state(t).doors*.68
        close(matrix('Левые створки').premultiply(inv).elements[14],-shift,.003)
        close(matrix('Правые створки').premultiply(inv).elements[14],shift,.003)
      }
    }
  }finally{view.dispose()}
})

test('Сиденья, днище и стойки не выступают из кузова на платформу',()=>{
  const view=new MetroView(metro)
  try{
    view.update(ak.x,ak.z)
    for(const name of ['Вагоны','Отделка салона']){
      const mesh=view.scene.getObjectByName(name) as T.InstancedMesh
      mesh.geometry.computeBoundingBox()
      const box=mesh.geometry.boundingBox!
      assert.ok(box.min.x>=-1.42&&box.max.x<=1.42,name+' '+box.min.x+'…'+box.max.x)
      assert.ok(box.min.z>=-9.3&&box.max.z<=9.3,name)
    }
  }finally{view.dispose()}
})
