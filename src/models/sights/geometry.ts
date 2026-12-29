import * as THREE from 'three'

export type Point = [number, number, number]
export const TAU = Math.PI * 2
// Верхний байт задаёт оптику поверхности. Номер 1 — подсветка
// вывески или лампы, 2 — стекло с тёплым светом изнутри.
export const lit=(color:number)=>0x1000000+(color&0xffffff)
export const glazed=(color:number)=>0x2000000+(color&0xffffff)
type Paint = number | ((side: number, row: number) => number)

class Buffers {
  positions: number[] = []
  colors: number[] = []
  indices: number[] = []
  palette = new Map<number, number[]>()
  optics?:number[]

  color(hex: number) {
    let rgb = this.palette.get(hex)
    if (!rgb) {
      // Цвета палитры заданы в sRGB, атрибут материала хранит линейные значения.
      rgb = new THREE.Color(hex).toArray().map(c => Math.round(c * 255))
      this.palette.set(hex, rgb)
    }
    return rgb
  }
}

/**
 * Локальный фасад смотрит в +Z. Высота примитива отсчитывается от его низа.
 * Все локальные системы координат записывают вершины в один буфер здания.
 */
export class Model {
  private data: Buffers
  private x: number
  private y: number
  private z: number
  private cos: number
  private sin: number
  private angle: number

  constructor(data = new Buffers(), x = 0, y = 0, z = 0, angle = 0) {
    this.data = data
    this.x = x
    this.y = y
    this.z = z
    this.angle = angle
    this.cos = Math.cos(angle)
    this.sin = Math.sin(angle)
  }

  at(x: number, y: number, z: number, angle = 0) {
    return new Model(this.data, this.x + this.cos * x + this.sin * z, this.y + y,
      this.z + this.cos * z - this.sin * x, this.angle + angle)
  }

  // Наклоняем жёсткий кузов целиком вокруг поперечной оси. Точки
  // предыдущих вагонов, путей и соседних зданий остаются на месте.
  incline(slope:number,draw:(m:Model)=>void){
    const p=this.data.positions,start=p.length
    draw(this)
    const c=1/Math.hypot(slope,1),s=c*slope
    for(let i=start;i<p.length;i+=3){
      const x=(p[i]-this.x)*this.cos-(p[i+2]-this.z)*this.sin
      const y=p[i+1]-this.y,dx=(c-1)*x-s*y
      p[i]+=dx*this.cos
      p[i+1]=this.y+s*x+c*y
      p[i+2]-=dx*this.sin
    }
  }

