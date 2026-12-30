import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Trams} from '../src/render/trams.ts'
import type {Stage} from '../src/render/stage.ts'
import {carriage,platforms} from '../src/world/tram-route.ts'

test('Пассажир видит оба вагона без выреза. У другого поезда и после выхода отсечение работает',()=>{
  const scene=new T.Scene(),depth={value:18}
  const stage={scene,materials:{lights:{depth}},lowDetail:false} as unknown as Stage
  const trams=new Trams(),shadows={add(){}}
  const pair=(trainId:number,d:number)=>[false,true].map(tail=>({
    ...carriage(platforms[1].s+d-(tail?16.4:0)),trainId,tail,w:2.46,d:15.32,doors:1,speed:0
  }))
  const mine=pair(0,0),other=pair(9,72)
  const snapshot=(front=mine,rear=other,id?:number)=>{
    trams.update(stage,mine[1],[...front,...rear],shadows,id)
    return scene.children.flatMap(m=>{
      if(!(m instanceof T.Mesh)||!m.geometry.hasAttribute('leaf'))return []
      const shader={uniforms:{} as Record<string,{value:unknown}>,vertexShader:'',fragmentShader:'#include <clipping_planes_fragment>'}
      m.material.onBeforeCompile(shader)
      assert.match(shader.fragmentShader,/discard/)
      return [shader.uniforms.depth.value]
    })
  }
  assert.deepEqual(snapshot(),[18,18,18,18])
  assert.deepEqual(snapshot(mine,other,0),[0,0,18,18])
  assert.equal(depth.value,18)
  depth.value=12
  stage.lowDetail=true
  assert.deepEqual(snapshot(other,mine,0),[12,12,0,0])
  assert.deepEqual(snapshot(other,mine),[12,12,12,12])
})
