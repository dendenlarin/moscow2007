import { Model, TAU, type Point } from './geometry.ts'

const plaster = 0xe7c991, ochre = 0xd7b47e, ivory = 0xf3ebd7, light = 0xfff8e6
const stone = 0xd4c7af, shade = 0xa5957d, granite = 0x91857a, recess = 0x736356
const glass = 0x384551, sky = 0x576574, oak = 0x53392d, panel = 0x77523c
const copper = 0x627d76, seam = 0x405955, patina = 0x789187, gold = 0xc49950
const bronze = 0x40554e, dark = 0x283a38, glint = 0x65776a
const sides = [-1, 1]

// Начало на продольной оси портика, +Z к Театральной площади.
// Контур -3334755. За сценой северную стену срезает Копьевский переулок.
const front = 50.35, back = -29.2, half = 22.5
const axes = [-20.77, -14.85, -8.99, -3.03, 2.76, 8.76, 14.62, 20.57]

// У восточного края лестницы грунт ниже опорной точки примерно на 2,4 м.
// Подошва уходит под склон, верх цоколя и карнизы остаются горизонтальными.
function walls(m: Model, l: number, r: number, z: number, rear: number, h: number, rearRight = rear) {
  const ring = (y: number): Point[] => [[l,y,z], [r,y,z], [r,y,rearRight], [l,y,rear]]
  const base = ring(-1.5)
  for (const p of base) p[1] -= Math.max(0, p[0]*.026 + p[2]*.035)
  m.join(base, ring(.38), granite)
  m.join(ring(.38), ring(.65), stone)
  m.join(ring(.65), ring(h), plaster)
}

// Два ската без нижней заглушки. Для заднего корпуса длина конька
// ограничена косой линией фасада, как и у стен под ним.
function gable(m: Model, w: number, y: number, rise: number, near: number, far: number,
  end: number, farRight = far) {
  const a: Point = [-w/2,y,near], b: Point = [w/2,y,near]
  const c: Point = [w/2,y,farRight], d: Point = [-w/2,y,far]
  const p: Point = [0,y+rise,near], q: Point = [0,y+rise,(far+farRight)/2]
  m.face(end, a,b,p)
  m.face(end, c,d,q)
  m.face(copper, b,c,q,p)
  m.face(patina, d,a,p,q)
}

// Импосты и отражения стёкол собраны в плоскости проёма.
function windowBay(m: Model, x: number, y: number, w: number, h: number, arch: boolean) {
  const spring = y+h-(arch ? w/2 : 0)
  m.panel(x,y-.13,.035,w+.44,spring-y+.27,ivory)
  m.panel(x,y,.06,w,spring-y,recess)
  m.panel(x,y+.12,.08,w-.24,spring-y-.12,glass)
  m.panel(x,spring-.86,.10,w-.24,.77,sky)
  m.panel(x,y+.12,.13,.09,spring-y-.12,stone)
  m.panel(x,spring-.94,.14,w-.18,.1,stone)
  if (arch) {
    m.arc(x,spring,.06,w/2+.22,0,ivory,8)
    m.arc(x,spring,.08,w/2,0,glass,8)
    m.panel(x,spring-.07,.15,w,.14,stone)
    m.panel(x,spring,.16,.09,w/2,stone)
    m.panel(x,y+h-.12,.17,.37,.48,light)
  } else {
    m.panel(x,y+h+.13,.09,w+.68,.21,light)
    m.panel(x,y+h+.02,.11,w+.49,.11,shade)
  }
  m.panel(x,y-.24,.15,w+.59,.19,ivory)
}

function wingFace(m: Model, width: number, bays: number, low = false) {
  const h = low ? 17 : 21.2
  for (const y of [5.55, 6.06, h-1.42, h-.62])
    m.box(0,y,.07,width,.22,.35,ivory)
  for (let i=0; i<bays; i++) {
    const x = width*((i+.5)/bays-.5)
    windowBay(m,x,low ? 2.8 : 1.25,1.83,low ? 2.3 : 3.83,!low)
    windowBay(m,x,7.27,2.1,low ? 3.65 : 4.65,true)
    windowBay(m,x,low ? 12.35 : 14.42,1.77,low ? 2.1 : 3.44,false)
    if (!low) {
      m.panel(x,12.85,.055,2.64,.92,ivory)
      m.panel(x,12.99,.08,2.35,.64,ochre)
      m.panel(x,18.75,.08,1.81,.57,shade)
      m.panel(x,18.84,.11,1.59,.39,glass)
    }
  }
  for (let i=0; i<=bays; i++) {
    const x = (width-.82)*(i/bays-.5)
    m.box(x,6.27,.09,.63,h-7.75,.29,ivory)
    m.box(x,h-1.95,.15,.93,.4,.37,light)
  }
}

