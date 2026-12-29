import { Model, type Point } from './geometry.ts'

const wall = 0xa73932, red = 0xb84336, edge = 0xcc5741, oxblood = 0x7d2827
const recess = 0x522528, glass = 0x293139, sky = 0x48535a, frame = 0x92725c
const stone = 0xc3ac91, pale = 0xead6b2, slate = 0x515e60, seam = 0x76807d
const lead = 0x39464b, gold = 0xe9ad40, sun = 0xffda73, bronze = 0xa56623
const turn = Math.PI / 2

// Ось X идёт от Манежной к Красной площади. Перепад у западного входа
// превышает три метра. По отметкам местной сетки меняется только цоколь.
function grade(x: number, z: number) {
  const d = x - 27
  return .3 - d*d*(d < 0 ? .00044 : .00016) - z*z*(x < 0 ? .00031 : .00014)
}

// Трапециевидный в плане корпус. Две дополнительные абсциссы задают
// скосы примыкания к воротам. Нижнее кольцо остаётся под землёй.
function block(m: Model, x0: number, x1: number, z0: number, z1: number, h: number,
  backLeft = x0, backRight = x1) {
  const corners = [[x0,z1], [x1,z1], [backRight,z0], [backLeft,z0]]
  const ring = (dy: number, flat = false): Point[] =>
    corners.map(([x,z]) => [x,flat ? dy : grade(x,z)+dy,z])
  const a = ring(.55), b = ring(.79), top = ring(h,true)
  m.join(ring(-1.5),a,0x89796e)
  m.join(a,b,stone)
  m.join(b,top,wall)
  m.face(lead,top[0],top[1],top[2],top[3])
}

// Валик и его нижняя тень. Сечение открыто со стороны кладки.
function course(f: Model, y: number, w: number, h = .32, d = .22, c = red) {
  const r = w/2
  f.face(oxblood,[-r,y,0],[r,y,0],[r,y+h*.32,d],[-r,y+h*.32,d])
  f.panel(0,y+h*.32,d,w,h*.68,c)
  f.face(edge,[-r,y+h,d],[r,y+h,d],[r,y+h,0],[-r,y+h,0])
}

// Рельефный килевидный кокошник с теневой нишей и двумя скатами.
function keel(f: Model, x: number, y: number, w: number, h: number, depth = .32) {
  const p = (i: number, k: number, z: number): Point =>
    [x+i*w*k/4,y+h*k*(i === 0 ? 1 : Math.abs(i) === 1 ? .46 : 0),z]
  for (let i=-2; i<2; i++) {
    const a = p(i,1,depth), b = p(i+1,1,depth)
    const u = p(i,.74,depth), v = p(i+1,.74,depth)
    f.face(i<0 ? edge : red,u,v,b,a)
    f.face(oxblood,[x,y,depth],v,u)
    f.face(i<0 ? red : edge,a,b,p(i+1,1,-.04),p(i,1,-.04))
    f.face(wall,[x,y,-.04],p(i,1,-.04),p(i+1,1,-.04))
  }
}

// Стекло и отлив утоплены относительно наличника. Узкие проёмы нужны
// также на глухих с улицы стенах двух открытых дворов.
function slit(f: Model, x: number, y: number, w: number, h: number, z = 0) {
  f.archPanel(x,y,z+.035,w,h,recess,4)
  f.panel(x,y+.13,z+.058,w*.73,h-w*.45-.1,glass)
  f.panel(x-w*.14,y+h*.44,z+.081,w*.29,h*.36,sky)
  f.panel(x,y-.07,z+.103,w+.22,.15,edge)
}

function arched(f: Model, x: number, y: number, w: number, h: number, decorated = false) {
  const r = w/2, spring = y+h-r, b = spring-y
  f.archPanel(x,y,.043,w,h,glass,6)
  f.arc(x,spring,.078,r+.19,r,oxblood,6)
  f.arc(x,spring,.14,r+.34,r+.19,decorated ? edge : red,6)
  for (const s of [-1,1]) {
    f.panel(x+s*(r+.09),y,.08,.2,b,oxblood)
    f.panel(x+s*(r+.25),y,.14,.15,b,edge)
    f.panel(x+s*(r+.21),spring-.16,.19,.5,.18,decorated ? stone : red)
    f.panel(x+s*r*.47,y+b*.61,.072,r*.78,b*.34,sky)
  }
  f.panel(x,y,.093,.092,h-.07,frame)
  f.panel(x,spring-.08,.103,w,.09,frame)
  f.panel(x,y-.16,.14,w+.76,.26,decorated ? stone : edge)
  if (decorated) {
    f.box(x,y-.34,.11,w+.9,.19,.41,red,edge)
    keel(f,x,y+h+.13,w+.95,.96,.26)
  }
}

