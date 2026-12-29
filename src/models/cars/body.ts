import { Builder, Panel, type P, type UV, sides, up, down, lerp, paint, black, rubber, steel, chrome, blue, TRIM, METAL } from './mesh.ts'

export const cabinWidth = (m: Builder) => m.w - (m.tall ? 0.045 : m.square ? 0.064 : 0.089)
export const endWidth = (m: Builder) => m.w - (m.tall ? 0.038 : m.square ? 0.049 : 0.075)
export const shoulder = (m: Builder) => m.tall ? 0.053 : 0.069

/** Нижняя кромка борта. Дуга продолжается внутрь кузова до тёмной ниши. */
function arches(m: Builder, sign: number) {
  const panel = m.side(sign)
  const { wheel: r, axles } = m.s
  const path: UV[] = []
  const segments = m.d ? 16 : m.light ? 6 : 8
  const opening = r + (m.offroad ? 0.071 : m.tall ? 0.061 : 0.038)
  const lip = m.offroad ? 0.065 : m.tall ? 0.032 : 0.022
  const trim = m.offroad || m.kind === 'hatch' || m.kind === 'bus'
  // Тонкая кромка в потоке сливается с нишей. У широких накладок остаётся свой профиль.
  const hasLip = !m.light || trim, raised = trim ? 0.021 : 0.011
  for (const z of axles) {
    const arc = (radius: number): UV[] => {
      // Малый уклон у порога сохраняет выпуклость ниши даже при высоком клиренсе.
      const foot = radius + (r-m.low)*0.035
      const row: UV[] = [[z-foot, m.low]]
      for (let i = 0; i <= segments; i++) {
        const a = i * Math.PI / segments
        row.push([z - Math.cos(a)*radius, r + Math.sin(a)*radius])
      }
      row.push([z+foot, m.low])
      return row
    }
    const inner = arc(opening), outer = arc(opening+lip)
    const inset = -r*0.8 - 0.045
    path.push(...outer)
    panel.poly(inner, 0x101217, inset, TRIM)
    for (let i = 1; i < inner.length; i++) {
      const a = inner[i-1], b = inner[i], c = outer[i], e = outer[i-1]
      const start = hasLip ? panel.at(...a,raised) : panel.at(...e,0)
      const end = hasLip ? panel.at(...b,raised) : panel.at(...c,0)
      if (hasLip) m.face([start,end,panel.at(...c, 0),panel.at(...e, 0)],
        trim ? rubber : paint.sky, [sign, 0, 0], trim ? TRIM : undefined)
      m.face([panel.at(...a, inset),start,end,panel.at(...b, inset)],
        0x14161b, [0, r-(a[1]+b[1])/2, z-(a[0]+b[0])/2], TRIM)
    }
    if (m.d && (m.tall || m.offroad || m.square || m.kind === 'delivery')) {
      m.block(sign*(m.w-r*0.35), m.low+0.012, z+opening+0.017, r*0.58, m.low*0.74, 0.024, black)
    }
  }
  return path
}

