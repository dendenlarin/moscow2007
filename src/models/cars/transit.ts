import { Builder, Panel, sides, black, rubber, steel, chrome, amber, paint, BODY, TRIM, GLASS, METAL, LENS } from './mesh.ts'
import { type cabin, glass } from './cabin.ts'
import { lettering } from './lettering.ts'

type Cabin = ReturnType<typeof cabin>
const cream = 0xe9e9dc
const yellow = 0xffc42c

/** Форточки с верхней фрамугой и сдвижной половиной. */
function windowPane(p: Panel, a: number, b: number, base: number, top: number, divided: boolean) {
  glass(p,[[a,base],[b,base],[b,top],[a,top]],'coach',0.007)
  const width = b-a, y = top - (top-base)*0.319
  if (divided) {
    p.rect((a+b)/2,y,width,0.029,black,0.021)
    p.rect((a+b)/2,(y+top)/2,0.025,top-y,black,0.022)
    if (p.m.d) p.rect((a+b)/2,y+0.013,width-0.034,0.006,steel,0.024,METAL)
  }
  if (p.m.d) {
    for (let i = 0; i < 2; i++) {
      const x = a+width*(i===0 ? 0.225 : 0.695)
      p.rect(x,base+0.085,width*0.234,0.117,0x1b2b35,0.018,GLASS,0.023)
    }
    p.rect((a+b)/2,base+0.038,width-0.062,0.018,0x718387,0.021,METAL)
  }
}

function roofHatch(m: Builder, z: number, width: number, length: number) {
  const y = m.s.roof
  m.block(0,y+0.022,z,width,0.061,length,0x494e51,TRIM,0.019,0x7d8788)
  m.block(0,y+0.062,z,width-0.064,0.05,length-0.065,0xb8b8a9,BODY,0.027,0xe4e3d8)
  const p = m.top()
  p.rect(0,z,width-0.264,length-0.251,0x85969a,0.089,GLASS,0.036)
  p.rect(0,z-0.043,width-0.283,length-0.351,0xa7babd,0.091,GLASS)
  if (m.d) {
    for (const s of sides) p.rect(0.226*s,z+length/2-0.074,0.127,0.047,steel,0.089,METAL)
  }
}

function van(m: Builder, c: Cabin) {
  const {front,rear,side} = c
  glass(front,[[-0.909,0.022],[0.909,0.022],[0.82,0.841],[-0.82,0.841]],'wind')
  front.rect(0.557,0.319,0.445,0.226,black,0.026)
  front.rect(0.557,0.319,0.411,0.192,yellow,0.028)
  lettering(front,'475',0.557,0.316,0.119,black,0.031,-1)
  front.rect(0,0.937,1.52,0.029,paint.edge,0.005,BODY)
  rear.rect(0,0.545,0.018,1.086,black,0.006)
  m.end(1).rect(0,0.957,0.016,0.664,black,0.006)
  m.end(1).rect(-0.109,1.157,0.17,0.044,black,0.011)
  rear.rect(0,0.902,0.355,0.048,0xc41c2b,0.007,LENS)
  for (const s of sides) {
    const p = side(s), lower = m.side(s)
    glass(p,[[-1.88,0.027],[-0.735,0.027],[-0.735,0.789],[-1.496,0.789]],'side')
    p.line([-1.448,0.033],[-1.376,0.778],0.029,black,0.02)
    const sections = [-0.636,0.414,1.471,2.486]
    for (let i = 1; i < sections.length; i++) windowPane(p,sections[i-1],sections[i]-0.052,0.074,0.805,i !== 2)
    p.rect(0.463,0.887,4.119,0.04,paint.edge,0.008,BODY)
    lower.rect(0.056,1.092,4.938,0.105,0x205477,0.009)
    lower.rect(0.056,1.016,4.938,0.027,cream,0.01)
    lower.rect(-0.696,0.804,0.016,0.829,paint.lower,0.013)
    lower.rect(-0.884,0.955,0.226,0.064,black,0.015)
    lower.rect(-0.884,0.961,0.161,0.021,chrome,0.017,METAL)
    lower.rect(-0.303,0.463,1.883,0.098,rubber,0.011)
    lower.rect(-1.455,0.968,0.123,0.055,amber,0.008,LENS)
    if (s > 0) {
      lower.rect(0.431,0.794,0.018,0.864,paint.lower,0.016)
      lower.rect(1.449,0.901,2.049,0.053,rubber,0.018)
      lower.rect(1.449,0.913,2.041,0.011,steel,0.021,METAL)
      lower.rect(-0.589,0.856,0.066,0.206,black,0.02)
      lower.rect(-0.589,0.856,0.024,0.156,chrome,0.023,METAL)
      m.block(m.w+0.069,0.277,-0.133,0.209,0.106,1.067,rubber,TRIM,0.019,steel)
      p.rect(-0.152,0.326,0.537,0.231,yellow,0.024)
      lettering(p,'475',-0.152,0.319,0.143,black,0.028,-s)
    }
    const x = s*0.443
    windowPane(rear,x-0.379,x+0.379,0.057,0.771,false)
    rear.rect(s*0.857,0.403,0.019,0.87,paint.lower,0.013)
    if (m.d) {
      for (const y of [0.19,0.692]) rear.rect(s*0.847,y,0.107,0.07,steel,0.021,METAL)
      for (let i = 0; i < 6; i++) lower.rect(1.841+i*0.087,0.761,0.039,0.212,paint.lower,0.012)
      p.rect(0.506,0.982,3.988,0.014,paint.shade,0.009)
    }
    m.top().rect(s*0.768,0.626,0.042,3.694,paint.lower,0.006)
    for (let j = 1; j <= 3; j++) {
      const a = s*j*0.201
      m.block(a,m.s.roof+0.009,1.289,0.066,0.027,2.085,paint.shade,BODY,0.009,paint.edge)
      if (m.d) m.block(a,m.s.roof+0.007,-0.936,0.066,0.022,0.496,paint.shade,BODY,0.007,paint.edge)
    }
  }
  roofHatch(m,-0.214,0.908,0.631)
}

