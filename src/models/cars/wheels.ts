import { Builder, Panel, type P, type UV, ellipse, tau, sides, TRIM, METAL, black, rubber, steel, chrome } from './mesh.ts'

/** Обод и резина задаются профилем от внутренней стороны колеса к наружной. */
function wheel(p: Panel, r: number, width: number) {
  const { kind, d } = p.m
  const sport = kind === 'sedan', luxury = kind === 'taxi' || kind === 'suv' || kind === 'executive'
  const n = d ? (sport ? 32 : 24) : 12
  const rim = r * (sport ? 0.695 : luxury ? 0.634 : 0.57)
  const circle = (radius: number, depth: number) =>
    ellipse(0, 0, radius, radius, n).map(([z, y]) => p.at(z, y, depth))
  let ring = circle(d ? r * 0.894 : r, -width)
  p.m.face(ring, 0x14171c, p.out.map(i => -i) as P, TRIM)
  function turn(radius: number, depth: number, color: number, material = TRIM) {
    const next = circle(radius, depth)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const angle = tau * (i + 0.5) / n
      const a = p.at(Math.cos(angle), Math.sin(angle), 0)
      const b = p.at(0, 0, 0)
      const out: P = [a[0]-b[0], a[1]-b[1], a[2]-b[2]]
      p.m.face([ring[i], ring[j], next[j], next[i]], color, out, material)
    }
    ring = next
  }

  if (d) turn(r, -width * 0.84, 0x222630)
  turn(r, d ? -0.035 : 0, 0x191c21)
  if (d) {
    turn(r * 0.94, -0.008, 0x272b31)
    turn(r * 0.86, 0, 0x30343a)
    turn(rim, 0.002, 0x1e2228)
    // Тонкие выпуклые пояски на боковине.
    for (const t of [0.81, 0.9]) {
      const a = ellipse(0, 0, r*t, r*t, n)
      const b = ellipse(0, 0, r*t+0.004, r*t+0.004, n)
      for (let i = 0; i < n; i++) {
        const j = (i+1) % n
        p.poly([a[i], a[j], b[j], b[i]], 0x383c42, t < 0.85 ? 0.003 : -0.002)
      }
    }
  } else p.disc(0, 0, r, r, n, rubber)
  if (p.m.light) {
    p.disc(0, 0, rim, rim, 8, luxury ? chrome : 0x9ca5aa, 0.004, METAL)
    p.disc(0, 0, rim*0.49, rim*0.49, 6, kind === 'trail' ? black : 0x505963, 0.007, METAL)
    return
  }
  p.disc(0, 0, rim, rim, n, chrome, 0.004, METAL)
  const disk = (ratio: number, color: number, depth: number, segments = n) =>
    p.disc(0, 0, rim*ratio, rim*ratio, segments, color, depth, METAL)
  const polar = (angle: number, ratio: number): UV =>
    [Math.cos(angle)*rim*ratio, Math.sin(angle)*rim*ratio]

  if (sport || luxury) {
    disk(0.9, 0x272c36, 0.006)
    if (d) {
      disk(0.782, 0x454e5a, 0.007)
      disk(0.734, 0x81909a, 0.008)
      disk(0.537, 0x57616a, 0.009)
      p.rect(-rim * 0.62, 0.02, rim*0.25, rim*0.59, sport ? 0xba392d : 0x363c47, 0.01, METAL, 0.012)
    }
    const count = kind === 'taxi' ? 8 : kind === 'executive' ? 10 : 5
    for (let i = 0; i < count; i++) {
      const a = i * tau / count + 0.12
      const spread = sport ? 0.18 : 0.25
      if (sport && d) {
        for (const sign of sides) {
          const left = polar(a + sign*0.058, 0.19), right = polar(a + sign*0.48, 0.19)
          const b = polar(a + sign*0.258, 0.96), c = polar(a + sign*0.122, 0.925)
          const e = polar(a + sign*0.19, 0.406)
          p.poly([left, right, e], 0x8b9aaa, 0.013, METAL)
          p.poly([right, b, e], 0xe9f3fa, 0.013, METAL)
          p.poly([e, b, c, left], 0xadb9c6, 0.013, METAL)
        }
      } else {
        const left = polar(a-0.4, 0.21), right = polar(a+0.4, 0.21)
        const b = polar(a+spread, 0.96), c = polar(a-spread, 0.96)
        p.poly([left, right, b, c], chrome, 0.013, METAL)
        if (d) p.poly([left, right, b], 0x93a2b3, 0.014, METAL)
      }
    }
    disk(0.315, steel, 0.015, d ? 16 : 6)
    if (d) disk(0.17, black, 0.016, 12)
  } else {
    disk(0.863, p.m.square ? 0x626568 : steel, 0.006)
    const holes = kind === 'bus' ? 10 : kind === 'trail' ? 5 : kind === 'compact' ? 6 : 8
    for (let i = 0; i < holes; i++) {
      const [x,y] = polar(tau * i / holes, 0.67)
      p.disc(x, y, rim*0.125, rim*0.125, d ? 8 : 4, black, 0.008)
    }
    disk(p.m.square ? 0.53 : 0.4, kind === 'trail' ? rubber : chrome, 0.009, d ? 16 : 8)
    if (d) {
      disk(0.285, p.m.square ? 0xdbe2e4 : 0x505c68, 0.011, 12)
      disk(0.176, steel, 0.012, 12)
    }
  }
  if (d) {
    const studs = p.m.tall ? 8 : sport || luxury || kind === 'trail' ? 5 : 4
    for (let i = 0; i < studs; i++) {
      const [x,y] = polar(tau*i/studs + 0.55, sport || luxury ? 0.24 : 0.364)
      p.disc(x, y, 0.01, 0.01, 6, 0x444b54, 0.017)
      p.disc(x, y, 0.006, 0.006, 6, 0xc3cbd2, 0.018, METAL)
    }
  }
}

export function wheels(m: Builder) {
  const r = m.s.wheel
  const width = r * (m.square || m.kind === 'compact' ? 0.57 : m.kind === 'sedan' ? 0.71 : 0.65)
  for (const sign of sides) {
    for (const z of m.s.axles) {
      m.onAxle([sign*(m.w-.022-width*.5),r,z],()=>{
        wheel(new Panel(m, [sign, 0, 0], (u, v, d) => [sign*(m.w-0.022+d), r+v, z+u]), r, width)
      })
    }
  }
  if (m.offroad) {
    // Полноразмерное запасное колесо на задней двери входит в паспортную длину.
    const z = m.s.length / 2 - 0.018
    const y = m.kind === 'trail' ? 1.123 : 1.015
    m.block(0.145, y, m.b + 0.04, 0.23, 0.23, 0.10, black)
    wheel(new Panel(m, [0, 0, 1], (u, v, d) => [0.145+u, y+v, z+d]), r, width)
    if (!m.d) m.end(1).disc(0.145, y, 0.052, 0.052, 8, steel, 0.308, METAL)
  }
}