// Раскрытые боковые галереи. Под крышей видны двери и ряды опор.
function gallery(m: Model, depth: number) {
  const halfSpan = 26.53
  for (let i=0; i<10; i++) {
    const x = (i-4.5)*5.65, z = depth-.65
    m.box(x,-2.5,z,.59,7.04,.89,ivory)
    m.box(x,4.54,z,.85,.36,1.17,stone)
    m.box(x,-2.54,z,.79,3.54,1.11,granite)
  }
  m.box(0,4.9,depth/2,2*halfSpan,.3,depth,stone)
  const a: Point = [-halfSpan,5.2,depth], b: Point = [halfSpan,5.2,depth]
  const c: Point = [halfSpan-3.55,6.2,0], d: Point = [3.55-halfSpan,6.2,0]
  m.face(copper,a,b,c,d)
  m.face(seam,b,[halfSpan,5.2,0],c)
  m.face(patina,[-halfSpan,5.2,0],a,d)
}

function dormer(m: Model, top: number, d: number) {
  m.box(0,top-3.2,-d/2,2.34,2.2,d,stone)
  gable(m,2.48,top-1,1,.08,-d,ivory)
  m.panel(0,top-1.75,.035,1.65,.72,glass)
  m.panel(0,top-1.73,.06,.12,.7,stone)
}

function wings(m: Model) {
  for (const s of sides) {
    const angle = s*Math.PI/2, edge = s<0 ? 33.95 : 33.04
    const width = edge-half, x = s*(half+width/2), z = (front+back)/2
    walls(m,x-width/2,x+width/2,front,back,21.2)
    wingFace(m.at(x,0,front),width,2)
    wingFace(m.at(s*edge,0,z,angle),front-back,14)
    gallery(m.at(s*edge,0,10.93,angle),s<0 ? 4.72 : 3.82)
    m.box(x,20.86,z,width+.22,.34,front-back+.32,ivory)
    const roof = m.at(s*half,0,z,angle), len = (front-back)/2
    const a: Point = [-len,21.2,width], b: Point = [len,21.2,width]
    const c: Point = [len-5.8,23.2,0], d: Point = [5.8-len,23.2,0]
    roof.face(copper,a,b,c,d)
    roof.face(seam,b,[len,21.2,0],c)
    roof.face(patina,[-len,21.2,0],a,d)
    for (const dz of [-31,-15,0,14,32])
      dormer(roof.at(dz,0,8),22.9,6.45)

    const inner = s<0 ? 18.26 : 17.82, outer = s<0 ? 32.7 : 31.84
    const rx = s*(inner+outer)/2, rw = outer-inner
    walls(m,rx-rw/2,rx+rw/2,back,-57.48,17)
    wingFace(m.at(s*outer,0,-43.34,angle),28.28,5,true)
    wingFace(m.at(rx,0,-57.48,Math.PI),rw,3,true)
    m.box(rx,16.66,-43.34,rw+.21,.34,28.46,ivory)
    const rearRoof = m.at(s*inner,0,-43.34,angle)
    rearRoof.face(copper,[-14.14,17,rw],[14.14,17,rw],[14.14,19,0],[-14.14,19,0])
    rearRoof.face(seam,[14.14,17,rw],[14.14,17,0],[14.14,19,0])
    rearRoof.face(seam,[-14.14,17,0],[-14.14,17,rw],[-14.14,19,0])
  }

  walls(m,-18.26,17.82,back,-59.13,21,-58.13)
  gable(m.at(-.22,0,0),36.08,21,5,back,-59.13,plaster,-58.13)
  const rear = m.at(-.22,0,-58.63,Math.PI-Math.atan(1/36.08))
  wingFace(rear,36.08,7)
  rear.box(0,20.65,.07,36.1,.35,.33,ivory)
  rear.arc(0,22.64,.08,1.22,0,ivory,16,0,TAU)
  rear.arc(0,22.64,.1,.94,0,glass,16,0,TAU)
  for (const s of sides) rear.beam([s*18,21,.11],[0,26,.11],.34,ivory,.27)
}

