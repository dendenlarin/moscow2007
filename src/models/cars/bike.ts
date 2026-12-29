import {
  type Builder, Panel, type P, ellipse, tau, sides, up, down,
  BODY, TRIM, GLASS, METAL, LENS, paint, black, rubber, steel, chrome, ice, red, amber,
} from './mesh.ts'

const forward: P = [0, 0, -1], back: P = [0, 0, 1]
const graphite = 0x38414d, alloy = 0x98a4ab, gold = 0xc89243, ivory = 0xf1e8cc

// Сшиваем соседние сечения. Направление наружу берём от оси первого кольца.
function join(m: Builder, a: P[], b: P[], center: P, color: number, material: number) {
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length
    const out: P = [a[i][0] + a[j][0] - 2*center[0], a[i][1] + a[j][1] - 2*center[1],
      a[i][2] + a[j][2] - 2*center[2]]
    m.face([a[i], a[j], b[j], b[i]], color, out, material)
  }
}

type Section = [along: number, offset: number, halfWidth: number, radius: number]

/** У бака сечения идут от фары к хвосту, у куртки и ботинок снизу вверх. */
function loft(m: Builder, axis: 'y' | 'z', rows: Section[], color: number | number[],
  material = BODY, x = 0, n = m.d ? 12 : 6) {
  let prev: P[] = []
  for (let k = 0; k < rows.length; k++) {
    const [u, v, w, h] = rows[k]
    // У шестиугольника верхнее ребро горизонтально. Сохраняем высоту седла.
    const ring = ellipse(x, 0, w, n === 6 ? h*2/Math.sqrt(3) : h, n)
      .map(([a,b]): P => axis === 'y' ? [a,u,v+b] : [a,v+b,u])
    const c = typeof color === 'number' ? color : color[Math.max(0, k-1)]
    if (k === 0) m.face(ring, c, axis === 'y' ? down : forward, material)
    else {
      const [s,t] = rows[k-1]
      join(m, prev, ring, axis === 'y' ? [x,s,t] : [x,t,s], c, material)
    }
    if (k === rows.length-1) m.face(ring, c, axis === 'y' ? up : back, material)
    prev = ring
  }
}

type Joint = [x: number, y: number, z: number, radius: number]

/** Единый контур на сгибах рукавов, штанин, рамы и выхлопа. */
function pipe(m: Builder, path: Joint[], color: number | number[], material = METAL, n = m.d ? 8 : 4) {
  let prev: P[] = []
  for (let k = 0; k < path.length; k++) {
    const [x,y,z,r] = path[k]
    const a = path[Math.max(0,k-1)], b = path[Math.min(k+1,path.length-1)]
    const dx = b[0]-a[0], dy = b[1]-a[1], dz = b[2]-a[2]
    const yz = Math.hypot(dy,dz), length = Math.hypot(dx,yz)
    const ring = ellipse(0,0,r,r,n).map(([u,v]): P => yz === 0 ? [x,y+u,z+v] : [
      x+u*yz/length, y+(v*dz-u*dx*dy/length)/yz, z-(v*dy+u*dx*dz/length)/yz,
    ])
    const c = typeof color === 'number' ? color : color[Math.max(0,k-1)]
    if (k === 0) m.face(ring, c, [-dx,-dy,-dz], material)
    else {
      const [px,py,pz] = path[k-1]
      join(m, prev, ring, [px,py,pz], c, material)
    }
    if (k === path.length-1) m.face(ring, c, [dx,dy,dz], material)
    prev = ring
  }
}

