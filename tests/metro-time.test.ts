import test from 'node:test'
import assert from 'node:assert/strict'
import {createMetro,metroCars} from '../src/world/metro.ts'
import {metroDwell,metroInterval,metroTime} from '../src/world/metro-time.ts'

const metro=createMetro(()=>0),time=metroTime(metro)
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)

test('Прямой старт, поздняя посадка и пропуск поезда на каждом пути М6 и М9',()=>{
  assert.equal(metro.trains.length,40)
  for(const train of metro.trains){
    const {from,side}=train,start=time.start(train),period=metroInterval(from.line)
    for(const n of [0,-1,1,100000]){
      const now=start+n*period
      assert.equal(time.board(train,now),-metroDwell)
      for(const dt of [-.9,-.001,0,1.2,metroDwell-.001,metroDwell,metroDwell+.9,period-2]){
        const run=time.at(from,side,now+dt)!,elapsed=time.board(train,now+dt)
        const open=dt>=0&&dt<metroDwell
        assert.equal(run.boarding,open)
        assert.equal(run.arrivalOnly,false)
        close(run.wait,open?0:dt<0?-dt:period-dt)
        if(open){
          assert.equal(run.train,train)
          assert.equal(run.doors,1)
          close(run.distance,0)
          close(run.delta,metroDwell-dt)
          close(run.elapsed,dt-metroDwell)
          close(elapsed!,run.elapsed)
        }else{
          assert.equal(elapsed,undefined)
          close(time.board(train,now+dt+run.wait)!,-metroDwell)
        }
        if(dt===-.9||dt===metroDwell+.9)assert.ok(run.doors>0&&run.doors<1)
      }
    }
  }
})

test('Один ход часов в обоих направлениях. На стыке сохраняются путь, вагон и время',()=>{
  let joints=0,ends=0
  for(const line of [6,9] as const)for(const side of [-1,1] as const){
    const order=[...metro.lines[line].stations]
    if(side>0)order.reverse()
    const first=metro.trains.find(t=>t.from===order[0]&&t.side===side)!
    let now=time.start(first)
    for(const [i,station] of order.slice(1).entries()){
      const run=time.at(order[i],side,now)!,train=run.train
      assert.equal(train.from,order[i])
      assert.equal(train.to,station)
      assert.equal(train.side,side)
      close(run.delta,metroDwell)
      now+=metroDwell
      for(const dt of [.001,.9,2,4,8,11]){
        const leaving=time.at(order[i],side,now+dt)!
        const arriving=time.at(station,side,now+train.duration-dt)!
        assert.equal(leaving.train,train)
        assert.equal(arriving.train,train)
        close(leaving.delta,-dt)
        close(arriving.delta,metroDwell+dt)
        close(leaving.elapsed,dt)
        close(arriving.elapsed,train.duration-dt)
        for(const [state,t] of [[leaving,dt],[arriving,train.duration-dt]] as const){
          close(state.distance,train.state(t).distance)
          close(state.doors,train.state(t).doors)
        }
      }
      now+=train.duration
      const at=time.at(station,side,now)!
      close(at.delta,metroDwell)
      if(station===order.at(-1)){
        ends++
        assert.ok(at.arrivalOnly&&!at.boarding)
        assert.equal(at.wait,Infinity)
        continue
      }
      joints++
      assert.ok(at.boarding)
      assert.equal(at.train.from,station)
      assert.equal(at.train.to,order[i+2])
      close(time.board(at.train,now+.017)!,.017-metroDwell)
      for(const car of metroCars){
        const a=train.at(train.tunnel.length+car),b=at.train.at(at.distance+car)
        close(a.x,b.x);close(a.y,b.y);close(a.z,b.z);close(a.heading,b.heading)
      }
    }
  }
  assert.equal(joints,36)
  assert.equal(ends,4)
})

test('На конечных состав подают из-за платформы и уводят после высадки',()=>{
  for(const line of Object.values(metro.lines))for(const s of [line.stations[0],line.stations.at(-1)!]){
    const out=metro.trains.find(t=>t.from===s)!,into=metro.trains.find(t=>t.to===s)!
    const start=time.start(out),end=time.start(into)+metroDwell+into.duration
    for(const dt of [0,.9,2,5,10]){
      const arriving=time.at(s,out.side,start-dt)!,leaving=time.at(s,into.side,end+metroDwell+dt)!
      assert.equal(arriving.train,out)
      assert.equal(leaving.train,into)
      close(arriving.distance,-out.state(dt).distance)
      close(leaving.distance,into.tunnel.length+into.state(dt).distance)
      close(arriving.doors,out.state(dt).doors)
      close(leaving.doors,into.state(dt).doors)
      assert.equal(arriving.boarding,dt===0)
      assert.ok(leaving.arrivalOnly&&!leaving.boarding)
      assert.equal(leaving.wait,Infinity)
    }
  }
})

test('При смене рейса за пределами обзора остаются голова и хвост обоих составов',()=>{
  for(const s of metro.stations)for(const side of [-1,1] as const){
    const period=metroInterval(s.line)
    const edge=time.at(s,side,0)!.delta+(period-metroDwell)/2
    for(const dt of [-.001,.001]){
      const run=time.at(s,side,edge+dt)!
      assert.equal(run.delta>0,dt>0)
      for(const offset of [-76,0,76]){
        const p=run.train.at(run.distance+offset)
        assert.ok(Math.hypot(p.x-s.x,p.z-s.z)>190+85+76-Math.abs(offset),s.id)
      }
    }
  }
})

test('Индекс привязан к плану, расчёт одного пути запрашивает состояние одного поезда',()=>{
  const other=createMetro(()=>0),train=other.trains[0]
  let calls=0
  for(const t of other.trains){
    const state=t.state
    t.state=elapsed=>{calls++;return state(elapsed)}
  }
  const clock=metroTime(other)
  assert.equal(clock,metroTime(other))
  assert.equal(time.at(train.from,train.side,0),undefined)
  assert.equal(time.board(train,0),undefined)
  assert.equal(clock.board(train,NaN),undefined)
  assert.equal(clock.at(train.from,train.side,Infinity),undefined)
  const now=clock.start(train)
  assert.equal(clock.board(train,now),-metroDwell)
  assert.equal(calls,0)
  assert.equal(clock.at(train.from,train.side,now)!.train,train)
  assert.equal(calls,1)
})
