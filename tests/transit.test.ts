import test from 'node:test'
import assert from 'node:assert/strict'
import {TransitRide,type TransitCoach,type TransitFrame,type TransitVehicle} from '../src/game/transit.ts'

const bus:TransitVehicle=Object.freeze({
  kind:'bus',id:0,x:0,y:17,z:0,heading:0,doors:1,speed:0
})
const van:TransitVehicle={...bus,kind:'van',id:'v-1'}
const tram:TransitCoach={trainId:0,tail:true,x:0,y:17,z:0,heading:0,doors:1,speed:0}
const frame=(extra:Partial<TransitFrame>={}):TransitFrame=>({
  walking:true,x:2.25,y:17.1,z:-.332,heading:-Math.PI/2,
  vehicles:[bus],sidewalk:(_x,_z,y)=>y+.1,...extra
})
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,`${a} ≠ ${b}`)

test('Посадка у каждого проёма правого борта, номера с табличек моделей',()=>{
  for(const [cars,number,centers] of [
    [{trams:[tram],vehicles:[]},26,[-6.74,-1.46,1.46,5.55]],
    [{vehicles:[bus]},144,[4.551,.332,-4.449]],
    [{vehicles:[van]},475,[.133]]
  ] as const){
    for(const at of centers){
      const r=new TransitRide(),p=frame({...cars,z:-at})
      assert.equal(r.update(0,p),undefined)
      assert.equal(r.action,'Сесть')
      assert.ok(r.hint.includes('№ '+number))
      assert.equal(r.interact(p),true)
      assert.ok(r.active)
      assert.ok(r.pose!.x>0&&r.pose!.x<1)
      assert.equal(r.action,'Выйти')
    }
  }
})

test('Водитель, левый борт, окно между дверями, другой этаж и дальняя точка исключены',()=>{
  for(const extra of [
    {walking:false},{x:-2.25},{x:.3},{z:-2.4},{y:21},{y:12},{x:4},
    {y:NaN},{vehicles:[{...bus,active:false}]}
  ]){
    const r=new TransitRide(),p=frame(extra)
    r.update(.1,p)
    assert.equal(r.action,'')
    assert.equal(r.interact(p),false)
    assert.equal(r.active,false)
    assert.equal(r.pose,undefined)
  }
})

test('У закрытой или движущейся двери нажатие поглощается до обычной посадки в машину',()=>{
  for(const changes of [{speed:.21},{speed:-3},{doors:.849},{doors:0}]){
    const r=new TransitRide(),p=frame({vehicles:[{...bus,...changes}]})
    assert.ok(r.interact(p))
    assert.equal(r.active,false)
    assert.equal(r.action,'')
    assert.match(r.hint,/остановки|закрыты/)
  }
  const r=new TransitRide()
  r.interact(frame({vehicles:[{...bus,doors:0},{...bus,x:-.1,id:2,speed:-.2,doors:.85,route:'7к'}]}))
  assert.equal(r.id,2)
  assert.match(r.hint,/7к/)
})

test('Трамвай на уклоне учитывает высоту конкретной двери и следует за хвостовым вагоном',()=>{
  const h=Math.PI/2,a=.16,at=-6.74
  const rear={...tram,x:80,z:10,heading:h,pitch:a}
  const p=frame({vehicles:[],trams:[rear],x:80+at*Math.cos(a),z:12.25,y:17+at*Math.sin(a)})
  const r=new TransitRide()
  assert.equal(r.interact({...p,y:17}),false)
  assert.ok(r.interact(p))
  assert.equal(r.kind,'tram')
  assert.equal(r.id,0)
  assert.equal(r.tail,true)
  close(r.pose!.x,80-5.5*Math.cos(a)-.84*Math.sin(a))
  close(r.pose!.y,17-5.5*Math.sin(a)+.84*Math.cos(a))
  const next={...rear,x:93,y:21,z:15,speed:8,doors:0}
  const pose=r.update(.05,{...p,trams:[
    {...next,tail:false,x:109},{...next,trainId:1,x:50},next
  ]})!
  close(pose.z,15.675)
  close(pose.y,21-5.5*Math.sin(a)+.84*Math.cos(a))
  assert.equal(pose.heading,h)
  assert.equal(r.action,'Заказать выход')
})