  around(n: number, r: number, fn: (side: Model, i: number) => void, phase = 0) {
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + phase
      fn(this.at(r * Math.sin(a), 0, r * Math.cos(a), a), i)
    }
  }

  walls(w: number, d: number, fn: (side: Model, width: number, i: number) => void) {
    this.around(4, 0, (m, i) => fn(m.at(0, 0, (i % 2 ? w : d) / 2), i % 2 ? d : w, i))
  }

  // Дублируем только вершины на стыках граней для чётких рёбер и плоских цветов.
  face(color: number, a: Point, b: Point, c: Point, d?: Point) {
    const { positions, indices, colors } = this.data
    const base = positions.length / 3
    const [red, green, blue] = this.data.color(color&0xffffff)
    const code=color>>>24
    if(code){
      const features=this.data.optics??=[]
      while(features.length<base)features.push(0)
      features.push(code,code,code)
      if(d)features.push(code)
    }
    for (const [x, y, z] of d ? [a, b, c, d] : [a, b, c]) {
      positions.push(this.x + this.cos * x + this.sin * z, this.y + y,
        this.z + this.cos * z - this.sin * x)
      colors.push(red, green, blue)
    }
    indices.push(base, base + 1, base + 2)
    if (d) indices.push(base, base + 2, base + 3)
  }

  panel(x: number, y: number, z: number, w: number, h: number, c: number) {
    this.face(c, [x-w/2,y,z], [x+w/2,y,z], [x+w/2,y+h,z], [x-w/2,y+h,z])
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, c: number, top = c) {
    this.taper(x, y, z, w, h, d, w, d, c, top)
  }

  // Усечённая пирамида. Нулевые размеры верха дают конёк или шпиль.
  taper(x: number, y: number, z: number, w: number, h: number, d: number,
    tw: number, td: number, c: number, top = c, gable = c) {
    const base: Point[] = [], roof: Point[] = []
    for (const [u, v] of [[-1,1], [1,1], [1,-1], [-1,-1]]) {
      base.push([x + u*w/2, y, z + v*d/2])
      roof.push([x + u*tw/2, y+h, z + v*td/2])
    }
    for (let i = 0; i < 4; i++) {
      const j = (i+1) % 4
      const ridge = (i % 2 ? td : tw) === 0
      this.face(ridge ? gable : c, base[i], base[j], roof[j], ridge ? undefined : roof[i])
    }
    if (tw && td) this.face(top, roof[0], roof[1], roof[2], roof[3])
    this.face(c, base[3], base[2], base[1], base[0])
  }

  beam(a: Point, b: Point, width: number, c: number, depth = width) {
    const axis = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize()
    const u = new THREE.Vector3(0, 0, 1)
    if (Math.abs(axis.z) > 0.99) u.set(0, 1, 0)
    u.cross(axis).normalize().multiplyScalar(width/2)
    const v = new THREE.Vector3().crossVectors(axis, u).normalize().multiplyScalar(depth/2)
    const corners = ([x, y, z]: Point) => [[1,1], [-1,1], [-1,-1], [1,-1]].map(([i,j]): Point =>
      [x + i*u.x + j*v.x, y + i*u.y + j*v.y, z + i*u.z + j*v.z])
    const p = corners(a), q = corners(b)
    this.face(c, p[3], p[2], p[1], p[0])
    this.face(c, q[0], q[1], q[2], q[3])
    this.join(p, q, c)
  }

  // Кольца идут от низа к верху, обход начинается на +Z в сторону +X.
  join(a: Point[], b: Point[], paint: Paint, row = 0) {
    for (let i = 0; i < a.length; i++) {
      const j = (i+1) % a.length
      this.face(typeof paint === 'number' ? paint : paint(i, row), a[i], a[j], b[j], b[i])
    }
  }

  /** Скульптурная форма переменного сечения. Точки задают ось и радиус.
   * При смене направления сечение поворачивается вместе с осью. */
  sweep(path:[number,number,number,number][],c:number,n=8){
    const pts=path.map(([x,y,z])=>new THREE.Vector3(x,y,z))
    const axis=new THREE.Vector3(),v=new THREE.Vector3(),u=new THREE.Vector3(1,0,0)
    let prev:Point[]=[]
    for(let i=0;i<pts.length;i++){
      const p=pts[i],r=path[i][3]
      axis.subVectors(pts[i+1]??p,pts[i-1]??p).normalize()
      if(Math.abs(axis.dot(u))>.98)u.set(0,Math.abs(axis.y)<.8?1:0,Math.abs(axis.y)<.8?0:1)
      v.crossVectors(axis,u).normalize()
      u.crossVectors(v,axis).normalize()
      const ring:Point[]=Array.from({length:n},(_,k)=>{
        const a=r*Math.cos(TAU*k/n),b=r*Math.sin(TAU*k/n)
        return [p.x+a*u.x+b*v.x,p.y+a*u.y+b*v.y,p.z+a*u.z+b*v.z]
      })
      if(i)this.join(prev,ring,c)
      if(!i||i===pts.length-1)for(let k=0;k<n;k++){
        const a=ring[k],b=ring[(k+1)%n]
        this.face(c,[p.x,p.y,p.z],i?a:b,i?b:a)
      }
      prev=ring
    }
  }

  lathe(x: number, z: number, profile: [number, number][], n: number, paint: Paint,
    phase = 0, caps = true, stretch = 1) {
    let prev: Point[] = []
    for (let j = 0; j < profile.length; j++) {
      const [y, r] = profile[j]
      const ring: Point[] = Array.from({ length: n }, (_, i) => {
        const a = phase + TAU*i/n
        return [x + r*Math.sin(a), y, z + stretch*r*Math.cos(a)]
      })
      for (let i = 0; i < n; i++) {
        const k = (i+1) % n
        const c = typeof paint === 'number' ? paint : paint(i, Math.max(0, j-1))
        if (j === 0) {
          if (caps && r) this.face(c, [x,y,z], ring[k], ring[i])
        } else if (!r) this.face(c, prev[i], prev[k], ring[i])
        else if (!profile[j-1][1]) this.face(c, prev[i], ring[k], ring[i])
        else this.face(c, prev[i], prev[k], ring[k], ring[i])
        if (caps && r && j === profile.length-1) this.face(c, [x,y,z], ring[i], ring[k])
      }
      prev = ring
    }
  }

  cyl(x: number, y: number, z: number, r: number, h: number, color: number, n = 12, top = r) {
    this.lathe(x, z, [[y,r],[y+h,top]], n, color, Math.PI/n)
  }

  oval(x: number, y: number, z: number, rx: number, ry: number, rz: number, c: number, n = 8) {
    this.lathe(x, z, [[y-ry,0],[y-ry*.59,rx*.81],[y,rx],[y+ry*.59,rx*.81],[y+ry,0]], n, c, 0, false, rz/rx)
  }

  // Дуга на фасаде. Нулевой внутренний радиус заполняет сектор целиком.
  arc(x: number, y: number, z: number, r: number, inner: number, c: number, n = 10,
    start = 0, span = Math.PI) {
    const p = (i: number, radius: number): Point =>
      [x+radius*Math.cos(start + span*i/n), y+radius*Math.sin(start + span*i/n), z]
    for (let i = 0; i < n; i++) {
      this.face(c, p(i,inner), p(i,r), p(i+1,r), inner ? p(i+1,inner) : undefined)
    }
  }

  archPanel(x: number, y: number, z: number, w: number, h: number, c: number, n = 6) {
    this.panel(x, y, z, w, h-w/2, c)
    this.arc(x, y+h-w/2, z, w/2, 0, c, n)
  }

  // Каменная перемычка со сквозным цилиндрическим сводом. Пяты арки на высоте y.
  vault(y: number, r: number, top: number, d: number, c: number, shade: number, n = 16) {
    const p = (i: number, z: number): Point => [-r*Math.cos(Math.PI*i/n), y+r*Math.sin(Math.PI*i/n), z]
    const f = d/2
    for (let i = 0; i < n; i++) {
      const a = p(i,f), b = p(i+1,f), u = p(i,-f), v = p(i+1,-f)
      this.face(c, a, b, [b[0],top,f], [a[0],top,f])
      this.face(c, v, u, [u[0],top,-f], [v[0],top,-f])
      this.face(shade, u, v, b, a)
    }
    this.face(c, [-r,top,f], [r,top,f], [r,top,-f], [-r,top,-f])
  }

  star(x: number, y: number, z: number, r: number, c: number, depth = .24*r) {
    const p = (i: number): Point => {
      const d = i % 2 ? .425*r : r
      return [x-d*Math.sin(TAU*i/10), y+d*Math.cos(TAU*i/10), z]
    }
    for (let i = 0; i < 10; i++) {
      this.face(c, [x,y,z+depth], p(i), p(i+1))
      this.face(c, [x,y,z-depth], p(i+1), p(i))
    }
  }

  finish(name: string) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.data.positions, 3))
    g.setAttribute('color', new THREE.Uint8BufferAttribute(this.data.colors, 3, true))
    if(this.data.optics){
      const values=new Uint8Array(this.data.positions.length/3)
      values.set(this.data.optics)
      g.setAttribute('optics',new THREE.BufferAttribute(values,1))
    }
    g.setIndex(this.data.indices)
    g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }))
    mesh.name = name
    const group = new THREE.Group()
    group.name = name
    group.add(mesh)
    return group
  }
}
