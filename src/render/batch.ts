import * as T from 'three'
import {ground,relief} from '../world/relief.ts'
import {drape,type Point} from './surface.ts'
import { area, type Ring } from '../math.ts'

export type P3 = [number,number,number]
export type Paint = number | T.Color
export const ASPHALT=0, SLABS=1, MEADOW=2, FELT=3, EMPIRE=4, STALIN=5, BRICK=6, PANEL=7,
  METAL=8, GLASS=9, SHOPS=10, GRAIN=11, RIPPLE=12, FIELD=13, BANNER=14, PLAIN=15, ADVERT=16,
  PANE=17, LIT=18, MASONRY=19, SHOWCASE=20, OFFICE=21, SASH=22,
  WINDOWS=23, BRICK_WINDOWS=24, BARE=25, BARE_BRICK=26, LOGGIA=27, CURTAIN=28, VACANT=29,
  PARAPET=30, ROAD=31, MARKING=32, KERB=33, DRAIN=34, BARK=35, POSTER=36
export const white=0xffffff
const colors = new Map<number,T.Color>()
export function rgb(p: Paint) {
  if (typeof p !== 'number') return p
  let c=colors.get(p)
  if (!c) {
    c=new T.Color(p)
    colors.set(p,c)
  }
  return c
}
export const tint = (p: Paint, f: number) => rgb(p).clone().multiplyScalar(f)
const tri = new T.Vector3(), edge = new T.Vector3()
const normal = (a: P3,b: P3,c: P3) => tri.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    .cross(edge.set(c[0]-a[0],c[1]-a[1],c[2]-a[2])).normalize()

/** Вся статическая непрозрачная геометрия ячейки в одном буфере с атласом. */
export class Batch {
  // null — повторять уклон земли, число — единая отметка для здания или дерева.
  level:number|null=0
  profile?: (x:number,z:number)=>number
  pos: number[]=[]
  color: number[]=[]
  normal: number[]=[]
  uv: number[]=[]
  tile: number[]=[]
  index: number[]=[]

