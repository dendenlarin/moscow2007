import { Model, TAU, type Point } from './geometry.ts'

const gold = 0xe9b238, lightGold = 0xffda73, ochre = 0xc98b2a
const white = 0xffebcc, red = 0xc95a3c, rust = 0x9a3e2e, scarlet = 0xc32d32
const green = 0x19805c, roof = 0x257354, patina = 0x388b73, shadow = 0x3e302e

function cross(m: Model, y: number, h: number, w: number) {
  m.cyl(0,y,0,w,h,gold,6,w*.72)
  m.box(0,y+h*.63,0,h*.53,w*1.5,w*1.6,lightGold)
  m.box(0,y+h*.85,0,h*.22,w*1.4,w*1.6,gold)
  m.beam([-h*.14,y+h*.34,0],[h*.14,y+h*.25,0],w*1.4,gold)
}

type Pattern = 'ribs' | 'spiral' | 'bands' | 'scales' | 'lattice' | 'tiles' | 'plain'

/** Профиль луковицы. Орнамент привязан к поворачивающимся меридианам. */
function onion(m: Model, y: number, r: number, h: number, kind: Pattern, c1: number, c2: number) {
  const shape = [.67,.815,.946,1,.993,.93,.82,.652,.47,.29,.15,.082]
  const n = kind === 'plain' ? 12 : kind === 'bands' ? 44 : kind === 'lattice' ? 20 : 32
  const twist = {ribs:.24,spiral:1.55,bands:0,scales:1.2,lattice:.95,tiles:-1.12,plain:0}[kind]
  let prev: Point[] = []
  for (let j=0; j<shape.length; j++) {
    const t = j/(shape.length-1)
    const ring: Point[] = []
    for (let i=0; i<n; i++) {
      const a = i*TAU/n + twist*t
      let k = shape[j], v = t
      const relief = Math.sin(Math.PI*t)
      if (kind === 'ribs' || kind === 'spiral') k *= 1 + (i%2 ? .05 : -.05)*relief
      if (kind === 'scales' || kind === 'tiles') {
        k *= 1 + ((i+j)%2 ? .066 : -.041)*relief
        v += (i%2 ? .022 : -.022)*relief
      }
      if (kind === 'bands') v += (i%2 ? .014 : -.014)*relief
      ring.push([r*k*Math.sin(a),y+h*v,r*k*Math.cos(a)])
    }
    if (j) {
      for (let i=0; i<n; i++) {
        const k = (i+1)%n
        const a = prev[i], b = prev[k], c = ring[k], d = ring[i]
        if (kind === 'lattice') {
          const e: Point = [(a[0]+c[0])*.514,(a[1]+c[1])*.5,(a[2]+c[2])*.514]
          const center = (i+j)%2 ? c1 : c2
          const edge = (i+j)%2 ? c2 : c1
          m.face(center,a,b,e)
          m.face(edge,b,c,e)
          m.face(center,c,d,e)
          m.face(edge,d,a,e)
        } else {
          const band = kind === 'bands' ? j : kind === 'tiles' ? Math.floor((i+j)/2) : Math.floor(i/2)
          const col = band%2 ? c2 : c1
          if ((i+j)%2 && kind === 'scales') m.face(col,b,c,d,a)
          else m.face(col,a,b,c,d)
        }
      }
    }
    prev = ring
  }
  m.cyl(0,y+h-.02,0,.084*r,.076*h,gold,8,.048*r)
  m.oval(0,y+h+.073*h,0,r*.083,r*.102,r*.083,lightGold,6)
}

// Полукруглый кокошник с контрастным обрамлением.
function shell(m: Model, x: number, y: number, r: number, z = .05) {
  m.arc(x,y,z,r,0,roof,7)
  m.arc(x,y,z+.04,r*.89,0,white,7)
  m.arc(x,y,z+.08,r*.78,0,red,7)
  m.arc(x,y,z+.12,r*.43,0,rust,5)
}