function flanks(m: Builder) {
  const { f, b, w, low } = m
  const [front, , , back] = m.s.cabin
  const [nose, belt, tail] = m.s.deck
  const outer = endWidth(m), inner = cabinWidth(m)
  const cut = m.tall ? 0.072 : m.square ? 0.087 : 0.162
  const deck = (z: number) => z < front ? lerp(nose, belt, (z-f)/(front-f))
    : z > back ? lerp(belt, tail, (z-back)/(b-back)) : belt
  const at = (z: number) => lerp(outer, w, Math.min(1, (z-f)/cut, (b-z)/cut))
  const lower = m.kind === 'bus' ? paint.base : paint.shade
  const seam = shoulder(m)
  const deckZ = [f, f+cut, front, back, b-cut, b].sort((a,b) => a-b)

  for (const sign of sides) {
    const side: P = [sign, 0, 0]
    const path: UV[] = [[f, low+0.05], [f+cut, low], ...arches(m, sign), [b-cut, low], [b, low+0.05]]
    // У длинной двери угол капота может попасть между двумя вершинами арок.
    // Делим борт там же, где меняется уклон верхней кромки, иначе виден просвет.
    if (m.s.interior) for (const z of [front,back]) {
      const i = path.findIndex(([u]) => u > z)
      if (i <= 0 || path[i-1][0] === z) continue
      const [a,y] = path[i-1], [c,v] = path[i]
      path.splice(i,0,[z,lerp(y,v,(z-a)/(c-a))])
    }
    for (let i = 1; i < path.length; i++) {
      const [a,y] = path[i-1], [c,v] = path[i]
      const left = sign*at(a), right = sign*at(c)
      m.face([[left,y,a], [right,v,c], [right,deck(c)-seam,c], [left,deck(a)-seam,a]],
        [lower,lower,paint.base,paint.base], side)
      if (y === low && v === low) {
        const edge = w - m.s.wheel*0.8 - 0.045
        m.face([[left,y,a], [right,v,c], [sign*edge,v,c], [sign*edge,y,a]], black, down, TRIM)
      }
    }
    // Кромка крыла ловит небо. Цельные полосы сохраняют читаемость вдали.
    for (let i = 1; i < deckZ.length; i++) {
      const a = deckZ[i-1], c = deckZ[i]
      const edge = (z: number, t: number): P =>
        [sign*lerp(at(z), inner, t), deck(z) - seam*(1-t)*(1-t), z]
      const t = m.d ? 0.39 : 1
      m.face([edge(a,0), edge(c,0), edge(c,t), edge(a,t)], [paint.base,paint.base,paint.edge,paint.edge], side)
      if (m.d) m.face([edge(a,t), edge(c,t), edge(c,1), edge(a,1)], [paint.edge,paint.edge,paint.sky,paint.sky], up)
    }
  }
  for (const sign of sides) {
    const h = sign < 0 ? nose : tail
    const cap = m.end(sign)
    cap.poly([[-outer,low+0.05], [outer,low+0.05], [outer,h-seam], [inner,h],
      [-inner,h], [-outer,h-seam]], paint.base, 0, 0)
  }
  const floor = w - m.s.wheel*0.8 - 0.045
  m.face([[-floor,low,f], [floor,low,f], [floor,low,b], [-floor,low,b]], black, down, TRIM)
}

/** Выпуклый капот с расходящимися выштамповками, обводкой и решёткой воздухозаборника. */
function deck(m: Builder, sign: number) {
  const hood = sign < 0, sporty = m.kind === 'sedan'
  const z = hood ? m.f : m.b, base = m.s.cabin[hood ? 0 : 3]
  const h = m.s.deck[hood ? 0 : 2], belt = m.s.deck[1]
  const width = cabinWidth(m)
  const plane = new Panel(m, up, (x, v, d) => [x, lerp(h,belt,(v-z)/(base-z)) + d, v])
  const length = Math.abs(z-base), center = (z+base)/2
  if (length < 0.19 || (!hood && m.kind === 'delivery')) {
    plane.rect(0,center,width*2,length,paint.sky,0,0)
    return
  }
  if (m.light) {
    const ridge = width*0.72
    plane.rect(0,center,2*ridge,length,paint.sky,0,0)
    for (const s of sides) {
      plane.poly([[s*ridge,z],[s*width,z],[s*width,base],[s*ridge,base]],
        [paint.edge,paint.base,paint.base,paint.edge],0,0)
    }
    return
  }

  const raised = sporty ? 0.023 : m.offroad ? 0.039 : 0.014
  const ridge = sporty ? 0.301 : m.square ? 0.548 : width*0.59
  const outside = sporty ? 0.576 : width*0.815
  const end = z - sign*0.064, start = base + sign*0.082
  plane.rect(0,(z+end)/2,width*2,0.064,paint.sky,0,0)
  plane.rect(0,base+sign*0.0125,width*2,0.025,paint.base,0,0)
  for (const s of sides) {
    const cross = (v: number, u: number, t: number) => [
      plane.at(0,v,raised*t), plane.at(s*u,v,raised*t), plane.at(s*(u+0.061),v,0), plane.at(s*width,v,0),
    ]
    const rows = [cross(end,ridge,0), cross(end-sign*0.115,ridge+0.033,hood ? 0.73 : 0.43),
      cross(start,outside,hood ? 1 : 0.34), cross(base+sign*0.025,outside,0)]
    const colors = [paint.sky, paint.edge, paint.base]
    for (let j = 1; j < rows.length; j++) {
      const a = rows[j-1], b = rows[j]
      for (let i = 0; i < 3; i++) {
        m.face([a[i], a[i+1], b[i+1], b[i]], colors[i], up)
      }
    }
    const gap = width - 0.014
    plane.line([s*gap,z], [s*gap,base], m.d ? 0.008 : 0.014, paint.lower, 0.003)
    if (m.d) {
      plane.line([s*(gap-0.009),z], [s*(gap-0.009),base], 0.005, paint.edge, 0.004)
      if (hood) {
        plane.rect(s*0.347,base-0.038,0.406,0.043,black,0.005)
        for (let i = -8; i <= 8; i++)
          plane.rect(s*0.347+i*0.022,base-0.038,0.008,0.04,rubber,0.007)
        plane.rect(s*0.373,base-0.138,0.035,0.019,black,raised+0.001)
      }
    }
  }
  if (m.kind === 'police' && hood) {
    for (const side of sides) plane.rect(side*0.128,center,0.192,length-0.065,blue,raised+0.002,0)
  }
  if (!hood) {
    plane.rect(0,z-0.022,width*1.94,0.009,paint.lower,0.002)
    if (sporty || m.kind === 'police') {
      m.block(0,h+0.024,z-0.048,width*1.93,0.038,0.083,paint.shade,0,0.016,paint.edge)
    }
  }
}

