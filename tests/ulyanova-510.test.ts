import assert from 'node:assert/strict'
import {before,test} from 'node:test'
import {city,json,roads} from './fixture.ts'
import {segmentDistance2} from '../src/math.ts'
import {ground} from '../src/world/relief.ts'
import {decodeFeature,HOUSE,PATH,type CityData,type Feature} from '../src/world/tiles.ts'
import {Batch,LIT,METAL,PANE,PARAPET} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'
import {ulyanova510} from '../src/render/ulyanova-510.ts'
import {garden} from '../src/render/yards.ts'

const world=city(),map=world.forMap(),street='улица Дмитрия Ульянова'
const sites=[
  ['8 к1',584,35575131,-3411.05,6686.95,2,2],
  ['8 к2',682,40608356,-3460.15,6657.2,2,2],
  ['9/11 к1',602,35604095,-3278.75,6654.4,2,3],
  ['9/11 к2',601,35604086,-3287.6,6610.6,2,3],
  ['13 к1',643,36455496,-3143.75,6736.85,3,3],
  ['13 к2',470,34234039,-3106.85,6701.65,0,3]
] as const
before(async()=>{
  for(const w of [world,map])await w.load({x:-3280,z:6670},300)
})
function at(w:CityData,x:number,z:number){
  const found=w.at(x,z).filter(f=>f.kind===HOUSE&&Math.hypot(f.x-x,f.z-z)<.1)
  assert.equal(found.length,1)
  return found[0]
}

test('Дмитрия Ульянова, 8, 9/11, 13. Подмена I-510 привязана к шести контурам и фактическим входам',()=>{
  const rows=json('map/housing/-2_3.bin')[0]
  for(const [no,index,way,x,z,shape,count] of sites)for(const w of [world,map]){
    const f=at(w,x,z),h=f.house
    assert.ok(h)
    assert.equal(h.street,street)
    assert.equal(h.no,no)
    assert.equal(h.levels,5)
    assert.equal(h.roof,shape)
    assert.equal(ulyanova510(f)?.way,way)
    assert.deepEqual(f.p,decodeFeature(rows[index],-4096,6144).p)
    assert.equal(f.entrances?.length,2*count)
    const p=f.p.slice()
    p[3]+=.2
    for(const other of [{...f,p},{...f,x:x+2},{...f,seed:f.seed+1},{...f,house:{...h,no:'13 к3'}},
      {...f,entrances:[1,60]},{...f,height:f.height+1}])assert.equal(ulyanova510(other),undefined)
  }
})

function distance2(path:Feature,x:number,z:number){
  let best=Infinity
  const p=path.p
  for(let i=2;i<p.length;i+=2)best=Math.min(best,segmentDistance2(x,z,p[i-2],p[i-1],p[i],p[i+1]))
  return best
}

test('Шестнадцать крылец на рельефе, свободный выход во двор и одинаковые скаты в двух моделях',()=>{
  for(const [no,,,x,z,shape,count] of sites){
    const f=at(world,x,z),near=new Batch(),far=new Batch(),yard=new Batch(),plates:Address[]=[]
    const d:Decor={props:[],plants:[],obstacles:[],cars:[],walks:[]}
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    garden(yard,d,roads,world,f)
    assert.deepEqual(plates.map(p=>p.name),[street+'|'+no])
    assert.ok(!near.tile.includes(PANE)&&near.tile.includes(PARAPET))
    assert.ok(!far.tile.includes(LIT)&&!far.tile.includes(PARAPET))
    assert.ok(near.index.length/3<=1400&&far.index.length/3<=105&&yard.index.length/3<=400)
    assert.ok(d.obstacles.length===count-1&&d.plants.some(p=>p.type===8))
    for(const b of [near,far,yard])assert.ok(b.pos.every(Number.isFinite)&&b.uv.every(Number.isFinite))
    const roof=(b:Batch)=>b.tile.flatMap((id,k)=>id===METAL?[b.pos.slice(3*k,3*k+3)]:[])
    assert.deepEqual(roof(near),roof(far))
    assert.equal(roof(far).length,shape===2?14:8)
    assert.ok(Math.abs(Math.max(...roof(far).map(v=>v[1]))-ground(x,z)-f.height)<.01)
    const lamps=near.tile.flatMap((id,k)=>id===LIT?[3*k]:[])
    assert.equal(lamps.length,4*count)
    for(let i=0;i<lamps.length;i+=4){
      const k=lamps[i],p=near.pos,n=near.normal
      // Плафон на 31,5 см от стены. На 70 см задан уровень крыльца.
      const u=(p[k]+p[k+3])/2,v=(p[k+2]+p[k+5])/2
      assert.ok(Math.abs(p[k+1]-ground(u+.385*n[k],v+.385*n[k+2])-2.39)<.01)
      const a=u+1.035*n[k],c=v+1.035*n[k+2]
      for(const w of [world,map]){
        const path=w.at(a,c).find(o=>o.kind===PATH&&o.style===4&&o.seed===f.seed&&distance2(o,a,c)<.14**2)
        assert.ok(path,no)
        const q=path.p,r=q[q.length-2],s=q[q.length-1]
        assert.ok(w.at(r,s).some(o=>o.kind===PATH&&(o.style===2||no==='8 к2'&&o.seed===30399)&&distance2(o,r,s)<.14**2))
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