function pilaster(f: Model, x: number, y: number, h: number, w: number) {
  f.box(x,y,.12,w,h,.32,red)
  f.panel(x,y+.46,.298,w*.53,h-.99,wall)
  for (const v of [y+.12,y+h-.45]) f.box(x,v,.18,w+.32,.31,.47,edge)
}

// Настоящие щипцы с толщиной кладки и подзорами видны и за коньком.
function gable(f: Model, y: number, w: number, h: number) {
  const l: Point = [-w/2,y,.29], r: Point = [w/2,y,.29], t: Point = [0,y+h,.29]
  const a: Point = [-w/2,y,-.31], b: Point = [w/2,y,-.31], c: Point = [0,y+h,-.31]
  f.face(wall,l,r,t)
  f.face(oxblood,b,a,c)
  f.face(red,l,t,c,a)
  f.face(red,t,r,b,c)
  for (const s of [-1,1]) {
    f.beam([s*w*.51,y+.02,.32],[0,y+h+.13,.32],.36,edge,.79)
    f.beam([s*w*.413,y+.08,.34],[0,y+h*.83,.34],.21,oxblood,.22)
  }
  const face = f.at(0,y,.29)
  slit(face,0,.24,w*.089,h*.54)
  for (const s of [-1,1]) slit(face,s*w*.136,.24,w*.067,h*.32)
  f.box(0,y+h-.17,.04,.57,.72,.74,red,edge)
}

// Наборная позолота. Рельеф крыльев и оперения виден с обеих площадей.
function eagle(m: Model) {
  m.lathe(0,0,[[0,.079],[.26,.079],[.41,.2],[.57,.087],[1.41,.062]],6,gold)
  for (const side of [-1,1]) {
    const f = m.at(0,0,0,side < 0 ? Math.PI : 0)
    for (const s of [-1,1]) {
      const fan = (x: number, y: number, path: number[][], z: number) => {
        const hub: Point = [s*x,y,z]
        for (let i=1; i<path.length; i++) {
          const a: Point = [s*path[i-1][0],path[i-1][1],0]
          const b: Point = [s*path[i][0],path[i][1],0]
          f.face(i%3 === 0 ? sun : i%2 ? gold : bronze,hub,s>0 ? b : a,s>0 ? a : b)
        }
      }
      fan(.65,1.67,[[.13,1.56],[.68,2.1],[1.59,2.49],[1.39,2.07],[1.7,2.13],
        [1.32,1.73],[1.68,1.84],[1.29,1.45],[1.52,1.5],[1.04,1.16],[.73,1.21],
        [.85,.99],[.33,1.18],[.13,1.56]],.13)
      fan(.24,2.19,[[.04,1.52],[.08,2.36],[.36,2.55],[.66,2.31],[.65,2.17],
        [.42,2.26],[.32,2.04],[.43,1.76],[.04,1.52]],.1)
      fan(.15,1.04,[[0,1.56],[.64,.72],[.27,.77],[.31,.55],[0,.66],[0,1.56]],.1)
      f.face(sun,[s*.34-.1,2.48,0],[s*.34+.1,2.48,0],[s*.34+.17,2.69,0],[s*.34-.17,2.69,0])
    }
    f.panel(0,2.57,.017,.62,.074,bronze)
    f.face(sun,[-.12,2.56,0],[.12,2.56,0],[.23,2.84,0],[-.23,2.84,0])
    f.panel(0,2.84,.01,.067,.16,gold)
    f.panel(0,2.9,.021,.19,.052,gold)
    f.face(0x9c3025,[-.22,1.78,.2],[0,1.22,.19],[.22,1.78,.2])
  }
  m.oval(0,1.5,0,.33,.52,.18,gold,6)
}

