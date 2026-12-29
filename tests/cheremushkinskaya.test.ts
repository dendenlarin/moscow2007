import test from 'node:test'
import assert from 'node:assert/strict'
import {city} from './fixture.ts'
import {area,segmentDistance2} from '../src/math.ts'
import {HOUSE,PATH,YARD} from '../src/world/tiles.ts'
import {Batch,LIT} from '../src/render/batch.ts'
import {apartments,mappedDoors} from '../src/render/residential.ts'
import {approach} from '../src/render/storefronts.ts'
import type {Address} from '../src/render/plates.ts'

test('Большая Черёмушкинская, 2. Крыльца смотрят во двор, от ступеней можно пройти к проезду',async()=>{
  const world=city()
  await world.load({x:-1430,z:6445},159)
  for(const [x,z,seed,no,walls] of [
    [-1353,6526,42735,'2 к4',[1,1,2]],
    [-1405,6439,42543,'2 к5',[0,0,0,0]],
    [-1496,6352,42544,'2 к6',[31,31,1,1]]
  ] as const){
    const f=world.at(x,z).find(o=>o.kind===HOUSE&&o.seed===seed&&o.house?.no===no)
    assert.ok(f?.house&&f.estimatedDoors)
    assert.equal(f.house.street,'Большая Черёмушкинская улица')
    assert.ok(!f.entrances&&!f.house.entranceYear&&!f.house.entranceCount)
    const p=f.p,d=f.estimatedDoors,side=Math.sign(area(p))
    assert.deepEqual(d.filter((_,k)=>k%2===0),walls)
    const b=new Batch(),plates:Address[]=[]
    mappedDoors(b,f,plates)
    assert.equal(plates[0]?.name,f.house.street+'|'+no)
    assert.equal(b.tile.filter(t=>t===LIT).length,4*walls.length,'По светильнику под каждым козырьком')
    assert.ok(apartments(b,f,plates)&&b.pos.every(Number.isFinite))
    for(let k=0;k<d.length;k+=2){
      const j=d[k]*2,i=(j+p.length-2)%p.length,offset=d[k+1]/10
      const dx=p[j]-p[i],dz=p[j+1]-p[i+1],w=Math.hypot(dx,dz)
      const u=p[i]+(dx*offset+side*dz*1.35)/w,v=p[i+1]+(dz*offset-side*dx*1.35)/w
      if(no==='2 к4')assert.ok(side*((-1375-u)*dz-(6537-v)*dx)>0,'Точка игрока перед фасадом')
      const path=world.at(u,v).find(o=>o.kind===PATH&&o.style===4&&o.seed===seed&&
        Math.hypot(o.p[0]-u,o.p[1]-v)<.1)
      assert.ok(path,no+' выход на дорожку')
      const [a,c,r,s]=path.p
      assert.ok(world.onPath(r,s,0,true),no+' конец на проезде')
      for(let step=0;step<=40;step++){
        const x=a+(r-a)*step/40,z=c+(s-c)*step/40
        assert.ok(!world.blocked(x,z,.6)&&!approach(x,z),no+' дом или витрина')
        for(const o of world.at(x,z))if(o.kind===YARD&&o.style===5){
          assert.ok(segmentDistance2(x,z,o.p[0],o.p[1],o.p[2],o.p[3])>1.9**2,no+' парковка')
        }
      }
    }
  }
  assert.ok(!world.at(-1351.2,6551.8).some(o=>o.kind===PATH&&o.style===4&&o.seed===42735&&
    Math.hypot(o.p[0]+1351.2,o.p[1]-6551.8)<.1),'Старая дорожка к наружной стене убрана')
})
