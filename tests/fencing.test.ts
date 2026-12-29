import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,Raycaster,Vector3} from 'three'
import {city,model} from './fixture'
import {decodeFeature,YARD} from '../src/world/tiles'
import {Batch} from '../src/render/batch'
import type {Decor} from '../src/render/streets'
import {yardObject} from '../src/render/yard-objects'

function fence(style:number,seed:number,line:number[],level:number|null=0){
  const f=decodeFeature([YARD,style,0,seed,...line],0,0)
  const b=new Batch(),d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  b.level=level
  yardObject(b,d,city(),f)
  const mesh=new Mesh(b.geometry())
  const hit=(x:number,y:number,z:number,nx:number,nz:number)=>
    new Raycaster(new Vector3(x-nx,y,z-nz),new Vector3(nx,0,nz),0,2).intersectObject(mesh).length>0
  return {hit,p:f.p,triangles:b.index.length/3,obstacles:d.obstacles}
}

test('Одна стойка на углу, две коллизии и сквозные секции с обеих сторон',()=>{
  const {hit,triangles,obstacles}=fence(9,1,[0,0,60,0,0,60])
  assert.deepEqual(obstacles,[
    {x:3,z:0,w:6,d:.107,heading:0},{x:6,z:3,w:6,d:.107,heading:Math.PI/2}
  ])
  // Пять стоек, два оголовка, четыре перекладины и 68 двусторонних прутьев.
  assert.ok(triangles<=7*10+4*8+68*4)
  for(const s of [-1,1]){
    assert.ok(hit(.09,1,0,0,s)&&hit(1.5,1,0,0,s))
    assert.ok(!hit(1.42,1,0,0,s)&&!hit(-.5,1,0,0,s))
  }
})

test('У низких оград сохраняются раскосы и прямые секции',()=>{
  const diagonal=fence(10,3,[0,0,60,0]),vertical=fence(10,1,[0,0,60,0])
  for(const s of [-1,1]){
    assert.ok(diagonal.hit(.75,.355,0,0,s)&&!vertical.hit(.75,.355,0,0,s))
    assert.ok(vertical.hit(1.5,.35,0,0,s)&&!diagonal.hit(1.5,.35,0,0,s))
  }
})

test('Обе перекладины повторяют ложбину на 90-метровом участке Академического',()=>{
  const {p,hit}=fence(9,44038,[-25141,83507,-139,-892],null)
  const dx=(p[2]-p[0])/30,dz=(p[3]-p[1])/30,w=Math.hypot(dx,dz)
  for(let k=0;k<30;k++){
    const x=p[0]+k*dx,z=p[1]+k*dz
    const base=(model.ground(x,z)+model.ground(x+dx,z+dz))/2
    // В просвете между прутьями проверяем обе кромки каждого бруса.
    for(const s of [-1,1])for(const y of [.222,.258,2.13,2.19]){
      assert.ok(hit(x+dx/2,base+y,z+dz/2,-s*dz/w,s*dx/w),`Секция ${k}, высота ${y}`)
    }
  }
})