function finial(m: Model, y: number) {
  m.lathe(0,0,[[y-.21,.09],[y+.1,.22],[y+.31,.09],[y+.85,0]],6,gold,0,false)
}

// Восьмерики. Размеры задаются по граням, так что оси окон совпадают
// с нормалями граней даже у самых узких ярусов.
function octagon(m: Model, levels: [number, number, number][]) {
  m.lathe(0,0,levels.map(([y,r]) => [y,r/Math.cos(Math.PI/8)]),8,
    (i,j) => i%2 && levels[j+1][2] === slate ? 0x616d6e : levels[j+1][2],-Math.PI/8,false)
}

function drum(m: Model, y: number, h: number, r: number) {
  octagon(m,[[y,r,wall],[y+h-.54,r,red],[y+h-.32,r+.24,oxblood],
    [y+h,r+.24,edge],[y+h+.19,r-.08,slate],[y+h+.19,0,lead]])
  m.around(8,r,f => {
    const w = r*.42
    slit(f,0,y+.38,w,h-1.26)
    f.panel(r*.353,y+.06,.054,.14,h-.68,edge)
    keel(f,0,y+h-.62,r*.79,Math.min(1.37,r*.52),.19)
  })
}

function tent(m: Model, y: number, r: number, peak: number) {
  const kick = y+(peak-y)*.12
  octagon(m,[[y-.12,r*.88,lead],[y,r,lead],[kick,r*.76,seam],[peak-.34,.16,slate],[peak,.078,lead]])
  m.around(8,0,f => {
    const a = .76*r/Math.cos(Math.PI/8)
    f.beam([0,kick,a],[0,peak-.27,.16],.084,seam)
  },Math.PI/8)
}

function spire(m: Model, front: boolean) {
  if (front) {
    drum(m,36.55,6.18,1.97)
    drum(m,42.86,3.55,1.47)
    tent(m,46.54,1.81,54)
    eagle(m.at(0,54,0))
  } else {
    // Угловые башни у Манежной площади шире и начинаются у самой кровли.
    drum(m,10.6,7.8,4.93)
    drum(m,18.52,6.47,4.41)
    octagon(m,[[25.1,4.18,wall],[26.63,3.82,slate],[26.95,3.82,edge],[27.1,3.51,lead]])
    drum(m,27,5.02,3.45)
    tent(m,32.13,3.57,40.65)
    eagle(m.at(0,40.65,0))
  }
}

// Ширинки и поребрик под карнизом.
function frieze(f: Model, y: number, w: number, n: number) {
  const step = w/n
  course(f,y,w,.22,.19)
  for (let i=0; i<n; i++) {
    const x = (i-(n-1)/2)*step
    f.panel(x,y+.28,.048,step*.73,.57,oxblood)
    f.face(edge,[x-.26*step,y+.55,.07],[x,y+.32,.1],[x+.26*step,y+.55,.07],[x,y+.8,.1])
  }
  course(f,y+.88,w,.37,.36,edge)
}

function portal(f: Model, floor: number, w: number, h: number) {
  const r = w/2, y = floor+h-r
  f.archPanel(0,floor-.42,.054,w,h+.42,0x231e21,12)
  f.arc(0,y,.098,r+.28,r,oxblood,12)
  f.arc(0,y,.23,r+.54,r+.28,edge,12)
  f.arc(0,y,.43,r+.83,r+.54,red,12)
  f.arc(0,y,.46,r+.95,r+.83,stone,12)
  for (const s of [-1,1]) {
    f.panel(s*r*.45,floor-.23,.087,r*.85,y-floor+.19,0x51332a)
    for (let i=0; i<3; i++) {
      f.panel(s*r*.45,floor+i*(y-floor)/3,.103,r*.64,(y-floor)*.26,0x382323)
    }
    f.panel(s*.13,floor+1.12,.13,.06,.36,gold)
    pilaster(f,s*(r+.49),floor-.29,y-floor+.37,.77)
    f.box(s*(r+.49),y-.24,.26,1.19,.25,.65,stone,pale)
  }
  for (let i=1; i<8; i++) {
    const t = i*Math.PI/8
    f.beam([0,y,.079],[r*Math.cos(t),y+r*Math.sin(t),.079],.062,frame)
  }
  f.box(0,y+r+.32,.29,.45,.86,.54,stone,pale)
  course(f.at(0,0,.03),y-.09,w,.17,.13,frame)
}

