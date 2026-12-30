import test from 'node:test'
import assert from 'node:assert/strict'
import {city,model,roads} from './fixture.ts'
import {dir} from '../src/math.ts'
import {collideBox,collidePolygon} from '../src/game/physics.ts'
import {clearOfRoads} from '../src/render/streets.ts'
import {createMetro} from '../src/world/metro.ts'
import {metroDoors,crossMetroDoor,type MetroDoor} from '../src/world/metro-doors.ts'
import {pavilionPlan} from '../src/world/metro-pavilions.ts'
import {registerDeepMouths} from '../src/world/metro-deep-doors.ts'
import {registerMouths} from '../src/world/metro-south.ts'
import {HOUSE} from '../src/world/tiles.ts'

const metro=createMetro(),doors=metroDoors(metro.stations)
registerMouths(model,metro.stations)
registerDeepMouths(model,metro.stations)
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,a+' ≠ '+b)
const free=()=>false
function at(d:MetroDoor,along:number,side=0){
  const x=d.x+along*d.ux+side*d.uz,z=d.z+along*d.uz-side*d.ux
  return {x,z,y:model.ground(x,z)}
}

test('От тротуара до пола и обратно по центру и у обоих краёв каждого порога',async()=>{
  const world=city()
  // CityData проверяет четыре смещения. Для наклонного фундамента нужен
  // ещё контакт круга с реальной гранью, как у пешехода в Player.
  function blocked(x:number,z:number,r:number){
    if(world.blocked(x,z,r))return true
    let hit=false
    const body={push(){hit=true}}
    for(const f of world.at(x,z)){
      if(f.kind!==HOUSE||x+r<f.minX||x-r>f.maxX||z+r<f.minZ||z-r>f.maxZ)continue
      if(f.arcade)for(const p of f.arcade.walls)collidePolygon(body,x,z,r,p)
      else collidePolygon(body,x,z,r,f.p,f.holes)
    }
    return hit
  }
  assert.ok(doors.length>0)
  assert.deepEqual(doors.map(d=>d.entry.id),metro.entrances.map(e=>e.id))
  for(const d of doors){
    const {entry,half,street,hall}=d
    const axis=dir(entry.inside.heading)
    await world.load(d,20)
    close(Math.hypot(d.ux,d.uz),1)
    assert.ok(half>0&&street<=hall&&hall-street<1,entry.id)
    for(const q of [-half,-half/2,0,half/2,half]){
      const label=entry.id+' '+q
      for(let i=0;i<=10;i++){
        const p=at(d,street-i*.1,q)
        assert.ok(!blocked(p.x,p.z,.31)&&clearOfRoads(roads,p.x,p.z,.31),label)
      }
      const a=at(d,street,q),b=at(d,hall,q)
      const enter=crossMetroDoor(doors,at(d,street-.06,q),at(d,street+.06,q),false,metro,blocked)
      assert.equal(enter?.door,d,label)
      close(enter!.side,q);close(enter!.x,b.x);close(enter!.z,b.z)
      const floor=metro.floor(b.x,b.z,d.y)!
      assert.equal(floor.station,entry.station,label)
      close(enter!.y,floor.y)
      // Для шага Commute до 18 см, при нулевой длине стыка без сглаживания.
      assert.ok(Math.abs(a.y-floor.y)*Math.min(1,.18/(hall-street))<.1,label)
      const p=at(d,hall+.16,q),next=metro.floor(p.x,p.z,floor.y)
      assert.ok(next&&next.station===entry.station&&Math.abs(next.y-floor.y)<.35,label)
      // У косых лестниц и павильонов ось зала отличается от нормали двери.
      assert.equal(metro.floor(b.x+axis.x,b.z+axis.z,floor.y)?.station,entry.station,label)
      const exit=crossMetroDoor(doors,{...p,y:next.y},{...at(d,hall-.01,q),y:floor.y},true,metro,blocked)
      assert.equal(exit?.door,d,label)
      close(exit!.side,q);close(exit!.x,a.x);close(exit!.z,a.z);close(exit!.y,a.y)
    }
    const plan=world.at(d.x,d.z).map(pavilionPlan).find(p=>p?.entry.id===entry.id)
    if(entry.station==='oktyabrskaya'||entry.station==='shabolovskaya')assert.ok(plan,entry.id)
    if(plan){
      const x=d.x-plan.x,z=d.z-plan.z
      assert.ok(Math.abs(x*d.ux+z*d.uz)<.001,entry.id)
      assert.ok(Math.abs(x*d.uz-z*d.ux)+half+.31<2.38,entry.id)
      assert.ok(Math.abs(d.ux+Math.sin(plan.turn))+Math.abs(d.uz+Math.cos(plan.turn))<.001)
    }
  }
})

test('Пересечение отрезка, разворот на шве, запрет прохода с тыла, вдоль стен и через машину',()=>{
  for(const d of doors){
    const {street,hall,half}=d
    const cross=(a:ReturnType<typeof at>,b:ReturnType<typeof at>)=>crossMetroDoor(doors,a,b,false,metro,free)
    const a=at(d,street-.04,-.11),b=at(d,street+.08,.04)
    close(cross(a,b)!.side,-.06)
    const edge=at(d,street),inside=cross(edge,b)!
    assert.equal(inside.door,d)
    assert.equal(crossMetroDoor(doors,inside,at(d,hall-.04),true,metro,free)?.door,d)
    assert.equal(cross(b,a),undefined)
    assert.equal(cross(edge,edge),undefined)
    assert.equal(cross(a,at(d,street-.01)),undefined)
    assert.equal(cross(edge,at(d,street,.12)),undefined)
    assert.equal(cross({...a,y:a.y+2},{...b,y:b.y+2}),undefined)
    for(const q of [-half-.01,half+.01])assert.equal(cross(at(d,street-.04,q),at(d,street+.08,q)),undefined)
    const car={...edge,heading:0,w:1.75,d:4.4}
    const blocked=(x:number,z:number,r:number)=>collideBox({push(){}},x,z,r,car)
    assert.equal(crossMetroDoor(doors,a,b,false,metro,blocked),undefined)
    assert.equal(crossMetroDoor(doors,inside,at(d,hall-.04),true,metro,blocked),undefined)
    assert.equal(crossMetroDoor(doors,a,b,false,{floor:()=>undefined},free),undefined)
  }
})

test('Если занята часть порога, открытая сторона сохраняет своё смещение',()=>{
  const d=doors.find(d=>d.half>1)!
  const blocked=(x:number,z:number,r:number)=>{
    close(r,.31)
    return (x-d.x)*d.uz-(z-d.z)*d.ux<r
  }
  for(const q of [-.5,.5]){
    const a=at(d,d.street-.05,q),b=at(d,d.street+.05,q)
    const hit=crossMetroDoor(doors,a,b,false,metro,blocked)
    if(q<0)assert.equal(hit,undefined)
    else close(hit!.side,q)
  }
})