function tallChapel(m: Model, y: number, pattern: Pattern, a: number, b: number, front: number) {
  const t = y-12.4
  m.cyl(0,0,0,5.08,t+4,rust,8)
  m.cyl(0,t-.65,0,5.41,.4,white,8)
  m.cyl(0,t-.25,0,5.53,.36,roof,8)
  m.cyl(0,t+.11,0,4.91,8.52,red,8)
  m.cyl(0,t+7.86,0,5.04,.49,white,8)
  m.cyl(0,t+8.35,0,5.31,.27,green,8)
  m.cyl(0,t+8.62,0,5.31,1.67,roof,8,3.54)
  m.cyl(0,5.08,0,5.28,.38,white,8)
  m.cyl(0,10.43,0,5.35,.49,white,8)
  m.cyl(0,10.92,0,5.75,1.31,roof,8,4.83)
  m.around(8,4.705,(f,i) => {
    if (Math.cos(i*TAU/8-front) > -.2) {
      f.archPanel(0,.66,.025,2.52,4.22,red)
      f.archPanel(0,1.41,.054,.78,2.5,shadow)
      f.archPanel(0,5.72,.026,2.72,4.36,white)
      f.archPanel(0,5.69,.06,2.27,4.19,red)
      f.archPanel(0,6.42,.09,.59,2.27,shadow)
      f.panel(0,12.42,.035,3.34,t-13.53,red)
      f.archPanel(0,12.74,.061,.55,t-14.1,white)
      f.panel(-1.61,12.21,.074,.19,t-12.87,white)
      f.panel(1.61,12.21,.074,.19,t-12.87,white)
    }
    f.panel(0,t+.21,.02,3.41,7.53,red)
    f.box(-1.77,t+.14,.02,.22,7.72,.22,white)
    f.archPanel(0,t+.64,.055,1.15,4.56,white)
    f.archPanel(0,t+.84,.078,.63,4.04,rust)
    f.archPanel(0,t+.94,.107,.28,3.72,shadow)
    for (const s of [-1,1]) {
      f.beam([s*1.73,t+.23,.12],[0,t+7.77,.12],.16,white,.18)
    }
    shell(f,0,t+8.43,1.93,-.03)
    f.arc(0,t+8.99,.13,.34,0,white,6,0,TAU)
    f.arc(0,t+8.99,.16,.2,0,green,6,0,TAU)
  })
  m.cyl(0,t+9.32,0,3.55,3.08,red,8)
  m.around(8,3.29,(f,i) => {
    f.archPanel(0,t+9.71,.02,.55,2.01,white)
    f.archPanel(0,t+9.82,.05,.28,1.77,i%2 ? rust : shadow)
    f.panel(-1.16,t+9.48,.03,.13,2.4,white)
    for (let j=-1; j<=1; j++) f.arc(j*.73,y-.75,.08,.23,0,white,5)
  })
  m.cyl(0,y-.49,0,3.68,.22,white,8)
  m.cyl(0,y-.27,0,3.72,.32,ochre,8)
  onion(m,y,4.75,9.81,pattern,a,b)
  cross(m,y+10.55,3.89,.082)
}

function smallChapel(m: Model, pattern: Pattern, a: number, b: number) {
  m.box(0,0,0,6.12,14.48,6.12,red)
  m.box(0,13.43,0,6.68,.49,6.68,white)
  m.box(0,13.92,0,6.81,.42,6.81,roof)
  m.cyl(0,14.21,0,3.54,4.61,green,8,2.37)
  for (let i=0; i<3; i++) {
    m.around(8,3.21-i*.4,f => shell(f,0,14.31+1.4*i,1.47-.16*i),i%2*Math.PI/8)
  }
  m.cyl(0,18,0,2.33,2.94,red,12)
  m.cyl(0,18.19,0,2.5,.29,white,12)
  m.around(12,2.26,(f,i) => {
    f.panel(0,18.55,.02,.35,1.86,white)
    f.panel(0,18.6,.04,.16,1.76,i%3 ? rust : shadow)
  })
  m.cyl(0,20.56,0,2.48,.26,white,12)
  m.cyl(0,20.82,0,2.53,.27,gold,12)
  onion(m,21,3.26,7.19,pattern,a,b)
  cross(m,28.71,3.61,.071)
}

