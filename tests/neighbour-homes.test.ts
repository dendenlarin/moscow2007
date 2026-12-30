import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {gridKey} from '../src/math.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {garden} from '../src/render/yards.ts'
import {northPlot} from '../src/world/petro-north.ts'
import {kedrovaSix,kedrovaWalls} from '../src/render/kedrova-six.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'
import {CELL} from '../src/world/roads.ts'

for(const [street,x,z,expected] of [
  ['улица Кедрова',-3424,7211,['6 к1','6 к2','6 к3']],
  ['Локомотивный проезд',-2740,-10103,['7','9','9А','11/10']]
] as const)test(street+' · участки, адреса, подходы и дальние силуэты на реальной карте',async()=>{
  const world=city(),found:string[]=[]
  await world.load({x,z},320)
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const key=gridKey(Math.floor(x/CELL)+i,Math.floor(z/CELL)+j)
    for(const f of world.owned(key)){
      const k=kedrovaSix(f),site=k??northPlot(f)
      if(!site)continue
      assert.equal(f.house?.street,street)
      assert.equal(site.no,f.house.no)
      assert.equal(site.way&65535,f.seed)
      assert.equal(f.house.levels,5)
      assert.equal(kedrovaSix({...f,seed:f.seed+1}),undefined)
      assert.equal(northPlot({...f}),undefined)
      found.push(site.no)
      const near=new Batch(),far=new Batch(),plates:Address[]=[]
      const d:Decor={props:[],plants:[],obstacles:[],cars:[],walks:[]}
      building(near,f,roads,plates,world)
      farBuilding(far,f,world)
      assert.ok(plates.some(p=>p.name.endsWith('|'+site.no)),site.no)
      assert.ok(plates.every(p=>!p.name.includes('УНИВЕРСАМ')))
      garden(near,d,roads,world,f)
      assert.ok(near.pos.every(Number.isFinite)&&far.pos.every(Number.isFinite))
      assert.ok(near.index.length/3<5000&&far.index.length/3<160&&near.size>far.size)
      assert.equal(near.level,null)
      if(k){
        let n=0
        kedrovaWalls(near,f,k,(a,w,_i,doors)=>{
          for(const x of doors){
            const p=a.at(x,1.64)
            assert.ok(Math.abs(x)<w/2-1.25&&!world.blocked(p.x,p.z,.32),site.no)
            assert.ok(!d.obstacles.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<1.6))
            n++
          }
        })
        assert.equal(n,3)
        if(k.no==='6 к2'){
          assert.ok(d.obstacles.some(o=>o.w===2.62&&o.d===2.62))
          assert.ok(d.obstacles.some(o=>o.w===.88&&o.d===1.44))
        }
      }else if(site.no==='9А')assert.ok(!f.entrances?.length)
      else assert.equal(plates.filter(p=>p.name.includes('ПОДЪЕЗД')).length,f.entrances!.length/2)
    }
  }
  assert.deepEqual(found.sort(),[...expected].sort())
})