function squareTower(m: Model, s: number) {
  m.walls(7.1,7.94,(f,w,i) => {
    if (i === 0 || i === (s>0 ? 1 : 3)) {
      for (const j of [-1,1]) {
        pilaster(f,j*(w/2-.54),17.1,17.92,.74)
        arched(f,j*1.08,19.1,1.03,4.23,true)
      }
      frieze(f,24.84,w,7)
      for (let j=-1; j<=1; j++) slit(f,j*1.53,27.28,1.02,4.73)
      keel(f,0,32.01,4.92,2.47)
    } else if (i === 2) {
      for (let j=-1; j<=1; j++) slit(f,j*1.51,27.4,1.04,4.43)
    } else {
      for (let j=-1; j<=1; j++) slit(f,j*1.51,31.12,1.04,2.77)
    }
    course(f,34.71,w,.57,.39,edge)
    for (const j of [-1,0,1]) keel(f,j*w/3,35.27,w*.327,j ? 1.53 : 2.26,.24)
  })
  m.taper(0,35.92,0,7.54,1.09,8.32,4.28,4.28,slate)
  for (const x of [-2.94,2.94]) for (const z of [-3.34,3.34]) {
    m.box(x,35.92,z,.82,1.64,.82,red,edge)
    m.taper(x,37.56,z,1.03,1.64,1.03,0,0,slate)
    finial(m.at(x,0,z),39.16)
  }
  spire(m,true)
}

