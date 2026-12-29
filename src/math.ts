export type Vec = { x: number; z: number }
export const TAU = Math.PI * 2
export const clamp = (a: number, min: number, max: number) => Math.min(max, Math.max(min, a))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)
export const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export const dist2 = (a: Vec, b: Vec) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2
export const distance = (a: Vec, b: Vec) => Math.sqrt(dist2(a, b))
export const bearing = (a: Vec, b: Vec) => Math.atan2(b.x - a.x, a.z - b.z)
export const dir = (h: number) => ({ x: Math.sin(h), z: -Math.cos(h) })
export const gridKey = (i: number, j: number) => (i + 1024) * 4096 + j + 1024
export const ungrid = (k: number) => [Math.floor(k / 4096) - 1024, (k % 4096) - 1024]

// Положение в локальной касательной плоскости WGS-84, как в scripts/osm09.py.
export function project(lat: number, lon: number): Vec {
  const rad = Math.PI / 180
  const p = rad * lat, origin = 55.75 * rad, delta = (lon - 37.62) * rad
  const e2 = 0.0066943799901413165
  const n = (a: number) => 6378137 / Math.sqrt(1 - e2 * Math.sin(a) ** 2)
  const r = n(p), ref = n(origin)
  return {
    x: r * Math.cos(p) * Math.sin(delta),
    z: (r * Math.cos(p) * Math.cos(delta) - ref * Math.cos(origin)) * Math.sin(origin)
      - (1 - e2) * (r * Math.sin(p) - ref * Math.sin(origin)) * Math.cos(origin)
  }
}

export function randomSequence(seed: number) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let x = Math.imul(s ^ (s >>> 15), 1 | s)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export type Ring = number[] | Float32Array
export function inside(x: number, z: number, p: Ring) {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i+1] > z) !== (p[j+1] > z) &&
        x < (p[j] - p[i]) * (z - p[i+1]) / (p[j+1] - p[i+1]) + p[i]) hit = !hit
  }
  return hit
}

export function area(p: Ring) {
  let total = 0
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    total += p[j]*p[i+1] - p[i]*p[j+1]
  }
  return total / 2
}

export const along = (x: number, z: number, ax: number, az: number, dx: number, dz: number) =>
  clamp(((x - ax)*dx + (z - az)*dz) / (dx*dx + dz*dz || 1), 0, 1)
export function segmentDistance2(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az
  const t = along(x,z,ax,az,dx,dz)
  return (x - ax - t*dx)**2 + (z - az - t*dz)**2
}
export function formatDistance(m: number) {
  return m < 995 ? Math.max(0, Math.round(m / 5) * 5) + ' м' : (m / 1000).toFixed(1).replace('.', ',') + ' км'
}
