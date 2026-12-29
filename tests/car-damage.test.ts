import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {addDent,lampPower,readDents} from '../src/game/car-damage.ts'
import {makeCar} from '../src/models/cars.ts'
import {GLASS,LENS} from '../src/models/cars/mesh.ts'
import {shapes,type CarKind} from '../src/models/cars/spec.ts'
import {CarEffects} from '../src/render/car-effects.ts'
import {dentedCar} from '../src/render/car-dents.ts'

test('Контакт задан в осях кузова, угол, торец и борт получают разный урон',()=>{
  assert.equal(addDent(0,'sedan',13,0,-2.36,0,1),0x66)
  assert.equal(addDent(0,'sedan',40,-.9,-2.36,0,1),0xf)
  assert.equal(addDent(0,'sedan',40,.9,-2.36,0,1),0xf0)
  assert.equal(addDent(0,'sedan',40,0,2.36,0,-1),0xff00)
  assert.equal(addDent(0,'sedan',40,-.9,0,1,0),0x0f0f0000)
  assert.equal(addDent(0,'sedan',40,.9,-.85,-1,0),0x00f00000)
  assert.equal(addDent(0,'sedan',40,0,0,0,1),0xff)
  assert.equal(addDent(0,'sedan',40,0,0,1,0),0x0f0f0000)
  const wing=addDent(0,'sedan',24,.9,-1.52,-1,0)
  assert.ok((wing&0xf0)>0&&(wing&0xf00000)>0)
  assert.equal(wing&~0xf000f0,0)
  for(const speed of [-1,0,3,NaN,Infinity])assert.equal(addDent(42,'sedan',speed,0,-2.36,0,1),42)
  assert.equal(addDent(42,'sedan',15,0,NaN,0,1),42)
  assert.equal(addDent(42,'sedan',15,0,0,0,0),42)
  assert.equal(addDent(0,'bike',50,0,-1,0,1),0)
})

test('Насыщение независимо по зонам, старший бит переживает снимок и повторные удары',()=>{
  for(const bad of [null,undefined,'12',true,1.5,NaN,Infinity,-1,2**32])assert.equal(readDents(bad),0)
  for(const raw of [0,1,0x80000000,0xffffffff])assert.equal(readDents(JSON.parse(JSON.stringify(raw))),raw)
  let dents=0x1234567
  for(let i=0;i<100;i++)dents=addDent(dents,'sedan',12,.9,.85,-1,0)
  assert.equal(dents,0xf1234567)
  assert.equal(addDent(dents,'sedan',40,-.9,-2.36,0,1),0xf123456f)
  assert.equal(addDent(0xffffffff,'sedan',50,0,2.36,0,-1),0xffffffff)
  assert.equal(lampPower(0x000f,-1),0)
  assert.equal(lampPower(0x000f,1),1)
  assert.equal(lampPower(0x000f,-1,true),1)
  assert.equal(lampPower(0xa000,1,true),0)
  assert.equal(lampPower(0x6000,1,true),.8)
})

const car=(kind:CarKind='sedan',detail=true)=>makeCar(kind,0x284c85,detail)
const mesh=(group:T.Group)=>group.children[0] as T.Mesh
const update=(fx:CarEffects,dents=0,kind:CarKind='sedan')=>fx.update(kind,.016,-4,.3,1,true,.02,.03,dents)