function wheel(m: Builder, front: boolean) {
  const {wheel: r, axles} = m.s
  const z = axles[front ? 0 : 1], w = front ? 0.061 : 0.088
  const n = m.d ? 24 : 12
  const circle = ellipse(0, 0, 1, 1, n)
  // Замкнутый профиль от внутренней стенки обода через корону покрышки.
  // У мотоцикла сквозь колесо видны вилка, тормозной диск и дорога.
  const profile: [number,number,number][] = m.d ? [
    [-0.68,0.198,alloy], [-0.79,0.217,paint.base], [-0.81,0.223,black],
    [-1,0.258,0x303339], [-0.85,r-0.023,rubber], [-0.42,r-0.005,0x191c21],
    [0,r,0x191c21], [0.42,r-0.005,rubber], [0.85,r-0.023,0x303339],
    [1,0.258,black], [0.81,0.223,paint.base], [0.79,0.217,alloy], [0.68,0.198,graphite],
  ] : [[-0.75,0.202,rubber], [-1,r-0.02,black], [0,r,black], [1,r-0.02,rubber], [0.75,0.202,alloy]]
  const rings = profile.map(([x,t]) => circle.map(([u,v]): P => [x*w,r+v*t,z+u*t]))
  for (let k = 0; k < rings.length; k++) {
    const next = (k+1)%rings.length
    const [x,t,c] = profile[k], [u,v] = profile[next]
    const material = c === paint.base ? BODY : c === alloy || c === graphite ? METAL : TRIM
    const dx = (u-x)*w
    for (let i = 0; i < n; i++) {
      const j = (i+1)%n
      m.face([rings[k][i],rings[k][j],rings[next][j],rings[next][i]], c,
        [t-v, dx*circle[i][1], dx*circle[i][0]], material)
    }
  }

  pipe(m, [[-0.116,r,z,0.04],[0.116,r,z,0.04]], steel, METAL, m.d ? 12 : 4)
  for (let i = 0; i < 5; i++) {
    const a = tau*i/5, b = a+0.22
    if (m.d) {
      pipe(m, [[0,r+0.023*Math.sin(a),z+0.023*Math.cos(a),0.025],
        [0,r+0.205*Math.sin(b),z+0.205*Math.cos(b),0.014]], graphite, METAL, 6)
    } else {
      for (const s of sides) {
        const p = (angle: number, t: number): P => [s*0.012,r+t*Math.sin(angle),z+t*Math.cos(angle)]
        m.face([p(a-0.57,0.03),p(a+0.57,0.03),p(b+0.065,0.205),p(b-0.065,0.205)], steel, [s,0,0], METAL)
      }
    }
  }
  for (const s of sides) {
    const p = new Panel(m, [s,0,0], (u,v,d) => [s*d,r+v,z+u])
    const chain = !front && s < 0, radius = front ? 0.147 : 0.112
    const x = chain ? 0.096 : front ? 0.063 : 0.076
    p.disc(0,0,radius,radius,m.d ? 20 : 8,chain ? gold : alloy,x,METAL)
    if (!m.d) continue
    p.disc(0,0,radius*0.68,radius*0.68,16,graphite,x+0.002,METAL)
    p.disc(0,0,0.049,0.049,12,steel,x+0.004,METAL)
    p.disc(0,0,0.018,0.018,6,chrome,0.118,METAL)
    for (let i = 0; i < 10; i++) {
      const a = tau*i/10, u = Math.cos(a), v = Math.sin(a)
      p.disc(u*radius*0.84,v*radius*0.84,0.006,0.006,5,black,x+0.003)
      if (i%2 === 0) p.disc(u*0.058,v*0.058,0.009,0.009,6,chrome,x+0.004,METAL)
    }
  }
}

function mudguard(m: Builder, front: boolean) {
  const {wheel: r, axles} = m.s
  const z = axles[front ? 0 : 1], width = front ? 0.084 : 0.101
  const count = m.d ? 10 : 4
  let prev: P[] = []
  for (let i = 0; i <= count; i++) {
    const angle = (front ? -0.83 : -1.32) + 1.94*i/count
    const y = Math.cos(angle), u = Math.sin(angle)
    const at = (x: number, t: number): P => [x*width,r+y*(r+t),z+u*(r+t)]
    const row = [at(-1,-0.009),at(-0.74,0.037),at(0.74,0.037),at(1,-0.009)]
    if (i) {
      for (let j = 0; j < 3; j++) {
        m.face([prev[j],prev[j+1],row[j+1],row[j]], front ? j === 1 ? paint.sky : paint.base : rubber,
          [j-1,y,u], front ? BODY : TRIM)
      }
    }
    prev = row
  }
}