function front(m: Model) {
  // В системе фасада +Z выходит на Красную площадь. Малые башенки
  // стоят на крыльце, две высокие пары ярусов отнесены назад на 9 м.
  const f = m.at(0,0,0,turn)
  block(m,46.7,54.64,-10.3,10.3,30)
  block(m,54.64,55.7,-17.4,17.4,17)
  f.box(0,16.96,55,13,13.04,1,red,slate)
  f.taper(0,30,50.67,20.53,10,8.42,10.7,.12,slate)
  f.taper(0,29.97,53.27,13.04,7.03,4.43,0,4.43,slate)
  const high = f.at(0,0,55.5)
  for (let i=-2; i<=2; i++) arched(high,i*2.35,19.27,1.39,5.55,true)
  frieze(high,26.44,13,13)
  for (let i=-4; i<=4; i++) slit(high,i*1.35,27.89,.65,1.74)
  course(high,29.61,13.12,.43,.44,edge)
  gable(high,30,13.36,7.06)
  finial(high.at(0,0,.02),37.54)
  for (const s of [-1,1]) {
    const end = s>0 ? 26.4 : 27.01
    const span = (a: number, b: number, lo: number, hi: number, y: number) =>
      block(m,a,b,s>0 ? -hi : lo,s>0 ? -lo : hi,y)
    span(46.7,54.64,10.3,17.4,36)
    squareTower(f.at(13.85*s,0,50.67),s)
    for (let j=-1; j<=1; j++) slit(f.at(8.36*s,0,54.64),j*.95,20.18,.66,5.29)
    span(46.7,55.7,17.4,end,16)
    span(55.7,57.5,20.72,end-1.6,10.45)
    span(55.7,60.1,16.6,20.72,11)
    span(55.7,59.39,10.83,16.6,10.5)
    span(55.7,60.14,5.7,10.83,17)

    const side = f.at(s*22.08,0,51.42)
    drum(side,15.9,9.98,2.74)
    tent(side,26,2.61,31)
    finial(side,31)
    const edgeWall = m.at(51.2,0,-s*end,s<0 ? 0 : Math.PI)
    const wing = f.at(s*(17.4+end)/2,0,55.7)
    for (const p of [wing,edgeWall]) {
      course(p,15.61,9,.38,.33)
      for (let j=-1; j<=1; j++) keel(p,j*2.82,15.99,2.78,1.86)
    }
    for (let i=-1; i<=1; i++) {
      slit(wing,i*2.36,11.38,1.18,3.54)
      arched(edgeWall,i*2.36,2.13,1.21,4.1)
      arched(edgeWall,i*2.36,8.15,1.22,4.64,true)
    }
    frieze(edgeWall,14.31,9,10)
    const annex = f.at(s*(20.72+end-1.6)/2,0,57.5)
    for (const j of [-1,1]) {
      slit(annex,j*.93,1.58,1.09,3.28)
      slit(annex,j*.93,5.92,1.09,3.36)
    }
    course(annex,9.87,end-22.32,.48,.29)
    const outer = f.at(s*18.66,0,60.1)
    slit(outer,0,1.51,1.2,3.6)
    arched(outer,0,6.12,1.27,3.38,true)
    course(outer,10.57,4.12)
    const turret = f.at(s*18.66,0,57.87)
    tent(turret,11.06,1.65,16)
    finial(turret,16)
    const aisle = f.at(s*13.715,0,59.39)
    portal(aisle,.31,2.63,5.44)
    for (const j of [-1,1]) slit(aisle,j*1.03,7.01,1.12,2.69)
    course(aisle,10,5.77,.5,.31)
    f.face(slate,[s*13.715-2.885,10.5,59.39],[s*13.715+2.885,10.5,59.39],
      [s*13.715+2.885,13,55.7],[s*13.715-2.885,13,55.7])
    const risalit = f.at(s*8.265,0,60.14)
    for (const j of [-1,1]) {
      pilaster(risalit,j*1.99,.73,15,.58)
      slit(risalit,j*.69,2,1.02,3.56)
      slit(risalit,j*.69,11.64,1.02,3.49)
    }
    arched(risalit,0,6.77,1.89,3.33,true)
    frieze(risalit,15.53,5.13,6)
    gable(risalit,16.81,5.15,2.42)
    const lantern = f.at(s*8.265,0,57.9)
    drum(lantern,16.91,3.04,1.72)
    tent(lantern,20.07,1.14,25)
    finial(lantern,25)
  }

  block(m,55.7,59.4,-5.7,5.7,17)
  block(m,59.4,60.24,-4.29,4.29,8)
  const entry = f.at(0,0,60.24)
  portal(entry,.32,4.86,6.74)
  for (const s of [-1,1]) pilaster(entry,3.85*s,.71,7.19,.58)
  course(entry,7.93,8.65,.29,.41)
  gable(entry,8.18,8.76,3.02)
  const balcony = f.at(0,0,59.4)
  for (let i=-2; i<=2; i++) arched(balcony,i*2.09,11.23,1.11,3.11,true)
  frieze(balcony,15.66,11.4,14)
  for (let j=-3; j<=3; j++) keel(balcony,j*1.57,16.94,1.52,1.28)
}

function rear(m: Model) {
  const f = m.at(0,0,0,-turn)
  block(m,-55.16,-28.55,-13.35,13.4,26)
  f.taper(0,25.94,45.68,25.3,8.06,17.1,13.2,.15,slate)
  f.taper(0,25.94,33.05,23.91,2.1,8.31,18,.1,slate)
  for (const s of [-1,1]) {
    const z = s<0 ? -19.86 : 19.42
    const end = s<0 ? -26.53 : 25.65
    const left = s<0 ? -56.52 : -56.91
    block(m,left,-44.18,s<0 ? end : 13.4,s<0 ? -13.35 : end,11)
    const flank = m.at((left-44.18)/2,0,end,s<0 ? Math.PI : 0)
    const corner = f.at(z,0,-left)
    for (const p of [corner,flank]) {
      for (let j=-1; j<=1; j++) {
        slit(p,j*3.48,-1.47,1.38,3.54)
        arched(p,j*3.48,3.61,1.59,4.24,true)
      }
      course(p,2.66,12.31,.4)
      frieze(p,9.52,12.27,11)
    }
    spire(f.at(z,0,50.51),false)
    const bay = f.at(s*9.15,0,55.16)
    for (const j of [-1,1]) {
      arched(bay,j*1.58,-1.66,1.51,4.26)
      arched(bay,j*1.58,4.64,1.77,5.25,true)
      arched(bay,j*1.58,13,1.44,5.92,true)
    }
    pilaster(bay,s*3.63,-1.96,26.67,.82)
    for (const y of [3.15,11.58,20.65]) course(bay,y,8.19,.47,.29)
    for (let j=-2; j<=2; j++) slit(bay,j*1.4,21.82,.64,2.16)
    frieze(bay,24.61,8.26,9)
    gable(bay,25.86,8.38,4.46)
  }
  block(m,-60.28,-55.16,-5.27,4.97,12)
  f.box(-.15,11.96,56.98,7.61,11.04,4.54,red,lead)
  const gate = f.at(-.15,0,60.28)
  portal(gate,-2.91,4.72,7.01)
  for (const s of [-1,1]) {
    pilaster(gate,s*4.29,-2.36,13.2,.74)
    arched(gate,s*1.63,6.21,1.54,3.23,true)
  }
  frieze(gate,10.66,10.34,11)
  const upper = f.at(-.15,0,59.25)
  for (let i=-1; i<=1; i++) arched(upper,i*2.08,13.26,1.13,5.14,true)
  frieze(upper,20.09,7.65,7)
  for (let i=-2; i<=2; i++) keel(upper,i*1.45,22.17,1.43,1.42)
  drum(f.at(-.15,0,55.06),22.97,2.72,2.55)
  tent(f.at(-.15,0,55.06),25.8,2.68,30)
  finial(f.at(-.15,0,55.06),30)
}

