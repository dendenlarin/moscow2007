import * as THREE from 'three'
import type { Rect } from './geometry.ts'

type Ink = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
type Draw = (c: Ink) => void
const W = 2048, H = 1024
const tiles: Draw[] = []

function tile(x: number, y: number, w: number, h: number, draw: Draw): Rect {
  tiles.push(c => {
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    draw(c)
    c.restore()
  })
  // Поля по краям защищают соседние надписи на уменьшенных mip-уровнях.
  return [(x + 6) / W, 1 - (y + h - 6) / H, (x + w - 6) / W, 1 - (y + 6) / H]
}

function text(c: Ink, value: string, x: number, y: number, size: number, width: number, color: string) {
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 ' + size + 'px Arial, sans-serif'
  c.fillText(value, x, y, width)
}

function rect(c: Ink, x: number, y: number, w: number, h: number, color: string, radius = 0) {
  c.fillStyle = color
  if (!radius) c.fillRect(x, y, w, h)
  else {
    c.beginPath()
    c.roundRect(x, y, w, h, radius)
    c.fill()
  }
}

function disk(c: Ink, x: number, y: number, radius: number, color: string) {
  c.beginPath()
  c.arc(x, y, radius, 0, Math.PI * 2)
  c.fillStyle = color
  c.fill()
}

function phoneAd(c: Ink) {
  const bg = c.createLinearGradient(0, 0, 900, 512)
  bg.addColorStop(0, '#9c0751')
  bg.addColorStop(0.6, '#ed1646')
  bg.addColorStop(1, '#ff762c')
  c.fillStyle = bg
  c.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 10; i++) {
    c.beginPath()
    c.arc(893, 220, 179 + i * 22, 0, 2 * Math.PI)
    c.lineWidth = 18 - i * 1.7
    c.strokeStyle = i > 2 ? '#ff97594a' : '#ffba56'
    c.stroke()
  }
  for (let i = 0; i < 13; i++) {
    for (let j = 0; j < 5; j++) disk(c, 35 + 22 * i, 20 + j * 19, 7 - j, '#ffffff30')
  }
  c.save()
  c.translate(335, 125)
  c.rotate(-0.06)
  text(c, 'БИТФОН', 3, 10, 136, 566, '#731345')
  text(c, 'БИТФОН', 0, 0, 136, 566, '#ffef66')
  text(c, 'МУЗЫКА В КАРМАНЕ', 0, 92, 54, 558, '#ffffff')
  c.restore()
  rect(c, 54, 294, 426, 108, '#ffe744', 54)
  text(c, '2 990 руб.', 265, 352, 86, 356, '#4e1737')
  text(c, 'МР3   •   FM   •   КАМЕРА  2 Мп', 292, 455, 30, 504, '#ffffff')
  // Провод и наушники.
  c.beginPath()
  c.moveTo(820, 356)
  c.bezierCurveTo(1010, 638, 1000, 248, 937, 116)
  c.moveTo(702, 442)
  c.bezierCurveTo(424, 562, 608, 357, 563, 326)
  c.lineWidth = 8
  c.strokeStyle = '#fff6db'
  c.stroke()
  for (const [x, y] of [[930, 93], [557, 310]]) {
    disk(c, x, y, 34, '#ffffff')
    disk(c, x, y, 24, '#adb3c4')
    disk(c, x, y, 17, '#2b2140')
  }

  c.translate(765, 253)
  c.rotate(0.33)
  rect(c, -117, -224, 249, 462, '#652039', 48)
  rect(c, -125, -235, 248, 464, '#dfe9f3', 49)
  rect(c, -117, -228, 230, 448, '#272944', 45)
  rect(c, -34, -216, 68, 7, '#8999a4', 3)
  rect(c, -102, -190, 200, 176, '#179ce0', 10)
  disk(c, -3, -102, 78, '#2d407c')
  disk(c, -3, -102, 30, '#fe4970')
  disk(c, -3, -102, 9, '#ffe77b')
  for (let i = 0; i < 11; i++) {
    const h = 12 + 40 * Math.sin(i * 1.9) ** 2
    rect(c, i * 17 - 93, -23 - h, 11, h, '#d4fd55')
  }
  for (const side of [-1, 1]) {
    rect(c, side * 79 - 23, 3, 45, 28, '#757790', 9)
    rect(c, side * 79 - 23, 44, 45, 28, side < 0 ? '#3dd881' : '#ed3549', 10)
  }
  disk(c, 0, 38, 48, '#bcc0c9')
  disk(c, 0, 38, 34, '#25263b')
  text(c, '▶', 2, 39, 30, 46, '#ffeb5f')
  for (let i = 0; i < 12; i++) {
    const x = (i % 3 - 1) * 63, y = 103 + Math.floor(i / 3) * 28
    rect(c, x - 28, y - 11, 55, 22, '#575775', 7)
    text(c, '123456789*0#'[i], x, y, 16, 20, '#ffffff')
  }
}

