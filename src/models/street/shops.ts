import { Geometry, type Point } from './geometry.ts'
import { sign } from './atlas.ts'

const cream = 0xffe6be, tin = 0xc3ccca, dark = 0x25424b, glass = 0x406776
const blue = 0x14789b, teal = 0x156958, rose = 0xb01d4b

function pavilion(m: Geometry, paint: number, trim: number) {
  m.loft([[0, 3.281, 2.103, -0.248], [0.151, 3.305, 2.146, -0.248]], dark, 0.053)
  m.box(0, 0.503, -0.248, 3.19, 0.742, 2.024, paint)
  m.box(0, 1.655, -0.248, 3.079, 1.572, 1.941, glass)
  m.box(0, 1.66, -1.231, 3.134, 1.628, 0.073, paint)
  for (const x of [-1.57, 1.57]) {
    for (const z of [-1.219, 0.732]) m.box(x, 1.327, z, 0.107, 2.372, 0.113, trim)
    for (let i = 0; i < 6; i++) m.box(x, 0.498, 0.572 - i * 0.326, 0.081, 0.631, 0.051, dark)
  }
  for (const y of [0.877, 2.389]) m.box(0, y, -0.248, 3.237, 0.102, 2.069, trim)
  m.box(0.484, 1.214, -1.275, 0.887, 2.137, 0.072, dark)
  m.box(0.484, 1.209, -1.318, 0.79, 2.037, 0.025, paint)
  m.box(0.193, 1.089, -1.354, 0.113, 0.048, 0.054, trim)
  for (let i = 0; i < 5; i++) m.box(0.489, 1.772 + 0.06 * i, -1.338, 0.533, 0.029, 0.023, dark)
}

export function kiosk(m: Geometry, label: Geometry) {
  pavilion(m, blue, tin)
  for (const s of [-1, 1]) {
    const yaw = s * Math.PI / 2
    m.box(s * 1.562, 1.639, -0.248, 0.068, 1.429, 1.813, dark)
    label.panel(sign.magazines, s * 1.602, 1.636, -0.248, 1.743, 1.359, 0, yaw)
    for (const y of [1.315, 1.645, 1.974]) m.box(s * 1.607, y, -0.248, 0.022, 0.027, 1.75, tin)
    m.box(s * 1.614, 1.636, -0.247, 0.035, 1.403, 0.05, tin)
    m.box(s * 1.664, 2.493, -0.243, 0.198, 0.263, 2.244, blue)
    label.panel(sign.papers, s * 1.768, 2.486, -0.243, 2.201, 0.134, 0, yaw)
  }
  // Две витрины по сторонам от раздвижного окошка и откидной прилавок.
  for (const x of [-0.243, 0.793]) m.box(x, 1.621, 0.76, 0.08, 1.452, 0.092, tin)
  label.panel(sign.magazines, -0.903, 1.623, 0.739, 1.225, 1.369)
  for (const y of [1.294, 1.619, 1.967]) m.box(-0.88, y, 0.771, 1.261, 0.026, 0.047, tin)
  label.panel(sign.soda, 1.179, 1.622, 0.744, 0.662, 1.374)
  m.box(0.268, 1.45, 0.769, 0.954, 0.803, 0.062, dark)
  m.box(0.274, 1.41, 0.806, 0.865, 0.647, 0.028, 0x263336)
  m.box(0.277, 1.861, 0.784, 0.936, 0.061, 0.082, tin)
  m.box(0.116, 1.424, 0.834, 0.031, 0.682, 0.026, tin)
  m.box(0.422, 1.142, 0.862, 0.367, 0.15, 0.096, 0x9da796)
  m.box(0.422, 1.159, 0.916, 0.283, 0.084, 0.021, 0x375143)
  m.box(-0.052, 1.426, 0.857, 0.121, 0.035, 0.057, tin)
  m.box(0.276, 1.022, 0.954, 1.163, 0.088, 0.494, tin)
  m.box(0.276, 0.969, 1.17, 1.194, 0.067, 0.087, 0x2d5663)
  m.box(0.285, 0.581, 0.793, 0.859, 0.489, 0.047, dark)
  label.panel(sign.cards, 0.285, 0.581, 0.823, 0.797, 0.456)
  for (const [x, w] of [[-0.922, 1.244], [1.18, 0.738]]) {
    for (const s of [-1, 1]) m.beam([x + s * (w / 2 - 0.051), 0.203, 0.81], [x + s * (w / 2 - 0.051), 0.556, 1.303], 0.046, dark)
    m.box(x, 0.843, 1.034, w, 0.884, 0.091, dark, 0.674)
    label.panel(sign.magazines, x, 0.875, 1.074, w - 0.054, 0.832, 0.674)
    m.box(x, 0.546, 1.345, w + 0.035, 0.064, 0.097, tin)
  }
  // Фальцевая крыша, вентиляционная шахта и широкая наклонная вывеска.
  m.box(0, 2.587, -0.126, 3.52, 0.343, 2.542, blue)
  m.box(0, 2.787, -0.139, 3.637, 0.135, 2.581, 0xdbe0d7)
  m.box(0, 2.861, -0.153, 3.517, 0.063, 2.414, 0x8fa8ac)
  for (let i = -3; i <= 3; i++) m.box(i * 0.486, 2.903, -0.164, 0.034, 0.049, 2.373, 0xc0caca)
  m.box(0.954, 2.994, -0.802, 0.575, 0.234, 0.461, dark)
  m.box(0.954, 3.13, -0.802, 0.677, 0.084, 0.6, tin)
  for (const y of [2.979, 3.042]) m.box(0.954, y, -0.565, 0.532, 0.025, 0.041, tin)
  m.box(0, 2.642, 1.196, 3.68, 0.626, 0.153, blue, 0.702)
  label.panel(sign.press, 0, 2.695, 1.258, 3.568, 0.521, 0.702)
  m.box(0, 2.391, 1.327, 3.617, 0.057, 0.108, 0xc0312e)
}

