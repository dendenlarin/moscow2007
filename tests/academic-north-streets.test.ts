import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads as g} from './fixture'
import {Player} from '../src/game/player'
import {collideBox,idle} from '../src/game/physics'
import {gridKey,segmentDistance2} from '../src/math'
import {Batch,KERB} from '../src/render/batch'
import {terrain} from '../src/render/land'
import {roadSegment,type Decor} from '../src/render/streets'
import {CELL} from '../src/world/roads'
import {PATH,YARD} from '../src/world/tiles'

const blank=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const world=city(),map=world.forMap()
const ready=Promise.all([world,map].map(w=>w.load({x:-2650,z:5600},815)))
function object(way:number,x:number,z:number){
  const found=world.owned(gridKey(Math.floor(x/CELL),Math.floor(z/CELL)))
    .filter(f=>f.kind===YARD&&f.seed===(way&65535)&&Math.hypot(f.x-x,f.z-z)<.03)
  assert.equal(found.length,1)
  const b=new Batch(),d=blank()
  b.level=null
  terrain(b,d,g,world,found[0])
  assert.ok(b.size&&b.pos.every(Number.isFinite))
  return d.obstacles
}

for(const [i,side,x,z]of [[279127,-1,-2913.94,6139.60],[280718,1,-2280.70,5104.64],[280720,1,-2236.07,5059.72]]){
  test('Бордюр прерывается по всей ширине въезда '+i,async()=>{
    await ready
    const entries=(g.courts!.entries.get(i)??[]).filter(e=>e.side===side)
    assert.equal(entries.length,1)
    const b=new Batch(),d=blank()
    b.level=null
    for(const id of i===279127?[i]:[i-1,i])roadSegment(b,d,g,world,id)
    let nearest=Infinity
    for(let n=0;n<b.index.length;n++)if(b.tile[b.index[n]]===KERB){
      const a=3*b.index[n],c=3*b.index[n%3===2?n-2:n+1]
      nearest=Math.min(nearest,segmentDistance2(x,z,b.pos[a],b.pos[a+2],b.pos[c],b.pos[c+2]))
    }
    assert.ok(nearest>3.5**2&&nearest<4.2**2)
    if(i===279127){
      assert.deepEqual(g.courts!.curbs.get(i)!.find(c=>c.side===1),{side:1,lo:0,hi:39*.1})
      assert.equal(d.cars.length,0)
    }
  })
}

test('Въезды Ферсмана и Вавилова видны на плане и проезжаются в обе стороны',async()=>{
  await ready
  const obstacles=object(1904931741,-2275.4,5110.1)
  assert.equal(obstacles.length,2)
  for(const p of obstacles)assert.ok(!world.blocked(p.x,p.z,.19))
  for(const [id,way,a,c,b,e]of [[279127,45194313,-2911.9,6141.8,-2934.6,6117.6],
    [280718,180058735,-2283.4,5101.9,-2275.4,5110.1],[280720,180058736,-2238.8,5057,-2219.6,5076.8]]){
    const x=(a+b)/2,z=(c+e)/2
    for(const w of [map,world]){
      assert.equal(w.at(x,z).filter(f=>f.kind===PATH&&f.style===2&&f.seed===(way&65535)).length,1)
      assert.ok(w.onPath(x,z,0,true))
    }
    for(const sign of [-1,1]){
      const len=Math.hypot(b-a,e-c),u=sign*(b-a)/len,v=sign*(e-c)/len
      const x0=sign>0?a:b,z0=sign>0?c:e
      const car=new Player(g,world,g.point(id,.5)),m=car.motion
      m.snap({x:x0,z:z0,heading:Math.atan2(u,-v)})
      let moved=0
      for(let j=0;j<1100&&moved<len;j++){
        car.update(1/120,{...idle,gas:m.speed>5.5?0:.45},0,0,{parked:[],obstacles},[])
        assert.ok(!m.lastImpact&&!car.offRoad&&Math.abs((m.x-x0)*v-(m.z-z0)*u)<.1)
        moved=(m.x-x0)*u+(m.z-z0)*v
      }
      assert.ok(moved>=len)
    }
  }
})

test('Ограда Вавилова, 27–31 не перекрывает тротуар',async()=>{
  await ready
  const bars=object(45328075,-3111.8,5948.05)
  assert.equal(bars.length,1)
  const bar=bars[0]
  assert.ok(Math.abs(bar.w-27.8)<.01&&collideBox([],bar.x,bar.z,.31,bar))
  for(let n=0;n<=50;n++){
    const x=-3120.8+n*.446,z=5951-n*.446
    assert.ok(world.onPath(x,z)&&!world.blocked(x,z,.31)&&!collideBox([],x,z,.31,bar))
  }
})
