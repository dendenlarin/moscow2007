import test from 'node:test'
import assert from 'node:assert/strict'
import {distance} from '../src/math.ts'
import {clearWalk,sidewalk} from '../src/render/sidewalk.ts'
import type {Decor,WalkerLine} from '../src/render/streets.ts'

const line=():WalkerLine=>({a:{x:0,z:0},b:{x:30,z:0},style:2,phase:.4})
const things=():Decor=>({props:[],cars:[],plants:[],walks:[],obstacles:[]})
const nowhere=()=>false

test('Свободная линия остаётся той же, киоск и будку прохожий обходит сбоку',()=>{
  const l=line(),d=things()
  assert.equal(sidewalk(l,d,nowhere,nowhere),l)
  // Рядом со столбом можно пройти, вынос фонаря над головой не мешает.
  d.props.push({x:15,z:.7,y:0,heading:0,kind:'lamp'})
  assert.equal(sidewalk(l,d,nowhere,nowhere),l)
  for(const kind of ['kiosk','phone','bench'] as const){
    const d=things()
    d.props.push({x:15,z:.3,y:0,heading:.2,kind})
    assert.ok(!clearWalk(l,d),kind)
    const other=sidewalk(l,d,nowhere,nowhere)!
    assert.ok(clearWalk(other,d),kind)
    assert.ok(Math.abs(distance(other.a,other.b)-30)<1e-6)
    assert.ok(other.a.z!==0&&Math.abs(other.a.z)<=3.6&&other.a.z===other.b.z)
    assert.equal(other.phase,l.phase)
  }
})

test('У стены и проезжей части путь укорачивается, без свободного места прохожего нет',()=>{
  const d=things(),l=line()
  d.props.push({x:10,z:0,y:0,heading:0,kind:'kiosk'})
  const road=(_:number,z:number)=>Math.abs(z)>.5
  const short=sidewalk(l,d,nowhere,road)!
  assert.ok(short.a.x>11.8&&short.b.x===30&&short.a.z===0)
  assert.ok(clearWalk(short,d))
  const wall=sidewalk(l,things(),x=>x>20,road)!
  assert.ok(wall.a.x===0&&wall.b.x<=20&&wall.b.x>19)
  for(const x of [6,17,26])d.cars.push({x,z:0,y:0,heading:Math.PI/2,key:'',kind:'sedan',color:0})
  assert.equal(sidewalk(l,d,nowhere,road),undefined)
  assert.equal(sidewalk(l,things(),()=>true,road),undefined)
})