function frontEnd(m: Builder) {
  const [f] = m.s.axles, [,y] = m.s.front
  const n = m.d ? 20 : 8
  // Глубокий круглый отражатель в хромированном ободе, за ним пара приборов.
  if (m.d) loft(m, 'z', [[-1.003,y,0.115,0.115],[-0.968,y,0.119,0.119],
    [-0.86,y,0.113,0.113],[-0.752,y,0.064,0.064]], [chrome,graphite,black], METAL, 0, n)
  else loft(m, 'z', [[-1.003,y,0.115,0.115],[-0.746,y,0.077,0.077]],steel,METAL,0,n)
  const lens = new Panel(m, forward, (u,v,d) => [u,y+v,-1.008-d])
  lens.disc(0,0,0.106,0.106,n,black,-0.004)
  const glass = ellipse(0,0,0.098,0.098,n)
  lens.poly(glass,glass.map(([,v]) => v > 0 ? 0x9dbacc : ivory),0,LENS)
  if (m.d) {
    lens.disc(0,-0.008,0.066,0.064,16,ice,0.001,LENS)
    lens.disc(-0.02,0.022,0.031,0.018,10,0xffffff,0.002,LENS)
    for (let i = -2; i <= 2; i++) lens.rect(i*0.018,-0.052,0.003,0.041,ivory,0.003,LENS)
  }
  m.block(0,0.855,-0.68,0.163,0.086,0.246,graphite,METAL)
  m.block(0,0.953,-0.578,0.274,m.d ? 0.052 : 0.104,0.105,steel,METAL,0.016)
  pipe(m,[[-0.26,1.01,-0.535,0.018],[0.26,1.01,-0.535,0.018]],chrome)
  for (const s of sides) {
    const x = s*0.107
    // Угол наклона обоих перьев одинаков по всей длине, ось проходит через низ вилки.
    const fork = (h: number, r: number): Joint => [x,h,f+0.36*(h-m.s.wheel),r]
    const mx = s*(m.w+m.s.mirror-0.066), my = m.s.roof-0.043
    pipe(m,[[s*0.239,1.01,-0.535,0.027],[s*m.w,1.01,-0.535,0.024]],black,TRIM)
    pipe(m,[[s*0.241,1.01,-0.54,0.012],[mx,my,-0.647,0.009]],graphite,METAL,4)
    const mirror = new Panel(m,back,(u,v,d) => [mx+u,my+v,-0.638+d])
    if (!m.d) {
      pipe(m,[fork(0.278,0.032),fork(0.54,0.037),fork(0.959,0.029)],[gold,chrome])
      m.block(mx,my,-0.658,0.132,0.086,0.036,black)
      mirror.rect(0,0,0.109,0.065,0x88afc6,0,GLASS)
      continue
    }
    pipe(m,[fork(0.278,0.032),fork(0.54,0.037),fork(0.568,0.026),fork(0.772,0.025),fork(0.959,0.034)],
      [alloy,black,chrome,gold])
    pipe(m,[[s*0.085,0.945,-0.573,0.022],[s*0.111,1.01,-0.535,0.019]],steel)
    loft(m,'z',[[-0.676,my,0.048,0.029],[-0.64,my,0.066,0.043]],black,TRIM,mx,8)
    mirror.disc(0,0,0.057,0.035,8,0x88afc6,0,GLASS)
    mirror.line([-0.03,-0.009],[0.027,0.017],0.005,ice,0.001,GLASS)
    pipe(m,[[x,0.83,-0.619,0.024],[s*0.101,0.83,-0.9,0.019]],steel,METAL,6)
    pipe(m,[[x,0.802,-0.743,0.013],[s*0.192,0.802,-0.743,0.014]],black,TRIM,6)
    m.block(s*0.196,0.802,-0.743,0.069,0.045,0.054,amber,TRIM,0.011)
    m.block(s*0.09,0.381,f+0.113,0.046,0.098,0.064,0xb74029,METAL,0.009)
    pipe(m,[[s*0.236,1.017,-0.54,0.012],[s*0.262,1.019,-0.602,0.009],
      [s*0.367,1.008,-0.609,0.006]],chrome,METAL,6)
    const gaugeX = s*0.064
    pipe(m,[[gaugeX,0.927,-0.77,0.053],[gaugeX,1.006,-0.691,0.061]],graphite,METAL,12)
    const gauge = new Panel(m,[0,1,1],(u,v,d) => [gaugeX+u,1.007+(v+d)*0.707,-0.69+(d-v)*0.707])
    gauge.disc(0,0,0.055,0.055,12,chrome,0,METAL)
    gauge.disc(0,0,0.048,0.048,12,black,0.002,GLASS)
    gauge.line([0,0],[-0.027,0.021*s],0.004,red,0.004)
    for (let i = -3; i <= 3; i++) {
      const a = i*0.63
      gauge.disc(Math.sin(a)*0.039,Math.cos(a)*0.039,0.003,0.003,4,ivory,0.004)
    }
  }
}

