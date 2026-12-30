import { Builder, Panel, type P, type UV, sides, black, rubber, steel, chrome, ice, red, amber, blue, paint, bevel, rectangle, BODY, TRIM, LENS, METAL } from './mesh.ts'
import { bumperY, bumperDepth } from './body.ts'
import { lettering } from './lettering.ts'

/** Смещение лицевой поверхности фонарей от вертикального среза кузова. */
export const lampDepth = 0.034

function plate(p: Panel, sign: number, x: number, y: number, depth: number) {
  const {kind,d} = p.m
  if(kind==='bike')return
  const service = kind === 'police'
  const color = service ? 0xf3f6fa : 0x171f27
  const registrations = {sedan:'М709КН', classic:'А210КС', hatch:'Н909НА', taxi:'Т311АТ',
    police:'А027М', suv:'К744ЕТ', van:'Т475СК', bus:'А144ХС',
    wagon:'С482ОН', compact:'Е138АК', delivery:'Т628МК', executive:'В506НЕ', trail:'К359АВ'}
  p.rect(x,y,0.552,0.139,black,depth-0.007,TRIM,d ? 0.014 : 0)
  p.rect(x,y,0.52,0.113,service ? blue : p.m.tall ? 0xf8c745 : 0xf1f0e5,depth-0.004)
  p.rect(x+sign*0.148,y,0.008,0.111,color,depth-0.002)
  if (d) {
    lettering(p,registrations[kind],x-sign*0.055,y+0.002,0.068,color,depth,sign,1,0.616)
    lettering(p,'97',x+sign*0.204,y+0.017,0.041,color,depth,sign)
    for (const i of sides) p.disc(x+i*0.241,y,0.006,0.006,6,steel,depth,METAL)
    p.rect(x+sign*0.208,y-0.022,0.066,0.009,0xffffff,depth)
    p.rect(x+sign*0.208,y-0.031,0.066,0.009,blue,depth)
    p.rect(x+sign*0.208,y-0.04,0.066,0.009,red,depth)
  } else if (p.m.light) {
    p.rect(x-sign*0.049,y,0.294,0.042,steel,depth)
  } else {
    for (let i = 0; i < 6; i++)
      p.rect(x+sign*(i*0.059-0.201),y,0.028,i > 0 && i < 4 ? 0.066 : 0.046,color,depth)
    p.rect(x+sign*0.201,y+0.006,0.056,0.036,color,depth)
  }
}

/** Вынесенная рамка с фаской, видимая сверху и с торцов. */
function bezel(p: Panel, x: number, y: number, w: number, h: number, color: number, cap: number) {
  if (p.m.light) {
    p.rect(x,y,w,h,cap,0.022,LENS)
    return
  }
  const d = p.m.d
  const outline = (width: number, height: number) => d
    ? bevel(x,y,width,height,Math.min(0.026,height*0.17)) : rectangle(x,y,width,height)
  const a = outline(w,h), b = outline(w-0.022,h-0.021)
  const end = p.out[2]
  for (let i = 0; i < a.length; i++) {
    const j = (i+1)%a.length
    const normal: P = [a[i][0]+a[j][0]-2*x,a[i][1]+a[j][1]-2*y,end*0.08]
    p.m.face([p.at(...a[i],0),p.at(...a[j],0),p.at(...b[j],0.022),p.at(...b[i],0.022)],color,normal,TRIM)
  }
  p.poly(b,cap,0.022,LENS)
}