function bouquet(m: Geometry, x: number, z: number, y: number, height: number, color: number, accent: number) {
  const top = y + height
  m.rod([x, y, z], [x, y + 0.39, z], 0.112, 0x788c92, 7, 0.151)
  m.rod([x, y + 0.363, z], [x, y + 0.399, z], 0.166, tin, 7, 0.166, 0)
  m.rod([x, y + 0.385, z], [x, top - 0.047, z], 0.101, 0x37703d, 7, 0.198, 2)
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI / 3 + x
    const u = Math.cos(a), v = Math.sin(a)
    const cx = x + (i ? u * 0.143 : 0), cz = z + (i ? v * 0.143 : 0)
    const cy = top + (i ? (i % 2) * 0.045 : 0.099)
    m.rod([cx, cy - 0.12, cz], [cx, cy, cz], 0.046, i % 3 ? color : accent, 5, 0.083, 2)
    if (!i) continue
    const leaf: Point[] = [[x, top - 0.282, z], [cx + v * 0.068, top - 0.16, cz - u * 0.068],
      [x + u * 0.291, top - 0.011, z + v * 0.291], [cx - v * 0.068, top - 0.16, cz + u * 0.068]]
    m.face(leaf, 0x347141)
    m.face(leaf.reverse(), i % 2 ? 0x659435 : 0x4c8839)
  }
}

export function flowers(m: Geometry, label: Geometry) {
  pavilion(m, teal, cream)
  for (const x of [-1.57, 1.57]) {
    m.box(x, 1.62, -0.216, 0.083, 1.423, 0.082, cream)
    m.box(x, 1.568, -0.231, 0.084, 0.063, 1.935, cream)
    label.panel(sign.roses, Math.sign(x) * 1.559, 1.934, 0.261, 0.495, 0.495, 0, Math.sign(x) * Math.PI / 2)
  }
  for (const x of [-1.063, -0.482, 0.689, 1.131]) m.box(x, 1.621, 0.745, 0.066, 1.418, 0.085, cream)
  m.box(0.103, 1.268, 0.815, 1.075, 2.292, 0.102, teal)
  m.box(0.103, 1.477, 0.871, 0.927, 1.691, 0.037, 0x294552)
  m.box(0.104, 0.994, 0.901, 0.909, 0.061, 0.031, cream)
  m.box(0.483, 1.22, 0.932, 0.042, 0.331, 0.086, 0xf3bd59)
  label.panel(sign.roses, -0.09, 1.566, 0.899, 0.508, 0.508)
  m.box(0.103, 0.075, 1.064, 1.067, 0.15, 0.503, tin)
  m.box(0, 2.426, -0.18, 3.322, 0.091, 2.211, teal)
  // Двухскатная полосатая маркиза с короткими фестонами.
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 0.28
    const stripe = i % 2 ? 0xfadaad : rose
    m.box(x, 2.714, -0.876, 0.28, 0.103, 1.214, stripe, 0.308)
    m.box(x, 2.638, 0.491, 0.28, 0.103, 1.681, stripe, -0.321)
    m.loft([[2.152, 0.188, 0.065, 1.274, x], [2.208, 0.279, 0.065, 1.274, x],
      [2.399, 0.279, 0.065, 1.274, x]], stripe, 0)
  }
  m.box(0, 2.919, -0.298, 3.652, 0.084, 0.128, 0x83244a)
  for (const x of [-1.29, 1.29]) m.box(x, 2.689, 0.741, 0.078, 0.335, 0.089, dark)
  m.box(0, 2.937, 0.697, 3.395, 0.574, 0.144, cream, 0.647)
  label.panel(sign.flowers, 0, 2.984, 0.758, 3.297, 0.492, 0.647)

  for (const x of [-1.097, 1.172]) {
    m.box(x, 0.131, 1.095, 1.056, 0.262, 0.555, teal)
    m.box(x, 0.274, 1.095, 1.102, 0.054, 0.576, cream)
  }
  bouquet(m, -1.346, 1.057, 0.298, 0.97, 0xda193e, 0xff4a46)
  bouquet(m, -0.818, 1.057, 0.298, 0.843, 0xffb51c, 0xffec68)
  bouquet(m, 0.916, 1.057, 0.298, 0.858, 0xf369a6, 0xffd5ec)
  bouquet(m, 1.442, 1.057, 0.298, 0.997, 0xf5ebdf, 0xffa430)
  bouquet(m, -1.109, 1.527, 0, 0.798, 0xf893c2, 0xa34cb0)
  bouquet(m, 1.163, 1.527, 0, 0.758, 0xe31942, 0xff5d35)
}
