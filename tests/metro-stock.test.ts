import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createMetro,metroCars,metroDoors,type MetroTrain} from '../src/world/metro.ts'
import {metroDwell,metroTime} from '../src/world/metro-time.ts'
import {RollingStock} from '../src/render/metro-stock.ts'

const metro=createMetro(()=>0)
const station=metro.stations.find(s=>s.id==='profsoyuznaya')!
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.003,a+' ≠ '+b)
function model(){
  const root=new T.Group()
  const stock=new RollingStock(root,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
  const mesh=(name:string)=>{
    const m=root.getObjectByName(name)
    assert.ok(m instanceof T.InstancedMesh,name)
    return m
  }
  const matrix=(name:string,i=0)=>{
    const m=new T.Matrix4()
    mesh(name).getMatrixAt(i,m)
    return m
  }
  return {root,stock,mesh,matrix}
}

test('Два состава по восемь вагонов, бюджет и переключение ближнего слоя',()=>{
  const {root,stock,mesh}=model()
  const cost=(low:boolean)=>{
    stock.update(metro,station,station.x,station.z,low,undefined,0,8)
    let draws=0,triangles=0
    for(const obj of root.children){
      assert.ok(obj instanceof T.InstancedMesh)
      assert.equal(obj.visible,obj.count>0)
      assert.ok(obj.count<=obj.instanceMatrix.count)
      assert.ok(obj.instanceMatrix.array.every(Number.isFinite))
      if(!obj.visible)continue
      const g=obj.geometry
      g.computeBoundingBox()
      const {min,max}=g.boundingBox!
      assert.ok(min.x>=-1.42&&max.x<=1.42&&min.z>=-9.3&&max.z<=9.3,obj.name)
      assert.ok(min.y>=-1.081&&max.y<2.6,obj.name)
      for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
      triangles+=g.index!.count/3*obj.count
      draws++
    }
    assert.equal(mesh('Вагоны').count,16)
    assert.equal(mesh('Голова 81-717.5М').count,2)
    assert.equal(mesh('Хвост 81-717.5М').count,2)
    assert.equal(mesh('Торцы 81-714.5М').count,12)
    assert.equal(mesh('Левые створки').count,32)
    assert.equal(mesh('Правые створки').count,32)
    assert.equal(new Set(mesh('Вагоны').geometry.attributes.stockShift.array).size,16)
    assert.ok(draws<=(low?6:7)&&triangles<=(low?15600:22000),JSON.stringify({draws,triangles}))
    return triangles
  }
  const far=cost(true)
  assert.ok(cost(false)>far)
  assert.equal(mesh('Отделка салона').count,4)
  assert.equal(cost(true),far)
  assert.equal(mesh('Отделка салона').count,0)
  stock.update(metro,undefined,station.x,station.z,true)
  assert.ok(root.children.every(m=>!m.visible))
})

test('У каждой из 32 осей свободен нужный борт при посадке и высадке, на ходу закрыты оба',()=>{
  const {stock,root,mesh,matrix}=model()
  const check=(train:MetroTrain,t:number)=>{
    const seats=metro.rides.filter(r=>r.train===train)
    assert.equal(seats.length,32)
    const p=train.at(train.state(t).distance)
    stock.update(metro,undefined,p.x,p.z,false,seats[0],t)
    for(const obj of root.children)if(obj instanceof T.InstancedMesh)obj.computeBoundingSphere()
    const active=root.children.filter(m=>m.visible)
    const closed=train.state(t).doors===0
    for(const [i,r] of seats.entries()){
      const car=Math.floor(i/4),z=metroDoors[i%4],m=matrix('Вагоны',car),inv=m.clone().invert()
      const at=t===0?r.departure:r.arrival
      const door=new T.Vector3(at.x,at.y,at.z).applyMatrix4(inv)
      const side=Math.sign(door.x)
      if(!closed){
        close(Math.abs(door.x),2.34)
        close(door.z,z)
      }
      for(const dir of [-1,1]){
        const v=new T.Vector3(dir,0,0).transformDirection(m)
        for(const offset of [-.61,.045,.61]){
          const a=new T.Vector3(0,.69,z+offset).applyMatrix4(m)
          const hits=new T.Raycaster(a,v,0,1.46).intersectObjects(active,false)
          if(closed||dir!==side){
            assert.ok(hits.length,r.id)
            close(hits[0].distance,1.33)
          }else assert.equal(hits.length,0,r.id)
        }
      }
      if(!closed){
        const open=matrix('Левые створки',car*2).premultiply(inv)
        close(open.elements[12],side<0?-2.66:0)
        close(open.elements[14],-.68)
        const shift=mesh('Левые створки').geometry.attributes.stockShift
        assert.equal(shift.getX(car*2)>0,side<0)
      }
    }
  }
  for(const id of ['tretyakovskaya','akademicheskaya']){
    const train=metro.trains.find(t=>t.from.id===id&&t.side===-1)!
    for(const t of [0,train.duration*.5,train.duration])check(train,t)
  }
})

test('Из кабины виден путь и пульт, перегородки стоят только у двух внешних торцов',()=>{
  const {stock,mesh}=model()
  stock.update(metro,station,station.x,station.z,false)
  const hit=(name:string,x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>{
    const part=mesh(name),object=new T.Mesh(part.geometry,part.material)
    const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz).normalize(),0,far)
    return ray.intersectObject(object,false)[0]
  }
  for(const s of [-1,1]){
    const cab=s>0?'Голова 81-717.5М':'Хвост 81-717.5М'
    for(const layer of [cab,'Вагоны','Отделка салона']){
      assert.equal(hit(layer,-.39*s,1.54,8.12*s,0,-.122,s,2),undefined)
      assert.equal(hit(layer,0,1.58,6.64*s,0,-.04,-s,12),undefined)
    }
    assert.ok(hit(cab,-.39*s,1.54,8.12*s,0,-.64,s,1.19))
    assert.ok(hit(cab,0,1.41,6.64*s,0,0,s,1))
    assert.equal(hit('Торцы 81-714.5М',0,1.41,6.64*s,0,0,s,1),undefined)
    assert.equal(hit('Вагоны',0,1.42,0,s,0,0,1.5),undefined)
    close(hit('Вагоны',s*1.035,.74,0,0,-1,0,.4).distance,.26)
  }
})

test('На конечной поезд приходит и уходит по часам даже без посадки и после выгрузки станции',()=>{
  const {stock,mesh,matrix}=model(),time=metroTime(metro)
  const train=metro.trains.find(r=>!metro.trains.some(t=>t.from===r.to&&t.side===r.side))!
  const {to,side}=train,arrival=time.start(train)+metroDwell+train.duration
  const gap=(now:number)=>{
    stock.update(metro,to,to.x,to.z,true,undefined,0,now)
    const at=train.at(train.tunnel.length+metroCars[0])
    let min=Infinity
    for(let i=0;i<mesh('Вагоны').count;i++){
      const v=matrix('Вагоны',i).elements
      min=Math.min(min,Math.hypot(v[12]-at.x,v[14]-at.z))
    }
    return min
  }
  assert.ok(time.at(to,side,arrival)!.arrivalOnly)
  assert.ok(gap(arrival-10)>1)
  close(gap(arrival),0)
  stock.update(metro,undefined,to.x,to.z,true)
  close(gap(arrival+metroDwell-.01),0)
  assert.ok(gap(arrival+metroDwell+10)>1)
})