test('Удар сминает выбранный угол и поднимает складку, дверь прогибается между арками',()=>{
  const body=dentedCar(mesh(car()).geometry,'sedan')
  const pos=body.geometry.attributes.position
  const rest=pos.array.slice()
  body.apply(0xf)
  let left=0,right=0,rise=0,drop=0
  for(let i=0;i<rest.length;i+=3){
    const x=rest[i],z=rest[i+2],dy=pos.array[i+1]-rest[i+1],dz=pos.array[i+2]-z
    if(x<-.65)left=Math.max(left,dz)
    if(x>.65)right=Math.max(right,dz)
    rise=Math.max(rise,dy);drop=Math.min(drop,dy)
    if(z>0)assert.ok(pos.array[i]===x&&dy===0&&dz===0)
  }
  assert.ok(left>.2&&right<.07&&rise>.085&&drop<-.025)
  body.apply(0xff00)
  let trunk=0,fold=0
  for(let i=0;i<rest.length;i+=3){
    const dz=rest[i+2]-pos.array[i+2]
    if(rest[i+2]<0)assert.equal(dz,0)
    trunk=Math.max(trunk,dz)
    fold=Math.max(fold,pos.array[i+1]-rest[i+1])
  }
  assert.ok(trunk>.3&&fold>.08)
  body.apply(0x000f0000)
  let door=0
  for(let i=0;i<rest.length;i+=3){
    const dx=pos.array[i]-rest[i]
    if(rest[i]>0)assert.equal(dx,0)
    if(rest[i+2]<0)door=Math.max(door,dx)
  }
  assert.ok(door>.18&&door<.211)
  body.geometry.dispose()
})

test('Предельное смятие не сдвигает колёса, сохраняет габариты, группы и форму запаски',()=>{
  for(const kind of Object.keys(shapes) as CarKind[]){
    if(String(kind)==='bike'){
      const bike=car(kind),fx=new CarEffects(),base=mesh(bike).geometry
      fx.attach(bike);update(fx,0xffffffff,kind)
      assert.equal(mesh(bike).geometry,base)
      fx.dispose()
      continue
    }
    const source=mesh(car(kind)).geometry
    const body=dentedCar(source,kind),g=body.geometry
    const {position,normal,color,axle}=g.attributes
    const rest=position.array.slice()
    body.apply(0xffffffff)
    assert.deepEqual(g.groups.map(v=>v.materialIndex),source.groups.map(v=>v.materialIndex))
    assert.equal(g.groups.reduce((n,v)=>n+v.count,0),g.index!.count)
    assert.ok(g.index!.array.every(i=>i<position.count))
    assert.ok(Number.isFinite(g.boundingSphere!.radius)&&!g.boundingBox!.isEmpty(),kind)
    for(const attr of [normal,color,axle])assert.equal(attr.count,position.count)
    let lastWheel=-1
    for(let i=0;i<position.count;i++){
      const j=3*i
      const dx=position.array[j]-rest[j],dy=position.array[j+1]-rest[j+1],dz=position.array[j+2]-rest[j+2]
      assert.ok(Math.abs(dx)<.211&&Math.abs(dy)<.171&&Math.abs(dz)<.49,kind)
      if(i<source.attributes.axle.count&&source.attributes.axle.getY(i)>0){
        lastWheel=i
        assert.ok(dx===0&&dy===0&&dz===0,kind)
        for(let k=j;k<j+3;k++){
          assert.equal(normal.array[k],source.attributes.normal.array[k])
          assert.equal(axle.array[k],source.attributes.axle.array[k])
        }
      }
    }
    assert.ok(lastWheel>0,kind)
    if(kind==='suv'){
      const j=3*(lastWheel+1),offset=position.array[j+2]-rest[j+2]
      assert.ok(j<source.attributes.position.array.length&&offset<0)
      for(let i=j;i<source.attributes.position.array.length;i+=3){
        assert.equal(position.array[i],rest[i])
        assert.equal(position.array[i+1],rest[i+1])
        assert.ok(Math.abs(position.array[i+2]-rest[i+2]-offset)<1e-6)
      }
    }
    g.dispose()
  }
})