function magazines(c: Ink) {
  rect(c, 0, 0, 512, 512, '#293c4a')
  const titles = [
    'МОТОР', 'ЛЕДИ', 'СКАН', 'МЯЧ', 'ДОМ',
    'ЛИЦА', 'ГАЗ', 'РИТМ', 'САД', 'ТВ 7',
    'ДЕЛА', 'БЛИК', 'ШИНЫ', 'МИР', 'ИГРЫ',
    'ВКУС', 'ХИТ', 'КИНО', 'КРОСС', 'ТУР',
  ]
  const inks = ['#d72e30', '#9d2157', '#215195', '#ed821a', '#518124', '#00a2ac', '#693f92']
  titles.forEach((title, i) => {
    c.save()
    c.translate(12 + (i % 5) * 99, 11 + Math.floor(i / 5) * 124)
    const ink = inks[i % inks.length]
    rect(c, 0, 0, 93, 117, '#ffe8c9')
    rect(c, 2, 2, 89, 29, ink)
    text(c, title, 46, 18, 26, 83, '#ffffff')
    rect(c, 3, 31, 87, 67, i % 2 ? '#89cedd' : '#eee0bf')
    if (i % 6 === 0) {
      rect(c, 22, 46, 48, 28, ink, 10)
      rect(c, 29, 49, 33, 18, '#2b555c')
      rect(c, 7, 64, 79, 19, ink, 6)
      for (const x of [24, 68]) disk(c, x, 82, 9, '#28343a')
    } else if (i % 4 === 2) {
      for (let k = 0; k < 48; k++) {
        rect(c, 7 + k % 8 * 10, 34 + Math.floor(k / 8) * 10, 9, 9, k % 7 < 2 ? ink : '#ffffff')
      }
    } else {
      disk(c, 54, 54, 22, i % 3 ? '#59322c' : '#efab34')
      disk(c, 49, 61, 16, '#ebad83')
      rect(c, 27, 76, 52, 23, inks[(i + 2) % inks.length], 11)
      for (let j = 0; j < 3; j++) rect(c, 6, 40 + j * 8, 24, 4, '#ffffff')
    }
    rect(c, 2, 99, 89, 16, ink)
    rect(c, 8, 105, 50, 4, '#fff0d4')
    disk(c, 79, 88, 12, '#ffc937')
    c.restore()
  })
  c.fillStyle = '#d5feff38'
  c.beginPath()
  c.moveTo(0, 100)
  c.lineTo(360, 0)
  c.lineTo(455, 0)
  c.lineTo(0, 166)
  c.fill()
}

function soda(c: Ink) {
  rect(c, 0, 0, 256, 512, '#097483')
  for (let j = 0; j < 22; j++) {
    disk(c, 20 + (j * 73) % 219, 40 + (j * 41) % 430, 5 + j % 8, '#c2fae242')
  }
  disk(c, 125, 254, 113, '#ffef99')
  disk(c, 125, 254, 101, '#ff9a17')
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    c.beginPath()
    c.moveTo(125, 254)
    c.lineTo(125 + Math.cos(a) * 99, 254 + Math.sin(a) * 99)
    c.lineWidth = 5
    c.strokeStyle = '#ffefaa'
    c.stroke()
  }
  text(c, 'ЛЕТНИЙ', 128, 57, 48, 210, '#fffbe3')
  text(c, 'ГЛОТОК', 128, 107, 51, 210, '#ffe342')
  text(c, 'ШИПУЧИЙ', 128, 418, 38, 218, '#ffe342')
  text(c, 'АПЕЛЬСИН', 128, 459, 35, 213, '#fffbe3')
}

function timetable(c: Ink) {
  rect(c, 0, 0, 384, 512, '#fffae0')
  rect(c, 0, 0, 384, 67, '#17528b')
  text(c, 'СХЕМА МАРШРУТОВ', 192, 36, 31, 340, '#ffffff')
  for (let i = 0; i < 3; i++) {
    const color = ['#009781', '#d55232', '#155395'][i]
    c.beginPath()
    c.moveTo(36, 98 + 67 * i)
    c.lineTo(124 + 42 * i, 98 + 67 * i)
    c.lineTo(189 + 42 * i, 155 + 67 * i)
    c.lineTo(355, 155 + 67 * i)
    c.lineWidth = 11
    c.strokeStyle = color
    c.stroke()
    for (const x of [56, 103, 289, 336]) {
      const y = (x > 110 ? 155 : 98) + 67 * i
      disk(c, x, y, 11, color)
      disk(c, x, y, 6, '#ffffff')
    }
  }
  for (let i = 0; i < 8; i++) {
    rect(c, 24, 326 + 21 * i, 336, 17, i % 2 ? '#cedddf' : '#ffe698')
    text(c, '06   08   12   18   26   32   43   55', 192, 335 + 21 * i, 16, 306, '#234462')
  }
}

