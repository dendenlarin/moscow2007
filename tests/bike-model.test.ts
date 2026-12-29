import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Mesh, Vector3, type BufferGeometry } from 'three'
import { CAR_LIGHTS, CAR_SIZE, makeCar } from '../src/models/cars.ts'
import { shapes } from '../src/models/cars/spec.ts'
import { BODY, TRIM, GLASS, METAL, LENS } from '../src/models/cars/mesh.ts'

const counts = [0,1,2] as const
const close = (a: number, b: number) => Math.abs(a-b) < 1e-5

function model(detailed: boolean, riders: 0 | 1 | 2, color = 0xb63227): BufferGeometry {
  const car = makeCar('bike',color,detailed,riders)
  assert.equal(car.children.length,1)
  const mesh = car.children[0]
  assert.ok(mesh instanceof Mesh)
  assert.equal(mesh.children.length,0)
  assert.equal(Array.isArray(mesh.material),detailed)
  return mesh.geometry
}

test('Мотоцикл сохраняет габариты, посадку и один проход для трафика', () => {
  const {width,length} = CAR_SIZE.bike
  for (const detailed of [false,true]) for (const riders of counts) {
    const g = model(detailed,riders)
    const box = g.boundingBox!
    assert.ok(close(box.min.y,0))
    assert.ok(close(box.min.x,-width/2) && close(box.max.x,width/2))
    assert.ok(close(box.min.z,-length/2) && close(box.max.z,length/2))
    assert.ok(close(box.max.y,[shapes.bike.roof,1.713,1.786][riders]))
    assert.equal(g.hasAttribute('axle'),detailed)
    assert.deepEqual(g.groups.map(group => group.materialIndex),detailed ? [BODY,TRIM,GLASS,METAL,LENS] : [])
    const index = g.getIndex()!
    const limit = detailed ? 8000 : [1050,1300,1550][riders]
    assert.ok(index.count > 0 && index.count%3 === 0 && index.count/3 <= limit)
    const p = g.getAttribute('position'), normal = g.getAttribute('normal')
    assert.ok(p.count < 65536 && p.count === normal.count && p.count === g.getAttribute('color').count)
    let driver = false, passenger = false
    for (let i = 0; i < p.count; i++) {
      if (!Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i))) assert.fail('Некорректная вершина')
      if (Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i)) < 0.99) assert.fail('Вырожденная грань')
      if (p.getY(i) > 1.5) {
        if (p.getZ(i) < 0) driver = true
        else passenger = true
      }
    }
    assert.equal(driver,riders > 0)
    assert.equal(passenger,riders === 2)
  }
})

test('В CarEffects вращаются два колеса, оба касаются дороги', () => {
  const {wheel,axles} = shapes.bike
  const g = model(true,2)
  const p = g.getAttribute('position'), axle = g.getAttribute('axle')
  const contacts = new Set<number>()
  assert.equal(p.count,axle.count)
  for (let i = 0; i < p.count; i++) {
    const y = axle.getY(i), z = axle.getZ(i)
    if (y === 0) {
      if (axle.getX(i) !== 0 || z !== 0 || p.getY(i) < 0.01) assert.fail('Неверная неподвижная вершина')
      continue
    }
    const which = axles.findIndex(center => close(z,center))
    if (which < 0 || axle.getX(i) !== 0 || !close(y,wheel)) assert.fail('Посторонняя ось')
    if (Math.hypot(p.getY(i)-y,p.getZ(i)-z) > wheel+1e-5) assert.fail('На ось попала деталь рамы')
    if (close(p.getY(i),0)) contacts.add(which)
  }
  assert.deepEqual([...contacts].sort(),[0,1])
})

test('Центры фары и стоп-сигнала совпадают с CAR_LIGHTS и зонами свечения', () => {
  const g = model(true,0)
  const lens = g.groups.find(group => group.materialIndex === LENS)!
  const p = g.getAttribute('position'), index = g.getIndex()!
  const box = {front:new Box3(), rear:new Box3()}, point = new Vector3()
  for (let i = lens.start; i < lens.start+lens.count; i++) {
    point.fromBufferAttribute(p,index.getX(i))
    assert.ok(Math.abs(point.z) > 1)
    box[point.z < 0 ? 'front' : 'rear'].expandByPoint(point)
  }
  for (const end of ['front','rear'] as const) {
    const light = CAR_LIGHTS.bike[end]
    assert.equal(light.x,0)
    assert.ok(!box[end].isEmpty())
    assert.ok(box[end].getCenter(point).distanceTo(new Vector3(light.x,light.y,light.z)) < 0.004)
  }
})

test('Кэш различает седоков и переиспользует геометрию при перекраске', () => {
  for (const detailed of [false,true]) {
    const parked = model(detailed,0), solo = model(detailed,1), pair = model(detailed,2)
    assert.equal(new Set([parked,solo,pair]).size,3)
    assert.ok(solo === model(detailed,1))
    const blue = model(detailed,1,0x184b92)
    assert.ok(solo.getAttribute('position') === blue.getAttribute('position'))
    const a = solo.getAttribute('color'), b = blue.getAttribute('color')
    assert.ok(a.array.some((value,i) => value !== b.array[i]))
  }
})
