import assert from 'node:assert/strict'
import test from 'node:test'
import {gridKey} from '../src/math'
import {Batch} from '../src/render/batch'
import {atStationHouse,isBarn,isStation,kanatchikovoStation,station,stationYard} from '../src/render/kanatchikovo-station'
import type {Address} from '../src/render/plates'
import {clearOfRoads,type Decor} from '../src/render/streets'
import {ground} from '../src/world/relief'
import {CELL} from '../src/world/roads'
import {HOUSE,type Feature} from '../src/world/tiles'
import {city,places,roads} from './fixture'

async function site(){
  const w=city(),found=new Set<Feature>()
  await w.load(station,200)
  for(let x=-60;x<=60;x+=3)for(let z=-60;z<=60;z+=3)
    for(const f of w.at(station.x+x,station.z+z))if(f.kind===HOUSE&&isStation(f))found.add(f)
  assert.equal(found.size,1)
  return {w,f:[...found][0]}
}
test('Вокзал Канатчиково двухэтажный и стоит в контуре карты',async()=>{
  const {f}=await site(),near=new Batch(),far=new Batch(),plates:Address[]=[],door=atStationHouse(-1.9,-9),base=ground(door.x,door.z)
  assert.ok(kanatchikovoStation(near,f,plates)&&kanatchikovoStation(far,f))
  assert.ok(!kanatchikovoStation(new Batch(),{...f,x:f.x+400}))
  for(const b of [near,far]){
    assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    let top=-Infinity
    for(let i=0;i<b.pos.length;i+=3){
      top=Math.max(top,b.pos[i+1]-base)
      assert.ok(b.pos[i]>f.minX-1.5&&b.pos[i]<f.maxX+1.5&&b.pos[i+2]>f.minZ-1.5&&b.pos[i+2]<f.maxZ+1.5)
    }
    assert.ok(top>12&&top<14,String(top))
  }
  assert.ok(far.size<near.size*.5,far.size+' '+near.size)
  // Название обращено к путям, номер дома — к проезду.
  const side=(p:Address)=>(p.x-station.x)*Math.sin(station.turn)+(p.z-station.z)*Math.cos(station.turn)
  assert.ok(side(plates.find(p=>p.name.includes('|КАНАТЧИКОВО|'))!)<-6)
  assert.ok(side(plates.find(p=>p.name.includes('|6|'))!)>6)
})
test('Станция лежит в выемке, проезд остаётся наверху',async()=>{
  const {w}=await site(),h=(x:number,d:number)=>{const p=atStationHouse(x,d);return ground(p.x,p.z)}
  // Отметка с таблички над входом: 66,30 сажени, или 141,45 м.
  assert.ok(Math.abs(150+h(-1.9,-9)-66.3*2.1336)<.3)
  assert.ok(h(-1.9,8)-h(-1.9,-9)>4)
  // Дома на верхней полке не съезжают в выемку, а парк остаётся ровным.
  for(const [x,d] of [[22,-3],[37,-11],[58,-12],[-75,-3]])assert.ok(h(x,d)>-5.4,x+' '+h(x,d))
  for(let x=-250;x<=150;x+=10)for(let d=-85;d<=-34;d+=8)assert.ok(Math.abs(h(x,d)+8.5)<.25,x+' '+d+' '+h(x,d))
  // Проезд прежний, крутизна откоса не больше 45 градусов.
  for(let x=-350;x<=200;x+=2)for(let d=-60;d<=20;d+=2)
    assert.ok(Math.abs(h(x,d)-h(x,d-2))<2,x+' '+d)
  assert.ok(!w.blocked(...Object.values(atStationHouse(-20,-13)) as [number,number],.5))
})
test('Сарай под откосом собран по контуру',async()=>{
  const w=city(),found=new Set<Feature>()
  await w.load(station,200)
  for(let x=-45;x<-30;x+=2)for(let d=-16;d<-7;d+=2){
    const p=atStationHouse(x,d)
    for(const f of w.at(p.x,p.z))if(f.kind===HOUSE&&isBarn(f))found.add(f)
  }
  assert.equal(found.size,1)
  const b=new Batch(),[f]=found
  assert.ok(kanatchikovoStation(b,f,[])&&b.pos.every(Number.isFinite))
  for(let i=0;i<b.pos.length;i+=3)assert.ok(b.pos[i]>f.minX-1&&b.pos[i]<f.maxX+1&&b.pos[i+2]>f.minZ-1&&b.pos[i+2]<f.maxZ+1)
})
test('К порталу можно подойти, а двор не мешает проезду',async()=>{
  const {w}=await site()
  const door=atStationHouse(-1.9,-7.6)
  assert.ok(w.blocked(...Object.values(atStationHouse(-1.9,-6)) as [number,number],.1)&&!w.blocked(door.x,door.z,.4))
  const all:Decor={props:[],cars:[],walks:[],plants:[],obstacles:[]},birch=atStationHouse(-2,-16),keys=new Set<number>()
  all.plants.push({...birch,r:3,seed:1,type:1})
  for(let x=-64;x<=64;x+=32)for(let z=-64;z<=64;z+=32)
    keys.add(gridKey(Math.floor((station.x+x)/CELL),Math.floor((station.z+z)/CELL)))
  for(const key of keys)stationYard(new Batch(),key,{decor:all,roads})
  assert.ok(!all.plants.some(p=>p.seed===1),'берёза перед порталом')
  assert.equal(all.obstacles.length,22)
  for(const p of [...all.plants,...all.obstacles]){
    assert.ok(clearOfRoads(roads,p.x,p.z,.5),p.x+' '+p.z)
    assert.ok(!w.onTrack(p.x,p.z,1))
  }
  for(let d=-31;d<=-7.6;d+=.6){
    const p=atStationHouse(-1.9,d)
    assert.ok([...all.plants,...all.obstacles].every(q=>Math.hypot(q.x-p.x,q.z-p.z)>1.9))
  }
  const start=places.kanatchikovo.target
  assert.ok(Math.hypot(start.x-station.x,start.z-station.z)<90)
})
