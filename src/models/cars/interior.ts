import { Builder, Panel, type P, type UV, sides, up, down, ellipse, paint, black, steel, BODY, TRIM, GLASS, METAL } from './mesh.ts'
import { cabinWidth } from './body.ts'
import type { Interior } from './spec.ts'

export type Pane = [UV, UV, UV, UV]

// Снаружи видны кромки, отражения и салон, изнутри — тонировка дальнего стекла.
// Обратный обход граней позволяет обойтись без прозрачных материалов и сортировки.
function inside(p: Panel, points: Pane, depth: number, color: number | number[], material: number) {
  const [x,y,z] = p.out
  p.m.face(points.map(uv => p.at(...uv,depth)),color,[-x,-y,-z],material)
}

export function innerGlass(p: Panel, outer: Pane, inner: Pane, depth: number) {
  for (let i = 0; i < 4; i++) {
    const j = (i+1)%4
    p.poly([outer[i],outer[j],inner[j],inner[i]],0x0a1119,depth)
  }
  inside(p,inner,-0.004,[0x192c3b,0x192c3b,0x537185,0x537185],GLASS)
}

/** Низ и верх проёмов одного борта лежат на общих прямых. */
export function frame(p: Panel, outer: Pane, windows: Pane[]) {
  inside(p,outer,0,0x19212a,TRIM)
  if (!windows.length) {
    p.poly(outer,paint.base,0,BODY)
    return
  }
  const first = windows[0], last = windows[windows.length-1]
  const color = p.out[2] ? paint.sky : paint.base
  p.poly([outer[0],outer[1],last[1],first[0]],color,0,BODY)
  p.poly([first[3],last[2],outer[2],outer[3]],color,0,BODY)
  p.poly([outer[0],first[0],first[3],outer[3]],color,0,BODY)
  p.poly([last[1],outer[1],outer[2],last[2]],color,0,BODY)
  for (let i = 1; i < windows.length; i++) {
    const a = windows[i-1], b = windows[i]
    p.poly([a[1],b[0],b[3],a[2]],p.m.square ? paint.base : black,0,p.m.square ? BODY : TRIM)
  }
}

function steeringWheel(m: Builder, x: number, y: number, z: number) {
  const p = new Panel(m,[0,0,1],(u,v,d) => [x+u,y+v,z-v*0.52+d])
  const rim = ellipse(0,0,0.163,0.143,16), inner = ellipse(0,0,0.143,0.126,16)
  for (let i = 0; i < rim.length; i++) {
    const j = (i+1)%rim.length
    p.poly([rim[i],rim[j],inner[j],inner[i]],black)
  }
  p.rect(0,0,0.298,0.029,black,0.002)
  p.rect(0,0,0.127,0.075,0x323d46,0.004,TRIM,0.017)
}

export function seats(m: Builder, layout: Interior, h: number) {
  const [front,start,end,rear] = m.s.cabin
  const w = cabinWidth(m), roof = m.s.roofWidth/2, y = m.s.deck[1], floor = y-0.524
  const seatX = roof*0.51, width = Math.min(0.492,roof*0.756)
  const formal = m.kind === 'executive'
  const fabric = formal ? 0x6a5a4b : m.square ? 0x554843 : 0x37434e
  const piping = formal ? 0x998474 : m.square ? 0x786960 : 0x536170
  const corners = (x: number, v: number, a: number, b: number): P[] =>
    [[-x,v,a],[x,v,a],[x,v,b],[-x,v,b]]
  m.face(corners(roof,y+h,start,end),0x29303a,down,TRIM)
  m.face(corners(w,floor,front,rear),black,up,TRIM)
  for (const s of sides) {
    m.face([[s*w,floor,front],[s*w,y,front],[s*w,y,rear],[s*w,floor,rear]],0x242c36,[-s,0,0],TRIM)
  }
  const shelf = (a: number,b: number,top: number) =>
    m.block(0,(floor+top)/2,(a+b)/2,w*2,top-floor,b-a,0x1b232b,TRIM,0,0x2a3640)
  const dash = front+0.259, steering = layout.front-0.552
  shelf(front,dash,y+0.012)
  shelf((layout.rear ?? layout.front)+0.085,rear,y-0.019)
  m.block(-seatX,y-0.044,(dash+steering)/2,0.055,0.05,steering-dash,black)
  steeringWheel(m,-seatX,y-0.044,steering)

  function row(z: number, bench: boolean) {
    const base = y-0.326, shoulder = y+h*(bench ? 0.317 : 0.4)
    const head = shoulder+0.115
    if (bench) {
      m.block(0,(floor+base)/2,z-0.174,roof*1.74,base-floor,0.425,black)
      m.block(0,base,z-0.174,roof*1.86,0.135,0.469,fabric,TRIM,0.028,piping)
      m.block(0,(base+shoulder)/2,z,roof*1.85,shoulder-base,0.153,fabric,TRIM,0.024,piping)
    }
    for (const s of sides) {
      const x = s*seatX
      if (!bench) {
        m.block(x,(floor+base)/2,z-0.187,width*0.79,base-floor,0.357,black)
        m.block(x,base,z-0.187,width,0.134,0.491,fabric,TRIM,0.022,piping)
        m.block(x,(base+shoulder)/2,z,width,shoulder-base,0.164,fabric,TRIM,0.029,piping)
      }
      for (const side of sides) {
        m.block(x+side*0.064,shoulder+0.029,z,0.014,0.068,0.014,steel,METAL)
      }
      m.block(x,head,z,0.252,0.142,0.124,fabric,TRIM,0.024,piping)
    }
  }
  row(layout.front,false)
  if (layout.rear !== undefined) row(layout.rear,true)
}
