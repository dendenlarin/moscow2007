import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera, Vector3} from 'three'
import {ChaseCamera} from '../src/render/camera.ts'
import type {CityData} from '../src/world/tiles.ts'
import {shapes} from '../src/models/cars/spec.ts'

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

function view(aspect:number){
  const chase=new ChaseCamera({at:()=>[]} as unknown as CityData,new EventTarget() as HTMLCanvasElement)
  const camera=new PerspectiveCamera(55,aspect)
  const p={x:0,z:0,y:.09,speed:0,heading:0}
  const tick=(snap=false,rear=false)=>{
    chase.update(camera,p,1/60,1,'sedan',false,rear,snap,0,0)
    return camera.position.clone()
  }
  return {chase,tick}
}
const bus={x:0,y:.09,z:8.7,heading:0,ux:0,uz:-1,w:2.5,d:11.4,pitch:0,kind:'bus',active:true} as const
function scene(list:'cars'|'trams'|'buses',body:Partial<Record<keyof typeof bus,number|boolean|string>>={}){
  const v={...bus,...body}
  return {cars:list==='cars'?[v]:[],trams:{cars:list==='trams'?[v]:[]},buses:{cars:list==='buses'?[v]:[]}} as unknown as NonNullable<ChaseCamera['traffic']>
}

test('В пробке крыша автобуса в трёх метрах не закрывает седан на телефоне и компьютере',()=>{
  for(const aspect of [390/844,16/9])for(const list of ['cars','buses','trams'] as const){
    const {chase,tick}=view(aspect)
    const free=tick(true)
    const sight=(p:Vector3)=>1.15+(p.y-1.15)*3/p.z
    assert.ok(sight(free)<3)
    chase.traffic=scene(list)
    const lifted=tick(true)
    assert.ok(sight(lifted)>3.15)
    assert.ok(lifted.z>3&&lifted.z<free.z&&lifted.x===free.x)
    const pivot=new Vector3(0,.09+Math.max(.66,shapes.sedan.roof*.5),0)
    assert.ok(Math.abs(lifted.distanceTo(pivot)-free.distanceTo(pivot))<1e-6)
  }
})

test('Нет подъёма на соседней полосе, другом уровне, перед машиной и у встречного обзора',()=>{
  const {chase,tick}=view(390/844)
  const free=tick(true),back=tick(true,true)
  for(const obstacle of [{x:2.9},{z:-9},{z:35},{y:6},{y:-6},{active:false},{kind:'hatch'}]){
    chase.traffic=scene('cars',obstacle)
    assert.deepEqual(tick(true),free)
  }
  chase.traffic=scene('buses')
  assert.deepEqual(tick(true,true),back)
  chase.traffic=scene('buses',{z:-8.7})
  assert.ok(tick(true,true).y>back.y)
})

test('Поперечный автобус меняет высоту плавно, не меняет курс и освобождает обзор',()=>{
  const {chase,tick}=view(390/844)
  const free=tick(true)
  chase.traffic=scene('buses',{z:4.25,ux:1,uz:0,heading:Math.PI/2})
  let last=free
  for(let i=0;i<60;i++){
    const p=tick()
    assert.ok(p.y>=last.y&&p.distanceTo(last)<1.25&&p.x===0)
    last=p
  }
  assert.ok(last.y>free.y+1)
  chase.traffic=undefined
  for(let i=0;i<120;i++){
    const p=tick()
    assert.ok(p.y<=last.y&&p.distanceTo(last)<1.25&&p.x===0)
    last=p
  }
  assert.ok(last.distanceTo(free)<.001)
})