function circular(p: Panel, x: number, y: number, radius: number, warm: boolean) {
  if (p.m.light) {
    p.disc(x,y,radius,radius,8,steel,0.026,METAL)
    p.disc(x,y,radius*0.823,radius*0.823,8,warm ? 0xffeac3 : ice,lampDepth,LENS)
    return
  }
  const n = p.m.d ? 24 : 10
  const r = radius
  p.disc(x,y,r,r,n,chrome,0.026,METAL)
  if (p.m.d) {
    p.disc(x,y,r*0.91,r*0.91,n,0x1e2a38,0.028)
    p.disc(x,y,r*0.808,r*0.808,n,warm ? 0xb8aa83 : 0x68849a,0.03,LENS)
    p.disc(x,y,r*0.704,r*0.704,n,warm ? 0xffe6aa : ice,0.032,LENS)
    p.disc(x,y,r*0.557,r*0.557,n,warm ? 0xd8cda9 : 0x86a1b7,0.033,LENS)
    p.disc(x,y-r*0.081,r*0.422,r*0.422,n,warm ? 0xfff1cc : 0xb5d5e7,lampDepth,LENS)
    p.disc(x-r*0.125,y+r*0.172,r*0.245,r*0.167,12,0xfffcf4,0.036,LENS)
    for (let i = -2; i <= 2; i++) p.rect(x+r*i*0.188,y-r*0.38,0.004,r*0.362,ice,0.037,LENS)
  } else {
    p.disc(x,y,r*0.85,r*0.85,n,0x516178,0.029,LENS)
    p.disc(x,y,r*0.657,r*0.657,n,warm ? 0xffeac3 : ice,lampDepth,LENS)
  }
}

function grille(m: Builder, p: Panel, y: number) {
  const sport = m.kind === 'sedan', suv = m.kind === 'suv', retro = m.kind === 'classic'
  const taxi = m.kind === 'taxi', van = m.kind === 'van'
  if (sport) {
    for (const s of sides) {
      const frame = (w: number, h: number) => {
        const a = 0.15-w/2, b = 0.15+w/2
        return [[a+0.017,y-h/2],[b-0.058,y-h/2],[b-0.021,y-h/2+0.025],
          [b,y+h/2-0.02],[b-0.017,y+h/2],[a+0.008,y+h/2],[a,y+h/2-0.018],[a+0.005,y-h/2+0.016]]
          .map(([u,v]): UV => [u*s,v])
      }
      p.poly(frame(0.28,0.195),black,0.015)
      p.poly(frame(0.268,0.182),chrome,0.019,METAL)
      p.poly(frame(0.239,0.153),0x080d12,0.022)
      for (let i = 0; i < 7; i++) {
        const x = 0.065+i*0.0265
        p.line([s*(x-0.009),y-0.065+i*0.003],[s*x,y+0.073],0.009,0x48515a,0.025,METAL)
        if (m.d) p.line([s*x,y-0.065+i*0.003],[s*(x+0.009),y+0.073],0.003,steel,0.027,METAL)
      }
    }
  } else if (m.kind === 'bus') {
    p.rect(0,y+0.088,1.215,0.048,black,0.009)
    p.rect(0,y+0.115,1.227,0.012,chrome,0.012,METAL)
    if (m.d) for (let i = 0; i < 4; i++) p.rect(0,y+0.192+i*0.038,1.198,0.015,0x394142,0.008)
  } else {
    const w = suv ? 0.899 : taxi ? 0.719 : retro ? 0.604 : van ? 0.814 : 0.6
    const h = suv ? 0.313 : van ? 0.309 : taxi ? 0.252 : retro ? 0.21 : 0.135
    const c = y-(suv || van ? 0.037 : taxi ? 0.016 : 0)
    const metal = retro || suv || taxi
    p.rect(0,c,w,h,metal ? chrome : rubber,0.013,metal ? METAL : TRIM,0.031)
    p.rect(0,c,w-0.038,h-0.034,black,0.015,TRIM,0.016)
    if (suv || taxi || van) {
      const count = suv ? 8 : 14
      for (let i = 1; i < count; i++) {
        const x = (w-0.043)*(i/count-0.5)
        p.rect(x,c,suv ? 0.039 : 0.014,h-0.023,van ? steel : chrome,0.017,METAL)
        if (m.d) p.rect(x-0.008,c,0.007,h-0.028,steel,0.019,METAL)
      }
      if (van) p.rect(0,c,w-0.041,0.028,chrome,0.021,METAL)
    } else {
      const count = retro ? 6 : 3
      for (let i = 1; i < count; i++) p.rect(0,c+(h-0.029)*(i/count-0.5),w-0.025,0.012,retro ? chrome : steel,0.017,METAL)
    }
  }
}

