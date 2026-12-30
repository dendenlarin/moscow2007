import test from 'node:test'
import assert from 'node:assert/strict'
import {bitAway,bitFoot,bitMetro,bitTransit,type CityPlayer} from '../src/net/protocol.ts'
import {cityEntries,nearestFirst,playerPins,playerState,playersView} from '../src/ui/city-players.ts'

const player=(id:number,x=0,z=0):CityPlayer=>({id,slot:id-1,name:'Игрок '+id,x,z,h:0,f:0,driver:0})
const me=player(2)
const far=player(1,18000,-24000)
const near=player(3,3,4)
const room={id:me.id,common:false,connected:true,cityPlayers:[far,near,me],
  members:[{...me,online:true},{...near,online:true}]}

test('В Москве видны дальние игроки, первым идёт свой, расстояние считается от героя',()=>{
  const entries=cityEntries({...room,common:true},me).sort(nearestFirst)
  assert.deepEqual(entries.map(p=>[p.id,p.meters]),[[2,0],[3,5],[1,30000]])
  assert.deepEqual(room.cityPlayers.map(p=>p.id),[1,3,2])
  assert.equal(cityEntries({...room,common:true},{x:3,z:4}).sort(nearestFirst)[0].self,true)
})

test('Частный состав и разрыв связи исключают посторонних даже при старом снимке',()=>{
  assert.deepEqual(cityEntries(room,me).map(p=>p.id),[3,2])
  const members=[{...me,online:true},{...near,online:false},{...far,name:'Другой',online:true}]
  assert.deepEqual(cityEntries({...room,members},me).map(p=>p.id),[2])
  assert.deepEqual(cityEntries({...room,common:true,connected:false},me),[])
  assert.deepEqual(cityEntries({...room,cityPlayers:[]},me),[])
})

test('Имена и состояния пассажира, метро, транспорта, пешего и водителя',()=>{
  const cityPlayers=[{...near,name:'<img>\u202e Я'},{...far,name:'<>'},{...me,x:NaN}]
  const entries=cityEntries({...room,common:true,cityPlayers},me)
  assert.deepEqual(entries.map(p=>p.name),['img Я','Игрок 1'])
  assert.deepEqual([0,bitFoot,bitMetro|bitFoot,bitTransit|bitFoot,bitAway|bitFoot]
    .map(f=>playerState({...me,f})),['За рулём','Пешком','В метро','В транспорте','В меню'])
  assert.equal(playerState({...me,driver:1}),'Пассажир')
})

test('Обзор включает дальнюю точку. У стрелки нет дубля, в группе доступно каждое имя',()=>{
  const cityPlayers=[far,me,near,...Array.from({length:8},(_,i)=>player(4+i))]
  const entries=cityEntries({...room,common:true,cityPlayers},me)
  const {center,k}=playersView(entries,me,750,450)
  const project=(p:{x:number;z:number})=>({x:(p.x-center.x)*k,z:(p.z-center.z)*k})
  const local=project(me)
  const pins=playerPins(entries,project,local,750,450,10)
  assert.equal(pins.length,2)
  assert.equal(pins[0].players[0].id,10)
  assert.equal(pins[0].players.length,9)
  assert.equal(pins[1].players[0].id,far.id)
  assert.ok(pins.every(p=>Math.abs(p.x)<375&&Math.abs(p.z)<225))
  assert.ok(Math.abs(pins[0].x-local.x)>=26)
  assert.deepEqual(pins.flatMap(p=>p.players.map(v=>v.id)).sort((a,b)=>a-b),[1,3,4,5,6,7,8,9,10,11])
})

test('Группы работают через границу ячеек, при приближении расходятся, вне экрана пропадают',()=>{
  const entries=cityEntries({...room,common:true,cityPlayers:[me,player(3,45),player(4,47),far]},me)
  assert.equal(playerPins(entries,p=>p,me,1600,800).length,1)
  assert.equal(playerPins(entries,p=>({x:p.x*14,z:p.z}),me,1600,800).length,2)
  assert.equal(playerPins(entries,p=>p,me,80,80).length,0)
  assert.equal(playersView([],me,320,350).k,.4)
})