  get size() { return this.tile.length }
  put(v: P3|Point, c: Paint, nx: number,ny: number,nz: number,tile: number,u: number,w: number) {
    const col=rgb(c)
    const base=this.level??ground(v[0],v[2])
    this.pos.push(v[0],v[1]+base+(this.profile?this.profile(v[0],v[2]):0),v[2])
    this.color.push(col.r,col.g,col.b)
    this.normal.push(nx,ny,nz)
    this.uv.push(u,w)
    this.tile.push(tile)
  }
  quad(a: P3,b: P3,c: P3,d: P3, color: Paint, tile=PLAIN, u=1,v=1, u0=0,v0=0, upper?: Paint) {
    const n=normal(a,b,c), i=this.size
    if(this.level===null && n.y>.72 && tile!==PLAIN && !upper){
      drape(this,[[...a,u0,v0],[...b,u0+u,v0],[...c,u0+u,v0+v],[...d,u0,v0+v]],color,tile)
      return
    }
    this.put(a,color,n.x,n.y,n.z,tile,u0,v0)
    this.put(b,color,n.x,n.y,n.z,tile,u0+u,v0)
    this.put(c,upper??color,n.x,n.y,n.z,tile,u0+u,v0+v)
    this.put(d,upper??color,n.x,n.y,n.z,tile,u0,v0+v)
    this.index.push(i,i+1,i+2,i,i+2,i+3)
  }
  triangle(a: P3,b: P3,c: P3, color: Paint, tile=PLAIN,u=1,v=1) {
    const n=normal(a,b,c), i=this.size
    this.put(a,color,n.x,n.y,n.z,tile,0,0)
    this.put(b,color,n.x,n.y,n.z,tile,u,0)
    this.put(c,color,n.x,n.y,n.z,tile,u*.5,v)
    this.index.push(i,i+1,i+2)
  }
  /** Стороны направлены наружу для положительной площади в XZ. */
  walls(p: Ring, y: number, h: number, c: Paint, tile=PLAIN, repeat=10, levels=1, top?: Paint, interior=false) {
    const reverse = (area(p)<0)!==interior
    for (let i=0,j=p.length-2;i<p.length;j=i,i+=2) {
      const a=reverse?i:j,b=reverse?j:i
      const x=p[a],z=p[a+1],u=p[b],v=p[b+1]
      const w=Math.hypot(u-x,v-z)
      if (w<.05) continue
      this.quad([u,y,v],[x,y,z],[x,y+h,z],[u,y+h,v],c,tile,w/repeat,levels,0,0,top)
    }
  }
  plane(p: Ring, y: number, col: Paint, tile=PLAIN, size=12, shiftX=0, shiftZ=0,holes?: Ring[]) {
    if(p.length<6) return
    const base=this.size
    const surface:Point[]=[]
    const vertices=(loop:Ring)=>{
      const points:T.Vector2[]=[]
      for(let i=0;i<loop.length;i+=2) {
        const x=loop[i],z=loop[i+1]
        if(this.level===null)surface.push([x,y,z,(x-shiftX)/size,(shiftZ-z)/size])
        else this.put([x,y,z],col,0,1,0,tile,(x-shiftX)/size,(shiftZ-z)/size)
        points.push(new T.Vector2(x,z))
      }
      return points
    }
    const idx=T.ShapeUtils.triangulateShape(vertices(p),holes?.map(vertices)??[])
    for (const [a,b,c] of idx){
      if(this.level===null)drape(this,[surface[a],surface[c],surface[b]],col,tile)
      else this.index.push(base+a,base+c,base+b)
    }
  }
  disk(x: number,y: number,z: number, r: number,col: Paint,tile=PLAIN, scale=12,n=16) {
    const base=this.size
    // Малые стыки дорожек тоже нужно обрезать у кромки лестницы.
    if(this.level===null && (r>1||y<.035&&relief?.cuts.nearStairs(x,z,x,z,r))){
      const loop:Point[]=[]
      for(let i=0;i<n;i++){
        const theta=i*Math.PI*2/n
        const u=x+r*Math.cos(theta),v=z-r*Math.sin(theta)
        loop.push([u,y,v,u/scale,-v/scale])
      }
      drape(this,loop,col,tile)
      return
    }
    this.put([x,y,z],col,0,1,0,tile,x/scale,-z/scale)
    for (let i=0;i<n;i++) {
      const t=i*Math.PI*2/n
      const u=x+r*Math.cos(t),v=z-r*Math.sin(t)
      this.put([u,y,v],col,0,1,0,tile,u/scale,-v/scale)
      this.index.push(base,base+i+1,base+(i+1)%n+1)
    }
  }
  box(x: number,y: number,z: number,w: number,h: number,d: number,col: Paint,heading=0,top=col) {
    const cs=Math.cos(heading),sn=Math.sin(heading)
    const vx=cs*w*.5,vz=sn*w*.5,wx=-sn*d*.5,wz=cs*d*.5
    const a:P3=[x-vx+wx,y+h,z-vz+wz], b:P3=[x+vx+wx,y+h,z+vz+wz],
      c:P3=[x+vx-wx,y+h,z+vz-wz],e:P3=[x-vx-wx,y+h,z-vz-wz]
    if (h>0) {
      const lower = (p:P3):P3=>[p[0],y,p[2]]
      this.quad(lower(a),lower(b),b,a,col)
      this.quad(lower(b),lower(c),c,b,col)
      this.quad(lower(c),lower(e),e,c,col)
      this.quad(lower(e),lower(a),a,e,col)
    }
    this.quad(a,b,c,e,top)
  }
  /** Прямой брус с квадратным сечением, в том числе с уклоном. */
  beam(a:P3,b:P3,width:number,col:Paint,tile=PLAIN) {
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const len=Math.hypot(x,z)
    if(len<.01){
      this.box(a[0],Math.min(a[1],b[1]),a[2],width,Math.abs(y),width,col)
      return
    }
    const w=width*.5
    const u=-z/len*w,v=x/len*w,t=w/Math.hypot(len,y)
    const ix=x*y/len*t,iy=-len*t,iz=z*y/len*t
    const edge=(p:P3,s:number,q:number):P3=>[p[0]+u*s+ix*q,p[1]+iy*q,p[2]+v*s+iz*q]
    const a0=edge(a,1,1),a1=edge(a,-1,1),a2=edge(a,-1,-1),a3=edge(a,1,-1)
    const b0=edge(b,1,1),b1=edge(b,-1,1),b2=edge(b,-1,-1),b3=edge(b,1,-1)
    const repeats=tile===KERB?Math.max(1,Math.round(len)):1
    this.quad(a0,a1,b1,b0,col,tile,1,repeats)
    this.quad(a1,a2,b2,b1,col,tile,1,repeats)
    this.quad(a2,a3,b3,b2,col,tile,1,repeats)
    this.quad(a3,a0,b0,b3,col,tile,1,repeats)
  }
  /** Прямая полоса с известной высотой на обоих концах. */
  strip(ax: number,az: number,bx: number,bz: number, ay: number,by: number,
    width: number, col: Paint, tile=PLAIN, u=1,v=1,u0=0,v0=0) {
    const dx=bx-ax,dz=bz-az
    const k=width*.5/(Math.sqrt(dx*dx+dz*dz)||1)
    const x=-dz*k,z=dx*k
    this.quad([ax-x,ay,az-z],[ax+x,ay,az+z],[bx+x,by,bz+z],[bx-x,by,bz-z],col,tile,u,v,u0,v0)
  }
  geometry() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normal,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('tile',new T.Uint8BufferAttribute(this.tile,1))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    return g
  }
}