function front(m: Builder) {
  const p = m.end(-1), [x,y] = m.s.front, { kind, d } = m
  const sport = kind === 'sedan', classic = kind === 'classic', bus = kind === 'bus'
  const suv = kind === 'suv', van = kind === 'van'
  const width = sport ? 0.492 : classic ? 0.421 : suv ? 0.342 : bus ? 0.521 : van ? 0.483 : 0.424
  const h = sport ? 0.195 : classic ? 0.21 : suv ? 0.24 : bus || van ? 0.271 : 0.175
  const bumper = bumperY(m)
  grille(m,p,y)
  for (const s of sides) {
    const a = x*s
    bezel(p,a,y,width,h,classic ? chrome : rubber,black)
    if (sport || classic) {
      const gap = classic ? 0.093 : 0.091
      for (const side of sides)
        circular(p,a+s*(side*gap-(sport ? 0.031 : 0)),y,classic ? 0.085 : 0.078,classic)
      if (sport) {
        p.rect(s*0.745,y,0.071,h-0.041,0xe77b1a,lampDepth,LENS,0.009)
        p.rect(s*0.745,y+0.029,0.059,0.042,0xffcc79,0.036,LENS)
        p.rect(a,y+0.082,width-0.072,0.009,0x798c9b,0.037,METAL)
      } else {
        p.rect(s*0.569,0.537,0.173,0.033,amber,0.023,LENS)
      }
    } else {
      const l = width-0.128, v = h-0.052
      const center = a-s*0.041
      p.rect(center,y,l,v,0x7d919e,0.024,LENS,0.009)
      p.rect(center,y+0.006,l-0.018,v*0.713,ice,lampDepth,LENS)
      p.rect(a+s*(width/2-0.062),y,0.081,v,amber,lampDepth,LENS)
      if (d) {
        p.rect(center,y-v*0.322,l-0.016,0.013,chrome,0.036,METAL)
        for (let i = -5; i <= 5; i++)
          p.rect(center+i*l*0.084,y,0.006,v*0.871,0xb4ccd6,0.037,LENS)
        p.rect(center+s*l*0.181,y+0.008,0.012,v,steel,0.038,METAL)
        p.rect(a+s*(width/2-0.062),y+0.021,0.063,v*0.22,0xffde9c,0.036,LENS)
      }
    }
    // Короткое продолжение оптики на скошенной плоскости крыла.
    const u = s*(x+width/2-0.047), edge = s*(m.w-0.026)
    m.face([[u,y+0.067,m.f-0.027],[edge,y+0.037,m.f+0.101],
      [edge,y-0.041,m.f+0.101],[u,y-0.062,m.f-0.027]],classic ? steel : amber,[s,0,-1],LENS)
    if (!classic) {
      const z = bumperDepth(m)-0.005, v = bumper-0.097
      const a = s*m.w*0.68
      p.rect(a,v,0.236,0.084,black,z-0.004,TRIM,0.014)
      p.rect(a,v+0.002,0.18,0.054,bus || van ? 0xffda86 : 0xd3e5e9,z-0.002,LENS)
      if (d) p.rect(a,v+0.012,0.157,0.014,ice,z,LENS)
    }
  }
  if (!classic) {
    const z = bumperDepth(m)-0.004
    p.rect(0,bumper-0.109,m.w*0.846,0.082,black,z-0.006,TRIM,0.015)
    if (d) for (let i = 0; i < 3; i++)
      p.rect(0,bumper-0.134+i*0.025,m.w*0.79,0.008,0x485359,z-0.004)
  }
  plate(p,-1,0,classic ? 0.354 : bumper,bumperDepth(m))
}

