import {foundation} from './landmarks.ts'
import type {Feature} from './tiles.ts'

// ИНИОН до пожара. Начало отсчёта — левый угол со стороны Нахимовского,
// +X вдоль фасада к Профсоюзной, +Z к проспекту. OSM 28768567, срез 2009 г.
export const inionFront={x:-3460.8,z:8218.1,rotation:Math.atan2(52.6,-87.7)}
export const basin={x:61,d:36,w:136,depth:32}
export const bridge={x:81.5,w:7.6,length:57}

// В 2008 г. парадный вход был закрыт. Сплошная граница у бортика
// сухой чаши, вдоль неё с обеих сторон остаётся место для обхода.
export const profSquareBases=[
  foundation(inionFront,basin.x,basin.d,basin.w,basin.depth,.62),
  foundation(inionFront,bridge.x,bridge.length/2,bridge.w,bridge.length,4.2)
]

export function isInion(f:Feature){
  return f.seed===63799&&f.house?.street==='Нахимовский проспект'&&f.house.no==='51/21'&&
    Math.abs(f.x+3534.05)<.2&&Math.abs(f.z-8223.05)<.2&&f.p.length===12&&
    Math.abs(f.p[10]-inionFront.x)<.1&&Math.abs(f.p[11]-inionFront.z)<.1&&
    Math.abs(f.p[0]+3548.5)<.1&&Math.abs(f.p[1]-8165.5)<.1
}