function busDoor(m: Builder, top: Panel, a: number, b: number) {
  const lower = m.side(1)
  const z = (a+b)/2, w = b-a
  const sill = m.s.deck[1] - 0.053
  top.rect(z,0.708,w,1.416,black,0.02)
  lower.rect(z,(sill+0.362)/2,w,sill-0.362,black,0.02)
  m.face([lower.at(a,sill,0.02),lower.at(b,sill,0.02),top.at(b,0,0.02),top.at(a,0,0.02)],black,[1,0,0],TRIM)
  for (const s of sides) {
    const x = z+w*0.241*s, width = w*0.393
    top.rect(x,0.687,width,1.297,0x223946,0.024,GLASS)
    top.poly([[x-width/2,0.32],[x+width/2,0.533],[x+width/2,1.32],[x-width/2,1.32]],
      [0x29414d,0x293f4b,0x526e7b,0x5c7583],0.027,GLASS)
    top.rect(x+s*width*0.264,0.58,0.027,0.964,0xd29930,0.029)
    lower.rect(x,0.876,width,0.464,0x1a303d,0.024,GLASS)
    lower.rect(x,0.509,width,0.11,cream,0.026)
    if (m.d) {
      top.rect(x,0.78,width,0.026,black,0.03)
      top.rect(x-s*0.038,0.508,0.024,0.747,steel,0.032,METAL)
      lower.rect(x,0.876,width*0.479,0.074,0xa9381d,0.025)
    }
  }
  m.block(m.w-0.028,0.332,z,0.111,0.072,w,black,TRIM,0.009,steel)
  lower.rect(z,0.393,w-0.022,0.026,yellow,0.032)
}