function bodywork(m: Builder) {
  // Светлый пояс с тёмной окантовкой остаётся видимым и на белом баке.
  const tank: Section[] = [[-0.548,0.821,0.084,0.065],[-0.435,0.839,0.172,0.13],
    [-0.306,0.82,0.197,0.158],[-0.126,0.793,0.153,0.113],[0.047,0.748,0.103,0.057]]
  if (m.d) tank.splice(3,0,[-0.26,0.813,0.192,0.153],[-0.244,0.81,0.188,0.149])
  loft(m,'z',tank,m.d ? [paint.shade,paint.base,ivory,black,paint.base,paint.shade]
    : [paint.shade,paint.sky,paint.base,paint.shade])
  loft(m,'z',[[0.036,0.654,0.131,0.099],[0.26,0.674,0.168,0.098],[0.515,0.733,0.151,0.065],
    [0.792,0.79,0.14,0.067],[1.005,0.835,0.093,0.047]], [paint.lower,paint.shade,paint.base,paint.sky])
  loft(m,'z',[[-0.02,0.741,0.117,0.053],[0.209,0.74,0.158,0.045],[0.395,0.799,0.16,0.052],
    [0.645,0.816,0.15,0.053],[0.802,0.83,0.11,0.046]], [rubber,black,rubber,black],TRIM)

  const [,y] = m.s.rear
  m.block(0,y,0.992,0.207,0.093,0.048,black)
  const tail = new Panel(m,back,(u,v,d) => [u,y+v,1.018+d])
  tail.poly([[-0.07,-0.031],[0.07,-0.031],[0.092,0.029],[-0.092,0.029]],red,0,LENS)
  pipe(m,[[0,0.789,0.866,0.043],[0,0.618,1.095,0.033]],black,TRIM,4)
  m.block(0,0.629,1.101,0.177,0.133,m.d ? 0.032 : 0.038,black)
  if (!m.d) return
  tail.rect(0,0.013,0.154,0.012,0xff6651,0.001,LENS)
  tail.rect(0,-0.017,0.126,0.005,0xae1622,0.001,LENS)
  const cap = new Panel(m,up,(u,v,d) => [u,0.979+d,-0.306+v])
  pipe(m,[[0,0.949,-0.306,0.052],[0,0.979,-0.306,0.05]],graphite,METAL,16)
  cap.disc(0,0,0.039,0.039,16,chrome,0.002,METAL)
  cap.rect(0,0,0.015,0.006,black,0.004)
  const plate = new Panel(m,back,(u,v,d) => [u,0.629+v,1.118+d])
  plate.rect(0,0,0.161,0.114,0xe3e1d6,0,TRIM,0.008)
  plate.rect(0,-0.052,0.103,0.007,red,0.002)
  for (const s of sides) {
    pipe(m,[[s*0.124,0.766,0.515,0.015],[s*0.167,0.865,0.644,0.015],
      [s*0.135,0.889,0.809,0.014],[s*0.092,0.831,0.881,0.014]],alloy,METAL,6)
    pipe(m,[[s*0.077,0.777,0.955,0.012],[s*0.166,0.777,0.955,0.011]],black,TRIM,6)
    m.block(s*0.17,0.778,0.955,0.066,0.043,0.053,amber,TRIM,0.011)
    plate.disc(s*0.065,0.046,0.005,0.005,6,steel,0.002,METAL)
  }
}

