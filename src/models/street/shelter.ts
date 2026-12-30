import { Geometry, type Point } from './geometry.ts'
import { sign } from './atlas.ts'

const frame = 0x26546f, enamel = 0x2d83ad, edge = 0xbac8c7

export function stop(m: Geometry) {
  // shelter=yes подтверждает навес. Для сидений, стоек и рекламы нужны отдельные данные.
  for (const x of [-2.15, -0.747, 0.68, 2.15]) {
    m.box(x, 0.067, -0.831, 0.192, 0.134, 0.21, frame)
    m.box(x, 1.218, -0.831, 0.087, 2.384, 0.096, enamel)
  }
  for (let i = 0; i < 3; i++) {
    const x = -1.435 + 1.428 * i
    m.box(x, 1.341, -0.839, 1.377, 1.888, 0.051, i === 1 ? 0x83a6ae : 0x90b0b4)
    m.face([[x - 0.657, 1.366, -0.809], [x + 0.65, 1.908, -0.809],
            [x + 0.65, 2.126, -0.809], [x - 0.657, 1.584, -0.809]], 0xa2c2c6)
  }
  for (const y of [0.373, 1.01, 2.308]) m.box(0, y, -0.83, 4.36, 0.077, 0.093, frame)
  for (const x of [-2.15, 2.15]) {
    m.box(x, 0.066, 0.704, 0.183, 0.132, 0.199, frame)
    m.box(x, 1.252, 0.704, 0.091, 2.424, 0.089, enamel)
    for (const y of [0.361, 1.021, 2.362]) m.box(x, y, -0.06, 0.084, 0.065, 1.529, frame)
    m.beam([x, 1.965, 0.708], [x, 2.381, 0.349], 0.069, frame)
  }
  m.box(-2.148, 1.356, -0.061, 0.046, 1.954, 1.442, 0x87a9b5)
  // Изогнутый поликарбонат. Чередование листов и стыков читается сверху
  // без прозрачности, сортировки и второго прохода для обратных граней.
  const profile = [[-1.026, 2.364], [-0.748, 2.617], [-0.393, 2.775],
    [0.004, 2.823], [0.437, 2.786], [0.8, 2.652], [1.035, 2.484]]
  const colors = [0x4589a4, 0x5da2b8, 0x78b5c5, 0x6daabb, 0x4f97b4, 0x377794]
  for (let i = 1; i < profile.length; i++) {
    const [z0, y0] = profile[i - 1], [z1, y1] = profile[i]
    const tilt = Math.atan2(y1 - y0, z1 - z0)
    m.box(0, (y0 + y1) / 2, (z0 + z1) / 2, 4.627, 0.068, Math.hypot(y1 - y0, z1 - z0) + 0.012, colors[i - 1], tilt)
    for (let j = -2; j <= 2; j++) {
      const x = j * 1.152
      m.beam([x, y0, z0], [x, y1, z1], 0.105, j % 2 ? edge : frame)
    }
  }
  m.box(0, 2.37, -1.016, 4.425, 0.133, 0.118, frame)
  m.box(0, 2.474, 1.032, 4.697, 0.137, 0.142, frame)
}

export function garage(m: Geometry, label: Geometry) {
  const panel = 0x8c978b, seam = 0x646f68, rust = 0x8b573e, bright = 0xadc0b6
  // Продольный профиль «ракушки». Передние секции сходятся к шарнирам.
  const profile = [[-2.74, 2.041], [-2.497, 2.217], [-1.541, 2.259], [-0.532, 2.285],
    [0.483, 2.287], [1.112, 2.206], [1.698, 2.029], [2.171, 1.77], [2.523, 1.399], [2.738, 0.927]]
  const rings = profile.map(([z, y], i): Point[] => {
    const w = i < 4 ? 1.477 : 1.503
    return [[-w, 0.055, z], [w, 0.055, z], [w, y - 0.133, z],
      [w - 0.147, y, z], [-w + 0.147, y, z], [-w, y - 0.133, z]]
  })
  m.shell(rings, panel)
  m.box(0, 0.062, 0, 3.07, 0.124, 5.527, seam)
  for (let i = -4; i <= 4; i++) m.box(i * 0.287, 1.029, -2.751, 0.043, 1.845, 0.041, 0x788377)
  for (const x of [-1.349, -0.241, 0.241, 0.527, 0.819, 1.346]) m.box(x, 0.463, 2.742, 0.039, 0.731, 0.037, 0xa2ac9e)
  for (let i = 0; i < profile.length; i++) {
    const [z, y] = profile[i]
    m.box(0, y + 0.015, z, 2.764, 0.057, 0.063, i % 3 ? bright : seam)
    for (const s of [-1, 1]) {
      const x = s * (i < 4 ? 1.485 : 1.513)
      m.beam([x, y - 0.128, z], [s * 1.36, y + 0.011, z], 0.06, bright)
      m.beam([x, 0.145, Math.min(z, 0.482)], [x, y - 0.117, z], 0.062, seam)
    }
    if (i === 0) continue
    const [bz, by] = profile[i - 1]
    for (let j = -5; j <= 5; j++) {
      const x = j * 0.239
      m.beam([x, by + 0.008, bz], [x, y + 0.008, z], 0.035, i < 4 ? 0x9ca99e : 0xa3afa0)
    }
  }
  for (const s of [-1, 1]) {
    m.rod([s * 1.519, 0.232, 0.479], [s * 1.574, 0.232, 0.479], 0.187, rust, 10)
    m.rod([s * 1.569, 0.232, 0.479], [s * 1.595, 0.232, 0.479], 0.088, seam)
    m.box(s * 1.489, 0.145, -1.13, 0.048, 0.145, 3.24, rust)
    m.box(s * 1.13, 0.385, 2.751, 0.087, 0.694, 0.041, seam)
    m.box(s * 1.08, 0.719, 2.751, 0.293, 0.077, 0.039, rust)
  }
  m.box(0, 0.859, 2.759, 3.037, 0.116, 0.086, seam)
  m.box(0, 0.57, 2.771, 0.262, 0.356, 0.089, 0x485453)
  m.box(0, 0.644, 2.835, 0.453, 0.057, 0.058, bright)
  m.box(0, 0.46, 2.843, 0.141, 0.138, 0.074, 0xb29b65)
  label.panel(sign.number, -0.643, 0.602, 2.748, 0.644, 0.196)
}
