import { Builder, Panel, type UV, sides, black, rubber, steel, chrome, paint, blue, amber, BODY, TRIM, GLASS, METAL, LENS } from './mesh.ts'
import { lettering, checkers } from './lettering.ts'

function doors(m: Builder, b: number) {
  const { kind, d } = m
  const [front, back] = m.s.axles
  const r = m.s.wheel, y = m.s.deck[1]
  const classic = m.square, suv = m.offroad, taxi = kind === 'taxi'
  const single = kind === 'compact' || kind === 'trail' || kind === 'delivery'
  const bright = classic || taxi || kind === 'sedan' || kind === 'executive'
  const first = Math.max(m.s.cabin[0]+0.066,front+r+(kind === 'trail' ? 0.181 : 0.096))
  const end = back - r*0.408
  const rocker = m.low+0.055
  const seam = paint.lower
  const start = front+r+(suv ? 0.165 : 0.084)
  const stop = kind === 'delivery' ? b+0.04 : back-r-(suv ? 0.165 : 0.084)
  const center = (start+stop)/2
  for (const sign of sides) {
    const p = m.side(sign)
    const yTrim = classic ? 0.714 : suv ? 0.633 : kind === 'hatch' ? 0.48 : 0.452
    const width = classic ? 0.024 : suv ? 0.208 : kind === 'hatch' || kind === 'compact' ? 0.101 : 0.054
    const a = classic ? m.f+0.13 : start, c = classic ? m.b-0.134 : stop
    const side = bright ? chrome : 0x515860
    p.rect((a+c)/2,yTrim,c-a,width,classic ? chrome : rubber,0.006,classic ? METAL : TRIM)
    const handles = single ? [b-0.143] : [b-0.143,end-0.125]
    if (m.light) {
      p.rect(center,rocker,stop-start,0.082,paint.lower,0.004,BODY)
      p.line([b,y-0.072],[b-0.018,rocker+0.057],0.014,seam,0.003)
      for (const z of handles) p.rect(z,y-(suv ? 0.148 : 0.12),0.17,0.044,bright ? chrome : black,0.009)
      continue
    }
    if (!classic) p.rect(center,yTrim+width*0.276,stop-start,0.011,side,0.008,METAL)
    p.rect(center,rocker,stop-start,0.09,classic ? paint.shade : paint.lower,0.004,BODY)
    p.rect(center,rocker-0.026,stop-start,0.022,classic ? chrome : black,0.007)
    if (kind === 'suv') {
      m.block(sign*(m.w+0.032),m.low+0.002,center,0.137,0.078,stop-start+0.12,rubber,TRIM,0.008,steel)
      if (d) {
        for (let i = 0; i < 3; i++)
          m.block(sign*(m.w+0.023+i*0.028),m.low+0.043,center,0.011,0.009,stop-start,black)
      }
    }
    const bottom = rocker+0.057
    // У короткого капота петли двери начинаются над передним колесом.
    const hinge = single ? m.s.cabin[0]+0.116 : first
    const leading: UV[] = [[hinge,y-0.072]]
    if (single) {
      const arc = r+(suv ? 0.165 : 0.084)
      leading.push([hinge,r+arc],[Math.max(hinge,front+arc*0.78),r+arc*0.8],[first,r+0.145])
    }
    leading.push([first-0.01,bottom+0.045],[first+0.035,bottom])
    const paths: UV[][] = [
      leading,
      [[b+0.008,y-0.072],[b-0.018,bottom]],
    ]
    if (!single) paths.push([[end,y-0.072],[end-0.006,r*2+0.067],[stop+0.048,r+0.178],[stop-0.039,bottom]])
    for (const path of paths) {
      for (let j = 1; j < path.length; j++) p.line(path[j-1],path[j],d ? 0.009 : 0.014,seam,0.003)
    }
    const last = single ? b : stop
    p.rect((first+last)/2,bottom,last-first-0.07,0.009,seam,0.003)
    for (const z of handles) {
      const v = y-(suv ? 0.148 : 0.12)
      p.rect(z,v,0.175,0.059,black,0.009,TRIM,d ? 0.017 : 0)
      p.rect(z,v+0.008,0.141,0.025,bright ? chrome : steel,0.012,METAL,d ? 0.007 : 0)
      if (d) {
        p.rect(z,v-0.003,0.124,0.008,0x414951,0.014)
        p.disc(z+0.063,v,0.01,0.01,8,black,0.015)
      }
    }
    if (d) {
      // Разрывы защитной полосы по краям дверей.
      for (const z of single ? [first,b-0.012] : [first,b-0.012,stop-0.006])
        p.rect(z,yTrim,0.01,width+0.003,black,0.014)
      if (sign > 0 && kind !== 'delivery') {
        p.rect(back+0.118,y-0.13,0.157,0.1,paint.lower,0.003,BODY,0.013)
        p.rect(back+0.118,y-0.13,0.142,0.085,paint.base,0.004,BODY,0.011)
      }
    }
    const z = single ? hinge-0.104 : front+0.274
    p.rect(z,y-0.167,0.094,0.041,black,0.009)
    p.rect(z,y-0.164,0.08,0.028,amber,0.012,LENS)
    if (taxi) {
      p.rect(center,0.634,stop-start,0.166,0xf6b538,0.015)
      checkers(p,center,0.634,0.077,22,2,0.017)
      if (d) lettering(p,'09',1.397,0.784,0.079,black,0.022,-sign)
    }
    if (kind === 'police') {
      p.rect(center,0.617,stop-start,0.213,blue,0.017,BODY)
      p.rect(center,0.497,stop-start,0.017,blue,0.017,BODY)
      lettering(p,'МИЛИЦИЯ',center,0.627,0.123,0xf4f7f5,0.022,-sign)
      p.rect(back+0.564,0.616,0.389,0.216,blue,0.008,BODY)
      lettering(p,'02',back+0.564,0.622,0.099,0xffffff,0.013,-sign)
    }
  }
}