function rear(m: Builder) {
  const p = m.end(1), [x,y] = m.s.rear, { kind,d } = m
  const sport = kind === 'sedan', classic = kind === 'classic', suv = kind === 'suv'
  const tall = m.tall || suv, bus = kind === 'bus'
  const width = tall ? (bus ? 0.203 : 0.169) : classic ? 0.306 : 0.44
  const h = tall ? bus ? 0.46 : 0.344 : classic ? 0.166 : 0.18
  for (const s of sides) {
    const a = x*s
    bezel(p,a,y,width,h,classic ? chrome : black,0x861622)
    const w = width-0.041, v = h-0.038
    if (tall) {
      for (const i of [-1,0,1]) {
        p.rect(a,y+v*i/3,w,v*0.301,i === 1 ? amber : red,lampDepth,LENS,d ? 0.009 : 0)
        if (d) p.rect(a,y+v*i/3+v*0.068,w*0.854,0.015,i === 1 ? 0xffdf8f : 0xff7871,0.036,LENS)
      }
      p.rect(a,y-v/3,w*0.796,v*0.133,ice,0.037,LENS)
    } else {
      p.rect(a,y-v*0.189,w,v*0.527,red,lampDepth,LENS)
      p.rect(a+s*w*0.176,y+v*0.276,w*0.626,v*0.343,sport ? 0xd6382b : amber,lampDepth,LENS)
      p.rect(a-s*w*0.325,y+v*0.276,w*0.303,v*0.343,0xe9e5d7,lampDepth,LENS)
      p.rect(a,y-v*0.148,w*0.954,0.018,0xff6968,0.036,LENS)
      if (d) {
        for (let i = 1; i < 10; i++) p.rect(a+w*(i/10-0.5),y-v*0.184,0.004,v*0.432,0xcf222b,0.037,LENS)
        p.rect(a+s*w*0.176,y+v*0.353,w*0.565,0.011,sport ? 0xff8b61 : 0xffdb73,0.038,LENS)
        p.rect(a-s*w*0.305,y-v*0.179,0.007,v*0.543,0x8a1120,0.038,LENS)
      }
      m.face([[s*(x+width/2-0.021),y+0.077,m.b+0.023],[s*(m.w+0.002),y+0.055,m.b-0.176],
        [s*(m.w+0.002),y-0.058,m.b-0.176],[s*(x+width/2-0.021),y-0.077,m.b+0.023]],0xbc1d25,[s,0,1],LENS)
      p.rect(s*(x-width/2-0.018),y+0.016,0.009,h+0.081,paint.lower,0.008)
    }
    const a2 = s*m.w*0.64
    p.rect(a2,bumperY(m)-0.018,0.165,0.036,0xbe1b28,bumperDepth(m)-0.004,LENS)
  }
  if (!tall) {
    p.rect(0,y-0.031,0.652,0.185,paint.lower,0.006,TRIM,0.031)
    p.rect(0,y+0.082,0.636,0.026,classic || sport ? chrome : rubber,0.018,METAL)
    p.rect(0,y-0.145,0.773,0.012,black,0.011)
  }
  const py = suv ? 0.788 : bus ? 0.773 : m.tall ? 0.883 : y-0.031
  plate(p,1,suv ? -0.472 : m.kind === 'van' ? -0.389 : 0,py,0.029)
  if (!m.tall) {
    const count = sport ? 2 : 1
    for (let n = 0; n < count; n++) {
      const x = -m.w*0.629+n*0.078, height = m.low+0.04
      p.disc(x,height,0.038,0.034,d ? 18 : 8,steel,0.071,METAL)
      p.disc(x,height,0.029,0.026,d ? 14 : 6,black,0.073)
      if (d) m.block(x,height,m.b-0.058,0.067,0.059,0.253,steel,METAL)
    }
  }
}