function powertrain(m: Builder) {
  const [,rear] = m.s.axles, r = m.s.wheel
  m.block(0,0.368,-0.072,0.334,0.262,0.381,graphite,METAL,0.035,steel)
  m.block(0,0.554,-0.179,0.303,0.238,0.261,black,METAL,0.008)
  if (m.d) m.block(0,0.654,-0.186,0.324,0.056,0.278,alloy,METAL,0.016)
  pipe(m,[[-0.188,0.368,-0.097,0.116],[0.188,0.368,-0.097,0.116]],steel,METAL,m.d ? 16 : 6)
  for (const s of sides) {
    // Маятник, диагональ рамы и задний подрамник.
    pipe(m,[[s*0.124,r,rear,0.035],[s*0.132,0.403,0.109,0.051]],graphite,METAL,4)
    pipe(m,[[s*0.081,0.806,-0.54,0.028],[s*0.153,0.663,-0.184,0.031],
      [s*0.132,0.408,0.119,0.033],[s*0.131,0.703,0.451,0.022]],paint.shade,BODY,m.d ? 6 : 4)
    // Два выпускных колена сходятся под картером. Банка только справа.
    if (!m.d) continue
    pipe(m,[[s*0.081,0.558,-0.285,0.023],[s*0.081,0.477,-0.417,0.024],
      [s*0.074,0.253,-0.39,0.023],[s*0.048,0.179,-0.235,0.024],[0.052,0.179,-0.063,0.027]],
      [0xa7855f,alloy,chrome,steel])
    pipe(m,[[s*0.134,0.407,0.123,0.025],[s*0.154,0.705,0.023,0.025],
      [s*0.111,0.753,-0.445,0.02]],paint.base,BODY,6)
    pipe(m,[[s*0.157,0.675,0.276,0.021],[s*0.17,0.488,0.474,0.019],
      [s*0.142,0.376,0.406,0.016]],alloy,METAL,6)
    const side = new Panel(m,[s,0,0],(u,v,d) => [s*d,v,u])
    side.disc(-0.097,0.368,0.102,0.102,16,graphite,0.19,METAL)
    side.disc(-0.097,0.368,0.081,0.081,16,alloy,0.192,METAL)
    side.disc(-0.097,0.368,0.054,0.054,12,steel,0.194,METAL)
    side.disc(0.074,0.354,0.064,0.064,12,black,0.17,METAL)
    side.disc(0.074,0.354,0.048,0.048,12,graphite,0.173,METAL)
    side.disc(rear,r,0.023,0.023,6,chrome,0.163,METAL)
    for (let i = 0; i < 6; i++) {
      const a = i*tau/6
      side.disc(-0.097+0.091*Math.cos(a),0.368+0.091*Math.sin(a),0.006,0.006,6,chrome,0.193,METAL)
    }
    // Две пары подножек лежат прямо под подошвами.
    for (const [y,z] of [[0.263,-0.014],[0.376,0.406]]) {
      pipe(m,[[s*0.134,y,z,0.014],[s*0.287,y,z,0.016]],black,TRIM,6)
      pipe(m,[[s*0.142,y,z,0.014],[s*0.134,0.405,0.116,0.024]],steel,METAL,6)
    }
  }
  if (!m.d) {
    pipe(m,[[0,0.54,-0.28,0.04],[0,0.44,-0.412,0.04],[0.04,0.18,-0.285,0.038],
      [0.19,0.219,0.235,0.04],[0.2,0.412,0.886,0.079],[0.2,0.427,0.927,0.036]],
      [alloy,alloy,steel,chrome,black])
    return
  }
  pipe(m,[[0.052,0.179,-0.085,0.04],[0.169,0.184,0.125,0.036],[0.189,0.22,0.257,0.04]],steel)
  pipe(m,[[0.189,0.209,0.203,0.036],[0.194,0.233,0.297,0.069],
    [0.2,0.397,0.828,0.076],[0.2,0.417,0.894,0.05]], [graphite,alloy,chrome],METAL,12)
  pipe(m,[[0.2,0.417,0.891,0.04],[0.2,0.427,0.927,0.037]],black,METAL)
  for (let i = 0; i < 5; i++) {
    m.block(0,0.488+i*0.031,-0.18,0.32,0.009,0.282,steel,METAL)
  }
  // Вид с левой стороны — обе ветви цепи и приводная звёздочка.
  const chain = new Panel(m,[-1,0,0],(u,v,d) => [-0.101-d,v,u])
  for (const s of sides) chain.line([0.113,0.388+s*0.053],[rear,r+s*0.107],0.017,steel,0,METAL)
  // Нижняя опора пружины на поперечине перед шиной и задним крылом.
  pipe(m,[[-0.132,0.382,0.252,0.026],[0.132,0.382,0.252,0.026]],graphite,METAL,6)
  pipe(m,[[0,0.382,0.252,0.044],[0,0.66,0.104,0.046]],gold)
  for (let i = 0; i < 5; i++) {
    const y = 0.422+i*0.042, z = 0.231-i*0.0224
    pipe(m,[[0,y,z,0.058],[0,y+0.015,z-0.008,0.058]],red,METAL)
  }
  for (const z of [0.341,0.758]) {
    const y = 0.233+(z-0.297)*0.309
    pipe(m,[[0.198,y,z,0.078],[0.198,y+0.007,z+0.023,0.078]],graphite,METAL,12)
  }
}