function upperRoof(m: Model) {
  gable(m,45,31,6.2,front,back,plaster)
  const rear = m.at(0,0,back,Math.PI)
  rear.box(0,29.03,.08,45,.29,.43,stone)
  rear.box(0,30.48,.13,45,.52,.56,ivory)
  for (let i=-4; i<=4; i++) {
    const y = 26.54-Math.abs(i)*.83
    windowBay(rear,i*4.86,y,1.94,28.52-y,true)
  }
  for (const s of sides) rear.beam([s*22.48,31,.1],[0,37.14,.1],.43,ivory,.43)
  for (const s of sides) {
    const side = m.at(s*half,0,10.575,s*Math.PI/2)
    for (let i=-6; i<=6; i++) windowBay(side,i*5.83,24.5,2.02,3.88,true)
    side.box(0,29.03,.08,79.55,.29,.43,stone)
    side.box(0,30.48,.13,79.55,.52,.56,ivory)
    for (const z of [-21.95,-7.75,2.8,17.45,29.91,42.15]) {
      dormer(m.at(s*17.53,0,z,s*Math.PI/2),33.5,6.58)
      if (z<12 || z>37) dormer(m.at(s*10.99,0,z,s*Math.PI/2),35.3,6.57)
    }
    for (const z of [-24.6,-15.6,.7,13.8,35,44.1]) {
      m.box(s*20.27,31.28,z,1.18,3.4,1.35,ochre)
      m.taper(s*20.27,34.68,z,1.51,.32,1.7,.98,1.19,seam)
    }
  }
  // Фонарь над сценой -3334829 даёт предельную отметку 40,7 м.
  const lantern = m.at(-.16,0,-9.6)
  lantern.box(0,35,0,9.24,3.7,22.46,seam)
  lantern.walls(9.24,22.46,(side,w) => {
    const n = Math.round(w/1.82)
    for (let j=0; j<n; j++) side.panel(w*((j+.5)/n-.5),37.31,.035,w/n-.21,1.07,sky)
  })
  gable(lantern,9.52,38.7,2,11.38,-11.38,copper)
  // Низкий медный купол зала. Нижняя кромка врезана в оба ската.
  const dome = m.at(0,0,22.5)
  dome.lathe(0,0,[[34,10.1],[35.27,10.1],[35.5,10.36],[35.67,10.35],
    [36.83,8.48],[37.91,5.94],[38.58,3.26],[38.81,1.32],[38.88,0]],
    32,(i,j) => j===1 || j===2 ? seam : i%2 ? patina : copper,0,false)
  dome.lathe(0,0,[[38.76,1.42],[39.05,1.42],[39.13,1.59],[39.54,.56],[39.75,0]],16,seam)
}

function column(m: Model) {
  m.box(0,0,0,2.78,.2,2.78,stone)
  m.lathe(0,0,[[.2,1.22],[.36,1.29],[.55,1.13],[.67,1.19],[.81,1.06],
    [3.42,1.07],[13.74,.89],[13.86,1],[14.04,.91],[14.38,1.06],[14.8,1.28]],
    16,(i,j) => j===4 || j===5 ? (i%2 ? ivory : 0xeee5d4) : j%2 ? stone : light,Math.PI/16,false)
  // Два ряда аканта и парные завитки под абакой.
  m.around(10,0,f => {
    f.face(ivory,[0,14.01,.92],[.32,14.51,1.05],[0,14.83,1.36],[-.32,14.51,1.05])
    f.face(stone,[0,14.83,1.36],[.32,14.51,1.05],[0,15.2,1.14],[-.32,14.51,1.05])
    f.face(light,[-.31,14.66,1.15],[.06,15.12,1.23],[-.35,15.42,1.36],[-.63,15.12,1.06])
  })
  m.cyl(0,14.8,0,1.19,.67,stone,12,1.34)
  m.around(4,0,f => {
    for (const s of sides) {
      f.arc(s*1.04,15.16,1.29,.34,0,ivory,9,0,TAU)
      f.arc(s*1.04,15.16,1.31,.19,.085,shade,8,0,TAU)
    }
  })
  m.box(0,15.47,0,2.8,.33,2.8,light)
}

