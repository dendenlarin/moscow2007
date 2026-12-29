import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three'
import { CAR_LIGHTS, CAR_SIZE, makeCar, type CarKind } from '../src/models/cars.ts'
import { shapes } from '../src/models/cars/spec.ts'
import { BODY, GLASS, LENS, METAL, TRIM } from '../src/models/cars/mesh.ts'
import { CarEffects } from '../src/render/car-effects.ts'

const fleet = ['wagon','compact','delivery','executive','trail'] as const satisfies readonly CarKind[]
const sides = [-1,1]
const paint = 0x375979
const near = (a: number,b: number) => Math.abs(a-b) < 1e-5

test('Один непрозрачный проход в потоке, общая геометрия для разных окрасок', () => {
  for (const kind of fleet) for (const detail of [false,true]) {
    const car = makeCar(kind,paint,detail)
    assert.equal(car.children.length,1,kind)
    const mesh = car.children[0] as Mesh
    assert.ok(mesh instanceof Mesh)
    const g = mesh.geometry
    const other = (makeCar(kind,0xe5d1a5,detail).children[0] as Mesh).geometry
    assert.equal((makeCar(kind,paint,detail).children[0] as Mesh).geometry,g)
    assert.equal(other.index,g.index)
    for (const key of ['position','normal','axle']) assert.equal(other.getAttribute(key),g.getAttribute(key))
    const colors = other.getAttribute('color').array
    assert.ok(g.getAttribute('color').array.some((value,i) => value !== colors[i]),kind)
    assert.ok(g.index && g.index.array instanceof Uint16Array && g.getAttribute('position').count < 65536)
    const triangles = g.index.count/3
    if (detail) {
      assert.ok(Array.isArray(mesh.material) && mesh.material.length === 5)
      assert.deepEqual(g.groups.map(group => group.materialIndex),[BODY,TRIM,GLASS,METAL,LENS])
      assert.ok(triangles <= 5000,kind+' '+triangles)
    } else {
      assert.ok(mesh.material instanceof MeshLambertMaterial && mesh.material.vertexColors)
      assert.equal(mesh.material.transparent,false)
      assert.equal(g.groups.length,0)
      assert.equal(g.hasAttribute('axle'),false)
      assert.ok(triangles <= 820,kind+' '+triangles)
    }
  }
})

test('Обе версии укладываются точно в зеркала и бамперы, все четыре шины стоят на дороге', () => {
  for (const kind of fleet) for (const detail of [false,true]) {
    const mesh = makeCar(kind,paint,detail).children[0] as Mesh
    const {min,max} = new Box3().setFromObject(mesh)
    const {width,length} = CAR_SIZE[kind], shape = shapes[kind]
    assert.ok(near(min.x,-width/2) && near(max.x,width/2),kind)
    assert.ok(near(min.z,-length/2) && near(max.z,length/2),kind)
    assert.ok(near(min.y,0) && max.y >= shape.roof-1e-5,kind)
    assert.ok(max.y-shape.roof <= (kind === 'wagon' ? 0.146 : 0.013),kind)
    const p = mesh.geometry.getAttribute('position')
    const contact = new Set<string>(), mirrors = new Set<number>()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      if (near(Math.abs(x),width/2)) {
        assert.ok(y > shape.deck[1] && z > shape.cabin[0] && z < shape.cabin[1],kind)
        mirrors.add(Math.sign(x))
      }
      if (!near(y,0)) continue
      const axis = shape.axles.findIndex(a => near(a,z))
      assert.ok(axis >= 0 && Math.abs(x) > shape.body/2-shape.wheel,kind)
      contact.add(Math.sign(x)+'/'+axis)
    }
    assert.equal(mirrors.size,2,kind)
    assert.equal(contact.size,4,kind)
  }
})

test('CarEffects получает четыре раздельных колеса, запаска движется вместе с кузовом', () => {
  const effects = new CarEffects()
  for (const kind of fleet) {
    const car = makeCar(kind,paint,true), mesh = car.children[0] as Mesh
    const {wheel,axles,length} = shapes[kind], g = mesh.geometry
    const p = g.getAttribute('position'), a = g.getAttribute('axle')
    assert.equal(a.count,p.count)
    const pivots = new Set<string>()
    let spare = 0
    for (let i = 0; i < p.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i)
      if (kind === 'trail' && p.getZ(i) > length/2-0.18) {
        assert.equal(y,0)
        spare++
      }
      if (!y) continue
      assert.ok(near(y,wheel) && near(z,axles[z < 0 ? 0 : 1]),kind)
      assert.equal(Math.sign(x),Math.sign(p.getX(i)))
      assert.ok(Math.hypot(p.getY(i)-y,p.getZ(i)-z) <= wheel+1e-5,kind)
      pivots.add(x+'/'+z)
    }
    assert.equal(pivots.size,4,kind)
    if (kind === 'trail') assert.ok(spare > 0)
    const original = mesh.material
    effects.attach(car)
    effects.update(kind,1/60,8,0.3,1,true)
    assert.notEqual(mesh.material,original)
    assert.equal(mesh.geometry,g)
  }
})

test('Обе пары точек света совпадают с поверхностями оптики', () => {
  for (const kind of fleet) for (const detail of [false,true]) {
    const mesh = makeCar(kind,paint,detail).children[0] as Mesh
    for (const sign of sides) for (const dir of sides) {
      const lamp = CAR_LIGHTS[kind][dir < 0 ? 'front' : 'rear']
      const ray = new Raycaster(new Vector3(sign*lamp.x,lamp.y,dir*4),new Vector3(0,0,-dir))
      const hits = ray.intersectObject(mesh,false)
      assert.ok(hits.some(hit => near(hit.point.z,lamp.z) && (!detail || hit.face?.materialIndex === LENS)),kind)
      assert.ok(Math.abs(hits[0].point.z-lamp.z) < 0.005,kind)
    }
  }
})

test('За боковым стеклом видны спинки и более узкие подголовники, грузовой отсек глухой', () => {
  for (const kind of fleet) {
    const mesh = makeCar(kind,paint,true).children[0] as Mesh
    const s = shapes[kind], layout = s.interior
    assert.ok(layout)
    assert.equal(layout.rear === undefined,kind === 'delivery')
    const belt = s.deck[1], height = (s.cabRoof ?? s.roof)-belt
    for (const sign of sides) {
      const first = (y: number,z: number) =>
        new Raycaster(new Vector3(2*sign,y,z),new Vector3(-sign,0,0)).intersectObject(mesh,false)[0]
      for (const z of [layout.front,layout.rear]) {
        if (z === undefined) continue
        const back = first(belt+0.11,z)
        const head = first(belt+height*(z === layout.front ? 0.55 : 0.48),z)
        assert.equal(back.face?.materialIndex,TRIM,kind)
        assert.equal(head.face?.materialIndex,TRIM,kind)
        assert.ok(sign*back.point.x < s.roofWidth/2 && sign*head.point.x > 0.2,kind)
        assert.ok(sign*(back.point.x-head.point.x) > 0.04,kind)
      }
      if (kind === 'delivery') {
        const box = first(s.roof-0.31,1)
        assert.notEqual(box.face?.materialIndex,GLASS)
        assert.ok(Math.abs(Math.abs(box.point.x)-s.body/2) < 0.015)
      }
    }
  }
})