// Длинные фасады разделены выступами ризалитов. У нижнего яруса
// меняется высота простенков, верхние пояса сохраняют единую отметку.
function gallery(m: Model, x0: number, x1: number, z: number, h: number, n: number, rich = false) {
  const mid = (x0+x1)/2, w = x1-x0, step = w/n
  const f = m.at(mid,0,z,z>0 ? 0 : Math.PI)
  for (let i=0; i<n; i++) {
    const x = step*(i-(n-1)/2)
    const base = grade(mid+(z>0 ? x : -x),z)
    if (base < -1.12) slit(f,x,base+1.12,1.18,1.56)
    if (rich) {
      arched(f,x,1.86,1.46,4.66)
      arched(f,x,8.81,1.45,5.33,true)
    } else {
      slit(f,x,1.65,1.49,4.51)
      arched(f,x,8.76,1.42,4.86)
    }
    if (h>19) {
      const count = rich ? 2 : 1
      for (let j=0; j<count; j++) slit(f,x+(j-(count-1)/2)*1.23,16.58,.81,h-18.42)
    }
    if (i && (i%2===0 || n===3)) pilaster(f,x-step/2,.87,h-2.27,.52)
  }
  course(f,7.23,w,.51,.34)
  course(f,15.64,w,.43,.27)
  frieze(f,h-1.42,w,2*n+1)
  if (rich) {
    for (const s of [-1,1]) pilaster(f,s*(w/2-.47),.84,h-2.22,.68)
    for (let i=0; i<n; i++) keel(f,step*(i-(n-1)/2),h-.29,step*.94,1.63)
  }
}

