import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,Raycaster,Vector3} from 'three'
import {city,model,roads} from './fixture'
import {das} from '../src/models/sights/das'
import {commonHall} from '../src/models/sights/das-hall'
import {Model} from '../src/models/sights/geometry'
import {clearOfRoads} from '../src/render/streets'
import {foundation} from '../src/world/landmarks'
import {HOUSE} from '../src/world/tiles'

const [site]=das,turn=-.514166,base=model.ground(site.x,site.z)
const point=(x:number,z:number)=>foundation({...site,rotation:turn},x,z,1,1,0)
const doors=[-4.34,1.86]

test('Шверника, 19. Дорожка подходит к двум свободным пролётам у средней опоры',async()=>{
  const world=city()
  await world.load(site,160)
  const house=world.at(site.x,site.z).find(f=>f.kind===HOUSE&&f.seed===14835&&
    f.house?.street==='улица Шверника'&&f.house.no==='19')
  assert.equal(house?.house?.year,1971)
  assert.ok(world.onPath(-1563.1,6671.3))
  const middle=point(-1.24,10.1)
  assert.ok(world.blocked(middle.x,middle.z))
  for(const u of doors){
    for(let i=0;i<=24;i++){
      // Начало на конце дорожки, затем обход опоры слева и справа.
      const t=i/24,p=point(-1.75+(u+1.75)*t,13.392-3.692*t)
      assert.ok(!world.blocked(p.x,p.z,.37),`Преграда у ${p.x}, ${p.z}`)
      assert.ok(!world.onPath(p.x,p.z,.37,true)&&clearOfRoads(roads,p.x,p.z,.37))
    }
    const door=point(u,9.17)
    assert.ok(world.blocked(door.x,door.z))
  }
})

test('ДАС. Шесть подъёмов, стекло у границы стены и свет под козырьком со стороны остановки',()=>{
  const group=site.build(site.samples!.map(p=>model.ground(p.x,p.z)-base))
  assert.equal(group.children.length,1)
  const mesh=group.children[0]
  assert.ok(mesh instanceof Mesh)
  // Убираем поворот комплекса, чтобы мерить по осям входа.
  group.rotation.y=site.rotation-turn
  group.updateMatrixWorld(true)
  const ray=(p:Vector3,d:Vector3)=>new Raycaster(p,d.normalize()).intersectObject(mesh)[0]
  const optics=mesh.geometry.getAttribute('optics')
  const eye=(x:number,z:number)=>new Vector3(x-site.x,model.ground(x,z)-base+1.62,z-site.z)
    .applyAxisAngle(new Vector3(0,1,0),-turn)
  // Трамвай на Большой Черёмушкинской, узел 288416650 из среза 2009 г.
  // Прямой вид закрывает жилой корпус. Оцениваем только геометрию ДАС.
  const tram=eye(-1471.1,6790.3)
  assert.ok(ray(tram,new Vector3(-1.24,2.4,9.24).sub(tram)).point.x>45)
  const stop=eye(-1560.9,6776.9)
  for(const u of doors){
    for(const x of [u-.65,u,u+.65]){
      const heights=[13.43,13.22,12.91,12.57,12.23,11.89,11.52].map(z=>
        ray(new Vector3(x,1.5,z),new Vector3(0,-1,0)).point.y)
      const p=point(x,13.43)
      assert.ok(Math.abs(heights[0]-(model.ground(p.x,p.z)-base+.058))<.012)
      for(let i=1;i<heights.length;i++){
        const rise=heights[i]-heights[i-1]
        assert.ok(rise>.08&&rise<.17,`x=${x}, подъём ${i} на ${rise} м`)
      }
      assert.ok(Math.abs(heights[6]-.93)<.001)
    }
    for(const x of [u-.53,u+.53]){
      const glass=ray(new Vector3(x,2.4,14),new Vector3(0,0,-1))
      assert.ok(Math.abs(glass.point.z-9.24)<.02)
      assert.equal(optics.getX(glass.face!.a),2)
    }
    // С площадки «ДАС» на самой Шверника обе линии открыты.
    const target=new Vector3(u,4.29,10.905)
    const lamp=ray(stop,target.clone().sub(stop))
    assert.ok(lamp.point.distanceTo(target)<.02)
    assert.equal(optics.getX(lamp.face!.a),1)
  }
  mesh.geometry.dispose()
  mesh.material.dispose()
})

test('ДАС. Портик с залом укладывается в бюджет треугольников b15370f',()=>{
  const m=new Model()
  commonHall(m)
  const mesh=m.finish('ДАС').children[0]
  assert.ok(mesh instanceof Mesh)
  assert.ok(mesh.geometry.getAttribute('position').array.every(Number.isFinite))
  assert.ok(mesh.geometry.getIndex()!.count/3<=5599)
  mesh.geometry.dispose()
  mesh.material.dispose()
})
