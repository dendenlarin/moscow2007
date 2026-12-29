import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Mesh,Raycaster,Vector3} from 'three'
import {bytes,city,catalog} from './fixture'
import {sport} from '../src/world/landmarks'
import {sights} from '../src/models/sights'
import {ground} from '../src/world/relief'
import {Panorama,X0,Z0,SIDE} from '../src/world/panorama'
import {TOWER} from '../src/world/houses'
import {decodeFeature,HOUSE} from '../src/world/tiles'
import {distantMesh} from '../src/render/panorama'
import {Batch,FIELD} from '../src/render/batch'
import {sportsField} from '../src/render/land'
import {gridKey,ungrid} from '../src/math'

test('Лужники. Поле открыто сверху, опоры и старые сооружения совпадают с планами',async()=>{
  const w=city()
  const bsa=sport.luzhniki
  await w.load(bsa,1100)
  assert.equal(w.has(bsa.x,bsa.z,HOUSE),false)
  for(const [id,site] of Object.entries({bsa,minor:sport.minor,palace:sport.palace,pool:sport.pool,druzhba:sport.druzhba})){
    const home=w.at(site.x,site.z).find(f=>f.house&&f.house.flags&TOWER&&f.house.street==='улица Лужники')
    assert.ok(home?.house,id)
    assert.equal(home.house.year,id==='druzhba'?1979:1956)
    const group=sights.find(s=>s.id===id)!.build()
    const mesh=group.children[0]
    assert.ok(mesh instanceof Mesh)
    group.rotation.y=site.rotation
    const box=new Box3().setFromObject(group,true)
    assert.ok(Math.abs(box.max.y-site.height)<1.4,id+' '+box.max.y)
    assert.ok(Math.abs(box.max.x-home.maxX+site.x)<13,id)
    assert.ok(Math.abs(box.max.z-home.maxZ+site.z)<13,id)
    if(id==='bsa'){
      assert.equal(home.holes?.length,1)
      const ray=(r:number)=>new Raycaster(new Vector3(r*Math.sin(site.rotation),100,r*Math.cos(site.rotation)),new Vector3(0,-1,0))
        .intersectObject(group,true)[0].point.y
      assert.ok(ray(0)<1.1)
      assert.ok(ray(88)>40)
      assert.ok(w.has(site.x+88*Math.sin(site.rotation),site.z+88*Math.cos(site.rotation),HOUSE))
    }
    mesh.geometry.dispose()
  }
  const section=catalog.layers.grounds.sportsPark
  assert.ok(section.grove>30&&section.pitch>=5&&section.path>30)
})

test('Упрощённые здания разбиты по площади и не появляются повторно под стадионом',()=>{
  const mask=bytes('map/distant-ground.bin')
  const map=new Panorama(mask,bytes('map/distant-archive.bin'),bytes('map/distant-infill.bin'))
  assert.ok(map.count>120000&&map.count<catalog.housing.all.total)
  let count=0
  for(const [key,arrays] of map.houses){
    const [u,v]=ungrid(key)
    for(const a of arrays)for(let k=0;k<a.length;k+=8){
      const x=X0+a[k]+256*a[k+1],z=Z0+a[k+2]+256*a[k+3]
      assert.equal(Math.floor(x/SIDE),u)
      assert.equal(Math.floor(z/SIDE),v)
      assert.ok(a[k+4]>0&&a[k+5]>0&&a[k+6]>=6)
      assert.ok(Math.hypot(x-sport.luzhniki.x,z-sport.luzhniki.z)>102)
      count++
    }
  }
  assert.equal(map.count,count)
  assert.throws(()=>new Panorama(mask,Uint8Array.of(1,2,3,4)))
  for(const {x,z} of [sport.luzhniki,sport.druzhba,{x:0,z:0},{x:21873,z:28113}]){
    const g=distantMesh(map,gridKey(Math.floor(x/SIDE),Math.floor(z/SIDE)))
    const p=g.getAttribute('position')
    assert.ok(p.count>=289&&p.array.every(Number.isFinite))
    assert.ok(g.getIndex()!.array.every(v=>v<p.count))
    assert.ok(ground(x,z)>-60)
    g.dispose()
  }
})

test('Разметка поля поворачивается вместе с площадкой на склоне',()=>{
  const f=decodeFeature([10,2,0,1,0,0,760,760,-470,470,-760,-760],-4480,3700)
  const b=new Batch()
  sportsField(b,f)
  let n=0
  for(let i=0;i<b.size;i++)if(b.tile[i]===FIELD){
    const x=b.pos[i*3]+4480,z=b.pos[i*3+2]-3700
    assert.ok(Math.abs(b.uv[2*i+1]-(x+z)/152)<.003)
    assert.ok(Math.abs(b.uv[2*i]-(x-z)/94-1)<.003)
    n++
  }
  assert.ok(n>12&&b.size>n)
})
