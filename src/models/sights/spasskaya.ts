import { Model, TAU, type Point } from './geometry.ts'

const red = 0xa4422e, brick = 0xb54b35, rust = 0x803025, deep = 0x502f29
const lime = 0xf1e3cc, stone = 0xcbbba1, pine = 0x236859, gilt = 0xf3c452
const dark = 0x29272b

function dial(m: Model) {
  m.arc(0, 0, .055, 3.18, 0, dark, 48, 0, TAU)
  m.arc(0, 0, .07, 3.12, 3, gilt, 48, 0, TAU)
  m.arc(0, 0, .08, 2.82, 2.77, gilt, 48, 0, TAU)
  // Локальные оси циферблата для рисок и римских цифр.
  for (let i = 0; i < 60; i++) {
    const a = i * TAU / 60
    function line(x: number, y: number, u: number, v: number, width: number, z = .1) {
      const p = (s: number, t: number): Point =>
        [s*Math.cos(a) + t*Math.sin(a), t*Math.cos(a) - s*Math.sin(a), z]
      const k = .5*width / Math.hypot(u-x,v-y)
      const dx = (v-y)*k, dy = (x-u)*k
      m.face(gilt, p(x-dx,y-dy), p(x+dx,y+dy), p(u+dx,v+dy), p(u-dx,v-dy))
    }
    line(0, 2.81, 0, 3, i%5 ? .046 : .105)
    if (i%5) continue
    const numeral = ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i/5]
    for (let j = 0; j < numeral.length; j++) {
      const x = .27*(j-(numeral.length-1)/2)
      if (numeral[j] === 'I') line(x,2,x,2.69,.085)
      else {
        const s = numeral[j] === 'V' ? 0 : .113
        line(x-s,2,x+.122,2.69,.07)
        line(x+s,2,x-.122,2.69,.08)
      }
    }
    if (i === 10 || i === 50) {
      const l = i === 10 ? 2.84 : 2.19
      line(0,-.52,0,l-.32,.13,.14)
      line(-.13,l-.52,0,l,.09,.15)
      line(.13,l-.52,0,l,.09,.15)
    }
  }
  m.arc(0, 0, .16, .21, 0, gilt, 14, 0, TAU)
}

function gate(m: Model, w: number, h: number, d: number, r: number) {
  const spring = 5.25
  for (const s of [-1,1]) {
    m.box(s*(w/4 + r/2), 0, 0, w/2-r, h, d, red)
    m.box(s*(w/4 + r/2), 0, 0, w/2-r+.08, .68, d+.12, stone)
  }
  m.vault(spring, r, h, d, red, deep)
  m.around(2, d/2, f => {
    f.arc(0,spring,.04,r+.3,r,lime,20)
    for (const s of [-1,1]) {
      f.box(s*(r+.18),0,.05,.38,spring,.28,stone)
      f.box(s*(r+.19),spring-.23,.08,.56,.27,.39,lime)
      f.box(s*(w/2-.42),0,.07,.86,h,.36,brick)
    }
    f.box(0,spring+r-.17,.13,.52,.62,.34,lime)
  })
}

function pinnacle(m: Model, y: number, w: number, h: number) {
  m.box(0,y,0,w,h*.36,w,lime)
  m.box(0,y+.34*h,0,1.19*w,h*.075,1.19*w,stone)
  m.taper(0,y+.415*h,0,w,h*.52,w,.1,.1,lime)
  m.oval(0,y+.93*h,0,.14*w,.07*h,.14*w,gilt,6)
}

