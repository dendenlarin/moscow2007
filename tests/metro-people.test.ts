import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {dist2} from '../src/math.ts'
import type {Commute} from '../src/game/commute.ts'
import {createMetro,metroCars,metroDoors,type MetroStation,type MetroTrain} from '../src/world/metro.ts'
import {metroTime,metroDwell,metroInterval} from '../src/world/metro-time.ts'
import {metroFlow,metroLook,metroSeat} from '../src/render/metro-flow.ts'
import {MetroPeople} from '../src/render/metro-people.ts'

const metro=createMetro((x,z)=>150+.002*x-.001*z),clock=metroTime(metro)
const ak=metro.stations.find(s=>s.id==='akademicheskaya')!
const sides=[-1,1] as const
const start=(s:MetroStation,side:MetroTrain['side'])=>clock.at(s,side,0)!.delta-metroDwell
const rotation=(at:ReturnType<MetroTrain['at']>)=>new T.Euler(-at.pitch,Math.PI-at.heading,0,'YXZ')

test('На слабой графике пассажиры у соседней двери остаются в кадре при выходе и посадке',()=>{
  const people=new MetroPeople(),scene=new T.Scene()
  const r=metro.rides.find(r=>r.id==='akademicheskaya-profsoyuznaya-3-0')!
  const p=r.departure,yaw=p.heading-.97
  const trip={metro,station:ak,hero:{motion:p},ride:{elapsed:0},cab:false} as Commute
  const eye={x:p.x-3.1*Math.sin(yaw),z:p.z+3.1*Math.cos(yaw),y:p.y+2}
  const at=r.train.at(r.car),start=clock.start(r.train)
  const local=new T.Matrix4().makeRotationFromEuler(rotation(at)).setPosition(at.x,at.y,at.z).invert()
  for(const t of [2.1,3.8]){
    people.update(scene,trip,eye,true,false,start+t,yaw)
    scene.updateMatrixWorld()
    let visible=false
    scene.traverseVisible(o=>{
      if(!(o instanceof T.SkinnedMesh))return
      const q=new T.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(local)
      if(Math.abs(q.z-metroDoors[1])<.17&&q.x>1&&q.x<2.1)visible=true
    })
    assert.ok(visible,'На пороге соседнего проёма в '+t+' с')
  }
  people.leave()
})

test('Оба пути М6 и М9. Сначала выпускают, затем садятся через открытый проём. Пол и кромки двух залов Третьяковской',()=>{
  for(const s of metro.stations)for(const side of sides){
    const from=metro.rides.filter(r=>r.train.from===s&&r.train.side===side)
    const to=metro.rides.filter(r=>r.train.to===s&&r.train.side===side)
    const base=start(s,side),board=new Set<number>(),exit=new Set<number>()
    for(let k=0;k<132;k++){
      const t=k<80?k*.075:metroDwell+(k-80)*.5
      const run=clock.at(s,side,base+t)!,platform:T.Vector3[]=[]
      metroFlow(metro,s,run,(at,p)=>{
        const x=Math.abs(p.x),near=Math.min(...metroDoors.map(d=>Math.abs(d-p.z)))
        assert.ok(Math.hypot(x,near)>.63,'Место для камеры')
        if(x>=1.9){
          const q=new T.Vector3(p.x,0,p.z).applyEuler(rotation(at)).add(at)
          const floor=metro.floor(q.x,q.z,s.y)
          assert.ok(floor?.station===s.id&&floor.zone==='platform'&&Math.abs(floor.y-q.y)<.001,s.name)
          for(const other of platform)assert.ok(dist2(other,q)>.9**2,s.name)
          platform.push(q)
        }else if(x>=1.16){
          assert.equal(run.doors,1)
          assert.ok(Math.abs(run.distance-(run.train.from===s?0:run.train.tunnel.length))<.001)
          const outgoing=run.delta<metroDwell/2
          if(outgoing)assert.ok(run.boarding&&!run.arrivalOnly)
          const d=metroDoors.find(z=>Math.abs(p.z-z)<.11)
          assert.ok(d!==undefined,s.name)
          const q=new T.Vector3(Math.sign(p.x)*2.34,0,d).applyEuler(rotation(at)).add(at)
          const ride=(outgoing?from:to).find(r=>dist2(outgoing?r.departure:r.arrival,q)<1e-6)
          assert.ok(ride,s.name)
          if(outgoing)board.add(ride.car)
          else exit.add(ride.car)
        }else if(run.delta<=0||run.delta>metroDwell)assert.equal(p.seated,1)
      })
    }
    assert.equal(board.size,from.length?metroCars.length:0)
    assert.equal(exit.size,to.length?metroCars.length:0)
  }
})

test('Ожидание у соседнего вагона продолжается при смене дальнего рейса. Закрытая дверь и сдвинутый состав',()=>{
  const base=start(ak,-1)
  const frame=(t:number)=>{
    const a:T.Vector3[]=[]
    metroFlow(metro,ak,clock.at(ak,-1,base+t)!,(at,p,style)=>{
      if(p.x>2)a[style]=new T.Vector3(p.x,0,p.z).applyEuler(rotation(at)).add(at)
    })
    return a
  }
  const jump=(metroInterval(ak.line)+metroDwell)/2
  const a=frame(jump-.001),b=frame(jump+.001)
  assert.ok(a.filter(Boolean).length>=6)
  a.forEach((v,i)=>assert.ok(dist2(v,b[i])<.004**2))
  let moving=0,waiting=0
  for(const t of [0,8]){
    metroFlow(metro,ak,clock.at(ak,-1,base+t)!,(_,p)=>{
      if(p.x>2&&p.speed>0)moving++
      if(p.x>2&&!p.speed)waiting++
    })
  }
  assert.ok(moving>=6&&waiting>=8)
  for(const t of [2,4])for(const override of [{doors:.82},{distance:.4},{boarding:false}]){
    const run={...clock.at(ak,-1,base+t)!,...override}
    metroFlow(metro,ak,run,(_,p)=>assert.ok(p.seated===1||p.x>2))
  }
})

