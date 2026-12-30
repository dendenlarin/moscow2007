import assert from 'node:assert/strict'
import {before,test} from 'node:test'
import {city,json,roads} from './fixture.ts'
import {segmentDistance2} from '../src/math.ts'
import {ground} from '../src/world/relief.ts'
import {decodeFeature,HOUSE,PATH,type CityData,type Feature} from '../src/world/tiles.ts'
import {ulyanovaHome} from '../src/world/ulyanova.ts'
import {Batch,LIT,METAL,PANE,PARAPET} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'
import {ulyanovaBuilding} from '../src/render/ulyanova.ts'
import {garden} from '../src/render/yards.ts'

const world=city(),map=world.forMap(),street='улица Дмитрия Ульянова'
const sites=[
  ['12 к2',803,189109235,-3295.2,6786.5,4,2],
  ['10/1 к2',581,35575108,-3333.2,6763.35,4,2],
  ['10/1 к1',583,35575130,-3355.85,6728.3,4,5],
  ['18 к1',768,107575336,-3111.15,6872.8,3,3],
  ['16 к1',578,35575088,-3162.25,6850.95,4,5],
  ['14 к1',579,35575091,-3215.05,6803.75,4,2],
  ['12 к1',580,35575103,-3259.45,6776.6,4,2]
] as const
before(async()=>{
  for(const w of [world,map])await w.load({x:-3180,z:6830},160)
})
function at(w:CityData,x:number,z:number){
  const found=w.at(x,z).filter(f=>f.kind===HOUSE&&Math.hypot(f.x-x,f.z-z)<.1)
  assert.equal(found.length,1)
  return found[0]
}

test('Дмитрия Ульянова, 18–10/1. Семь точных контуров, новые входы остаются расчётными',()=>{
  const rows=json('map/housing/-2_3.bin')[0]
  for(const [no,index,way,x,z,n,count] of sites)for(const w of [world,map]){
    const f=at(w,x,z),h=f.house
    assert.ok(h)
    assert.equal(h.street,street)
    assert.equal(h.no,no)
    assert.equal(h.levels,n)
    assert.equal(ulyanovaHome(f)?.way,way)
    assert.deepEqual(f.p,decodeFeature(rows[index],-4096,6144).p)
    assert.equal((f.entrances??f.estimatedDoors)!.length,count*2)
    if(no==='14 к1'||no==='16 к1')assert.ok(!f.entrances&&!h.entranceYear&&!h.entranceCount)
    const p=f.p.slice(),b=new Batch()
    p[3]+=.2
    for(const other of [{...f,p},{...f,x:x+2},{...f,seed:f.seed+1},{...f,house:{...h,no:'16 к2'}},
      {...f,entrances:[1,60]},{...f,height:f.height+1}]){
      assert.equal(ulyanovaBuilding(b,other),false)
    }
    assert.equal(b.size,0)
  }
  assert.equal(ulyanovaHome(at(world,-3188.95,6895.5)),undefined)
})

function distance2(path:Feature,x:number,z:number){
  let best=Infinity
  const p=path.p
  for(let i=2;i<p.length;i+=2)best=Math.min(best,segmentDistance2(x,z,p[i-2],p[i-1],p[i],p[i+1]))
  return best
}

test('Подъезды на рельефе, свободный путь к проезду или аллее и одинаковые скаты в двух моделях',()=>{
  for(const [no,,,x,z,,count] of sites){
    const f=at(world,x,z),near=new Batch(),far=new Batch(),yard=new Batch(),plates:Address[]=[]
    const d:Decor={props:[],plants:[],obstacles:[],cars:[],walks:[]}
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    garden(yard,d,roads,world,f)
    assert.deepEqual(plates.map(p=>p.name),[street+'|'+no])
    const rear=no==='10/1 к2'||no==='12 к2'
    assert.equal(near.tile.includes(PANE),!rear)
    assert.ok(near.tile.includes(PARAPET))
    assert.ok(!far.tile.includes(LIT)&&!far.tile.includes(PARAPET))
    assert.ok(near.index.length/3<=1650&&far.index.length/3<=(no==='10/1 к1'?140:115)&&yard.index.length/3<=660)
    assert.ok(d.obstacles.length>0&&d.plants.some(p=>p.type===8))
    for(const b of [near,far,yard])assert.ok(b.pos.every(Number.isFinite)&&b.uv.every(Number.isFinite))
    const roof=(b:Batch)=>b.tile.flatMap((id,k)=>id===METAL?[b.pos.slice(3*k,3*k+3)]:[])
    assert.deepEqual(roof(near),roof(far))
    assert.equal(roof(far).length,f.p.length>12?22:14)
    assert.ok(Math.abs(Math.max(...roof(far).map(v=>v[1]))-ground(x,z)-f.height)<.01)
    const lamps=near.tile.flatMap((id,k)=>id===LIT?[3*k]:[])
    assert.equal(lamps.length,4*count)
    for(let i=0;i<lamps.length;i+=4){
      const k=lamps[i],p=near.pos,n=near.normal
      // Плафон на 16,5 см от стены. На 70 см задан уровень крыльца.
      const u=(p[k]+p[k+3])/2,v=(p[k+2]+p[k+5])/2
      assert.ok(Math.abs(p[k+1]-ground(u+.535*n[k],v+.535*n[k+2])-2.39)<.01)
      const a=u+1.185*n[k],c=v+1.185*n[k+2]
      for(const w of [world,map]){
        const path=w.at(a,c).find(o=>o.kind===PATH&&o.style===4&&distance2(o,a,c)<.32**2)
        assert.ok(path,no)
        const q=path.p,r=q[q.length-2],s=q[q.length-1]
        // У двух задних домов общий пешеходный выход на аллею 10974.
        assert.ok(w.at(r,s).some(o=>o.kind===PATH&&distance2(o,r,s)<.14**2&&
          (rear?o.style===4&&o.seed===10974:o.style===2)))
        for(let j=2;j<q.length;j+=2)for(let t=0;t<=20;t++){
          const x0=j===2?a:q[j-2],z0=j===2?c:q[j-1]
          const xx=x0+(q[j]-x0)*t/20,zz=z0+(q[j+1]-z0)*t/20
          assert.ok(!w.blocked(xx,zz,.8)&&w.onPath(xx,zz,.18),no)
          for(const o of d.obstacles){
            const dx=Math.cos(o.heading)*o.w/2,dz=Math.sin(o.heading)*o.w/2
            assert.ok(segmentDistance2(xx,zz,o.x-dx,o.z-dz,o.x+dx,o.z+dz)>1.2**2)
          }
        }
      }
    }
  }
})
