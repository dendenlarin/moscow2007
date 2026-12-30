import assert from 'node:assert/strict'
import test from 'node:test'
import {Batch} from '../src/render/batch'
import {isService,isSignalBox,kanatchikovoBox,signalBox} from '../src/render/kanatchikovo-box'
import type {Address} from '../src/render/plates'
import {ground} from '../src/world/relief'
import {HOUSE,type Feature} from '../src/world/tiles'
import {city} from './fixture'

test('Будка централизации и автосервис стоят в контурах карты',async()=>{
  const w=city(),found=new Set<Feature>()
  await w.load(signalBox,150)
  for(let x=-30;x<=30;x+=2)for(let z=-30;z<=30;z+=2)for(const f of w.at(signalBox.x+x,signalBox.z+z))
    if(f.kind===HOUSE&&(isSignalBox(f)||isService(f)))found.add(f)
  assert.equal(found.size,2)
  for(const f of found){
    const near=new Batch(),far=new Batch(),plates:Address[]=[]
    assert.ok(kanatchikovoBox(near,f,plates)&&kanatchikovoBox(far,f))
    assert.ok(!kanatchikovoBox(new Batch(),{...f,x:f.x+300}))
    assert.ok(far.size<near.size*.6,far.size+' '+near.size)
    for(const b of [near,far]){
      assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
      let top=-Infinity
      for(let i=0;i<b.pos.length;i+=3){
        top=Math.max(top,b.pos[i+1]-ground(f.x,f.z))
        assert.ok(b.pos[i]>f.minX-1.8&&b.pos[i]<f.maxX+1.8&&b.pos[i+2]>f.minZ-1.8&&b.pos[i+2]<f.maxZ+1.8)
      }
      // Навес выше конька будки, сервис одноэтажный.
      if(isSignalBox(f))assert.ok(top>9.8&&top<11,String(top))
      else assert.ok(top>3&&top<4,String(top))
    }
    // Вывески с одного снимка 2007 года есть только на сервисе.
    const names=plates.map(p=>p.name.split('|')[3])
    if(isSignalBox(f))assert.equal(names.length,0)
    else for(const n of ['АВТОЗАПЧАСТИ','ШИНОМОНТАЖ','ШИНЫ ДИСКИ','МОНТАЖ ТОНИРОВКА'])assert.ok(names.includes(n),n)
  }
})