function helmet(m: Builder, y: number, z: number, passenger: boolean) {
  const shell = passenger ? 0x253445 : ivory, stripe = passenger ? ivory : 0xe94e29
  const n = m.d ? 16 : 8
  // Вынесенный вперёд подбородок и визор образуют часть оболочки шлема.
  const rows: Section[] = [
    [-0.143,-0.019,0.101,0.126],[-0.054,-0.014,0.137,0.17],
    [0.042,-0.005,0.142,0.162],[0.112,0.008,0.118,0.127],[0.157,0.013,0.057,0.064],
  ]
  let prev: P[] = []
  for (let k = 0; k < rows.length; k++) {
    const [h,d,w,l] = rows[k]
    const ring = ellipse(0,0,w,l,n).map(([u,v]): P => [u,y+h,z+d+v])
    if (!k) m.face(ring,black,down,TRIM)
    else for (let i = 0; i < n; i++) {
      const j = (i+1)%n, a = tau*(i+0.5)/n
      const x = Math.cos(a), end = Math.sin(a)
      const glass = k === 2 && end < -0.21
      const c = Math.abs(x) < (m.d ? 0.25 : 0.4) ? stripe : shell
      m.face([prev[i],prev[j],ring[j],ring[i]],
        glass ? [0x07121d,0x07121d,0x547e97,0x547e97] : c, [x,0,end], glass ? GLASS : BODY)
    }
    if (k === rows.length-1) m.face(ring,stripe,up,BODY)
    prev = ring
  }
  if (!m.d) return
  for (const s of sides) {
    const hinge = new Panel(m,[s,0,0],(u,v,d) => [s*(0.14+d),y+v,z+u])
    hinge.disc(-0.032,0,0.022,0.022,8,black,0)
    hinge.disc(-0.032,0,0.013,0.013,8,alloy,0.002,METAL)
    m.face([[s*0.015,y+0.059,z+0.154],[s*0.083,y+0.046,z+0.126],
      [s*0.07,y+0.069,z+0.126],[s*0.015,y+0.076,z+0.147]],black,[s,0,1],TRIM)
  }
  m.face([[-0.037,y-0.11,z-0.164],[0.037,y-0.11,z-0.164],
    [0.047,y-0.079,z-0.178],[-0.047,y-0.079,z-0.178]],black,forward,TRIM)
}