export const sign = {
  billboard: tile(0, 0, 1024, 512, phoneAd),
  magazines: tile(1024, 0, 512, 512, magazines),
  soda: tile(1536, 0, 256, 512, soda),
  parking: tile(1792, 0, 256, 256, c => {
    rect(c, 0, 0, 256, 256, '#ffffff')
    rect(c, 13, 13, 230, 230, '#1656ac', 22)
    text(c, 'Р', 127, 139, 218, 172, '#ffffff')
  }),
  bus: tile(1792, 256, 256, 256, c => {
    rect(c, 0, 0, 256, 256, '#1b55a2')
    rect(c, 20, 20, 216, 216, '#ffdc47', 13)
    text(c, 'А', 128, 138, 202, 180, '#162c52')
  }),
  press: tile(0, 512, 1024, 160, c => {
    rect(c, 0, 0, 1024, 160, '#fff3d4')
    for (const x of [0, 855]) {
      for (let i = 0; i < 3; i++) rect(c, x, 40 + i * 31, 169, 16, '#14739e')
    }
    text(c, 'П Р Е С С А', 512, 87, 136, 624, '#cf2027')
  }),
  flowers: tile(0, 672, 1024, 160, c => {
    rect(c, 0, 0, 1024, 160, '#961346')
    for (const x of [107, 917]) {
      for (let i = 0; i < 7; i++) {
        const a = i * Math.PI * 2 / 7
        disk(c, x + Math.cos(a) * 40, 80 + Math.sin(a) * 40, 23, '#ffb9cf')
      }
      disk(c, x, 80, 29, '#ffcf4f')
    }
    text(c, 'Ц В Е Т Ы', 512, 79, 136, 650, '#fff8da')
  }),
  stop: tile(0, 832, 1024, 128, c => {
    rect(c, 0, 0, 1024, 128, '#184688')
    rect(c, 18, 14, 108, 100, '#ffd550')
    text(c, 'А', 72, 71, 97, 88, '#152e5a')
    text(c, 'ГОРОДСКОЙ ТРАНСПОРТ', 570, 68, 79, 842, '#fffdeb')
  }),
  papers: tile(0, 960, 1024, 64, c => {
    rect(c, 0, 0, 1024, 64, '#036990')
    text(c, 'ГАЗЕТЫ    •    ЖУРНАЛЫ    •    ОТКРЫТКИ', 512, 35, 44, 980, '#fffde4')
  }),
  timetable: tile(1024, 512, 384, 512, timetable),
  cards: tile(1408, 512, 384, 256, c => {
    rect(c, 0, 0, 384, 256, '#ffdc55')
    text(c, 'КАРТЫ', 192, 65, 87, 335, '#204377')
    text(c, 'ОПЛАТЫ', 192, 144, 81, 334, '#204377')
    rect(c, 0, 184, 384, 72, '#c92832')
    text(c, 'СОТОВАЯ СВЯЗЬ', 192, 222, 38, 335, '#ffffff')
  }),
  phone: tile(1408, 768, 384, 136, c => {
    rect(c, 0, 0, 384, 136, '#155f8a')
    text(c, 'ТАКСОФОН', 192, 72, 67, 350, '#ffffff')
  }),
  number: tile(1408, 904, 384, 120, c => {
    rect(c, 0, 0, 384, 120, '#ede8cc')
    text(c, '№ 2 1 7', 192, 65, 97, 337, '#404941')
  }),
  routes: tile(1792, 512, 256, 256, c => {
    rect(c, 0, 0, 256, 256, '#fffae7')
    text(c, 'МАРШРУТЫ', 128, 39, 38, 216, '#133960')
    for (let i=0;i<3;i++) {
      const y=85+41*i
      rect(c, 25, y, 208, 7, ['#124480','#b33a25','#218460'][i])
      for(let j=0;j<4;j++) disk(c, 29+66*j, y+3, 10, '#113461')
    }
    rect(c, 0, 197, 256, 59, '#194d89')
    text(c, 'МОСКВА', 128, 228, 37, 220, '#ffffff')
  }),
  roses: tile(1792, 768, 256, 256, c => {
    rect(c, 0, 0, 256, 256, '#ffe872')
    text(c, 'РОЗЫ', 128, 53, 65, 219, '#534835')
    text(c, '45', 128, 145, 136, 200, '#bd1435')
    text(c, 'руб. за шт.', 128, 226, 31, 210, '#534835')
  }),
}

let labels: THREE.MeshLambertMaterial | undefined

export function signage() {
  if (labels) return labels
  // Импорт и замеры геометрии также работают в Node без DOM.
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas')
    : typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : null
  let map: THREE.CanvasTexture<HTMLCanvasElement | OffscreenCanvas> | null = null
  if (canvas) {
    canvas.width = W
    canvas.height = H
    const c = canvas.getContext('2d') as Ink | null
    if (c) {
      for (const draw of tiles) draw(c)
      map = new THREE.CanvasTexture(canvas)
      map.name = 'Москва · 2009'
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 4
    }
  }
  labels = new THREE.MeshLambertMaterial({ map, vertexColors: true })
  return labels
}