test('Геометрия личная, повтор снимка бесплатен, ремонт и смена машины освобождают копию',()=>{
  const hero=car(),friend=car(),a=mesh(hero),b=mesh(friend)
  const stock=a.material,shadow=a.receiveShadow,source=a.geometry,before=source.attributes.position.array.slice()
  assert.equal(b.geometry,source)
  const fx=new CarEffects(),other=new CarEffects()
  fx.attach(hero);other.attach(friend)
  update(fx)
  assert.equal(a.geometry,source)
  update(fx,0xf0)
  const dented=a.geometry,pos=dented.attributes.position as T.BufferAttribute
  const first=pos.array.slice(),version=pos.version
  for(const name of ['position','normal','color','axle'])assert.notEqual(dented.attributes[name].array,source.attributes[name].array)
  assert.notEqual(dented.index!.array,source.index!.array)
  assert.equal(b.geometry,source)
  assert.deepEqual(source.attributes.position.array,before)
  update(fx,0xf0)
  assert.equal(pos.version,version)
  update(other,0xf0)
  assert.notEqual(b.geometry,dented)
  assert.deepEqual(b.geometry.attributes.position.array,first)
  update(fx,0xffffffff)
  assert.equal(a.geometry,dented)
  assert.ok(pos.version>version)
  assert.deepEqual(b.geometry.attributes.position.array,first)
  update(fx,0xf0)
  assert.deepEqual(pos.array,first)
  let disposed=0
  dented.addEventListener('dispose',()=>disposed++)
  update(fx)
  assert.equal(a.geometry,source)
  assert.equal(disposed,1)
  update(fx,0xf)
  a.geometry.addEventListener('dispose',()=>disposed++)
  const replacement=car('van')
  fx.attach(replacement)
  assert.equal(a.material,stock)
  assert.equal(a.receiveShadow,shadow)
  assert.equal(a.geometry,source)
  assert.equal(disposed,2)
  const replacementBase=mesh(replacement).geometry
  update(fx,0xf,'van')
  mesh(replacement).geometry.addEventListener('dispose',()=>disposed++)
  fx.dispose();fx.dispose();other.dispose()
  assert.equal(disposed,3)
  assert.equal(mesh(replacement).geometry,replacementBase)
  assert.equal(b.geometry,source)
  const light=car('sedan',false),simple=mesh(light),base=simple.geometry,material=simple.material
  fx.attach(light);update(fx,0xffffffff)
  assert.equal(simple.geometry,base)
  assert.equal(simple.material,material)
  fx.dispose()
})

test('Стекло и оптика реагируют локально, тормоз, задний ход, крен и оси остаются в шейдере',()=>{
  const group=car(),fx=new CarEffects()
  fx.attach(group)
  function shaderFor(index:number){
    const material=(mesh(group).material as T.Material[])[index]
    const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<T.Material['onBeforeCompile']>[0]
    material.onBeforeCompile(shader,{} as T.WebGLRenderer)
    return shader
  }
  const lights=shaderFor(LENS),glass=shaderFor(GLASS)
  assert.match(lights.vertexShader,/animateVehicle\(position-pivot\)/)
  assert.match(lights.vertexShader,/axle\.y>0\./)
  assert.match(lights.fragmentShader,/\(tail\+reversing\)\*lamp/)
  assert.match(glass.fragmentShader,/vBreaks/)
  const lamps=lights.uniforms.uLamps.value,ends=glass.uniforms.uEnds.value,doors=glass.uniforms.uDoors.value
  update(fx,0x00f0f00f)
  assert.deepEqual(lamps.toArray(),[0,1,1,0])
  assert.deepEqual(ends.toArray(),[1,0,0,1])
  assert.deepEqual(doors.toArray(),[0,1,0,0])
  assert.equal(lights.uniforms.uDrive.value.w,1)
  assert.deepEqual(lights.uniforms.uBody.value.toArray(),[.02,.03,1])
  update(fx)
  assert.deepEqual(lamps.toArray(),[1,1,1,1])
  assert.deepEqual(ends.toArray(),[0,0,0,0])
  assert.deepEqual(doors.toArray(),[0,0,0,0])
  fx.dispose()
})