function portal(m: Model) {
  m.archPanel(0,.01,.04,3.82,5.62,stone,10)
  m.archPanel(0,.03,.075,3.34,5.39,recess,10)
  m.arc(0,3.72,.1,1.48,0,glass,10)
  for (let i=1; i<6; i++) {
    const a = i*Math.PI/6
    m.beam([0,3.72,.15],[1.49*Math.cos(a),3.72+1.49*Math.sin(a),.15],.064,stone)
  }
  m.panel(0,.02,.1,3.02,3.7,oak)
  for (const s of sides) {
    m.panel(s*.74,.21,.13,1.28,.97,panel)
    m.panel(s*.74,1.36,.13,1.28,2.17,panel)
    m.panel(s*.74,1.5,.15,1.05,1.91,glass)
    m.panel(s*.2,1.17,.18,.1,.65,gold)
  }
  m.box(0,3.63,.19,3.51,.16,.21,ivory)
  m.box(0,5.21,.21,.47,.59,.22,light)
  windowBay(m,0,7.14,3.13,6.1,true)
  m.box(0,6.34,.5,3.92,.35,1.14,stone)
  for (let i=-4; i<=4; i++)
    m.taper(i*.4,6.69,.99,.2,.96,.2,.11,.11,ivory)
  m.box(0,7.65,.99,3.89,.16,.31,ivory)
}

// Лира и две крылатые фигуры в тимпане.
function relief(m: Model) {
  m.arc(0,21.56,.09,1.73,0,ochre,20,0,TAU)
  m.arc(0,21.56,.12,1.68,1.55,ivory,20,0,TAU)
  for (const s of sides) {
    m.sweep([[0,20.36,.22,.15],[s*.86,20.69,.23,.17],[s*1.02,21.5,.22,.15],
      [s*.68,22.46,.21,.13],[s*.92,22.76,.2,.1]],ivory,6)
    m.oval(s*4.68,20.47,.16,1.47,.68,.34,stone)
    m.sweep([[s*4.84,20.35,.27,.54],[s*3.86,21.03,.28,.44],[s*3.35,21.62,.26,.56]],ivory,7)
    m.oval(s*3.16,22.27,.26,.41,.5,.38,light)
    m.sweep([[s*3.4,21.68,.37,.22],[s*2.83,21.16,.52,.16],[s*1.55,21.73,.4,.11]],light,6)
    m.sweep([[s*4.77,20.54,.35,.42],[s*6.32,20.79,.37,.35],
      [s*7.28,19.92,.34,.23],[s*9.38,19.65,.3,.13]],ivory,7)
    for (let j=0; j<5; j++) {
      const y = 22.16-j*.29, x = 7.7+j*.86
      m.sweep([[s*3.9,21.57-j*.13,.13,.24],[s*5.48,y-.06,.23,.23],
        [s*x,y,.2,.053]],j%2 ? stone : light,5)
    }
    for (let j=0; j<8; j++)
      m.oval(s*(9+j*1.27),19.67,.13,.76,.37-j*.031,.2,stone,6)
  }
  m.panel(0,22.12,.29,1.63,.13,light)
  for (let j=-2; j<=2; j++) m.panel(j*.21,20.65,.27,.052,1.5,gold)
}

