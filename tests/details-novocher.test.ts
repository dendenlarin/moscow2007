import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture'
import {gridKey} from '../src/math'
import {ground} from '../src/world/relief'
import {Batch} from '../src/render/batch'
import {clearOfRoads,type Decor,type Prop} from '../src/render/streets'
import {anchor,at,board,detailsNovocher,kerb,lanes,masts,north,reach,south} from '../src/render/details-novocher'

const empty=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const home=gridKey(-24,65)
const wire=():Prop['wires']=>[[0,6,0],[0,6,1]]

test('Углы у Нахимовского: предметы вне проезжей части и дорожек',async()=>{
  const world=city()
  await world.load({x:-3045,z:8360},200)
  const {cabinets,...rest}=north
  for(const p of [...Object.values(south),...Object.values(rest),...cabinets,board,anchor,...masts]){
    assert.ok(clearOfRoads(roads,p.x,p.z,1.5),`${p.x} ${p.z}`)
    assert.ok(!world.blocked(p.x,p.z,.3)&&!world.onPath(p.x,p.z,.2,true),`${p.x} ${p.z}`)
  }
  // Головки консолей висят над полотном, знаки — над своими полосами.
  for(const m of masts){
    const x=m.x-Math.cos(m.turn)*reach,z=m.z+Math.sin(m.turn)*reach
    assert.ok(!clearOfRoads(roads,x,z,0))
  }
  for(const d of lanes)assert.ok(!clearOfRoads(roads,at(18,d).x,at(18,d).z,.7),String(d))
})

test('Фонари и светофор заменены, чужие предметы и деревья остались',()=>{
  const b=new Batch(),d=empty()
  const lamp=(x:number,z:number,wires=true):Prop=>({x,z,y:.034,kind:'lamp',heading:0,...wires?{wires:wire()}:{}})
  d.props=[lamp(-3039.6,8372.7),lamp(-3035.5,8347.5),lamp(-2979.6,8381),lamp(-3042,8372,false),
    {x:-3046.6,z:8339.3,y:.035,kind:'signal',heading:-1.04},{x:-3054.7,z:8336.7,y:.035,kind:'signal',heading:-2.59}]
  d.plants=[{...at(18,-28),r:2,seed:1},{...at(18,-45),r:2,seed:2},{...at(18,30),r:2,seed:3}]
  b.level=4
  detailsNovocher(b,home,d,roads)
  assert.equal(b.level,4)
  assert.deepEqual(d.plants.map(p=>p.seed),[2,3])
  const old=d.props.filter(p=>!p.bare)
  assert.deepEqual(old.map(p=>p.kind),['lamp','lamp','signal'])
  const lamps=d.props.filter(p=>p.bare&&p.kind==='lamp')
  assert.equal(lamps.length,2)
  for(const p of lamps){
    // Контактная пара над проезжей частью, не дальше девяти метров.
    assert.equal(p.wires?.length,2)
    for(const [x,y,z] of p.wires!){
      assert.ok(Math.hypot(x-p.x,z-p.z)<9)
      assert.ok(y-ground(x,z)>5.7&&y-ground(x,z)<6.1)
    }
  }
  const signals=d.props.filter(p=>p.bare&&p.kind==='signal')
  assert.equal(signals.length,6)
  assert.equal(d.obstacles.length,14)
  // Дальше от угла остаются только прежние предметы соседних клеток.
  const spare=new Batch(),next=empty()
  next.plants=[{...at(18,-28),r:2,seed:1}]
  detailsNovocher(spare,gridKey(-23,65),next,roads)
  assert.equal(spare.size+next.obstacles.length+next.props.length+next.plants.length,0)
})

test('Геометрия экономна, крашеный бордюр лежит на своём месте',()=>{
  const b=new Batch(),d=empty()
  detailsNovocher(b,home,d,roads)
  assert.ok(b.index.length/3<5200,String(b.index.length/3))
  for(let i=0;i<b.pos.length;i+=3){
    const h=b.pos[i+1]-ground(b.pos[i],b.pos[i+2])
    assert.ok(h>-1&&h<14.2,String(h))
  }
  assert.ok(kerb[1]-kerb[0]===30)
})