function sunroof(m: Builder) {
  const p = m.top(), z = 0.184
  if (m.light) {
    p.rect(0,z,0.89,0.58,0x223342,0.008,GLASS)
    return
  }
  p.rect(0,z,0.904,0.598,paint.glint,0.004,METAL,0.054)
  p.rect(0,z,0.886,0.582,black,0.006,TRIM,0.05)
  p.rect(0,z,0.836,0.532,0x223342,0.008,GLASS,0.037)
  p.poly([[-0.382,z-0.263],[0.381,z-0.263],[0.417,z-0.227],[0.417,z-0.039],[-0.415,z+0.135],[-0.415,z-0.227]],
    [0x476375,0x466379,0x405e71,0x2a4256,0x263e53,0x456277],0.009,GLASS)
  p.poly([[-0.335,z-0.264],[-0.194,z-0.264],[0.125,z+0.263],[-0.022,z+0.263]],
    [0x5c778c,0x698699,0x2d475b,0x293f53],0.011,GLASS)
  p.rect(0,z-0.273,0.742,0.011,chrome,0.012,METAL)
  if (m.d) {
    p.line([-0.161,z-0.248],[0.145,z+0.247],0.008,0x6a8292,0.012,GLASS)
    p.rect(0,z+0.248,0.722,0.008,0x435064,0.012,GLASS)
  }
}

/** Низкая трубчатая корзина. Перекладины и два борта читаются и в трафике. */
function basket(m: Builder) {
  const y = m.s.roof, z = 0.6
  for (const s of sides) {
    const a = z+s*0.729, x = s*0.558
    m.block(x,y+0.127,z,0.039,0.036,1.58,steel,METAL,0.004,chrome)
    m.block(0,y+0.113,a,1.126,0.039,0.044,steel,METAL,0.004,chrome)
    for (const i of sides) m.block(x,y+0.057,z+i*0.729,0.052,0.116,0.069,rubber,TRIM,0.008)
    if (!m.d) continue
    m.block(x,y+0.068,z,0.032,0.024,1.52,chrome,METAL)
    for (const i of sides) m.block(x,y+0.095,z+i*0.296,0.017,0.058,0.025,steel,METAL)
    for (let j = -2; j <= 2; j++)
      m.block(0,y+0.066,z+s*(0.374+j*0.149),1.121,0.022,0.028,steel,METAL,0.003,chrome)
  }
}

/** Кабина окрашивается вместе с шасси, рифлёная будка остаётся светлой. */
function cargoBox(m: Builder) {
  const start = m.s.cabin[3]+0.091, length = m.b-start, z = (start+m.b)/2
  const base = m.s.deck[1], h = m.s.roof-base, y = base+h/2
  const panel = 0xe2e1d8, rim = 0x89949a, rail = 0xc3cacc
  m.block(0,y,z,m.s.body,h,length,panel,BODY,0,0xf1f0e9)
  m.block(0,base-0.038,z,m.s.body+0.014,0.104,length+0.012,rim,METAL)
  const rear = m.end(1)
  rear.rect(0,y,0.023,h,black,0.004)
  rear.rect(0,m.s.roof-0.038,m.s.body,0.076,rim,0.007,METAL)
  for (const s of sides) {
    const p = m.side(s)
    p.rect(z,m.s.roof-0.036,length,0.072,rim,0.003,METAL)
    for (const i of sides) p.rect(z+i*(length/2-0.034),y,0.068,h,rim,0.005,METAL)
    rear.rect(s*(m.w-0.043),y,0.086,h,rim,0.006,METAL)
    const x = s*0.302
    rear.rect(x,y,0.037,h-0.1,steel,0.008,METAL)
    rear.rect(x+s*0.071,y-0.235,0.221,0.068,black,0.013)
    if (!m.d) continue
    for (let i = 1; i < 9; i++) {
      p.rect(z,base+i*0.15,length-0.145,0.019,rail,0.005,METAL)
      p.rect(z,base+i*0.15+0.015,length-0.145,0.01,0xf8f8ef,0.006,BODY)
    }
    for (const v of [y-0.498,y,y+0.498]) {
      rear.rect(s*(m.w-0.126),v,0.224,0.079,steel,0.01,METAL,0.01)
      rear.rect(s*(m.w-0.117),v+0.008,0.171,0.031,chrome,0.012,METAL)
      rear.rect(x,v,0.081,0.053,rubber,0.012)
    }
    rear.rect(x-0.009,y,0.012,h-0.123,chrome,0.011,METAL)
    rear.rect(x+s*0.071,y-0.223,0.188,0.023,chrome,0.015,METAL)
    p.rect(z,base-0.028,length-0.052,0.018,chrome,0.011,METAL)
    p.rect(m.b-0.171,base-0.061,0.145,0.035,amber,0.012)
    rear.rect(s*(m.w-0.146),m.s.roof-0.04,0.11,0.039,0xc52724,0.012,LENS)
  }
}

