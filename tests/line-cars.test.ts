import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import type {TransitVehicle} from '../src/game/transit.ts'
import {CAR_LIGHTS,CAR_SIZE} from '../src/models/cars.ts'
import {lineBody,lineSpec,type LineKind} from '../src/models/cars/line.ts'
import {LineCars} from '../src/render/line-cars.ts'
import type {Stage} from '../src/render/stage.ts'

const focus={x:0,z:0}
const scene=()=>({scene:new T.Scene(),camera:new T.PerspectiveCamera(),night:0,lowDetail:false} as Stage)
const car=(kind:LineKind,doors:number):TransitVehicle=>({kind,id:0,...focus,y:0,heading:0,speed:0,doors})
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.0001,`${a} ≠ ${b}`)

test('У трёх дверей 196 и сдвижной двери 329м за створками есть открытый проход и две высоты',()=>{
  const stage=scene(),view=new LineCars()
  const hit=(x:number,y:number,z:number,down=false)=>new T.Raycaster(
    new T.Vector3(x,y,z),down?new T.Vector3(0,-1,0):new T.Vector3(-1,0,0)
  ).intersectObjects(stage.scene.children,true)[0]
  for(const kind of ['bus','van'] as const){
    const bus=kind==='bus',centers=bus?[-4.551,-.332,4.449]:[-.133]
    for(const doors of [0,.85,1,0]){
      view.update(stage,focus,[car(kind,doors)],0)
      stage.scene.updateMatrixWorld(true)
      const mesh=stage.scene.children[0]
      assert.equal((mesh.children[0] as T.InstancedMesh).count,bus?6:1)
      for(const z of centers){
        for(const y of [.7,1.18,1.26,1.65,2.04]){
          const first=hit(2,y,z)
          if(!doors)assert.equal(first.object,mesh.children[0])
          else assert.ok(first.point.x<0,'В проёме осталась стенка или полоса отделки')
        }
        if(doors===1){
          close(hit(bus?1.08:1.108,1.5,z,true).point.y,bus?.322:.294)
          close(hit(bus?.29:.577,1.5,z,true).point.y,bus?.58:.48)
        }
      }
    }
  }
  view.dispose()
})

test('Оба уровня сохраняют габариты, номера со всех сторон и лёгкий дальний кузов',()=>{
  for(const kind of ['bus','van'] as const)for(const near of [true,false]){
    const g=lineBody(kind,near),{width,length}=CAR_SIZE[kind],{min,max}=g.boundingBox!
    close(min.y,0)
    close(max.x-min.x,width)
    close(max.z-min.z,length)
    assert.equal(lineSpec[kind].route,kind==='bus'?'196':'329м')
    assert.ok(g.index!.count/3<=(near?2450:430))
    const part=g.getAttribute('linePart'),normal=g.getAttribute('normal'),faces=new Set<string>()
    assert.equal(part.count,g.getAttribute('position').count)
    for(let i=0;i<part.count;i++)if(part.getY(i)===2){
      faces.add(Math.abs(normal.getX(i))>.7?'x'+Math.sign(normal.getX(i)):'z'+Math.sign(normal.getZ(i)))
    }
    assert.equal(faces.size,4)
    g.dispose()
  }
})

test('Тени и свет учитывают абсолютный уровень колёс, крен и подъём переднего края',()=>{
  const pool=()=>({calls:[] as number[][],add(...args:number[]){this.calls.push(args)}})
  const pools={shadows:pool(),spots:pool(),glow:pool(),halo:pool()}
  const stage=scene(),view=new LineCars(pools)
  stage.night=1
  stage.camera.position.set(45,28,0)
  const v={...car('bus',0),x:5,y:19,heading:Math.PI/2,pitch:.16,roll:-.08,speed:8}
  view.update(stage,focus,[v],.016)
  const m=stage.scene.children[0],{front}=CAR_LIGHTS.bus
  const lamp=m.localToWorld(new T.Vector3(front.x,front.y,front.z-.09))
  assert.ok(lamp.x>v.x&&lamp.y>v.y+front.y)
  close(pools.shadows.calls[0][10],v.y)
  close(pools.halo.calls[1][0],lamp.x)
  close(pools.halo.calls[1][2],lamp.z)
  close(pools.halo.calls[1][10],lamp.y)
  assert.equal(pools.spots.calls.length,2)
  view.dispose()
})

test('Порядок снимков не меняет машины местами, видны до шести ближайших в пределах 190 м',()=>{
  const stage=scene(),view=new LineCars(),a=car('bus',0),b={...car('bus',1),id:'0',x:10}
  view.update(stage,focus,[a,b],0)
  const [first,second]=stage.scene.children as T.Mesh[]
  assert.equal(first.geometry,second.geometry)
  view.update(stage,focus,[b,{...a,x:190}],0)
  assert.equal(first.position.x,190)
  assert.ok(first.visible&&!first.children[0].visible&&second.children[0].visible)
  view.update(stage,focus,[{...a,x:190.01},{...b,active:false}],0)
  assert.ok(!first.visible&&!second.visible)
  view.update(stage,focus,Array.from({length:7},(_,i)=>({...a,id:i,x:125-i})),0)
  assert.equal(stage.scene.children.length,6)
  assert.ok(stage.scene.children.every(m=>m.visible&&m.position.x<125))
  view.update(stage,focus,[],0)
  assert.equal(stage.scene.children.length,0)
  view.dispose()
})
