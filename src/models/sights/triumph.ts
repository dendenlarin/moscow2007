import { Model, TAU, type Point } from './geometry.ts'

const stone = 0xe6dfcf, white = 0xf6efde, ash = 0xc3bba9, joint = 0x948e80
const iron = 0x292f30, black = 0x1e2326, bronze = 0x414844, green = 0x59645b
const edge = 0x827e68, brass = 0xb69b64
const signs = [-1, 1]

// План частей 9382096–9382099. Ноль на оси свода, +Z по направлению упряжки.
const radius = 3.445, halfDepth = 3.755, end = 9.585

// Полоса переменной ширины на лицевой стороне неглубокого рельефа.
function relief(m: Model, x: number, y: number, u: number, v: number,
  w: number, tip: number, z: number, color: number) {
  const k = .5 / Math.hypot(u-x, v-y), dx = (y-v)*k, dy = (u-x)*k
  m.face(color, [x-dx*w,y-dy*w,z], [u-dx*tip,v-dy*tip,z],
    [u+dx*tip,v+dy*tip,z], [x+dx*w,y+dy*w,z])
}

function column(m: Model) {
  m.box(0, 2.8, 0, 1.28, .17, 1.28, black)
  m.lathe(0, 0, [[2.97,.59],[3.1,.64],[3.22,.51],[3.33,.57],[3.43,.5],
    [5.4,.51],[11.95,.42],[12.04,.49],[12.17,.43],[12.68,.64],[12.82,.64]],
    12, (i,j) => j === 8 ? bronze : j === 4 || j === 5 ? (i%2 ? iron : 0x303636) :
      j%2 ? black : green, Math.PI/12, false)
  // Отогнутые листья коринфской капители.
  m.around(8, 0, f => {
    f.face(green, [0,12.1,.47], [.18,12.49,.56], [0,12.64,.73], [-.18,12.49,.56])
    f.face(bronze, [-.18,12.49,.56], [0,12.64,.73], [.18,12.49,.56], [0,12.71,.56])
  })
  m.box(0, 12.82, 0, 1.34, .18, 1.34, iron)
}

function warrior(m: Model, s: number) {
  m.box(0, 0, 0, 1.85, .18, 1.14, iron, bronze)
  m.taper(0, .18, -.24, 1.63, 2.98, .58, 1.16, .43, iron)
  for (const k of signs) {
    const z = .17 + s*k*.15
    m.sweep([[k*.36,.33,z,.14],[k*.29,1.08,z,.19],[k*.23,1.85,.06,.24]], bronze, 6)
    m.oval(k*.36, .3, z+.09, .18, .13, .29, black, 6)
  }
  m.lathe(0, .03, [[1.37,.7],[1.53,.71],[2.12,.45],[2.24,.49],[2.82,.63],
    [3.03,.56],[3.16,.26]], 10, (i,j) => j === 2 ? edge : j < 2 && i%2 ? iron : bronze, 0, true, .68)
  m.oval(0, 3.41, .09, .297, .39, .29, green)
  m.lathe(0, .04, [[3.5,.36],[3.62,.37],[3.83,.24],[4.12,0]], 8, iron)
  m.taper(0, 3.22, .34, .1, .41, .12, .07, .08, edge)
  m.sweep([[s*.48,2.88,0,.2],[s*.79,2.36,.1,.16],[s*1.03,2.66,.35,.13]], green, 6)
  m.beam([s*.94,.18,.38], [s*1.13,4.52,.38], .077, iron)
  m.taper(s*1.13, 4.49, .38, .21, .53, .14, 0, 0, edge)
  m.beam([-s*.46,2.86,0], [-s*.78,2.2,.36], .31, bronze)
  const shield = m.at(-s*.71, 1.83, .51, -s*.32)
  shield.oval(0, 0, 0, .67, .91, .18, iron)
  shield.arc(0, 0, .17, .61, .54, edge, 12, 0, TAU)
  shield.oval(0, 0, .16, .22, .23, .13, green, 6)
  for (const k of signs) relief(shield, 0, k*.2, 0, k*.79, .22, .04, .19, bronze)
}

