import { Builder, Panel, type P, type UV, sides, up, lerp, paint, black, rubber, steel, chrome, BODY, TRIM, GLASS, METAL, LENS } from './mesh.ts'
import { cabinWidth } from './body.ts'
import { frame, innerGlass, seats, type Pane } from './interior.ts'
import type { Interior } from './spec.ts'

interface Cabin {
  height: number
  front: Panel
  rear: Panel
  side: (sign: number) => Panel
}

/** Плоские стёкла имеют собственный градиент и пару отражений неба.
 * Непрозрачность сохраняет один проход рендера даже у окон автобуса. */
export function glass(p: Panel, corners: [UV, UV, UV, UV], kind: 'wind'|'side'|'rear'|'coach', d = 0.003) {
  const [a,b,c,e] = corners
  const at = (u: number, v: number): UV => [
    lerp(lerp(a[0], b[0], u), lerp(e[0], c[0], u), v),
    lerp(lerp(a[1], b[1], u), lerp(e[1], c[1], u), v),
  ]
  const detail = p.m.d
  const wind = kind === 'wind', end = wind || kind === 'rear'
  const coach = kind === 'coach'
  const l = coach ? 0.017 : end ? 0.014 : 0.031
  const r = 1-l, t = coach ? 0.974 : 0.949, base = coach ? 0.023 : 0.055
  const top = wind ? 0x7599ac : end ? 0x5c7b93 : coach ? 0x405e6e : 0x445e73
  const dark = wind ? 0x1d3448 : end ? 0x192a3c : 0x132331
  if (p.m.light) {
    p.poly(corners,[dark,dark,top,top],d,GLASS)
    if (end) p.poly([at(0.39,0),at(0.51,0),at(0.74,1),at(0.62,1)],
      [dark,dark,0x829eaa,0x829eaa],d+0.002,GLASS)
    return at
  }
  const inner: Pane = [at(l,base), at(r,base), at(r,t), at(l,t)]
  const open = detail && !!p.m.s.interior
  if (open) innerGlass(p,corners,inner,d)
  else {
    p.poly(corners, 0x0a1119, d)
    p.poly(inner, [dark,dark,top,top], d+0.002, GLASS)
  }
  if (end || detail || !coach) {
    const x = open ? (end ? 0.698 : 0.128) : wind ? 0.46 : end ? 0.26 : 0.35
    const a = open ? 0.156 : end ? 0.218 : 0.383
    const w = open ? 0.033 : end ? 0.143 : 0.127
    p.poly([at(x,base),at(x+w,base),at(x+w+a,t),at(x+a,t)],
      [dark,dark,wind ? 0x98b8c5 : 0x657e8a,wind ? 0x98b8c5 : 0x657e8a],d+0.004,GLASS)
    if (detail) {
      p.line(at(x-0.032,base), at(x+a-0.032,t), end ? 0.014 : 0.009, end ? 0x617c8e : 0x445c70,d+0.006,GLASS)
      p.poly([at(l,t-0.018),at(r,t-0.018),at(r,t),at(l,t)],0x829eaa,d+0.007,GLASS)
    }
  }
  if (wind) {
    p.poly([at(l,0.834),at(r,0.834),at(r,t),at(l,t)], [0x40637b,0x40637b,0x223d54,0x223d54],d+0.009,GLASS)
    p.poly([at(l,base),at(r,base),at(0.84,0.144),at(0.16,0.144)],0x101e29,d+0.011)
    if (detail && !p.m.tall) {
      p.line(at(0.5,0.94),at(0.5,0.796),0.018,black,d+0.012)
      p.line(at(0.439,0.782),at(0.561,0.782),0.039,black,d+0.013)
    }
    for (const i of [0.252,0.705]) {
      p.line(at(i-0.152,0.083),at(i,0.182),detail ? 0.013 : 0.018,black,d+0.014)
      p.line(at(i-0.062,0.169),at(i+0.199,0.201),detail ? 0.015 : 0.021,black,d+0.015)
      if (detail) p.line(at(i-0.062,0.182),at(i+0.199,0.214),0.004,steel,d+0.016,METAL)
    }
  } else if (kind === 'rear' && detail && !p.m.tall) {
    for (let i = 1; i < 10; i++) {
      const v = 0.064+i*0.086
      p.line(at(0.055,v),at(0.945,v),0.0022,0x536273,d+0.009,GLASS)
    }
  }
  return at
}