function tent(m: Model) {
  m.cyl(0,0,0,8.24,21.5,red,8)
  m.cyl(0,20.67,0,8.63,.43,white,8)
  m.cyl(0,21.1,0,8.73,1.33,roof,8,7.15)
  m.cyl(0,22.43,0,7.12,7.01,red,8)
  m.cyl(0,29.03,0,7.41,.51,white,8)
  m.cyl(0,29.54,0,7.62,.35,green,8)
  m.cyl(0,29.89,0,7.51,5.45,red,8,5.29)
  m.cyl(0,34.8,0,5.47,5.46,red,8)
  m.around(8,6.62,f => {
    f.archPanel(0,23.09,.03,1.75,4.74,white)
    f.archPanel(0,23.33,.06,1.36,4.21,rust)
    f.archPanel(0,23.46,.09,.66,3.72,shadow)
    f.box(-2.39,22.47,0,.56,6.61,.57,rust)
    for (let j=0; j<5; j++) f.box(-2.39,22.82+j*1.19,.07,.63,.54,.56,white)
  })
  for (let j=0; j<3; j++) {
    m.around(8,6.98-j*.81,f => shell(f,0,29.78+j*1.81,2.69-.27*j),j%2*Math.PI/8)
  }
  m.around(8,5.09,f => {
    f.archPanel(0,35.65,.03,2.26,3.61,white)
    f.archPanel(0,35.97,.07,1.64,3.12,rust)
    f.archPanel(0,36.16,.11,.63,2.47,shadow)
    f.box(-1.83,35.27,0,.42,4.78,.44,white)
    for (let j=-2; j<=2; j++) f.panel(j*.72,39.12,.04,.27,.54,rust)
    shell(f,0,40.31,1.96,-.13)
  })
  m.cyl(0,39.83,0,5.78,.33,white,8)
  m.cyl(0,40.16,0,5.85,.29,roof,8)
  m.cyl(0,40.45,0,5.6,13.67,0xc45c35,8,1.04)
  m.around(8,0,f => {
    f.beam([0,40.55,5.57],[0,54.1,1.04],.17,lightGold)
    for (let j=0; j<7; j++) {
      const y = 41.53+j*1.75
      f.cyl(0,y,5.62-(y-40.45)*.334,.22,.33,gold,4,.13)
    }
  },Math.PI/8)
  m.around(8,0,f => {
    for (let j=0; j<6; j++) {
      const y = 42.38+j*1.79
      const p = (x: number, dy: number): Point => [x,y+dy,5.2-(y+dy-40.45)*.308]
      f.face(j%2 ? white : gold,p(0,-.52),p(.35,0),p(0,.52),p(-.35,0))
    }
  })
  m.lathe(0,0,[[53.74,1.21],[54.1,1.74],[54.37,1.71],[54.46,1.33],[55.7,1.37],[56.04,1.87]],
    12,(_,j) => [green,white,rust,red,gold][j])
  onion(m,56,2.34,4.79,'plain',gold,lightGold)
  cross(m,61.12,3.88,.113)
}

function gallery(m: Model, length: number, width: number, inner = false) {
  m.box(0,0,0,length,9.57,width,red)
  for (const [y,h,c] of [[.27,.53,white],[4.67,.37,white],[5.16,.23,green],[8.95,.49,white]]) {
    m.box(0,y,0,length+.37,h,width+.37,c)
  }
  m.taper(0,9.57,0,length+.74,2.67,width+.74,length-3.1,.42,roof)
  m.walls(length,width,(f,w,i) => {
    if (inner && i !== 0) return
    const n = Math.round(w/3.2)
    for (let j=0; j<n; j++) {
      const x = w*((j+.5)/n-.5)
      if (inner && Math.abs(x) < 3.6) continue
      f.archPanel(x,.81,.032,1.42,3.12,rust)
      f.archPanel(x,1.55,.065,.66,1.78,shadow)
      f.archPanel(x,5.61,.035,2.52,3.15,white)
      f.archPanel(x,5.57,.065,2.08,2.96,shadow)
      f.panel(x,5.46,.105,2.14,.53,red)
      f.box(x+w/(2*n),5.24,.08,.32,3.75,.39,white)
    }
  })
}