function wings(m: Model) {
  // Поперечные залы отделяют дворы друг от друга и от парадных залов.
  block(m,-12,14,-13.4,13,25)
  m.taper(1,24.96,0,26.4,5.04,28.96,0,28.96,slate,slate,wall)
  block(m,30.65,46.7,-17.4,17.4,26)
  m.taper(38.67,25.96,.02,16.09,4.04,20.62,16.09,0,slate,slate,wall)
  for (const s of [-1,1]) {
    const hall = m.at(38.675,0,17.4*s,s>0 ? 0 : Math.PI)
    for (let j=-3; j<=3; j++) slit(hall,j*2.09,21.36,1.04,2.78)
    frieze(hall,24.61,16.05,16)
  }
  const attic = m.at(1,0,-13.4,Math.PI)
  for (let i=-5; i<=5; i++) slit(attic,i*2.24,20.43,1.02,3.04)
  course(attic,24.32,26,.54,.35)

  // Фасад вдоль Кремля. У второго двора с юга есть уступ глубиной 4 м.
  block(m,-44.18,-26,13.4,25.61,24)
  block(m,-26,-13.3,13.1,25.88,20.5)
  block(m,-13.3,11.5,13,25.13,20.5)
  block(m,11.5,25.6,11.91,25.87,20.5)
  block(m,25.6,30.65,16.02,25.87,20.5)
  block(m,30.65,46.7,17.4,25.49,20.5)
  gallery(m,-44.18,-26,25.61,24,5,true)
  gallery(m,-26,-13.3,25.88,20.5,3,true)
  gallery(m,-13.3,11.5,25.13,20.5,7)
  gallery(m,11.5,25.6,25.87,20.5,4,true)
  gallery(m,25.6,30.65,25.87,20.5,1)
  gallery(m,30.65,46.7,25.49,20.5,5)
  m.taper(-35.06,23.97,19.36,17.3,4.03,11.14,6.4,.15,slate)
  m.taper(-.89,20.46,19.58,24.83,11.54,9.45,16.54,.12,slate)
  m.taper(30.61,20.46,21.1,16.52,3.54,7.73,3.7,.1,slate)
  for (const x of [-19.94,16.97]) {
    m.box(x,20.48,19.88,9.83,1.52,9.56,wall,lead)
    m.taper(x,21.96,19.88,8.79,10.04,8.72,0,0,slate)
    finial(m.at(x,0,19.88),32)
    gable(m.at(x,0,24.67),21.98,7.92,4.37)
  }
  for (const x of [-8.21,-.89,6.43]) {
    const p = m.at(x,0,23.46)
    p.box(0,20.47,-.74,2.62,3.86,2.16,red)
    gable(p.at(0,0,.34),24.27,2.79,2.12)
    slit(p.at(0,0,.34),0,21.53,1.09,2.18)
    p.taper(0,24.31,-.92,2.86,2.15,2.52,0,2.52,slate)
  }

  // У Воскресенских ворот выемка остаётся свободной до самой земли.
  block(m,-44.18,-28.55,-27.78,-13.35,24)
  block(m,-28.55,30.65,-19.4,-13.4,18)
  block(m,-28.55,-13.88,-25.23,-19.4,18,-28.55,-13.02)
  block(m,-.55,15.44,-27.14,-19.4,18,.59,15.44)
  block(m,15.44,30.65,-25.13,-19.4,18)
  block(m,30.65,46.7,-26.18,-17.4,18)
  gallery(m,-44.18,-28.55,-27.78,24,4,true)
  gallery(m,-28.55,-13.08,-25.23,18,4)
  gallery(m,.62,15.44,-27.14,18,4,true)
  gallery(m,15.44,30.65,-25.13,18,4)
  gallery(m,30.65,46.7,-26.18,18,5)
  m.taper(-36.36,23.96,-20.56,14.61,4.66,12.64,11.4,5.9,slate)
  m.taper(-36.36,28.62,-20.56,11.4,1.38,5.9,6.2,.1,seam)
  m.taper(-21.02,17.96,-19.19,14.14,2.04,11.18,5.69,.13,slate)
  m.taper(8.26,17.96,-20.09,14.85,2.04,12.86,4.9,.13,slate)
  m.taper(30.69,17.96,-21.41,30.1,2.04,7.83,24.2,.13,slate)
}

function courts(m: Model) {
  function row(x: number, z: number, angle: number, w: number, n: number) {
    const f = m.at(x,0,z,angle)
    for (let i=0; i<n; i++) {
      const u = (i-(n-1)/2)*w/n
      for (const y of [1.71,7.46,13.34]) slit(f,u,y,1.47,3.41)
    }
    for (const y of [6.22,12.09,17.36]) course(f,y,w,.28,.18)
  }
  row(-28.55,0,turn,26.68,6)
  row(-12,-.2,-turn,26.35,6)
  row(-20.27,-13.4,0,16.53,4)
  row(-19.65,13.1,Math.PI,12.66,3)
  row(14,-.74,turn,25.27,6)
  row(30.65,1.31,-turn,29.3,7)
  row(22.32,-13.4,0,16.61,4)
  row(19.8,11.91,Math.PI,11.56,3)
  row(28.12,16.02,Math.PI,5,1)
}

export function historic() {
  const model = new Model()
  // Центр габаритов OSM -5963922. Ось симметрии парадного входа
  // смещена на 40 см к Кремлю относительно середины контура.
  const m = model.at(0,0,.4)
  wings(m)
  front(m)
  rear(m)
  courts(m)
  return model.finish('Государственный исторический музей')
}