// Фигуры со щитами, знамёна и копья на литой доске между колоннами.
function procession(m: Model, w: number, s: number) {
  m.box(0, 8.09, .055, w+.24, 3.62, .15, ash)
  m.panel(0, 8.22, .14, w, 3.36, black)
  m.panel(0, 8.35, .15, w-.24, 3.1, iron)
  for (let i = -2; i <= 2; i++) {
    const x = s*i*w*.174, y = 10.55 - Math.abs(i)*.27, r = i ? .169 : .214
    relief(m, x-.18, 8.52, x+.32*s, y+.74, .044, .034, .17, edge)
    if (i%2 === 0) relief(m, x+s*.3, y+.56, x-.31*s, y+.35, .4, .25, .18, bronze)
    for (const k of signs)
      relief(m, x+k*.1, y-.91, x+k*.29+s*.08, 8.47, .18, .095, .19, green)
    relief(m, x, y-1.11, x+s*.06, y-.18, .58, .36, .21, i%2 ? bronze : green)
    m.arc(x+s*.06, y, .23, r, 0, edge, 7, 0, TAU)
    m.arc(x+s*.06, y+.02, .24, r+.056, 0, bronze, 5)
    m.arc(x+s*.15, y-.68, .25, .32, 0, iron, 9, 0, TAU)
    m.arc(x+s*.15, y-.68, .26, .31, .245, green, 9, 0, TAU)
  }
}

// На каждой опоре три пары колонн. Локальная плоскость z=0 совпадает со стеной.
function portico(m: Model, w: number, d: number, s: number) {
  m.box(0, -.26, d/2, w, .56, d, joint, ash)
  m.box(0, .3, d/2-.055, w-.18, 2.21, d-.11, stone)
  m.box(0, 2.51, d/2, w, .29, d, ash, white)
  m.panel(0, .55, d-.1, w-.64, 1.7, ash)
  m.panel(0, .64, d-.085, w-.83, 1.52, stone)
  for (const k of signs) column(m.at(k*(w/2-.76), 0, d/2))
  warrior(m.at(0, 2.8, d/2), s)
  procession(m, w-2.66, s)
  m.box(0, 13, d/2, w, .28, d, white)
  m.box(0, 13.28, d/2-.045, w-.14, .9, d-.09, stone)
  m.box(0, 14.18, d/2, w, .24, d, ash)
  m.box(0, 14.42, d/2-.04, w-.12, .95, d-.08, stone)
  m.box(0, 15.37, d/2, w, .2, d, ash)
  m.box(0, 15.57, d/2+.11, w+.37, .43, d+.22, white, ash)
  for (let i = -3; i <= 3; i++) {
    const x = i*(w-.6)/7
    m.arc(x, 14.89, d-.06, .25, .17, joint, 8, 0, TAU)
    m.arc(x, 14.89, d-.04, .12, 0, bronze, 6, 0, TAU)
  }
}

function passage(m: Model) {
  const n = 24
  m.vault(10, radius, 14.18, 2*halfDepth, stone, ash, n)
  // Кессоны лежат на хордах граней свода, с небольшим выносом внутрь.
  for (let i = 0; i < n; i++) {
    const a = (i+.5)*Math.PI/n, h = Math.PI/(2*n)
    const p = (t: number, z: number, inset: number): Point => {
      const r = radius*Math.cos(h)-inset, u = radius*Math.sin(h)*t
      return [u*Math.sin(a)-r*Math.cos(a), 10+r*Math.sin(a)+u*Math.cos(a), z]
    }
    for (let j = -3; j <= 3; j++) {
      const z = j*1.02
      m.face(joint, p(-.85,z-.43,.013), p(.85,z-.43,.013), p(.85,z+.43,.013), p(-.85,z+.43,.013))
      m.face(stone, p(-.63,z-.36,.024), p(.63,z-.36,.024), p(.63,z+.36,.024), p(-.63,z+.36,.024))
    }
  }
  for (const k of signs) {
    const side = m.at(-k*radius, 0, 0, k*Math.PI/2)
    for (let i = 1; i < 15; i++) side.panel(0, .69*i, .009, 2*halfDepth, .021, ash)
    side.panel(0, 1.34, .019, 5.41, 7.47, ash)
    side.panel(0, 1.47, .03, 5.15, 7.21, white)
    side.panel(0, 1.64, .04, 4.84, 6.87, stone)
    side.box(0, 9.72, .07, 2*halfDepth, .28, .14, white)
  }
  m.around(2, halfDepth, f => {
    f.arc(0, 10, .018, radius+.61, radius, ash, n)
    for (let i = 0; i < n; i++)
      f.arc(0, 10, .033, radius+.53, radius+.09, white, 1, (i+.023)*Math.PI/n, .954*Math.PI/n)
    f.arc(0, 10, .049, radius+.15, radius+.05, stone, n)
    f.taper(0, 13.4, .12, .66, .78, .36, .89, .41, white)
    for (const k of signs) {
      // Крылатые фигуры в пазухах арки.
      for (let i = 0; i < 5; i++)
        relief(f, k*3.47, 13.19, k*(2.08+i*.26), 14.01-i*.03, .22, .045, .06+i*.009, bronze)
      relief(f, k*3.46, 13.11, k*4.25, 11.46, .33, .77, .115, iron)
      relief(f, k*3.47, 13.06, k*2.15, 13.57, .21, .09, .128, green)
      f.oval(k*3.41, 13.38, .17, .2, .26, .19, bronze, 6)
    }
  })
}