export function cabin(m: Builder): Cabin {
  const [front, start, end, rear] = m.s.cabin
  const roof = m.s.cabRoof ?? m.s.roof
  const y = m.s.deck[1], h = roof - y - (m.tall ? 0.103 : 0.052)
  const w = cabinWidth(m), top = m.s.roofWidth/2
  const color = m.kind === 'bus' ? 0xe9e9dc : paint.sky
  const side = (sign: number) => new Panel(m, [sign,0,0],
    (z,v,d) => [sign*(lerp(w,top,v/h)+d), y+v, z])
  const ends = sides.map(sign => new Panel(m,[0,0,sign],
    (x,v,d) => [x,y+v,lerp(sign < 0 ? front : rear,sign < 0 ? start : end,v/h)+sign*d]))

  const edge = m.tall ? 0.079 : 0.048
  const ring = (t: number): P[] => {
    const x = top - edge*t, a = start + edge*t, b = end - edge*t
    const v = lerp(y+h,roof,1-(1-t)*(1-t))
    return [[-x,v,a], [x,v,a], [x,v,b], [-x,v,b]]
  }
  let prev = ring(0)
  for (const t of m.d ? [0.35,1] : [1]) {
    const row = ring(t)
    for (let i = 0; i < 4; i++) {
      const j = (i+1)%4
      m.face([prev[i],prev[j],row[j],row[i]],m.kind === 'bus' ? 0xdddcca : t < 1 ? paint.sky : paint.edge,up)
    }
    prev = row
  }
  m.face(prev,color,up)
  for (const sign of sides) {
    const wall = side(sign)
    if (!m.d || !m.s.interior) {
      wall.poly([[front,0],[rear,0],[end,h],[start,h]],m.kind === 'bus' ? color : paint.base,0,BODY)
      ends[sign < 0 ? 0 : 1].poly([[-w,0],[w,0],[top,h],[-top,h]],color,0,BODY)
    }
    if (!m.tall && !m.s.cabRoof) {
      const bright = m.square || m.kind === 'taxi' || m.kind === 'executive'
      const x = sign*(top-0.057)
      m.top().rect(x,(start+end)/2,0.018,end-start-0.104,bright ? chrome : paint.lower,0.003,bright ? METAL : TRIM)
      if (m.d) m.top().rect(x-sign*0.015,(start+end)/2,0.008,end-start-0.106,paint.glint,0.004,BODY)
    }
  }
  return {height:h, front:ends[0], rear:ends[1], side}
}

export function mirrors(m: Builder) {
  const tall = m.tall || m.kind === 'delivery', classic = m.square
  const color = classic ? chrome : tall || m.kind === 'hatch' || m.kind === 'trail' || m.kind === 'compact' ? rubber : paint.base
  const w = m.s.mirror + (tall ? -0.057 : 0.036)
  const width = m.w + m.s.mirror
  const z = m.s.cabin[0] + (m.kind === 'bus' ? 0.135 : 0.222)
  const h = m.kind === 'delivery' ? 0.214 : tall ? 0.325 : classic ? 0.102 : 0.113
  const y = m.s.deck[1] + (m.kind === 'bus' ? 0.784 : m.kind === 'delivery' ? 0.123 : tall ? 0.254 : 0.091)
  for (const s of sides) {
    const x = s*(width-w/2)
    const length = tall ? 0.115 : 0.15
    const arm = width - w/2 - cabinWidth(m) + 0.05
    if (m.light && !tall) {
      const span = width-cabinWidth(m)+0.038
      m.block(s*(width-span/2),y,z,span,h,length,color)
      continue
    }
    m.block(x-s*arm/2,y+(tall ? h*0.364 : -0.034),z-0.033,arm,0.043,0.05,classic ? chrome : black)
    m.block(x,y,z,w,h,length,color,classic ? METAL : tall ? TRIM : BODY,0.023,
      classic ? 0xeef5ff : tall ? steel : paint.edge)
    if (m.light) continue
    const p = new Panel(m,[0,0,1],(u,v,d) =>
      [x+u,y+v,z+length/2-0.023*(v/h+0.5)+d])
    p.rect(0,0,w-0.044,h-0.021,black,0.003)
    p.rect(0,0,w-0.054,h-0.032,0x8eabba,0.005,GLASS,m.d ? 0.012 : 0)
    if (m.d) p.line([-w/2+0.033,0],[w/2-0.033,h*0.177],0.008,0xdbeaf2,0.007,GLASS)
  }
}