test('Маршрутка сохраняет одно место при повороте. Повторный тап не снимает заказ выхода',()=>{
  const r=new TransitRide(),p=frame({vehicles:[van],z:-.133})
  assert.ok(r.interact(p))
  const side=r.pose!.x,back=r.pose!.z
  const v={...van,heading:Math.PI/2,x:12,y:-3,z:18,speed:6,doors:1}
  const moving=frame({vehicles:[{...bus,id:v.id},v]})
  const pose=r.update(.2,moving)!
  close(pose.x,12-back)
  close(pose.z,18+side)
  close(pose.y,-3+.48)
  assert.ok(r.interact(moving))
  assert.ok(r.interact(moving))
  assert.equal(r.exitRequested,true)
  assert.match(r.hint,/следующей/)
  assert.equal(r.action,'')
  r.update(.1,frame({vehicles:[{...v,speed:0,doors:.84}]}))
  assert.ok(r.active)
  const stop=frame({vehicles:[{...v,speed:0,doors:.85}]})
  const end=r.update(.1,stop)!
  close(end.x,12+.133)
  close(end.z,18+1.0175+1)
  close(end.y,-2.9)
  assert.equal(r.active,false)
  assert.equal(r.exitRequested,false)
  assert.equal(r.update(.1,stop),undefined)
})

test('Немедленный выход выбирает свободный тротуар у другой двери на том же уровне',()=>{
  const p=frame({sidewalk(x,z,y){
    assert.ok(x>=2.25)
    if(z<0)return y+5
    if(x<3)return NaN
    return y+.18
  }})
  const r=new TransitRide()
  assert.ok(r.interact(p))
  assert.ok(r.interact(p))
  assert.equal(r.active,false)
  assert.deepEqual(r.pose,{x:3.25,y:17.18,z:4.449,heading:Math.PI/2})
  assert.ok(r.interact(p))
  assert.equal(r.active,false)
})

test('При занятом тротуаре ждём в салоне, без перебора всех проб каждый кадр',()=>{
  let blocked=true,calls=0
  const p=frame({sidewalk(_x,_z,y){calls++;return blocked?undefined:y}})
  const r=new TransitRide()
  r.interact(p)
  r.interact(p)
  assert.ok(r.active&&r.exitRequested)
  assert.match(r.hint,/безопасного выхода/)
  const n=calls
  assert.ok(n>0)
  r.update(.1,p)
  assert.equal(calls,n)
  blocked=false
  const end=r.update(.4,p)!
  assert.equal(end.y,17)
  assert.equal(r.active,false)
})

test('Пропажа вагона возвращает на последнюю остановку, без пересадки в головной вагон',()=>{
  const r=new TransitRide(),p=frame({vehicles:[],trams:[tram],z:1.46})
  r.interact(p)
  r.update(1,{...p,trams:[{...tram,speed:4,doors:0}]})
  r.update(1,{...p,trams:[{...tram,x:20,y:25}]})
  r.update(1,{...p,trams:[{...tram,x:30,y:31,speed:7,doors:0}]})
  const end=r.update(.05,{...p,trams:[{...tram,tail:false}]})!
  assert.equal(r.active,false)
  assert.match(r.hint,/прервана/)
  close(end.x,22.225)
  close(end.y,25.1)
  close(end.z,1.46)
})

test('На поперечном уклоне при выгрузке маршрута остаётся проверенная точка посадки',()=>{
  const roll=.12,r=new TransitRide()
  const y=bus.y+1.25*Math.sin(roll)
  const p=frame({vehicles:[{...bus,roll}],y:y+.76,sidewalk(x,_z,nearY){
    close(nearY,y)
    if(x>=3)return nearY+.2
  }})
  assert.ok(r.interact(p))
  close(r.pose!.x,.7*Math.cos(roll)-.58*Math.sin(roll))
  close(r.pose!.y,bus.y+.7*Math.sin(roll)+.58*Math.cos(roll))
  const end=r.update(.02,frame({vehicles:[],sidewalk:undefined}))!
  assert.equal(r.active,false)
  close(end.x,1.25*Math.cos(roll)+2)
  close(end.y,y+.2)
})

test('Заявка на выход сохраняется до доступной остановки даже без данных о тротуаре',()=>{
  const r=new TransitRide(),p=frame({sidewalk:undefined})
  r.interact(p)
  r.interact(p)
  assert.ok(r.active&&r.exitRequested)
  r.update(.1,frame({vehicles:[{...bus,doors:0,speed:5}]}))
  const end=r.update(.1,frame({vehicles:[{...bus,y:3,heading:Math.PI}]}))!
  assert.equal(r.active,false)
  close(end.x,-2.25)
  close(end.y,3.1)
  close(end.z,.332)
})