function portico(m: Model) {
  // Западный край ступеней частично уходит в склон. Площадки, проступи
  // и подступенки сходятся по общим рёбрам, под лестницей нет второго пола.
  const w = 22.39, apron = 58.35, bottom = -3.92
  m.face(stone,[-w,0,apron],[w,0,apron],[w,0,front],[-w,0,front])
  for (let j=0; j<=10; j++) {
    const z = apron+j*.265, prev = j ? z-.265 : front, y = -.218*j
    if (j) m.face(stone,[-w,y,z],[w,y,z],[w,y,prev],[-w,y,prev])
    const foot = j===10 ? bottom : y-.218
    m.face(granite,[-w,foot,z],[w,foot,z],[w,y,z],[-w,y,z])
    m.face(granite,[w,bottom,z],[w,bottom,prev],[w,y,prev],[w,y,z])
    m.face(granite,[-w,bottom,prev],[-w,bottom,z],[-w,y,z],[-w,y,prev])
  }
  const facade = m.at(0,0,front)
  for (let i=0; i<axes.length; i++) {
    const x = axes[i]
    column(m.at(x,0,56.85))
    facade.box(x,0,.42,2.55,15.26,.84,ivory)
    facade.box(x,14.53,.5,2.8,1.27,1,stone)
    if (i) portal(facade.at((axes[i-1]+x)/2,0,0))
  }
  m.box(0,15.8,54.47,44.73,.47,8.23,ivory)
  m.box(0,16.27,54.37,44.57,1.93,8,stone)
  m.box(0,16.59,54.43,44.69,.26,8.11,light)
  m.box(0,18.2,54.45,44.88,.29,8.19,ivory)
  m.box(0,18.49,54.51,45,.51,8.3,light)
  for (let j=-27; j<=27; j++) m.box(j*.8,17.93,58.46,.44,.28,.26,light)
  for (let j=-8; j<=8; j++) {
    m.arc(j*2.52,17.41,58.4,.33,0,ivory,8,0,TAU)
    m.arc(j*2.52,17.41,58.43,.17,0,shade,6,0,TAU)
  }
  gable(m,45,19,5.5,58.44,front,0xdac6a0)
  for (const s of sides) {
    m.beam([s*22.48,19,58.59],[0,24.5,58.59],.47,light,.57)
    m.beam([s*20.1,19.18,58.48],[0,24.09,58.48],.18,ivory,.29)
  }
  relief(m.at(0,0,58.45))
}

function horse(m: Model, s: number, outer: boolean) {
  // Кони вздыблены, задние ноги опираются на пьедестал, передние согнуты в запястьях.
  m.sweep([[0,1.61,-1.34,.36],[0,1.93,-.95,.68],[0,2.25,-.2,.6],
    [0,2.62,.61,.71],[0,2.96,1.02,.52]],bronze,9)
  m.sweep([[0,2.85,.68,.56],[0,3.46,.87,.49],[s*.09,4,1.14,.36],
    [s*.16,4.23,1.45,.29]],bronze,8)
  m.sweep([[0,2.81,.16,.16],[-s*.08,3.75,.5,.22],[s*.09,4.27,1.01,.16],
    [s*.14,4.45,1.41,.08]],dark,6)
  m.sweep([[0,2.08,-1.26,.21],[-s*.27,1.58,-1.75,.24],
    [-s*.36,.8,-1.95,.18],[-s*.69,.42,-2.23,.05]],dark,6)
  const head = m.at(s*.15,4.14,1.42,s*(outer ? .42 : -.28))
  head.sweep([[0,.12,-.2,.23],[0,.04,.14,.36],[0,-.37,.55,.24],[0,-.57,.79,.19]],bronze,8)
  head.oval(0,-.53,.78,.26,.23,.24,dark,7)
  head.beam([-.26,-.32,.66],[.26,-.32,.66],.076,glint)
  for (const k of sides) {
    head.taper(k*.19,.22,-.03,.19,.4,.22,.05,.035,dark)
    head.oval(k*.29,.06,.26,.064,.076,.085,dark,5)
    head.beam([k*.31,.18,.07],[k*.22,-.4,.7],.047,glint)
    const step = k*s*(outer ? 1 : -1)
    m.sweep([[k*.33,1.95,-.84,.32],[k*.4,1.32,-.53,.23],[k*.45,.67,-1.13+.24*step,.14],
      [k*.44,.2,-.91+.29*step,.098]],bronze,6)
    m.cyl(k*.44,0,-.88+.29*step,.17,.24,dark,6,.12)
    const knee = 2.32+.34*step, toe = 1.36+.44*step
    m.sweep([[k*.4,2.63,.67,.26],[k*.44,2.29,1.07,.2],[k*.52,knee,1.92,.15],
      [k*.57,toe,1.62,.1]],bronze,6)
    m.sweep([[k*.57,toe,1.62,.12],[k*.56,toe-.16,1.81,.16]],dark,6)
    m.beam([k*.61,2.69,.82],[k*.45,2.45,1.41],.095,glint)
  }
  m.beam([-.45,2.45,1.41],[.45,2.45,1.41],.095,glint)
  m.oval(0,2.46,1.44,.15,.17,.1,gold,6)
}