function eagle(m: Model) {
  for (const s of signs) {
    for (let i = 0; i < 7; i++) {
      relief(m, s*(.48+i*.09), .03+i*.069, s*(1.55+i*.22), -.7+i*.365,
        .56, .09, .07+i*.009, i%2 ? iron : bronze)
    }
    relief(m, s*.24, .08, s*.6, .97, .44, .23, .17, iron)
    m.oval(s*.61, .94, .19, .25, .19, .17, bronze, 6)
    relief(m, s*.76, .96, s*1.11, .83, .17, .03, .24, edge)
    m.taper(s*.61, 1.1, .16, .26, .22, .18, .38, .23, edge)
    relief(m, s*.17, -.26, s*1.23, -.91, .31, .12, .16, bronze)
    m.arc(s*1.23, -.91, .18, .2, 0, edge, 8, 0, TAU)
  }
  for (let i = -2; i <= 2; i++) relief(m, 0, -.29, i*.35, -1.32+.074*i*i, .13, .3, .18+i*.009, iron)
  m.oval(0, 0, .22, .61, .79, .21, iron)
  m.taper(0, -.49, .41, .17, .91, .14, .81, .14, edge)
  m.taper(0, -.39, .49, .14, .73, .1, .64, .1, bronze)
  m.taper(0, 1.19, .13, .33, .36, .27, .61, .29, brass)
}

function attic(m: Model) {
  m.box(0, 14.18, 0, 19.17, .24, 7.51, ash)
  m.box(0, 14.42, 0, 19.17, .95, 7.51, stone)
  m.box(0, 15.37, 0, 19.17, .2, 7.51, ash)
  m.box(0, 15.57, 0, 19.17, .43, 7.51, white, ash)
  m.box(0, 16, 0, 11.94, .39, 7.76, ash, white)
  m.box(0, 16.39, 0, 11.38, 3.53, 7.23, stone)
  m.box(0, 19.92, 0, 11.66, .21, 7.53, ash)
  m.box(0, 20.13, 0, 12.04, .39, 7.86, white, ash)
  m.taper(0, 20.52, 0, 10.98, .65, 7.31, 10.31, 6.8, stone)
  m.box(0, 21.17, 0, 10.44, .33, 6.96, bronze, iron)
  m.around(2, 3.615, f => {
    eagle(f.at(0, 18.06, 0))
    for (const s of signs) {
      f.box(s*5.25, 16.39, .055, .65, 3.53, .13, white)
      f.arc(s*4.05, 18.1, .08, .74, .53, bronze, 16, 0, TAU)
      for (let i = -1; i <= 1; i++) {
        relief(f, s*4.06+i*.22, 16.68, s*4.06-i*.56, 19.61, .11, .06, .04+i*.008, iron)
        relief(f, s*4.06-i*.52, 19.29, s*4.06-i*.56, 19.69, .26, .018, .08, green)
      }
    }
    // Дата на тёмном фризе.
    const date = f.at(0, 14.89, .235)
    date.box(0, -.44, -.09, 6.37, .88, .18, iron)
    for (const x of [-1.17,.39]) {
      date.panel(x, -.29, .02, .1, .58, brass)
      date.panel(x, -.3, .028, .38, .07, brass)
      relief(date, x-.17, .17, x+.03, .29, .08, .08, .028, brass)
    }
    for (const s of signs) date.arc(-.39, s*.14, .023+s*.004, .17, .1, brass, 10, 0, TAU)
    date.arc(1.17, .12, .02, .19, .11, brass, 8)
    relief(date, 1.33, .14, .98, -.28, .096, .09, .025, brass)
    date.panel(1.17, -.3, .03, .46, .08, brass)
  })
}