function fittedWindows(m: Builder, cab: Cabin, layout: Interior) {
  const {pillar: b} = layout
  const [front,start,end,rear] = m.s.cabin
  const w = cabinWidth(m), top = m.s.roofWidth/2, h = cab.height
  const formal = m.kind === 'executive', box = m.kind === 'delivery'
  const bright = m.square || formal
  if (m.d) seats(m,layout,h)
  for (const sign of sides) {
    const p = sign < 0 ? cab.front : cab.rear
    const outline: Pane = [[-w,0],[w,0],[top,h],[-top,h]]
    if (box && sign > 0) {
      if (m.d) frame(p,outline,[])
    } else {
      const x = w - (formal && sign > 0 ? 0.135 : 0.071), u = top-0.065
      const low = sign > 0 && !formal ? 0.064 : 0.018
      const pane: Pane = [[-x,low],[x,low],[u,h-0.027],[-u,h-0.027]]
      if (m.d) frame(p,outline,[pane])
      const at = glass(p,pane,sign < 0 ? 'wind' : 'rear')
      if (m.d && sign > 0 && !formal) {
        p.line(at(0.52,0),at(0.38,0.167),0.018,black,0.017)
        p.line(at(0.214,0.215),at(0.634,0.122),0.016,rubber,0.018)
      }
      if (m.d && sign > 0) {
        const brake = formal ? low+0.046 : h-0.063
        p.rect(0,brake,0.281,0.043,black,0.02)
        p.rect(0,brake,0.237,0.019,0xe83232,0.022,LENS)
      }
    }
    const side = cab.side(sign)
    const l = front+0.116, r = rear-(formal ? 0.277 : 0.136), hi = h-0.036, lo = 0.027
    const gap = formal ? 0.058 : 0.037
    const panes: Pane[] = [[[l,lo],[b-gap,lo],[b-gap+0.018,hi],[start+0.08,hi]]]
    if (!box) {
      const quarter = m.kind === 'wagon' || formal
      const split = formal ? 1.333 : 1.014, upper = formal ? 1.123 : 0.984
      panes.push([[b+gap,lo],[quarter ? split : r,lo],[quarter ? upper : end-0.097,hi],[b+gap+0.018,hi]])
      if (quarter) panes.push([[split+0.055,lo],[r,lo],[end-0.097,hi],[upper+0.055,hi]])
    }
    if (m.d) frame(side,[[front,0],[rear,0],[end,h],[start,h]],panes)
    for (const pane of panes) glass(side,pane,'side')
    if (m.d || bright) {
      side.line([l,lo],[box ? b-gap : r,lo],0.017,bright ? chrome : rubber,0.015,bright ? METAL : TRIM)
      if (m.d && bright) side.line([start+0.08,hi],[end-0.097,hi],0.012,steel,0.013,METAL)
    }
    if (m.d && (m.square || m.kind === 'trail'))
      side.line([start+0.032,lo],[start+0.104,hi],0.021,m.square ? chrome : rubber,0.018)
  }
  return b
}

