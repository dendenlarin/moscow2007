import * as THREE from 'three'

export type Point = [x: number, y: number, z: number]
export type Section = [y: number, width: number, depth: number, z?: number, x?: number]
export type Rect = readonly [left: number, bottom: number, right: number, top: number]

export const paint = new THREE.MeshLambertMaterial({ vertexColors: true })

// Сечения идут снизу вверх, обход против часовой стрелки при взгляде сверху.
function section([y, w, d, z = 0, x = 0]: Section, bevel: number): Point[] {
  const l = x - w / 2, r = x + w / 2, b = z - d / 2, f = z + d / 2
  const k = Math.min(w, d) * bevel
  if (!k) return [[l, y, f], [r, y, f], [r, y, b], [l, y, b]]
  return [
    [l + k, y, f], [r - k, y, f], [r, y, f - k], [r, y, b + k],
    [r - k, y, b], [l + k, y, b], [l, y, b + k], [l, y, f - k],
  ]
}

// Положительный наклон разворачивает лицевую плоскость от +Z к небу.
function orient(points: Point[], x: number, y: number, z: number, tilt: number, yaw: number) {
  const c = Math.cos(tilt), s = Math.sin(tilt), co = Math.cos(yaw), si = Math.sin(yaw)
  for (const p of points) {
    const [u, v, w] = p
    const f = w * c - v * s
    p[0] = x + u * co + f * si
    p[1] = y + v * c + w * s
    p[2] = z + f * co - u * si
  }
}

// Отдельные вершины на стыках граней сохраняют фаски и плоские нормали
// без отдельных материалов, групп отрисовки или временных объектов сцены.
export class Geometry {
  private positions: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private uv: number[] = []
  private bones: number[] = []
  private rgb = new THREE.Color()
  bone = -1

  face(points: Point[], color: number) {
    const base = this.positions.length / 3
    const { r, g, b } = this.rgb.setHex(color)
    for (const p of points) {
      this.positions.push(...p)
      this.colors.push(r, g, b)
      if (this.bone >= 0) this.bones.push(this.bone, 0, 0, 0)
    }
    for (let i = 2; i < points.length; i++) this.indices.push(base, base + i - 1, base + i)
  }

  panel([u, v, u1, v1]: Rect, x: number, y: number, z: number, w: number, h: number, tilt = 0, yaw = 0) {
    const a = w / 2, b = h / 2
    const corners: Point[] = [[-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0]]
    orient(corners, x, y, z, tilt, yaw)
    this.face(corners, 0xffffff)
    this.uv.push(u, v, u1, v, u1, v1, u, v1)
  }

  // caps: 1 — закрыть низ, 2 — верх, 3 — оба торца.
  shell(rings: Point[][], color: number, caps = 3) {
    if (caps & 1) this.face([...rings[0]].reverse(), color)
    for (let k = 1; k < rings.length; k++) {
      const a = rings[k - 1], b = rings[k]
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length
        this.face([a[i], a[j], b[j], b[i]], color)
      }
    }
    if (caps & 2) this.face(rings[rings.length - 1], color)
  }

  loft(rows: Section[], color: number, bevel = 0.22, caps = 3) {
    this.shell(rows.map(row => section(row, bevel)), color, caps)
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, tilt = 0, yaw = 0) {
    const rings = [section([-h / 2, w, d], 0), section([h / 2, w, d], 0)]
    for (const ring of rings) orient(ring, x, y, z, tilt, yaw)
    this.shell(rings, color)
  }

  // Профиль вдоль произвольного отрезка. sides=4 даёт квадратную трубу.
  rod(a: Point, b: Point, radius: number, color: number, sides = 8, endRadius = radius, caps = 3) {
    const axis = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).normalize()
    const u = new THREE.Vector3()
    if (Math.abs(axis.x) > 0.999) u.set(0, 0, 1)
    else u.set(1, 0, 0)
    const v = new THREE.Vector3().crossVectors(axis, u).normalize()
    u.crossVectors(v, axis)
    const start: Point[] = [], end: Point[] = []
    for (let i = 0; i < sides; i++) {
      const t = (i + (sides === 4 ? 0.5 : 0)) * Math.PI * 2 / sides
      const vec = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t))
      start.push([a[0] + vec.x * radius, a[1] + vec.y * radius, a[2] + vec.z * radius])
      end.push([b[0] + vec.x * endRadius, b[1] + vec.y * endRadius, b[2] + vec.z * endRadius])
    }
    this.shell([start, end], color, caps)
  }

  beam(a: Point, b: Point, width: number, color: number) {
    this.rod(a, b, width * Math.SQRT1_2, color, 4)
  }

  get empty() { return this.indices.length === 0 }

  build() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    if (this.uv.length) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    if (this.bones.length) {
      const weights = new Uint8Array(this.bones.length)
      for (let i = 0; i < weights.length; i += 4) weights[i] = 255
      geometry.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.bones, 4))
      geometry.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(weights, 4, true))
    }
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }
}