function lightbar(m: Builder) {
  const y = m.s.roof, z = 0.183
  for (const s of sides) m.block(s*0.398,y+0.034,z,0.135,0.069,0.213,black)
  m.block(0,y+0.076,z,1.116,0.055,0.238,black,TRIM,0.012,steel)
  m.block(0,y+0.137,z,0.316,0.098,0.211,0xe3e6e5,METAL,0.016,0xeaf0f2)
  for (const s of sides) {
    const color = s < 0 ? 0x145aff : 0xf32127
    const high = s < 0 ? 0x729dff : 0xff8074
    m.block(s*0.345,y+0.142,z,0.381,0.116,0.228,color,LENS,0.024,color)
    m.top().rect(s*0.345,z-0.058,0.303,0.023,high,0.202,LENS)
    if (m.d) {
      for (let i = -1; i <= 1; i++) {
        m.top().disc(s*0.345+i*0.103,z+0.016,0.038,0.042,10,high,0.204,LENS)
        m.top().disc(s*0.345+i*0.103,z+0.015,0.027,0.027,10,color,0.205,LENS)
      }
      const p = new Panel(m,[0,0,s],(u,v,d) => [u,y+v,z+s*(0.107+d)])
      for (let j = -4; j <= 4; j++) p.rect(j*0.026,0.134,0.016,0.047,black,0.004)
    }
  }
  lettering(m.top(),'027',0,0.649,0.267,blue,0.008,1,-1,0.67)
}

function taxiSign(m: Builder) {
  const y = m.s.roof
  m.block(0,y+0.025,0.201,0.719,0.052,0.314,black,TRIM,0.015)
  m.block(0,y+0.128,0.201,0.673,0.175,0.289,0xff9f14,LENS,0.043,0xffc33e)
  checkers(m.top(),0,0.201,0.079,7,2,0.219)
  for (const s of sides) {
    const p = new Panel(m,[0,0,s],(x,v,d) => [x,y+v,0.201+s*(0.1445-(v-0.0405)*0.043/0.175+d)])
    checkers(p,0,0.127,0.059,9,2,0.003)
  }
}

function rack(m: Builder) {
  const y = m.s.roof, z = 0.616
  for (const sign of sides) {
    const x = sign*0.599
    for (const a of [-0.241,0.638,1.498]) m.block(x,y+0.033,a,0.082,0.065,0.161,black,TRIM,0.016)
    m.block(x,y+0.079,z,0.073,0.064,1.941,rubber,TRIM,0.013,steel)
    m.block(0,y+0.099,z+sign*0.557,1.23,0.041,0.1,black,TRIM,0.009,0x4c5864)
    for (const i of [1,2]) {
      const x = sign*0.189*i
      m.block(x,y+0.008,z,0.052,0.022,1.802,paint.shade,BODY,0.009,paint.edge)
    }
  }
}

export function passengerTrim(m: Builder, pillar: number) {
  doors(m,pillar)
  if (m.kind === 'sedan' || m.kind === 'executive') sunroof(m)
  if (m.kind === 'wagon') basket(m)
  if (m.kind === 'delivery') cargoBox(m)
  if (m.kind === 'trail') {
    for (const x of [-0.371,0,0.371]) m.top().rect(x,0.455,0.052,1.466,paint.shade,0.004,BODY)
  }
  if (m.kind === 'police') lightbar(m)
  if (m.kind === 'taxi') taxiSign(m)
  if (m.kind === 'suv') rack(m)
  if (m.kind === 'hatch') {
    m.block(0,m.s.roof-0.005,1.282,1.244,0.063,0.123,rubber,TRIM,0.014,0x383e47)
    m.top().rect(0,1.32,0.363,0.026,0xc52224,0.029,LENS)
  }
}