// Сидящие аллегорические фигуры на выступах карниза.
function glory(m: Model, s: number) {
  m.box(0, 0, -.2, 1.94, .24, 1.67, iron)
  m.taper(0, .24, -.25, 1.43, 1.13, 1.18, 1.14, 1, iron)
  m.sweep([[0,1.21,-.37,.47],[0,1.55,-.2,.36],[s*.07,2.01,-.25,.47],
    [s*.11,2.23,-.21,.25]], bronze, 7)
  m.oval(s*.14, 2.48, -.16, .26, .36, .29, green, 6)
  m.cyl(s*.14, 2.63, -.21, .34, .27, bronze, 7, .17)
  for (const k of signs) {
    m.sweep([[k*.24,1.17,-.22,.34],[k*.32,1.18,.59,.3],
      [k*.41,.28,.84,.21]], k === s ? green : bronze, 6)
    m.sweep([[k*.36,2.07,-.24,.17],[k*.6,1.62,.11,.14],
      [k*.81,1.52,.46,.115]], green, 5)
  }
  const shield = m.at(-s*.88, .97, .48, -s*.44)
  shield.oval(0, 0, 0, .64, .89, .18, iron)
  shield.arc(0, 0, .166, .57, .48, edge, 12, 0, TAU)
  shield.star(0, 0, .19, .37, green)
  m.beam([s*.94,.22,.46], [s*.61,2.92,.47], .078, edge)
  ring(m.at(s*.61, 2.78, .47), .4, .265, .06, 12)
}

// Внутренняя пара поднялась на дыбы, внешние кони развернулись веером.
function steed(m: Model, s: number, pair: number) {
  const lift = .36*(2-pair)
  const coat = pair === 1 ? 0x363f3c : bronze
  m.sweep([[0,1.84,-1.43,.34],[0,1.93,-1.03,.64],[0,1.94,-.19,.53],
    [0,1.98+lift,.61,.68],[0,2.04+lift,1.03,.48]], coat, 9)
  m.sweep([[0,2.02+lift,.63,.54],[0,2.66+lift,.94,.46],
    [s*.05,3.21+lift,1.21,.36],[s*.08,3.46+lift,1.52,.27]], coat, 8)
  m.sweep([[s*.04,3.37+lift,1.28,.25],[s*.09,3.31+lift,1.58,.33],
    [s*.12,2.83+lift,2.04,.205],[s*.12,2.66+lift,2.11,.16]], green, 7)
  m.sweep([[0,2.28+lift,.29,.12],[0,3.13+lift,.77,.21],
    [0,3.65+lift,1.29,.17],[0,3.55+lift,1.63,.045]], iron, 5)
  m.sweep([[0,2.17,-1.19,.18],[s*.09,1.74,-1.74,.22],
    [s*.27,.98,-1.99,.16],[s*.34,.56,-2.29,.03]], iron, 5)
  for (const k of signs) {
    const x = .35*k, lead = s*k > 0
    const back = lead ? -1.49 : -.82
    m.sweep([[x,1.99,-.92,.26],[x,1.37,-.7,.215],[x,.84,back-.21,.116],
      [x,.19,back,.097]], coat, 6)
    m.cyl(x, 0, back+.04, .154, .22, black, 6, .11)
    const y = 1.08 + lift + (lead ? .38 : -.19)
    const z = lead ? 1.58 : 1.16
    const toe = lead ? z-.3 : z+.56
    m.sweep([[x,2.03+lift,.7,.25],[x,1.63+lift,.99,.185],[x,y,z,.135],
      [x,y-.55,toe,.092]], coat, 6)
    m.oval(x, y-.61, toe+.04, .14, .14, .18, black, 5)
    m.taper(s*.07+k*.16, 3.51+lift, 1.39, .18, .38, .2, 0, 0, bronze)
    m.beam([s*.09+k*.31,3.38+lift,1.58], [s*.11+k*.21,2.82+lift,2.03], .053, edge)
    m.beam([k*.53,2.4+lift,.53], [k*.4,1.89+lift,1.31], .112, iron)
  }
  m.beam([-.4,1.89+lift,1.31], [.4,1.89+lift,1.31], .1, edge)
  m.oval(0, 1.89+lift, 1.33, .157, .171, .08, brass, 6)
}

function ring(m: Model, outer: number, inner: number, d: number, n: number) {
  const rim = (z: number, r: number) => Array.from({length:n}, (_,i): Point =>
    [r*Math.cos(TAU*i/n), r*Math.sin(TAU*i/n), z])
  m.join(rim(-d,outer), rim(d,outer), bronze)
  m.join(rim(d,inner), rim(-d,inner), iron)
  m.around(2, d, f => f.arc(0, 0, 0, outer, inner, green, n, 0, TAU))
}

