import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {gridKey} from '../src/math.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {cabins,fence,kiosk,novyeHomes,novyeSquare} from '../src/render/profsoyuznaya-58.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {CELL} from '../src/world/roads.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Профсоюзная, 58 к1 и к2: две белые пятиэтажки одной высоты',async()=>{
  const world=city()
  await world.load({x:-4250,z:9000},150)
  const home=(x:number,z:number,no:string)=>{
    const f=world.at(x,z).find(t=>t.kind===HOUSE&&t.house?.no===no)
    assert.ok(f,no)
    return f
  }
  const homes=[home(-4256.6,8972.9,'58 к1'),home(-4248.6,9027.2,'58 к2')]
  for(const f of homes){
    assert.equal(f.house!.levels,5)
    assert.ok(Math.abs(f.height-16.2)<.01)
    const near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
    assert.ok(far.index.length*8<near.index.length)
    assert.ok(near.index.length/3<9000,String(near.index.length/3))
    assert.ok(plates.some(p=>p.name.includes(f.house!.no)))
    // Чужой корпус с тем же коротким ключом остаётся прежним.
    const other=new Batch()
    assert.equal(novyeHomes(other,{...f,house:{...f.house!,no:'58 к3'}}),false)
    assert.equal(other.size,0)
  }
  // Соседний 60 к1 того же времени не задет.
  assert.equal(novyeHomes(new Batch(),home(-4300,9108,'60 к1')),false)
})

test('Киоск, кабины и ограда у 58 к1 и к2 не мешают дороге и стенам',async()=>{
  const world=city()
  await world.load({x:-4215,z:8995},150)
  for(const p of [kiosk,cabins,...fence]){
    const c=Math.cos(p.heading),s=Math.sin(p.heading),n=Math.ceil(p.w)
    for(let i=0;i<=n;i++)for(const v of [-p.d/2,p.d/2]){
      const u=p.w*(i/n-.5),x=p.x+c*u-s*v,z=p.z+s*u+c*v
      assert.ok(clearOfRoads(roads,x,z,2)&&!world.blocked(x,z,.6)&&!world.onPath(x,z)&&!world.onTrack(x,z),`${x} ${z}`)
    }
  }
  const d:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]}
  const b=new Batch(),signs:Address[]=[]
  const i=Math.floor(kiosk.x/CELL),j=Math.floor(kiosk.z/CELL)
  for(let a=i-1;a<=i+1;a++)for(let k=j-1;k<=j+1;k++)novyeSquare(b,gridKey(a,k),d,signs)
  assert.equal(d.obstacles.length,2+fence.length)
  assert.equal(signs.length,1)
  assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
})