function stair(m: Model) {
  for (let j=0; j<15; j++) m.box(0,0,5.75-.61*j,4.21,.325*(j+1),.612,j%2 ? 0xb69b7f : 0xccb59a)
  for (const s of [-1,1]) {
    m.box(s*2.35,0,1.41,.58,4.68,9.49,red)
    m.beam([s*2.35,6.21,-3.18],[s*2.35,1.67,6.16],.48,white,.76)
    for (let j=0; j<4; j++) {
      const f = m.at(s*2.43,0,5.5-j*2.72)
      f.box(0,0,0,.78,5.42+j*1.36,.91,red)
      for (const y of [1.01,1.48,4.3]) f.box(0,y+j*1.36,0,.98,.21,1.1,white)
      f.panel(0,2.09+j*1.36,.48,.44,1.43,white)
    }
    m.arc(s*1.13,3.89,5.99,1.22,.97,white,8)
  }
  m.box(0,5.05,5.32,6.14,.33,2.22,white)
  for (const s of [-1,1]) m.beam([s*2.61,5.36,5.43],[s*2.61,9.38,-2.61],.59,roof,.39)
  for (const s of [-1,1]) {
    const p: Point = [0,6.8,5.69], q: Point = [0,10.81,-2.41]
    const a: Point = [s*2.93,5.35,5.69], b: Point = [s*2.93,9.36,-2.41]
    if (s>0) m.face(patina,p,a,b,q)
    else m.face(roof,a,p,q,b)
  }
  for (const z of [-2.76,5.32]) {
    const y = z>0 ? 5.38 : 9.39
    m.taper(0,y,z,6.22,4.72,4.07,.23,.23,roof)
    m.oval(0,y+4.8,z,.25,.33,.25,gold)
  }
}

function belfry(m: Model) {
  m.box(0,0,0,8.12,11.43,8.15,red)
  m.box(0,1.03,0,8.41,.47,8.41,white)
  m.box(0,10.43,0,8.48,.61,8.48,white)
  m.taper(0,11.43,0,8.74,1.72,8.74,6.63,6.63,roof)
  m.walls(8.15,8.15,f => {
    for (let i=-1;i<=1;i++) {
      f.archPanel(i*2.54,2.47,.05,1.83,6.26,white)
      f.archPanel(i*2.54,2.61,.09,1.52,5.81,rust)
      f.archPanel(i*2.54,3.23,.12,.66,4.04,shadow)
    }
  })
  m.cyl(0,12.53,0,3.86,1.12,red,8)
  m.around(8,3.36,f => {
    f.box(-1.38,13.58,0,.66,3.91,.73,white)
    f.arc(0,16.18,.27,1.43,1.08,white,8)
    f.cyl(0,14.58,-.25,.58,1.01,ochre,8,.24)
    f.cyl(0,15.51,-.25,.07,1.93,shadow,6)
    f.beam([-1.53,17.4,.08],[0,31.04,-3.13],.13,gold)
  })
  m.cyl(0,17.16,0,4.02,.52,red,8)
  m.cyl(0,17.68,0,4.06,13.43,0x276348,8,.42)
  m.around(8,0,f => {
    for (let j=0; j<3; j++) {
      const y = 18.49+j*2.75, z = 3.83-(y-17.68)*.25
      f.archPanel(0,y,z,.94,1.41,white)
      f.archPanel(0,y+.09,z+.03,.61,1.13,shadow)
    }
  })
  onion(m,31.05,.62,1.52,'plain',gold,lightGold)
  cross(m,32.62,2.33,.069)
}