test('Восемь пассажиров едут на своих местах до следующей станции, включая подъезд к конечной',()=>{
  for(const train of metro.trains){
    const {from,to,side}=train,depart=clock.start(train)+metroDwell
    for(const [s,t,d] of [[from,depart,0],[to,depart+train.duration,train.tunnel.length]] as const){
      const seen=new Set<number>()
      metroFlow(metro,s,clock.at(s,side,t)!,(car,p,style)=>{
        if(!p.seated)return
        const i=metroCars.findIndex(x=>dist2(car,train.at(d+x))<1e-6)
        assert.ok(i>=0)
        assert.equal(style,metroLook(metro,from,side,i))
        assert.deepEqual(p,metroSeat(i))
        seen.add(i)
      })
      assert.equal(seen.size,metroCars.length)
    }
  }
})

test('При посадке в любую из 32 дверей платформа не вытесняет пассажира своего вагона. Рюкзак внутри обшивки',()=>{
  const people=new MetroPeople(),scene=new T.Scene()
  for(const s of [metro.stations[0],ak]){
    const base=start(s,-1)
    const rides=metro.platformDoors(s.id).filter(r=>r.train.side===-1)
    for(const [index,r] of rides.entries()){
      const trip={metro,station:s,hero:{motion:r.departure},ride:{metroRide:r,elapsed:0},cab:false} as Commute
      for(const elapsed of [-.4,0,3]){
        trip.ride.elapsed=elapsed
        const eye=r.pose(elapsed)
        people.update(scene,trip,{...eye,y:eye.y+1.56},true,false,base+metroDwell+elapsed)
        scene.updateMatrixWorld()
        const at=r.train.at(r.train.state(elapsed).distance+r.car)
        const local=new T.Matrix4().makeRotationFromEuler(rotation(at)).setPosition(at.x,at.y,at.z).invert()
        const seat=metroSeat(metroCars.indexOf(r.car))
        let visible=0
        scene.traverseVisible(o=>{
          if(!(o instanceof T.SkinnedMesh))return
          const m=local.clone().multiply(o.matrixWorld),p=new T.Vector3().setFromMatrixPosition(m)
          if(Math.abs(p.z-seat.z)>.001||p.x<0||p.x>1.1)return
          visible++
          if(s===ak&&index===12){
            for(let j=0;j<o.geometry.attributes.position.count;j++){
              o.getVertexPosition(j,p).applyMatrix4(m)
              assert.ok(p.x<1.294&&p.y>-.005)
            }
          }
        })
        assert.equal(visible,1,r.id)
      }
    }
  }
  people.leave()
})

test('Ограниченный пул, повторный вход и переключение качества. В салоне места совпадают с диваном на уклоне',()=>{
  const people=new MetroPeople(),scene=new T.Scene(),seen=new Set<T.SkinnedMesh>()
  const r=metro.rides.find(r=>r.from==='vladykino'&&r.to==='petro'&&r.car===metroCars[3])!
  const base=clock.start(r.train),trip={metro,station:r.train.from,hero:{motion:r.departure},ride:{elapsed:0},cab:false} as Commute
  const frame=(t:number,low:boolean)=>{
    trip.ride.elapsed=t-metroDwell
    const eye=trip.ride.metroRide?r.pose(trip.ride.elapsed):r.departure
    people.update(scene,trip,{...eye,y:eye.y+1.56},low,false,base+t)
    scene.updateMatrixWorld()
    const active:T.Vector3[]=[]
    scene.traverseVisible(o=>{
      if(!(o instanceof T.SkinnedMesh))return
      seen.add(o)
      const point=new T.Vector3().setFromMatrixPosition(o.matrixWorld)
      assert.ok(dist2(eye,point)>.47**2)
      active.push(point)
    })
    assert.ok(active.length<=(low?10:16))
    return active
  }
  for(const low of [true,false,true]){
    trip.ride.metroRide=undefined
    for(let t=0;t<32;t+=.5)frame(t,low)
    people.update(scene,trip,r.departure,low,true,base)
    assert.equal(scene.children.length,0)
    trip.ride.metroRide=r
    for(let t=0;t<metroDwell;t+=.25)frame(t,low)
    const elapsed=r.duration*.5,car=r.train.at(r.train.state(elapsed).distance+r.car)
    assert.ok(Math.abs(car.pitch)>.001)
    const local=new T.Matrix4().makeRotationFromEuler(rotation(car)).setPosition(car.x,car.y,car.z).invert()
    const seats=frame(metroDwell+elapsed,low)
    assert.equal(seats.length,low?3:6)
    for(const p of seats){
      p.applyMatrix4(local)
      assert.ok(Math.abs(Math.abs(p.x)-1.035)<.001&&Math.abs(p.y)<.001)
      assert.ok(metroDoors.every(z=>Math.abs(z-p.z)>1.15))
    }
    trip.cab=true
    assert.equal(frame(metroDwell+elapsed,low).length,0)
    trip.cab=false
    people.leave()
    assert.equal(scene.children.length,0)
  }
  assert.ok(seen.size<=21)
})