function quadriga(m: Model) {
  m.box(0,-1.08,0,8.18,1.08,7.92,seam)
  m.box(0,0,0,8.46,.24,7.98,glint)
  const team = m.at(0,.24,.64)
  for (const s of sides) {
    horse(team.at(s*1.02,0,.34,-s*.055),s,false)
    horse(team.at(s*3.04,0,-.5,s*.16),s,true)
    for (const k of [1,3]) team.beam([s*.91,3.88,-1.29],[s*k,3.67,k===1 ? 2.36 : 1.44],.052,dark)
    const wheel = team.at(s*1.15,1.02,-2.29,s*Math.PI/2)
    wheel.arc(0,0,0,.97,.82,glint,14,0,TAU)
    for (let i=0; i<5; i++) {
      const a = Math.PI*i/5, x = .87*Math.cos(a), y = .87*Math.sin(a)
      wheel.beam([-x,-y,0],[x,y,0],.082,bronze)
    }
    wheel.oval(0,0,0,.22,.22,.2,dark,6)
  }
  const god = team.at(0,0,-2.24)
  god.lathe(0,0,[[.68,.71],[1.15,1.04],[2.28,1.19],[2.4,1.28]],12,bronze,0,true,.79)
  for (const s of sides)
    god.sweep([[s*.37,2.26,.09,.23],[s*.39,2.99,s*.23,.26],[s*.24,3.64,0,.31]],glint,7)
  god.lathe(0,0,[[3.23,.62],[3.62,.48],[4.5,.71],[4.84,.79],[5.06,.31],[5.27,.24]],
    9,bronze,0,true,.65)
  god.oval(0,5.58,.08,.42,.55,.42,glint,9)
  god.oval(0,5.82,-.04,.48,.42,.46,bronze,8)
  god.taper(0,5.44,.45,.13,.27,.15,.07,.07,bronze)
  god.sweep([[-.59,4.78,0,.25],[-1.14,4.22,.36,.19],[-.95,3.92,1.01,.13]],glint,7)
  god.sweep([[.64,4.81,0,.25],[1.24,4.67,.2,.19],[1.65,5.14,.36,.14]],bronze,7)
  // Складки плаща и поднятая лира Аполлона.
  god.sweep([[-.54,4.94,0,.21],[-.97,4.15,-.34,.39],[-1.12,3.18,-.46,.41],
    [-1.57,2.39,-.76,.21]],bronze,7)
  const lyre = god.at(1.63,5.1,.37,-.28)
  for (const s of sides)
    lyre.sweep([[0,0,0,.12],[s*.52,.32,0,.1],[s*.44,.96,0,.09],[s*.61,1.39,0,.07]],glint,6)
  lyre.box(0,1.07,0,1.01,.11,.12,bronze)
  for (let i=-2; i<=2; i++) lyre.box(i*.13,.19,0,.035,.92,.035,glint)
}

function attic(m: Model) {
  m.box(0,24.06,.12,44.98,.49,.43,ivory)
  m.box(0,28.73,.13,44.99,.43,.45,stone)
  m.box(0,30.32,.17,45.11,.68,.56,light)
  for (let i=-4; i<=4; i++) {
    m.panel(i*4.89,25.07,.046,4.42,3.13,stone)
    m.panel(i*4.89,25.24,.083,4.08,2.78,ivory)
    m.panel(i*4.89,25.42,.12,3.73,2.42,plaster)
    m.arc(i*4.89,26.61,.14,.67,.45,stone,12,0,TAU)
  }
  for (let i=-22; i<=22; i++) m.box(i*.99,29.82,.21,.54,.51,.5,ivory)
  for (const s of sides) {
    m.beam([s*22.47,30.98,.23],[0,37.18,.23],.61,ivory,.7)
    m.beam([s*19.22,31.15,.18],[0,36.47,.18],.22,stone,.42)
    for (let i=0; i<8; i++) {
      const t = i*.31
      m.oval(s*(1.24+2.37*Math.sin(t)),31.73+1.3*(1-Math.cos(t)),.15,.45,.28,.19,ivory,6)
    }
    m.beam([s*1.41,33.84,.24],[s*6.21,32.27,.24],.28,stone)
    m.beam([s*3.3,32.98,.27],[s*9.8,31.95,.27],.16,ivory)
  }
  m.arc(0,33.47,.17,1.64,0,stone,18,0,TAU)
  m.arc(0,33.47,.19,1.43,0,ivory,18,0,TAU)
  m.arc(0,33.47,.21,1.22,.98,gold,18,0,TAU)
  m.star(0,33.47,.26,.89,gold)
}