export function stBasil() {
  const m = new Model()
  m.box(0,0,0,25.9,8.97,24.6,rust)
  m.taper(0,8.97,0,26.8,5.42,25.43,14.19,14.21,patina)
  for (const s of [-1,1]) {
    gallery(m.at(0,0,s*12.01,s>0 ? 0 : Math.PI),27.9,5.22,true)
    gallery(m.at(s*12.81,0,.35,s*Math.PI/2),26.21,5.14,true)
    stair(m.at(-14.35,0,s*17.53,s>0 ? 0 : Math.PI))
  }
  tent(m)
  tallChapel(m.at(-14.77,0,.37),31.56,'scales',scarlet,0x167559,-Math.PI/2)
  tallChapel(m.at(.44,0,-13.37),29.58,'ribs',0x3279b0,0xfff1d8,Math.PI)
  tallChapel(m.at(.22,0,14.24),29.58,'bands',scarlet,0xffead8,0)
  tallChapel(m.at(14.46,0,.14),29.58,'spiral',0x358559,0xf5cd72,Math.PI/2)
  smallChapel(m.at(-8.38,0,-7.29),'lattice',green,0xf5c147)
  smallChapel(m.at(-8.31,0,7.55),'lattice',0x706327,0xffbf35)
  smallChapel(m.at(8.64,0,7.61),'spiral',0x407141,0xe7d881)
  smallChapel(m.at(8.7,0,-7.32),'tiles',0x427b99,0xb64244)
  const side = m.at(3.29,0,-18.18)
  gallery(side,8.85,6.22)
  side.cyl(0,10.11,0,2.39,3.1,red,8)
  side.cyl(0,12.84,0,2.47,.37,white,8)
  onion(side,13.18,2.81,5.29,'ribs',0x813b30,green)
  cross(side,18.85,2.44,.061)
  gallery(m.at(16.99,0,10.16,.25),8.83,5.16)
  belfry(m.at(22.54,0,15.54,-.22))
  return m.finish('Храм Василия Блаженного')
}

const marble = 0xf3efe5, trim = 0xfffcf0, ledge = 0xd8d1c2, granite = 0x937e70
const bronze = 0x645040, copper = 0x71503c, lead = 0x483e38, glass = 0x41494b

// Шлемовидная глава. Каждая пара граней образует отдельную выколотку.
function helmet(m: Model, y: number, r: number, height: number, ribs: number) {
  const shape = [[0,.89],[.09,.953],[.21,1],[.37,.96],[.51,.83],[.67,.59],[.83,.3],[.952,.115],[1,.064]]
  let last: Point[] = []
  shape.forEach(([t,k],j) => {
    const ring: Point[] = []
    for (let i=0; i<ribs*2; i++) {
      const a = i*Math.PI/ribs
      const d = k*r*(i%2 ? 1 : .982)
      ring.push([d*Math.sin(a),y+t*height,d*Math.cos(a)])
    }
    if (j) m.join(last,ring,(i) => i%2 ? 0xf2bc4c : 0xd99b34)
    last = ring
  })
  m.cyl(0,y+height-.16,0,r*.073,.43,gold,10)
  m.oval(0,y+height+.18,0,r*.079,r*.09,r*.079,lightGold)
}

function bellTower(m: Model) {
  m.lathe(0,0,[[35,5.25],[39.21,5.25],[39.53,5.57],[40.17,5.57],[40.18,4.91],
    [52.08,4.91],[52.21,5.31],[52.76,5.54],[53.12,5.77],[53.92,5.77],[54.22,5.36]],
    8,(_,j) => [marble,ledge,trim,ledge,marble,ledge,marble,trim,ledge,bronze][j],Math.PI/8)
  m.around(8,4.565,(f,i) => {
    f.archPanel(0,40.44,.03,2.77,10.43,ledge)
    f.archPanel(0,40.37,.06,2.34,10.24,i%2 ? bronze : shadow)
    f.box(-1.59,40.13,.02,.36,10.81,.38,trim)
    f.box(0,40.29,.1,2.68,.73,.46,marble)
    f.box(0,41.02,.16,2.67,.2,.39,bronze)
    if (!(i%2)) {
      f.cyl(0,46.18,.06,.94,1.86,0x927549,8,.35)
      f.cyl(0,47.96,.07,.1,2.66,bronze,6)
    }
  })
  helmet(m,54.2,5.23,9.34,16)
  cross(m,63.73,4.62,.137)
}

