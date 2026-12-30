import * as THREE from 'three'
import { shapes, type CarKind } from './spec.ts'

export type P = [number, number, number]
export type UV = [number, number]
export const up: P = [0, 1, 0]
export const down: P = [0, -1, 0]
export const sides = [-1, 1] as const
export const tau = 2 * Math.PI
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// Отрицательные значения заменяются оттенками заданной краски при выборе цвета.
export const paint = { base: -1, shade: -2, lower: -3, sky: -4, edge: -5, glint: -6 }
export const black = 0x12171e, rubber = 0x252930, chrome = 0xc3ced5, steel = 0x778490
export const red = 0xe52e31, amber = 0xff9a24, ice = 0xe6f8ff, blue = 0x1451af
export const BODY = 0, TRIM = 1, GLASS = 2, METAL = 3, LENS = 4

function tones(color: number) {
  const base = new THREE.Color(color)
  const tint = (hex: number, t: number) =>
    base.clone().convertLinearToSRGB().lerp(new THREE.Color(hex).convertLinearToSRGB(), t).convertSRGBToLinear()
  return [base, tint(0x040a18, 0.21), tint(0x030711, 0.43),
    tint(0xb6d7f3, 0.115), tint(0xc9e7ff, 0.245), tint(0xf1fbff, 0.49)]
}

/**
 * Все поверхности строятся сразу в системе машины. Список индексов разбит по
 * покрытиям только в ближнем варианте. Для трафика он целиком рисуется за раз.
 */
export class Builder {
  readonly kind: CarKind
  readonly d: boolean
  readonly s: typeof shapes[CarKind]
  readonly w: number
  readonly f: number
  readonly b: number
  readonly low: number
  readonly tall: boolean
  readonly offroad: boolean
  readonly square: boolean
  readonly light: boolean

  private xyz: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private indices: number[][] = [[], [], [], [], []]
  private rotating: {from:number;to:number;center:P}[]=[]

  onAxle(center:P,build:()=>void){
    const from=this.colors.length
    build()
    this.rotating.push({from,to:this.colors.length,center})
  }

  constructor(kind: CarKind, detailed: boolean) {
    this.kind = kind
    this.d = detailed
    this.s = shapes[kind]
    this.tall = kind === 'bus' || kind === 'van'
    this.offroad = kind === 'suv' || kind === 'trail'
    this.square = kind === 'classic' || kind === 'wagon'
    this.light = !detailed && !!this.s.interior
    this.w = this.s.body / 2
    const end = this.s.length / 2 - (this.tall ? 0.06 : 0.085)
    this.f = -end
    this.b = this.offroad ? end - 0.223 : end
    this.low = kind === 'bus' ? 0.305 : kind === 'van' ? 0.324 : this.offroad ? 0.302 : kind === 'delivery' ? 0.265 : 0.191
  }

  /** Выпуклые грани, с автоматическим обходом для симметричных половин. */
  face(points: P[], color: number | number[], out: P, material = BODY) {
    const [a, b, c] = points
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const flip = nx * out[0] + ny * out[1] + nz * out[2] < 0
    const scale = (flip ? -32767 : 32767) / Math.hypot(nx, ny, nz)
    const x = Math.round(nx * scale), y = Math.round(ny * scale), z = Math.round(nz * scale)
    const start = this.colors.length
    const index = this.indices[this.d ? material : 0]
    for (let i = 0; i < points.length; i++) {
      this.xyz.push(...points[i])
      this.normals.push(x, y, z)
      this.colors.push(typeof color === 'number' ? color : color[i])
      if (i > 1) index.push(start, start + i - (flip ? 0 : 1), start + i - (flip ? 1 : 0))
    }
  }