export function bumperDepth(m: Builder) {
  return m.tall ? 0.06 : 0.085
}

export function bumperY(m: Builder) {
  return m.kind === 'bus' ? 0.48 : m.kind === 'van' ? 0.527 : m.kind === 'suv' ? 0.514
    : m.kind === 'trail' ? 0.476 : m.kind === 'compact' ? 0.369 : m.kind === 'delivery' ? 0.498
    : m.square ? 0.447 : 0.403
}

function bumper(m: Builder, sign: number) {
  const classic = m.kind === 'classic'
  const coated = m.kind === 'sedan' || m.kind === 'taxi' || m.kind === 'police' || m.kind === 'executive'
  const y = bumperY(m)
  const h = classic ? 0.054 : m.tall ? 0.128 : m.offroad ? 0.121 : m.kind === 'compact' ? 0.086 : 0.103
  const depth = bumperDepth(m)-0.011
  const end = sign < 0 ? m.f : m.b
  const reach = m.kind === 'compact' || m.kind === 'trail' ? 0.208 : 0.337
  const rim = (height: number, inset: number) => {
    const p = (s: number, w: number, d: number): P => [s*(m.w+w), height, end+sign*d]
    return [p(-1,0.006-inset,-reach), p(-1,0.016-inset,-0.076),
      p(-1,-0.094,depth-inset), p(1,-0.094,depth-inset),
      p(1,0.016-inset,-0.076), p(1,0.006-inset,-reach)]
  }
  const rings = m.light ? [rim(y-h,0), rim(y+h,0), rim(y+h+0.009,depth+0.015)]
    : [rim(y-h,0.024), rim(y-h*0.43,0), rim(y+h*0.44,0), rim(y+h,0.022), rim(y+h+0.009,depth+0.015)]
  const color = classic ? chrome : coated ? paint.base : rubber
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i-1], b = rings[i]
    for (let j = 1; j < a.length; j++) {
      const top = i === rings.length-1
      const out: P = [j-3, top ? 1 : 0, sign]
      const c = top ? (classic ? chrome : coated ? paint.edge : 0x3e454f)
        : i === 2 ? (classic ? black : coated ? paint.shade : 0x1b2029) : color
      m.face([a[j-1],a[j],b[j],b[j-1]], c, out, classic ? METAL : coated ? 0 : TRIM)
    }
  }
  const p = m.end(sign)
  if (classic) {
    for (const s of sides) p.rect(s*0.429,y,0.055,0.133,rubber,depth,TRIM,0.012)
  } else {
    p.rect(0,y-h-0.034,m.w*1.77,0.081,coated ? paint.lower : black,0.018)
    if (m.d && coated) p.rect(0,y+h*0.72,m.w*1.769,0.012,steel,depth-0.008,METAL)
  }
}

export function body(m: Builder) {
  flanks(m)
  for (const sign of sides) {
    deck(m,sign)
    bumper(m,sign)
  }
}