function barrel(m: Model, x: number, r: number, y: number) {
  const n = 16
  function p(i: number,z: number): Point {
    const a = i*Math.PI/n
    return [x+r*Math.cos(a),y+r*Math.sin(a),z]
  }
  for (let i=0; i<n; i++) {
    m.face(i%3 ? copper : 0x815d45,p(i,36.69),p(i,23.24),p(i+1,23.24),p(i+1,36.69))
  }
  for (const z of [36.72,35.81,30.4,25.15]) m.arc(x,y,z,r+.09,r-.16,lead,16)
  m.arc(x,y,36.76,r+.29,0,marble,18)
  m.arc(x,y,36.85,r+.42,r+.04,ledge,18)
  m.arc(x,y,36.94,r+.02,r-.24,trim,18)
  m.arc(x,y,37.01,r*.63,r*.56,ledge,16)
  m.arc(x,y+r*.29,37.03,r*.213,0,bronze,12,0,TAU)
  m.arc(x,y+r*.29,37.05,r*.245,r*.207,ochre,12,0,TAU)
}

function relief(f: Model, w: number, h: number, count: number) {
  f.box(0,0,.03,w,h,.32,ledge)
  f.panel(0,.27,.25,w-.56,h-.54,lead)
  for (let i=0; i<count; i++) {
    const x = w*((i+.84)/(count+.68)-.5)
    const v = h*(.63+.12*Math.cos(x*1.35))
    f.arc(x,v,.36,.33,0,0x987555,7,0,TAU)
    f.face(0x876b52,[x-.56,.44,.33],[x+.48,.44,.33],[x+.21,v-.27,.47],[x-.23,v-.24,.47])
  }
}

function saviourFacade(m: Model, i: number) {
  m.box(0,0,30.49,34.2,35.74,11.69,marble)
  m.box(0,0,30.48,34.64,1.34,12.05,granite)
  const f = m.at(0,0,36.34)
  for (let j=0; j<7; j++) f.box(0,0,4.62-j*.67,21+j*.04,.217*(j+1),.68,ledge)
  for (const side of [-1,1]) {
    const g = m.at(side*17.11,0,32.2,side*Math.PI/2)
    g.archPanel(0,16.28,.026,3.54,14.74,ledge)
    g.archPanel(0,16.63,.06,2.27,13.72,glass)
    relief(g.at(0,8.35,0),5.24,4.84,4)
    const corner = m.at(side*23.22,0,28.27)
    corner.archPanel(0,14.96,.04,5.19,16.51,ledge)
    corner.archPanel(0,15.46,.08,3.46,15.17,glass)
    corner.panel(0,16,.12,.19,14.72,trim)
    corner.panel(0,24.3,.14,3.31,.25,trim)
    relief(corner.at(0,7.77,0),7.51,4.53,5)
    corner.box(0,33.11,.22,12.64,.52,.69,ledge)
    corner.box(0,34.07,.26,12.64,.71,.83,trim)
    corner.box(side*4.53,1.21,.06,1.87,31.89,.64,marble)
    corner.box(side*4.53,12.2,.23,2.22,1.5,.85,trim)
    for (const x of [6.61,16.31]) {
      f.box(x*side,1.51,.3,1.43,33.77,1.02,trim)
      f.box(x*side,2.21,.47,1.89,2.11,1.08,ledge)
      f.box(x*side,13.18,.44,2.23,1.5,1.14,ledge)
      f.box(x*side,31.41,.4,2.16,1.53,1.12,ledge)
    }
    relief(f.at(side*11.54,8.02,0),7.38,4.58,5)
    f.archPanel(side*11.54,1.41,.07,4.36,6.12,ledge)
    f.archPanel(side*11.54,1.42,.09,3.19,5.51,bronze)
  }
  f.archPanel(0,1.51,.11,11.46,12.6,ledge)
  f.archPanel(0,1.51,.15,9.93,11.84,trim)
  f.archPanel(0,1.51,.19,8.02,10.47,lead)
  f.arc(0,8.23,.22,3.84,3.36,0x917047,14)
  for (const s of [-1,1]) {
    f.box(4.79*s,1.43,.34,.69,6.87,.9,trim)
    for (let j=0;j<3;j++) f.panel(1.92*s,1.88+j*2.1,.23,3.42,1.83,bronze)
  }
  for (const x of [-11.56,-3.48,0,3.48,11.56]) {
    const width = x===0 ? 3.01 : 2.76
    f.archPanel(x,16.09,.06,width+.47,15.09,ledge)
    f.archPanel(x,16.54,.1,width-.36,14.01,glass)
    f.panel(x,16.56,.15,.12,13.82,trim)
    for (let j=1; j<=3; j++) f.panel(x,16.45+j*3.4,.15,width-.38,.13,trim)
    f.arc(x,29.28,.18,width/2+.24,width/2-.08,bronze,9)
    f.box(x,16.13,.28,width+.59,.35,.64,ledge)
  }
  for (const [y,h,d,c] of [[13.91,.56,1,ledge],[14.47,.67,1.36,trim],[32.94,.39,1.03,ledge],
    [33.33,1.18,1.31,marble],[34.51,.72,1.61,trim],[35.23,.54,1.29,ledge]]) {
    f.box(0,y,.19,34.94,h,d,c)
  }
  for (let j=-12; j<=12; j++) f.panel(j*1.31,33.51,.87,.61,.71,ledge)
  barrel(m,0,7,35.72)
  for (const s of [-1,1]) barrel(m,s*12.01,4.82,35.72)
  if (i===0 || i===2) f.box(0,1.45,.62,9.41,.29,1.77,trim)
}