/** Легковые кузова. Размер стоек и задняя форточка зависят от формы крыши. */
export function windows(m: Builder, cab: Cabin) {
  if (m.s.interior) return fittedWindows(m,cab,m.s.interior)
  const [front,start,end,rear] = m.s.cabin
  const h = cab.height, top = m.s.roofWidth/2
  const w = cabinWidth(m), suv = m.kind === 'suv', hatch = m.kind === 'hatch'
  const classic = m.kind === 'classic', sport = m.kind === 'sedan'
  const b = classic ? 0.185 : sport ? 0.259 : suv ? 0.161 : 0.21
  const chromeTrim = classic || sport || m.kind === 'taxi'
  for (const sign of sides) {
    const p = sign < 0 ? cab.front : cab.rear
    const l = w - (sign === 1 && !suv ? 0.119 : 0.074)
    const u = top - (sign === 1 && !suv ? 0.094 : 0.055)
    const v = suv && sign === 1 ? 0.071 : 0.009
    const glassAt = glass(p,[[-l,v],[l,v],[u,h-0.021],[-u,h-0.021]],sign < 0 ? 'wind' : 'rear')
    if (sign === 1) {
      if (suv || hatch) {
        p.line(glassAt(0.54,0.053),glassAt(0.412,0.27),0.02,black,0.024)
        p.line(glassAt(0.206,0.31),glassAt(0.59,0.233),0.019,black,0.025)
      } else if (!classic) {
        p.rect(0,v+0.038,0.272,0.033,0x191a20,0.02)
        p.rect(0,v+0.042,0.215,0.017,0xEB3739,0.022)
      }
    }
    if (m.d || classic) {
      for (const s of sides) {
        p.line([l*s,v],[u*s,h-0.021],classic ? 0.014 : 0.009,
          classic ? chrome : paint.glint,0.012,classic ? METAL : BODY)
      }
    }

    const wall = cab.side(sign)
    const foot = front+(classic ? 0.096 : 0.145)
    const head = start+0.084
    const last = rear-(hatch ? 0.321 : sport ? 0.291 : classic ? 0.153 : 0.158)
    const tip = end-0.108
    const lo = 0.021, hi = h-0.033
    const rise = sport ? 0.034 : hatch ? 0.048 : 0.012
    const split = suv ? 1.072 : last
    const splitTop = suv ? 1.023 : tip
    wall.poly([[foot,lo],[last,lo+rise],[tip,hi],[head,hi]],black,0.002)
    glass(wall,[[foot,lo],[b-0.041,lo+rise*0.43],[b-0.018,hi],[head,hi]],'side',0.004)
    glass(wall,[[b+0.024,lo+rise*0.43],[split,lo+rise],[splitTop,hi],[b+0.051,hi]],'side',0.004)
    if (suv) glass(wall,[[split+0.069,lo+rise],[last,lo+rise],[tip,hi],[splitTop+0.069,hi]],'side',0.004)
    if (classic || hatch || sport || m.kind === 'taxi') {
      const x = split-(classic ? 0.22 : 0.146)
      wall.line([x,lo+rise],[splitTop-0.087,hi],classic ? 0.018 : 0.024,classic ? chrome : black,0.017)
      if (classic) wall.line([head+0.036,lo],[head+0.052,hi],0.019,chrome,0.018,METAL)
    }
    if (sport) {
      wall.poly([[last-0.171,lo+rise],[last+0.027,lo+rise-0.002],[last-0.107,lo+0.143]],paint.base,0.019,BODY)
      wall.line([last-0.163,lo+rise],[last-0.115,lo+0.152],0.015,chrome,0.021,METAL)
    }
    const trimEnd = sport ? last-0.159 : last
    wall.line([foot,lo],[trimEnd,lo+rise],0.018,chromeTrim ? chrome : rubber,0.023,chromeTrim ? METAL : TRIM)
    if (m.d || classic) {
      wall.line([foot,lo],[head,hi],0.012,chromeTrim ? chrome : paint.edge,0.021,METAL)
      wall.line([head,hi],[tip,hi],0.013,chromeTrim ? steel : black,0.021,METAL)
      wall.line([tip,hi],sport ? [last-0.115,lo+0.152] : [last,lo+rise],0.015,chromeTrim ? steel : black,0.021,METAL)
      if (classic || hatch) {
        for (let i = 0; i < 5; i++) {
          const k = 0.141+i*0.034, z = lerp(rear,end,k/h)
          wall.line([z-0.112,k],[z-0.031,k],0.018,black,0.017)
        }
      }
    }
  }
  return b
}