  /** Две горизонтальные кромки, размер верхней можно уменьшить для фаски. */
  block(x: number, y: number, z: number, w: number, h: number, l: number,
    color: number, material = TRIM, inset = 0, cap = color) {
    const a = rectangle(x, z, w, l).map(([u, v]): P => [u, y - h / 2, v])
    const b = rectangle(x, z, w - 2 * inset, l - 2 * inset).map(([u, v]): P => [u, y + h / 2, v])
    this.face(b, cap, up, material)
    this.face(a, color, down, material)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.face([a[i], a[j], b[j], b[i]], color,
        [a[i][0] + a[j][0] - 2 * x, 0, a[i][2] + a[j][2] - 2 * z], material)
    }
  }

  side(sign: number) {
    return new Panel(this, [sign, 0, 0], (z, y, d) => [sign * (this.w + d), y, z])
  }

  end(sign: number) {
    const edge = sign < 0 ? this.f : this.b
    return new Panel(this, [0, 0, sign], (x, y, d) => [x, y, edge + sign * d])
  }

  top() {
    return new Panel(this, up, (x, z, d) => [x, this.s.roof + d, z])
  }

  /** Позиции, нормали и индексы общие для всех окрасок одного типоразмера. */
  bake() {
    const position = new THREE.Float32BufferAttribute(this.xyz, 3)
    const normal = new THREE.Int16BufferAttribute(this.normals, 3, true)
    const index = new THREE.Uint16BufferAttribute(this.indices.flat(), 1)
    const counts = this.indices.map(group => group.length)
    const detailed = this.d
    const axle=detailed?new THREE.BufferAttribute(new Float32Array(this.xyz.length),3):null
    if(axle)for(const {from,to,center} of this.rotating){
      for(let i=from;i<to;i++)axle.setXYZ(i,center[0],center[1],center[2])
    }
    // Два байта на вершину лёгкого кузова. На колёсах обе
    // компоненты нулевые, у стекла поправка затухает к крыше.
    let panel:THREE.BufferAttribute|undefined
    if(!detailed){
      const xy=new Int8Array(position.count*2)
      const end=this.rotating[0]?.from??0
      for(let i=0;i<end;i++){
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
        const height=Math.min(1,Math.max(0,(this.s.roof-y)/.44))
        const front=Math.min(1,Math.max(0,(Math.abs(z)-this.b+.58)/.58))
        const side=Math.min(1,Math.max(0,(Math.abs(x)/this.w-.63)*3))*Math.max(0,1-Math.abs(z)/this.b)
        xy[2*i]=Math.round(127*Math.sign(x)*height*side)
        xy[2*i+1]=Math.round(127*Math.sign(z)*height*front)
      }
      panel=new THREE.BufferAttribute(xy,2,true)
    }
    const colors = new Uint16Array(this.colors.length * 3)
    const painted: number[][] = [[], [], [], [], [], []]
    const rgb = new THREE.Color()
    const put = (dst: Uint16Array, i: number, c: THREE.Color) => {
      dst[i * 3] = Math.round(c.r * 65535)
      dst[i * 3 + 1] = Math.round(c.g * 65535)
      dst[i * 3 + 2] = Math.round(c.b * 65535)
    }
    this.colors.forEach((value, i) => {
      if (value < 0) painted[-value - 1].push(i)
      else put(colors, i, rgb.setHex(value))
    })
    return (color: number) => {
      const geometry = new THREE.BufferGeometry()
      const pixels = colors.slice()
      tones(color).forEach((value, n) => {
        for (const i of painted[n]) put(pixels, i, value)
      })
      geometry.setAttribute('position', position)
      geometry.setAttribute('normal', normal)
      geometry.setAttribute('color', new THREE.BufferAttribute(pixels, 3, true))
      if(panel)geometry.setAttribute('panel',panel)
      geometry.setIndex(index)
      if (detailed && axle) {
        geometry.setAttribute('axle',axle)
        let start = 0
        counts.forEach((count, i) => {
          if (count) geometry.addGroup(start, count, i)
          start += count
        })
      }
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
      return geometry
    }
  }
}

export function rectangle(x: number, y: number, w: number, h: number): UV[] {
  return [[x - w/2, y - h/2], [x + w/2, y - h/2], [x + w/2, y + h/2], [x - w/2, y + h/2]]
}

export function bevel(x: number, y: number, w: number, h: number, r: number): UV[] {
  const l = x - w/2, a = y - h/2, b = x + w/2, t = y + h/2
  return [[l+r,a], [b-r,a], [b,a+r], [b,t-r], [b-r,t], [l+r,t], [l,t-r], [l,a+r]]
}

export function ellipse(x: number, y: number, rx: number, ry: number, n: number): UV[] {
  return Array.from({length: n}, (_, i) => [x + Math.cos(i * tau/n) * rx, y + Math.sin(i * tau/n) * ry])
}

/** Локальная развёртка для молдингов, остекления, оптики и плоских надписей.
 * Третья координата смещает деталь наружу от заданной поверхности. */
export class Panel {
  readonly m: Builder
  readonly out: P
  readonly at: (u: number, v: number, d: number) => P

  constructor(m: Builder, out: P, at: (u: number, v: number, d: number) => P) {
    this.m = m
    this.out = out
    this.at = at
  }

  poly(points: UV[], color: number | number[], d = 0, material = TRIM) {
    this.m.face(points.map(([u, v]) => this.at(u, v, d)), color, this.out, material)
  }

  rect(x: number, y: number, w: number, h: number, color: number, d = 0, material = TRIM, r = 0) {
    this.poly(r ? bevel(x, y, w, h, r) : rectangle(x, y, w, h), color, d, material)
  }

  disc(x: number, y: number, rx: number, ry: number, n: number, color: number, d = 0, material = TRIM) {
    this.poly(ellipse(x, y, rx, ry, n), color, d, material)
  }

  line([x, y]: UV, [u, v]: UV, w: number, color: number, d = 0, material = TRIM) {
    const s = w * 0.5 / Math.hypot(u-x, v-y)
    const a = (v-y) * s, b = (x-u) * s
    this.poly([[x-a,y-b], [u-a,v-b], [u+a,v+b], [x+a,y+b]], color, d, material)
  }
}