// Леса с печатным фальшфасадом закрывают только западное крыло.
function restoration(m: Model) {
  const steel = 0x626e71, timber = 0xa18762, cloth = 0xd9ccb1
  const work = m.at(-28.14,0,52.07)
  for (let i=-2; i<=2; i++) {
    for (const z of [-1.11,.05]) work.box(i*2.66,-1.65,z,.1,22.04,.1,steel)
    if (i<2) for (let j=0; j<5; j++) {
      const x = i*2.66, y = j*4
      work.beam([x,y,.1],[x+2.66,y+4,.1],.075,steel)
      work.beam([x+2.66,y,.13],[x,y+4,.13],.075,steel)
    }
  }
  for (let j=0; j<=10; j++) {
    work.box(0,j*2,-.53,10.99,.13,1.46,timber)
    work.box(0,j*2+.66,.07,10.86,.075,.09,steel)
  }
  const sheet = work.at(0,0,.27)
  sheet.box(0,3,0,10.31,14.78,.045,cloth)
  sheet.panel(0,3.43,.04,9.83,10.98,0xb6a284)
  for (let i=-3; i<=3; i++)
    sheet.archPanel(i*1.24,3.64,.063,.95,6.2,0x897d6d)
  for (let i=0; i<8; i++) {
    const x = (i-3.5)*1.24
    sheet.panel(x+.09,3.7,.086,.51,10.32,shade)
    sheet.panel(x,3.7,.11,.41,10.32,ivory)
    sheet.panel(x,13.44,.13,.76,.58,light)
    sheet.panel(x,3.59,.13,.74,.36,stone)
  }
  sheet.panel(0,14,.14,9.91,.67,light)
  sheet.face(ivory,[-4.97,14.67,.14],[4.97,14.67,.14],[0,17.18,.14])
  sheet.face(ochre,[-4,14.88,.16],[4,14.88,.16],[0,16.86,.16])
  for (const x of [-4.98,-2.54,0,2.54,4.98]) sheet.panel(x,3.03,.19,.04,14.69,shade)
  for (const y of [3.13,17.62]) sheet.panel(0,y,.19,10.29,.06,steel)

  // Секции ограды повторяют уклон тротуара. В середине оставлен въезд,
  // от края портика до крыльев ограждение поворачивает в глубину.
  const fence = (x: number, z: number, yaw: number, count: number, length: number) => {
    const section = m.at(x,0,z,yaw), w = length/count
    for (let i=0; i<count; i++) {
      const t = (i+.5)*w, u = x+t*Math.cos(yaw), v = z-t*Math.sin(yaw)
      const y = -2.1-.021*u+.00047*u*u+.038*(61-v)
      section.box(t,y-.43,0,w,2.53,.14,i%2 ? 0x446d68 : 0x507971)
      section.box(t-w/2,y-.47,0,.1,2.69,.21,steel)
      section.box(t,y+2.08,0,w,.09,.21,stone)
      for (let j=-3; j<=3; j++) section.panel(t+w*j/8,y-.1,.085,.045,2.1,0x698981)
      if (i%3===0) {
        section.panel(t,y+1,.095,.85,.46,ivory)
        section.panel(t,y+1.24,.11,.77,.15,0xb85038)
      }
    }
  }
  for (const s of sides) {
    fence(s<0 ? -22.82 : 3.36,61.15,0,8,19.46)
    fence(s*22.82,s<0 ? 52.71 : 61.15,s*Math.PI/2,4,8.44)
    fence(s<0 ? -33.57 : 22.82,52.71,0,4,s<0 ? 10.75 : 9.91)
  }
}

export function bolshoi() {
  const m = new Model()
  walls(m,-half,half,front,back,31)
  wings(m)
  upperRoof(m)
  attic(m.at(0,0,front))
  portico(m)
  quadriga(m.at(0,24.5,54.39))
  restoration(m)
  return m.finish('Большой театр')
}