function bus(m: Builder, c: Cabin) {
  const { front, rear } = c
  front.rect(0,0.813,2.286,1.575,black,0.006)
  glass(front,[[-1.12,0.057],[1.12,0.057],[1.086,1.235],[-1.086,1.235]],'wind',0.009)
  front.rect(0,0.649,0.027,1.208,black,0.029)
  front.rect(0,1.388,2.131,0.235,0x25231f,0.014)
  lettering(front,'144',0.763,1.385,0.193,0xffbc47,0.019,-1)
  if (m.d) lettering(front,'КИЕВСКИЙ',-0.221,1.389,0.151,0xffb534,0.019,-1,1,0.71)
  else front.rect(-0.221,1.387,1.024,0.042,0xe49e39,0.02)
  glass(rear,[[-1.106,0.362],[1.106,0.362],[1.051,1.338],[-1.051,1.338]],'coach')
  rear.rect(-0.804,1.123,0.449,0.251,black,0.023)
  lettering(rear,'144',-0.804,1.124,0.139,yellow,0.026)
  rear.rect(0,0.153,1.861,0.204,black,0.009)
  for (let i = 0; i < 4; i++) rear.rect(0,0.079+i*0.05,1.858,0.022,steel,0.012)
  for (const sign of sides) {
    const p = c.side(sign), side = m.side(sign)
    p.rect(0,0.743,11.021,1.356,black,0.003)
    const sections = sign < 0
      ? [-5.433,-4.12,-2.841,-1.47,-0.104,1.293,2.675,4.099,5.403]
      : [-5.413,-5.265,-3.837,-2.431,-1.038,0.374,2.081,3.753,5.145,5.416]
    for (let i = 1; i < sections.length; i++) {
      const start = sections[i-1], end = sections[i]
      if (sign > 0 && (i === 2 || i === 5 || i === 8)) busDoor(m,p,start,end)
      else if (end-start > 0.3) windowPane(p,start+0.019,end-0.02,0.087,1.388,i%3 !== 1)
    }
    side.rect(0,1.13,11.206,0.076,cream,0.006)
    side.rect(0.067,0.529,4.629,0.077,cream,0.007)
    for (const x of [-4.33,1.807,4.422]) {
      if (sign > 0 && x !== 1.807) continue
      side.rect(x,0.71,0.153,0.046,amber,0.009,LENS)
    }
    if (sign > 0) {
      p.rect(-3.166,0.308,0.694,0.333,black,0.028)
      lettering(p,'144',-3.166,0.312,0.187,yellow,0.032,-sign)
    } else {
      side.rect(4.521,0.767,1.376,0.512,0x1a2729,0.008)
      for (let i = 0; i < 8; i++) side.rect(4.521,0.537+i*0.066,1.39,0.033,paint.sky,0.012,BODY)
      p.rect(-4.928,0.652,0.042,1.147,black,0.023)
      p.rect(-4.804,0.879,1.211,0.039,black,0.025)
    }
    if (m.d) {
      for (const x of [-1.972,0.48,1.885,3.56,5.296]) {
        side.rect(x,0.766,0.014,0.644,paint.lower,0.012)
        side.rect(x-0.191,0.941,0.171,0.049,black,0.013)
        side.rect(x-0.191,0.946,0.149,0.016,steel,0.015,METAL)
      }
      lettering(side,'0927',-1.773,0.796,0.135,cream,0.027,-sign)
    }
    m.end(sign).rect(0,1.133,2.367,0.112,cream,0.007)
    m.top().rect(sign*0.999,0,0.041,10.795,0x999e96,0.005)
    for (let i = 0; i < 8; i++) m.top().rect(sign*0.591,-4.75+i*1.35,0.774,0.013,0xbabeb4,0.004)
  }
  for (const z of [-3.276,-0.212,2.291]) roofHatch(m,z,1.076,0.784)
  m.block(0,m.s.roof+0.06,4.344,1.642,0.162,1.533,0xadb4ac,BODY,0.069,0xd0d5c9)
  const p = m.top()
  for (const s of sides) {
    const x = 0.379*s
    p.disc(x,4.307,0.33,0.33,m.d ? 24 : 12,steel,0.144,METAL)
    p.disc(x,4.307,0.283,0.283,m.d ? 24 : 12,0x343e45,0.147)
    for (let j = -3; j <= 3; j++)
      p.rect(x,4.307+j*0.074,2*Math.sqrt(0.291**2-(j*0.074)**2),0.025,0x8e999b,0.15,METAL)
    if (m.d) p.disc(x,4.307,0.08,0.08,16,steel,0.153,METAL)
  }
}

export function transit(m: Builder, c: Cabin) {
  if (m.kind === 'van') van(m,c)
  else bus(m,c)
  for (const s of sides) {
    const p = s < 0 ? c.front : c.rear
    for (const i of [-1,0,1]) {
      const x = i*(m.s.roofWidth/2-0.125)
      p.rect(x,c.height-0.063,0.126,0.043,s < 0 ? amber : 0xea3732,0.024,LENS)
    }
  }
}
