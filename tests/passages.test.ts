import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {catalog,city,json,roads} from './fixture'
import {Batch} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import {wallDistance} from '../src/render/facade-view'
import {ground} from '../src/world/relief'
import {type Housing,inFeature} from '../src/world/houses'
import {TUNNEL} from '../src/world/roads'

test('Сквозные арки в Москве открыты под перекрытием. Обе степени детализации совпадают с физикой',async()=>{
  const w=city(),material=new MeshBasicMaterial({side:DoubleSide})
  const visited=new Set<number>()
  let count=0
  for(const name of catalog.housing.files){
    const data:Housing=json('map/housing/'+name+'.bin')
    for(const [,,seed,,axes] of data[4]??[]){
      const [x0,z0,x1,z1]=axes[0]
      const x=(x0+x1)*.05,z=(z0+z1)*.05
      await w.load({x,z},96)
      const f=w.at(x,z).find(f=>f.seed===seed&&f.arcade)
      assert.ok(f?.arcade,name+' / '+seed)
      const walls=f.arcade.walls
      assert.equal(walls.length,f.arcade.openings.length+1-(f.holes?.length??0))
      for(const far of [false,true]){
        const b=new Batch()
        if(far)farBuilding(b,f)
        else building(b,f,roads,[])
        assert.ok(b.pos.every(Number.isFinite)&&b.uv.every(Number.isFinite))
        const mesh=new Mesh(b.geometry(),material)
        for(const a of f.arcade.openings){
          const {x,z,s,c,half,length}=a
          const road=roads.nearest(a,.25,(_,attr)=>!!(attr&TUNNEL))
          assert.ok(road)
          const label=road.id+' / '+seed+' '+(far?'издалека':'вблизи')
          visited.add(road.id)
          assert.ok(!inFeature(f,x,z)&&inFeature(f,x+c*(half+.26),z-s*(half+.26)),label+' боковая стена')
          const y=ground(x,z)+1.55,reach=length*.5+1
          const high=f.seed===20874&&f.house?.street==='улица Кедрова'&&f.house.no==='14 к2'
          // Уличный проезд Вавилова, 48 на снимке 2009 года высотой 9 м.
          const street=f.seed===54659&&f.house?.no==='48'&&a===f.arcade.openings[0]
          const roof=new Raycaster(new Vector3(x,y,z),new Vector3(0,1,0),0,high||street?12:5).intersectObject(mesh)
          assert.ok(roof.length&&roof[0].distance>(high?10:street?7:2.65),label+' свод')
          for(const d of [-1.17,0,1.17]){
            const p=new Vector3(x+c*d-s*reach,y,z-s*d-c*reach)
            const ray=new Raycaster(p,new Vector3(s,0,c),0,reach*2)
            assert.equal(ray.intersectObject(mesh).length,0,label+' препятствие '+d)
          }
          if(!far){
            count++
            for(const sign of [-1,1]){
              const space=wallDistance(w,a,y,s*sign,c*sign,reach)
              assert.ok(space>length*.5-.2,label+' камера')
            }
            for(let d=-length/2;d<=length/2;d+=.65){
              assert.ok(!w.blocked(x+s*d,z+c*d,.95),label+' проезд')
            }
          }
        }
        mesh.geometry.dispose()
      }
    }
  }
  material.dispose()
  assert.equal(count,catalog.housing.passages.spans)
  // Новое здание с аркой на Кедрова, 16 к3 появилось в 2024 году.
  assert.ok(!visited.has(280893))
  assert.equal(count,143)
  assert.ok(visited.has(219649))
  const sources=json('map/sources.bin') as number[][]
  for(const way of [278031091,39991951,39991953,39991956,39992026,39992029,116924831]){
    const approach=sources.filter(([id])=>id===way).at(-1)
    assert.ok(approach&&visited.has(approach[1]),String(way))
  }
})