test('Ввод и перезапуск не изменяют игрока, гараж, транспорт и сохранение',()=>{
  const r=new TransitRide()
  const p=Object.freeze({...frame(),car:{kind:'sedan'},emptyCars:[{key:'mine-1'}],wanted:0})
  const before=structuredClone({car:p.car,emptyCars:p.emptyCars,wanted:p.wanted,vehicles:p.vehicles})
  r.interact(p)
  r.interact({...p,vehicles:[{...bus,speed:3}]})
  assert.ok(r.exitRequested)
  r.reset()
  assert.equal(r.active,false)
  assert.equal(r.id,undefined)
  assert.equal(r.exitRequested,false)
  assert.equal(r.pose,undefined)
  assert.equal(r.hint,'')
  assert.equal(r.action,'')
  assert.equal(r.update(1,p),undefined)
  assert.deepEqual({car:p.car,emptyCars:p.emptyCars,wanted:p.wanted,vehicles:p.vehicles},before)
})

function platform(){
  const departure={x:21,y:-18,z:4,heading:0},arrival={x:45,y:-25,z:2,heading:1}
  const carriage={...departure,x:19},tunnel={...arrival,y:-30}
  const times:number[]=[]
  // Достаточно снимков, которые даёт внешний модуль. Контроллер не читает train.
  const trip={id:'a-b-0-1',from:'akademicheskaya',to:'profsoyuznaya',name:'Профсоюзная',
    duration:5,departure,arrival,pose(t:number){times.push(t);return t===0?carriage:tunnel}
  } as NonNullable<TransitRide['metroRide']>
  const p=frame({...departure,metro:{departure:()=>0,board(x,z){return x===21&&z===4?trip:undefined}}})
  return {trip,p,carriage,tunnel,times}
}

test('Метро выбирает поезд у двери на своём уровне и завершает один перегон без повторной посадки',()=>{
  const {p,trip,carriage,tunnel,times}=platform()
  const r=new TransitRide()
  assert.equal(r.interact({...p,y:p.y+5}),false)
  assert.equal(r.interact({...p,x:0}),false)
  r.update(1,p)
  assert.equal(r.action,'Сесть')
  assert.match(r.hint,/Профсоюзная/)
  assert.ok(r.interact(p))
  assert.equal(r.kind,'metro')
  assert.equal(r.metroRide,trip)
  assert.deepEqual(r.pose,carriage)
  assert.equal(r.elapsed,0)
  const inside={...p,metro:{departure:()=>0,board(){throw Error('Повторный поиск во время поездки')}}}
  assert.deepEqual(r.update(1.25,inside),tunnel)
  assert.equal(r.elapsed,1.25)
  assert.ok(r.interact(inside))
  r.update(-1,inside)
  r.update(NaN,inside)
  assert.equal(r.elapsed,1.25)
  assert.equal(r.exitRequested,false)
  assert.deepEqual(r.update(4,inside),trip.arrival)
  assert.equal(r.active,false)
  assert.equal(r.metroRide,undefined)
  assert.equal(r.elapsed,0)
  assert.match(r.hint,/Профсоюзная/)
  assert.ok(times.every(t=>t===0||t===1.25))
  assert.equal(r.update(.1,p),undefined)
})

test('Перезапуск и смена сцены сбрасывают таймер и позу в тоннеле',()=>{
  const {p}=platform(),r=new TransitRide()
  r.interact(p)
  r.update(2,p)
  r.reset()
  assert.equal(r.elapsed,0)
  assert.equal(r.metroRide,undefined)
  assert.equal(r.update(9,p),undefined)
  assert.ok(r.interact(p))
  assert.equal(r.update(1,frame()),undefined)
  assert.equal(r.active,false)
})

test('При некорректной позе в тоннеле возвращаемся на платформу отправления',()=>{
  const {p,trip,carriage}=platform(),r=new TransitRide()
  trip.pose=t=>t===0?carriage:{...carriage,y:NaN}
  assert.ok(r.interact(p))
  assert.deepEqual(r.update(.2,p),trip.departure)
  assert.equal(r.active,false)
  assert.equal(r.elapsed,0)
})
