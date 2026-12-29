import { Panel, type UV, TRIM } from './mesh.ts'

// Штрихи построены на сетке 3 × 5. Каждая пара цифр задаёт точку (x, y).
const letters: Record<string, string> = {
  '0': '0030340400', '1': '032420 0030', '2': '043432020030',
  '3': '04343000 3212', '4': '040232 3430', '5': '340402323000',
  '6': '340400303202', '7': '043410', '8': '0030340400 0232', '9': '003034040232',
  А: '00142430 0232', В: '00042433223000 0222', Е: '34040030 0222',
  И: '04003430', Й: '04003430 1525', К: '0004 0234 0230', Л: '0003243430',
  М: '000412223430', Н: '0004 3034 0232', О: '0030340400',
  Р: '0004343202', С: '34040030', Т: '0434 2420', Х: '0034 0430',
  Ц: '04003034 3039', Я: '3034040232 0022',
}

/** Знак направления разворачивает надпись на противоположном борту. */
export function lettering(p: Panel, text: string, x: number, y: number, h: number, color: number,
  depth: number, direction = 1, vertical = 1, aspect = 0.6) {
  const pitch = h * (aspect + 0.246)
  for (let i = 0; i < text.length; i++) {
    const glyph = letters[text[i]]
    if (!glyph) continue
    const center = x + (i-(text.length-1)/2) * direction * pitch
    for (const stroke of glyph.split(' ')) {
      let last: UV | undefined
      for (let j = 0; j < stroke.length; j += 2) {
        const u = Number(stroke[j]), v = Number(stroke[j+1])
        const point: UV = [center + direction*(u/3-0.5)*h*aspect,
          y + vertical*((v === 9 ? -0.75 : v)/4-0.5)*h]
        if (last) p.line(last, point, h*0.155, color, depth)
        last = point
      }
    }
  }
}

export function checkers(p: Panel, x: number, y: number, step: number, n: number, rows: number, depth: number) {
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < rows; j++) {
      if ((i+j)%2 === 0)
        p.rect(x+(i-(n-1)/2)*step,y+(j-(rows-1)/2)*step,step,step,0x151619,depth,TRIM)
    }
  }
}