export function christSaviour() {
  const m = new Model()
  m.box(0,0,0,56.48,35.16,56.48,marble,copper)
  m.box(0,0,0,56.88,1.32,56.88,granite)
  m.box(0,34.71,0,56.94,.76,56.94,ledge,copper)
  m.around(4,0,saviourFacade)
  m.box(0,35.48,0,47.61,5.57,47.61,marble)
  m.box(0,40.46,0,48.48,.89,48.48,ledge,lead)
  m.taper(0,41.35,0,48.51,2.71,48.51,42.26,42.26,copper)
  m.box(0,44.06,0,42.27,1.07,42.27,trim,lead)
  m.walls(47.61,47.61,f => {
    f.panel(0,38.17,.03,47.61,.71,ledge)
    f.panel(0,39.12,.03,47.61,.53,bronze)
  })
  for (const x of [-23.38,23.38]) for (const z of [-23.38,23.38]) bellTower(m.at(x,0,z))
  m.lathe(0,0,[[44.75,17.41],[45.66,17.41],[46.09,16.39],[47.91,16.39],[48.28,15.78],
    [64.08,15.78],[64.59,16.54],[65.4,16.54],[66.12,16.81],[67.19,16.81],
    [68.02,17.19],[68.92,17.19],[69.56,16.62],[70.22,16.62],[70.31,14.18]],
    40,(_,j) => [ledge,trim,marble,ledge,marble,ledge,trim,ledge,marble,trim,ledge,marble,trim,bronze][j],Math.PI/40)
  m.around(20,15.85,f => {
    f.archPanel(0,48.61,.02,3.82,14.77,ledge,10)
    f.archPanel(0,49.12,.05,2.48,13.71,glass,10)
    f.arc(0,61.29,.09,1.99,1.66,bronze,12)
    f.panel(0,49.18,.11,.14,13.47,trim)
    for (let j=1; j<=3; j++) f.panel(0,49.17+3.26*j,.12,2.43,.16,ledge)
    f.cyl(-2.41,48.22,-.13,.36,13.04,trim,8)
    f.box(-2.41,60.9,-.08,.94,.66,.85,ledge)
    f.box(0,48.47,.15,3.96,.37,.63,trim)
    f.arc(0,69.28,.88,1.62,0,trim,8)
    f.arc(0,69.21,.92,1.25,0,bronze,8)
    f.arc(0,69.29,.95,.78,0,ochre,8)
  })
  helmet(m,70.18,16.32,23.58,36)
  cross(m,94.13,8.87,.29)
  return m.finish('Храм Христа Спасителя')
}
