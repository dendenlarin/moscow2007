import assert from 'node:assert/strict'
import {test} from 'node:test'
import {city,roads} from './fixture.ts'
import {area} from '../src/math.ts'
import {HOUSE} from '../src/world/tiles.ts'
import {ground} from '../src/world/relief.ts'
import {eaves,height,isVavilova48} from '../src/world/vavilova-48.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {high,low,parts,tallArch,vavilova48} from '../src/render/vavilova-48.ts'

test('Вавилова, 48. Карниз, низкая часть и арка стоят как на снимке 2009 года',async()=>{
  const world=city()
  await world.load({x:-3798,z:6529},150)
  const f=world.at(-3750,6550).find(f=>f.kind===HOUSE&&f.seed===54659)
  assert.ok(f&&isVavilova48(f))
  assert.equal(f.height,height)
  // Карниз над тротуаром на углу. До правки было больше 44 м.
  const rise=ground(f.x,f.z)+height-ground(f.p[24],f.p[25])
  assert.ok(Math.abs(rise-eaves)<.5,String(rise))
  assert.deepEqual(f.entrances?.slice(-2),[11,967])

  const {main,wing}=parts(f.p)
  assert.ok(Math.abs(Math.abs(area(main))+Math.abs(area(wing))-Math.abs(area(f.p)))<.5)
  assert.ok(high<Math.hypot(f.p[26]-f.p[24],f.p[27]-f.p[25]))
  const [street,yard]=f.arcade!.openings
  assert.ok(tallArch(f,street)>9)
  assert.equal(tallArch(f,yard),0)

  const top=(b:Batch,x:number,z:number)=>{
    let y=-Infinity
    for(let i=0;i<b.pos.length;i+=3)if(Math.hypot(b.pos[i]-x,b.pos[i+2]-z)<1.5)y=Math.max(y,b.pos[i+1])
    return y
  }
  for(const far of [false,true]){
    const b=new Batch()
    if(far)farBuilding(b,f,world);else building(b,f,roads,[],world)
    assert.ok(b.pos.every(Number.isFinite))
    assert.ok(b.index.length/3<(far?2500:26000),(far?'издалека ':'вблизи ')+b.index.length/3)
    // Конец крыла по Ульянова ниже угла с Вавилова на четыре этажа.
    const drop=top(b,f.p[24],f.p[25])-top(b,f.p[26],f.p[27])
    assert.ok(Math.abs(drop-(eaves-low))<.5,String(drop))
  }
  const b=new Batch()
  for(const other of [{...f,seed:40044},{...f,x:f.x+2},{...f,house:{...f.house!,no:'46'}}])
    assert.equal(vavilova48(b,other),false)
  assert.equal(b.size,0)
})