function fleetFront(m: Builder) {
  const p = m.end(-1), [x,y] = m.s.front, {kind,d} = m
  const small = kind === 'compact', trail = kind === 'trail', formal = kind === 'executive'
  const bright = formal || m.square
  const width = small ? 0.486 : trail ? 0.824 : m.square ? 0.624 : 0.775
  const height = small ? 0.106 : formal ? 0.254 : m.square ? 0.177 : 0.222
  const center = y-(small ? 0.047 : formal ? 0.003 : 0.012)
  p.rect(0,center,width,height,bright ? chrome : rubber,0.012,bright ? METAL : TRIM,d ? 0.021 : 0)
  p.rect(0,center,width-0.041,height-0.03,black,0.015)
  const bars = !d ? 1 : formal ? 13 : trail ? 5 : small ? 2 : 4
  for (let i = 1; i <= bars; i++) {
    const t = i/(bars+1)-0.5
    if (formal && d) p.rect(t*width,center,0.015,height-0.037,chrome,0.019,METAL)
    else p.rect(0,center+t*(height-0.023),width-0.048,0.015,bright ? chrome : steel,0.019,METAL)
  }
  for (const s of sides) {
    const a = x*s
    if (small || trail) {
      if (trail) bezel(p,a,y,0.276,0.254,rubber,black)
      circular(p,a,y,trail ? 0.113 : 0.104,true)
      if (trail) p.rect(a,y+0.151,0.188,0.041,amber,lampDepth,LENS)
      else p.rect(a+s*0.136,y-0.023,0.046,0.085,amber,lampDepth,LENS,d ? 0.013 : 0)
    } else {
      const w = m.square ? 0.374 : 0.414, h = m.square ? 0.164 : 0.181
      bezel(p,a,y,w,h,bright ? chrome : rubber,black)
      const u = a-s*0.032
      p.rect(u,y,w-0.106,h-0.05,ice,lampDepth,LENS,d ? 0.009 : 0)
      p.rect(a+s*(w/2-0.052),y,0.057,h-0.05,amber,lampDepth,LENS)
      if (d) {
        p.rect(u,y-h*0.247,w-0.122,0.017,0x93aebd,0.036,LENS)
        for (let j = -4; j <= 4; j++) p.rect(u+j*0.029,y,0.005,h-0.057,0xb5cdd7,0.037,LENS)
        if (formal) p.rect(a-s*0.083,y,0.016,h-0.032,chrome,0.038,METAL)
      }
    }
    if (d && (formal || kind === 'delivery')) {
      p.rect(s*m.w*0.634,bumperY(m),0.212,0.084,black,0.076,TRIM,0.012)
      p.rect(s*m.w*0.634,bumperY(m),0.175,0.047,formal ? ice : 0xffdb8a,0.078,LENS)
    }
  }
  plate(p,-1,0,bumperY(m),bumperDepth(m))
}

function fleetRear(m: Builder) {
  const p = m.end(1), [x,y] = m.s.rear, {kind,d} = m
  const formal = kind === 'executive', small = kind === 'compact', truck = kind === 'delivery'
  const w = formal ? 0.456 : truck ? 0.259 : small ? 0.151 : 0.164
  const h = formal || truck ? 0.171 : m.offroad ? 0.339 : 0.257
  for (const s of sides) {
    const a = x*s
    bezel(p,a,y,w,h,black,0x701929)
    if (small) p.disc(a,y,0.056,0.056,d ? 16 : 8,red,lampDepth,LENS)
    else p.rect(a,y,w-0.034,h*0.417,red,lampDepth,LENS)
    p.rect(a,y+h*0.307,w-0.034,h*0.169,amber,lampDepth,LENS)
    p.rect(a,y-h*0.307,w-0.034,h*0.16,ice,lampDepth,LENS)
    if (d) {
      p.rect(a,y+h*0.102,w-0.067,0.009,0xff9187,0.036,LENS)
      p.rect(s*m.w*0.671,bumperY(m),0.142,0.03,0xb62029,0.079,LENS)
      for (let i = -2; i <= 2; i++)
        p.rect(a+i*(w-0.049)/6,y,0.005,h*0.369,0xb71e29,0.037,LENS)
    }
  }
  const px = m.offroad ? -0.317 : 0, py = m.offroad ? 0.685 : formal ? 0.711 : y-0.008
  p.rect(px,py,0.565,0.157,paint.lower,0.008,BODY)
  if (formal) p.rect(0,y+0.034,0.783,0.081,0x8c1f2c,0.011,LENS)
  if (!m.offroad) p.rect(0,py+0.089,0.568,0.026,formal || m.square ? chrome : rubber,0.016,METAL)
  plate(p,1,px,py,0.029)
  if (d) {
    const a = -m.w*0.62, v = m.low+0.043
    m.block(a,v,m.b-0.043,0.072,0.058,0.226,steel,METAL)
    p.disc(a,v,0.043,0.038,12,steel,0.071,METAL)
    p.disc(a,v,0.034,0.029,12,black,0.073)
  }
}

export function optics(m: Builder) {
  // Короткие защитные вставки задают край габарита обоих бамперов.
  for (const sign of sides) {
    const p = m.end(sign)
    for (const s of sides) p.rect(s*m.w*0.433,bumperY(m),0.052,0.091,rubber,bumperDepth(m))
  }
  if (m.s.interior) {
    fleetFront(m)
    fleetRear(m)
  } else {
    front(m)
    rear(m)
  }
}