export function spasskaya() {
  const m = new Model()
  gate(m,16.3,27.2,16.3,2.68)
  const fore = m.at(0,0,12.24)
  gate(fore,10.4,12.4,8.35,2.48)
  fore.box(0,12.26,0,10.82,.38,8.75,brick,rust)
  fore.taper(0,12.64,0,7.4,2.3,5.45,3.8,1.8,0x694339)
  fore.walls(10.43,8.46,(w,len,i) => {
    if (i === 2) return
    const n = i ? 6 : 8
    for (let j=0; j<n; j++) {
      const x = (j-(n-1)/2)*len/n
      w.box(x,12.5,0,.93,1.38,.67,red)
      for (const s of [-1,1]) w.taper(x+s*.29,13.87,0,.35,.29,.67,.16,.66,brick)
      w.panel(x,11.9,.36,.19,.53,deep)
    }
  })
  // В 2009-м надвратная фреска ещё закрыта штукатуркой.
  const entrance = fore.at(0,0,4.18)
  entrance.box(0,8.54,.06,2.5,2.94,.26,rust)
  entrance.panel(0,8.72,.21,2.17,2.55,0xd7cfba)
  entrance.box(0,11.45,.17,2.76,.18,.52,lime)
  for (const s of [-1,1]) {
    entrance.box(s*4.05,0,.04,2.07,2.48,.69,stone)
    entrance.taper(s*4.05,2.48,.04,2.07,.6,.69,1.64,.52,lime)
    entrance.panel(s*3.71,7.68,.22,2.05,.26,lime)
    entrance.archPanel(s*4.03,1,.41,.42,.89,dark)
  }
  for (const [y,w,h,c] of [[17.1,16.57,.14,stone],[24.25,16.85,.32,brick],
    [26.83,17.13,.53,rust],[27.36,17.6,.37,stone],[27.73,17.7,.26,lime]]) {
    m.box(0,y,0,w,h,w,c)
  }
  m.walls(16.3,16.3,(f,_,side) => {
    for (let j=-4; j<=4; j++) {
      f.archPanel(j*1.72,24.73,.03,.87,1.88,rust)
      f.archPanel(j*1.72,25.27,.05,.32,1.06,deep)
      f.box(j*1.72+.79,24.82,.11,.32,2.08,.41,brick)
    }
    for (let j=-2; j<=2; j++) {
      f.archPanel(j*2.9,18.42,.03,.3,.92,deep)
      if (side !== 0) f.panel(j*2.9,12.68,.03,.26,.7,rust)
    }
    // Белокаменные щипцы и открытая галерея по периметру.
    f.box(0,27.92,-.18,16.35,1.12,.66,brick)
    for (let i=-3; i<=3; i++) {
      const x = i*2.25
      f.box(x,28.98,-.25,.36,1.86,.48,lime)
      if (i<3) {
        f.arc(x+1.125,30.26,.08,1.13,.94,lime)
        f.box(x+1.125,30.87,-.24,2.32,.37,.71,stone)
      }
    }
    f.face(brick,[-2.8,28.3,.19],[2.8,28.3,.19],[0,32.75,.19])
    for (const s of [-1,1]) {
      f.beam([s*3.15,28.15,.28],[0,32.83,.28],.47,lime,.55)
      f.box(s*2.91,24.18,.25,.43,4.13,.62,stone)
      f.box(s*2.91,23.91,.25,.65,.38,.72,lime)
      f.box(s*5.45,28.4,-.23,1.18,2.88,.84,brick)
      pinnacle(f.at(s*5.45,0,-.23),31.28,1.04,3.27)
    }
    f.box(0,23.94,.16,6.2,.23,.55,lime)
    pinnacle(f.at(7.86,0,-.29),28.17,1.42,6.45)
  })
  m.taper(0,27.95,0,14.7,4.25,14.7,8.96,8.96,pine)
  m.box(0,31.8,0,8.81,9.34,8.81,red)
  m.box(0,32.65,0,9.43,.44,9.43,lime)
  m.box(0,40.5,0,9.32,.36,9.32,stone)
  m.walls(8.81,8.81,f => {
    for (const s of [-1,1]) {
      f.box(s*3.71,33,.08,.53,7.68,.52,brick)
      f.archPanel(s*3.56,35.18,.37,.36,2.88,deep)
      pinnacle(f.at(s*3.54,0,.03),33,.79,3.06)
    }
    f.arc(0,36.69,.031,3.46,3.14,stone,36,.05,Math.PI-.1)
    dial(f.at(0,36.69,.23))
  })
  m.cyl(0,40.82,0,4.56,4.62,red,8)
  m.cyl(0,44.72,0,4.79,.65,lime,8)
  m.cyl(0,45.37,0,4.53,.47,brick,8)
  m.cyl(0,45.84,0,2.84,4.15,deep,8)
  m.around(8,4.19,f => {
    f.archPanel(0,41.59,.05,1.95,2.77,rust)
    f.archPanel(0,41.81,.08,1.32,2.28,brick)
    for (let j=-2; j<=2; j++) f.panel(j*.47,44.86,.27,.19,.32,deep)
    f.box(-1.48,45.83,-.27,.69,3.97,.83,brick)
    f.box(-1.29,45.85,.14,.22,3.93,.34,lime)
    f.arc(0,48.69,.01,1.58,1.22,lime)
    f.beam([-1.65,49.19,.02],[0,50.98,.02],.29,stone,.42)
    f.beam([1.65,49.19,.02],[0,50.98,.02],.29,lime,.42)
    pinnacle(f.at(-1.66,0,-.19),49.13,.64,2.97)
    f.box(0,49.76,-.22,2.38,.22,.59,rust)
    f.cyl(0,48.32,-.46,.086,1.52,deep,8)
    f.lathe(0,-.46,[[47.02,.68],[47.17,.69],[47.32,.56],[48.17,.4],[48.38,.19]],10,0x98734a)
    f.oval(0,46.94,-.46,.13,.19,.13,0x655241)
  })
  m.cyl(0,49.68,0,4.37,.47,pine,8)
  // Шатёр и медные накладки на его рёбрах.
  m.cyl(0,50,0,4.13,16.65,pine,8,.22)
  m.around(8,0,f => {
    f.beam([0,50,4.12],[0,66.65,.22],.153,0xb7af78)
    for (let i=0; i<10; i++) {
      const y = 50.96+1.42*i, z = 4.12-(y-50)*.235
      f.oval(0,y,z,.135,.21,.135,i%2 ? 0xd7b66c : lime,5)
    }
  },Math.PI/8)
  m.around(8,0,f => {
    for (let i=0; i<10; i++) {
      const y = 50.88 + 1.33*i
      const p = (x: number, dy: number): Point =>
        [x, y+dy, (4.13 - (y+dy-50)*.235)*Math.cos(Math.PI/8)+.02]
      const w = .29*(1-i*.075)
      f.face(i%2 ? 0x9aaf89 : 0xe7dcb9,p(0,-.38),p(w,0),p(0,.39),p(-w,0))
    }
  })
  m.cyl(0,66.6,0,.24,1.98,gilt)
  m.oval(0,66.98,0,.37,.37,.37,gilt)
  m.star(0,68.98,0,2.02,gilt,.48)
  m.star(0,68.98,0,1.89,0xc6202e,.55)
  return m.finish('Спасская башня')
}