function rider(m: Builder, passenger: boolean) {
  // Пассажир сидит на верхней ступени. Его колени огибают бёдра водителя.
  const y = passenger ? 0.073 : 0, z = passenger ? 0.42 : 0
  const coat = passenger ? 0x226372 : 0x262c36, accent = passenger ? 0xe6b361 : ivory
  const jeans = passenger ? 0x303743 : 0x394e6a
  const jacket: Section[] = [[y+0.782,z+0.093,0.144,0.107],[y+0.918,z+0.068,0.176,0.13],
    [y+1.068,z+0.009,0.169,0.126],[y+1.316,z-0.094,0.216,0.137],[y+1.421,z-0.144,0.105,0.093]]
  if (m.d) jacket.splice(3,0,[y+1.249,z-0.067,0.206,0.143],[y+1.279,z-0.079,0.211,0.142])
  loft(m,'y',jacket,m.d ? [jeans,coat,coat,accent,coat,coat] : [jeans,coat,coat,coat],TRIM)
  if (m.d) {
    loft(m,'y',[[y+1.367,z-0.119,0.146,0.117],[y+1.459,z-0.167,0.114,0.089]],black,TRIM)
    pipe(m,[[0,y+0.922,z-0.063,0.006],[0,y+1.258,z-0.215,0.006],
      [0,y+1.377,z-0.241,0.005]],alloy,TRIM,4)
  }
  helmet(m,y+1.556,z-0.214,passenger)
  for (const s of sides) {
    const sole = passenger ? 0.392 : 0.279, foot = passenger ? 0.468 : 0.045
    const ky = passenger ? 0.748 : 0.652, kz = passenger ? 0.155 : -0.222
    const x = s*0.234
    const hip: Joint = [s*0.097,y+0.888,z+0.084,0.102]
    const knee: Joint = [s*0.246,ky,kz,0.081]
    const ankle: Joint = [x,sole+0.076,foot,0.053]
    if (m.d) {
      pipe(m,[hip,[s*0.2,ky+0.093,kz+0.117,0.092],knee,[x,ky-0.102,kz+0.073,0.075],
        [x,sole+0.153,foot-0.057,0.062],ankle],[jeans,jeans,graphite,jeans,black],TRIM)
      loft(m,'y',[[sole,foot-0.055,0.064,0.137],[sole+0.024,foot-0.055,0.065,0.137],
        [sole+0.08,foot-0.05,0.062,0.128],[sole+0.146,foot,0.06,0.075]],
        [graphite,black,rubber],TRIM,x,8)
      const boot = new Panel(m,[s,0,0],(u,v,d) => [x+s*d,sole+v,foot+u])
      boot.line([-0.052,0.048],[-0.008,0.086],0.014,alloy,0.063)
    } else {
      pipe(m,[hip,knee,ankle],jeans,TRIM)
      m.block(x,sole+0.055,foot-0.053,0.119,0.11,0.254,black,TRIM,0.02)
    }

    const shoulder: Joint = [s*0.171,y+1.338,z-0.103,0.081]
    const elbow: Joint = passenger ? [s*0.254,1.142,0.23,0.068] : [s*0.295,1.101,-0.227,0.069]
    const wrist: Joint = passenger ? [s*0.205,1.027,0.008,0.051] : [s*0.313,1.026,-0.473,0.048]
    const hand: Joint = passenger ? [s*0.105,0.996,-0.081,0.038] : [s*0.313,1.007,-0.565,0.041]
    if (!m.d) {
      pipe(m,[shoulder,elbow,wrist,hand],[coat,coat,black],TRIM)
      continue
    }
    const palm: Joint = passenger ? [s*0.165,1.006,-0.04,0.05] : [s*0.313,1.026,-0.526,0.052]
    pipe(m,[[s*0.126,y+1.365,z-0.108,0.055],shoulder,[s*0.224,y+1.272,z-0.13,0.078],
      [s*0.237,y+1.239,z-0.142,0.074],elbow,
      [(elbow[0]+wrist[0])/2,(elbow[1]+wrist[1])/2,(elbow[2]+wrist[2])/2,0.063],
      wrist,palm,hand],[coat,coat,accent,coat,coat,black,black,black],TRIM)
    if (passenger) {
      // Перчатки лежат по бокам пояса водителя, не на рукоятках.
      pipe(m,[[s*0.16,1.044,-0.04,0.019],[s*0.125,1.039,-0.067,0.014]],graphite,TRIM,6)
    } else {
      for (let i = 0; i < 4; i++) {
        const fx = s*(0.28+i*0.021)
        pipe(m,[[fx,1.025,-0.555,0.012],[fx,0.997,-0.568,0.011],[fx,0.981,-0.538,0.01]],graphite,TRIM,5)
      }
      pipe(m,[[s*0.284,1.016,-0.493,0.02],[s*0.276,0.981,-0.533,0.016]],black,TRIM,6)
    }
  }
}

/** +Y вверх, перед вдоль −Z. Только вращающиеся детали получают атрибут оси. */
export function bike(m: Builder, riders: 0 | 1 | 2) {
  for (const front of [true,false]) {
    const z = m.s.axles[front ? 0 : 1]
    m.onAxle([0,m.s.wheel,z],() => wheel(m,front))
    mudguard(m,front)
  }
  frontEnd(m)
  bodywork(m)
  powertrain(m)
  if (riders >= 1) rider(m,false)
  if (riders === 2) rider(m,true)
}
