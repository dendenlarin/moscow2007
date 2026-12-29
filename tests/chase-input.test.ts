import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera, Vector3} from 'three'
import {ChaseCamera} from '../src/render/camera.ts'
import type {CityData} from '../src/world/tiles.ts'

function turn(walk:boolean,source='mouse',invert=false){
  const events=new EventTarget()
  const canvas=Object.assign(events,{setPointerCapture:()=>{}}) as unknown as HTMLCanvasElement
  const camera=new PerspectiveCamera(55,1.5)
  const chase=new ChaseCamera({at:()=>[]} as unknown as CityData,canvas)
  chase.invertMouseY=invert
  const p={x:0,z:0,y:.09,speed:0,heading:0}
  const tick=(snap=false)=>{
    chase.update(camera,p,.05,1,'sedan',walk,false,snap,0,0)
    return camera.getWorldDirection(new Vector3())
  }
  function pointer(type:string,clientX:number,clientY:number,pointerId=1){
    events.dispatchEvent(Object.assign(new Event(type),{pointerId,clientX,clientY,pointerType:source}))
  }
  const start=tick(true)
  pointer('pointerdown',100,100)
  pointer('pointermove',0,200,2)
  assert.ok(Math.abs(tick().x)<1e-6,'второе касание не вращает камеру')
  pointer('pointermove',155,66)
  for(let i=0;i<20;i++)tick()
  const look=tick()
  pointer('lostpointercapture',155,66)
  pointer('pointermove',0,0)
  for(let i=0;i<65;i++)tick()
  return {start,look,end:tick()}
}

test('В машине и пешком мышь вправо поворачивает взгляд вправо, вверх поднимает его',()=>{
  for(const walking of [false,true]){
    const {start,look,end}=turn(walking)
    assert.ok(look.x>.2 && look.y>start.y+.06)
    assert.ok(walking?end.x>.2:Math.abs(end.x)<.01)
    const reverse=turn(walking,'mouse',true)
    assert.ok(reverse.look.x>.2 && reverse.look.y<start.y-.06)
  }
})

test('Палец тянет картинку за собой независимо от вертикальной инверсии мыши',()=>{
  const {start,look}=turn(false,'touch')
  assert.ok(look.x<-.2 && look.y>start.y+.06)
  assert.ok(look.distanceTo(turn(false,'touch',true).look)<1e-6)
})