function wheel(m: Model) {
  ring(m, .9, .76, .1, 16)
  for (let i = 0; i < 5; i++) {
    const x = .81*Math.cos(Math.PI*i/5), y = .81*Math.sin(Math.PI*i/5)
    m.beam([-x,-y,0], [x,y,0], .087, bronze)
  }
  m.oval(0, 0, 0, .25, .25, .29, edge)
}

function victory(m: Model) {
  m.lathe(0, 0, [[.14,.86],[1.08,.72],[1.87,.59],[2.43,.41],[2.67,.43],
    [3.18,.61],[3.4,.51],[3.56,.23]], 14, (i,j) => j === 3 ? edge :
      i%2 && j < 3 ? iron : bronze, 0, true, .77)
  m.oval(0, 3.84, .04, .306, .42, .32, green)
  m.lathe(0, -.08, [[3.72,.34],[4.09,.39],[4.28,.24],[4.34,0]], 8, iron)
  m.cyl(0, 4.03, -.035, .395, .095, edge)
  for (const s of signs) {
    for (let i = 0; i < 6; i++)
      m.sweep([[s*.31,3.04,-.26,.19],[s*(1.12-.07*i),3.49-.15*i,-.78,.21],
        [s*(2.18-.117*i),4.74-.42*i,-1.23-.13*i,.027]], i%2 ? bronze : green, 5)
  }
  m.sweep([[.49,3.22,.03,.19],[.94,2.86,.41,.154],[.78,2.8,1.03,.12]], green, 7)
  m.sweep([[-.48,3.24,.01,.19],[-1.11,3.88,.18,.153],[-1.37,4.75,.28,.109]], green, 7)
  // Верх лаврового венка на отметке 22,2 + 5,8 = 28 м.
  m.oval(-1.37, 4.76, .28, .14, .16, .15, bronze, 6)
  const wreath = m.at(-1.37, 5.26, .28)
  ring(wreath, .54, .382, .055, 20)
  wreath.around(2, .068, f => {
    for (let j = 0; j < 16; j++) {
      const a = j*TAU/16
      relief(f, .4*Math.cos(a), .4*Math.sin(a),
        .53*Math.cos(a+.24), .53*Math.sin(a+.24), .095, .014, 0, edge)
    }
  })
}

function chariot(m: Model) {
  m.beam([-1.26,.9,-1.94], [1.26,.9,-1.94], .16, iron)
  for (const s of signs) {
    wheel(m.at(s*1.12, .9, -1.94, s*Math.PI/2))
    for (let i = 0; i < 3; i++) {
      const x = s*(.76+1.48*i), z = 1.09-.24*i, yaw = s*(.04+i*.139)
      steed(m.at(x, 0, z, yaw), s, i)
      const bit: Point = [x+2.03*Math.sin(yaw)-s*.09, 2.82+.36*(2-i), z+2.03*Math.cos(yaw)]
      const middle: Point = [x*.81, 2.48, -.39]
      m.beam([.78,3.5,-.91], middle, .051, iron)
      m.beam(middle, bit, .051, iron)
    }
  }
  m.lathe(0, -1.94, [[.62,.77],[.88,.98],[1.74,1.07],[1.9,1.12]], 12,
    (_,j) => j === 1 ? bronze : edge, 0, true, .94)
  victory(m.at(0, .7, -1.94))
}

export function triumph() {
  const m = new Model()
  for (const s of signs) {
    const x = s*(end+radius)/2
    m.box(x, -.26, 0, end-radius, .56, 2*halfDepth, joint)
    m.box(x, .3, 0, end-radius, 13.88, 2*halfDepth, stone)
    const axis = s < 0 ? -6.51 : 6.545, width = s < 0 ? 5.77 : 5.74
    portico(m.at(axis, 0, halfDepth), width, s < 0 ? 1.395 : 1.365, s)
    portico(m.at(axis, 0, -halfDepth, Math.PI), width, 1.48, -s)
    portico(m.at(s*end, 0, -.014, s*Math.PI/2), 7.16, s < 0 ? 1.435 : 1.54, s)
    for (const k of signs) glory(m.at(s*7.58, 16, k*3.91, k > 0 ? 0 : Math.PI), s*k)
  }
  passage(m)
  attic(m)
  chariot(m.at(0, 21.5, 0))
  return m.finish('Триумфальная арка на Кутузовском проспекте')
}
