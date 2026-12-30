import * as T from 'three'
import type {Batch} from '../render/batch.ts'
import {randomSequence,TAU} from '../math.ts'

export type P=[number,number,number]
type Ink=number|string
type Surface='plain'|'tile'|'marble'
const color=new T.Color()

function canvas(w:number,h:number){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')!
}
function texture(c:CanvasRenderingContext2D){
  const t=new T.CanvasTexture(c.canvas)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  return t
}
function stone(tile:boolean){
  const c=canvas(512,512),rng=randomSequence(120)
  const data=c.createImageData(512,512)
  for(let i=0;i<512*512;i++){
    const x=i%512,y=i>>9
    const a=tile?0:Math.sin(.041*x+.023*y+Math.sin(y*.175+x*.012)+rng()*.7)*8
    const l=238+a-rng()*(tile?35:20)
    data.data.set([l,l,l,255],i*4)
  }
  c.putImageData(data,0,0)
  for(let x=0;x<512;x+=128)for(let y=0;y<512;y+=tile?64:128){
    const u=x+(tile&&(y/64)%2?64:0)
    for(const k of [u,u-512]){
      c.fillStyle='rgba(40,25,15,'+rng()*.11+')'
      c.fillRect(k,y,128,tile?64:128)
      c.strokeStyle='rgba(50,39,23,.44)'
      c.strokeRect(k,y,128,tile?64:128)
    }
  }
  return texture(c)
}

class Paint {
  private materials=new Map<string,T.MeshBasicMaterial>()
  get(key:Surface){
    let mat=this.materials.get(key)
    if(!mat){
      const map=typeof document!=='undefined'&&key!=='plain'?stone(key==='tile'):null
      mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,map})
      this.materials.set(key,mat)
    }
    return mat
  }
}

class Buffer {
  pos:number[]=[]
  rgb:number[]=[]
  uv:number[]=[]
  idx:number[]=[]
  face(a:P,b:P,c:P,d:P,ink:Ink,k:number,u:number,v:number,upper=k){
    const n=this.pos.length/3
    this.pos.push(...a,...b,...c,...d)
    color.set(ink)
    for(const shade of [k,k,upper,upper])this.rgb.push(color.r*shade,color.g*shade,color.b*shade)
    this.uv.push(0,0,u,0,u,v,0,v)
    this.idx.push(n,n+1,n+2,n,n+2,n+3)
  }
}

// Статические детали объединяются по материалу в пределах зала или вагона.
// Величины освещённости заданы в вершинах, без источника на каждый плафон.
export class Model {
  private layers=new Map<T.Material,Buffer>()
  private paint=new Paint()
  constructor(private signs:{put(x:number,y:number,z:number,yaw:number,w:number,h:number,text:string,bg:string,fg:string):void},readonly low:boolean){}
  private buffer(m:T.Material){
    let b=this.layers.get(m)
    if(!b){b=new Buffer();this.layers.set(m,b)}
    return b
  }
  quad(a:P,b:P,c:P,d:P,ink:Ink,k=1,upper=k,tile:Surface='plain',u=1,v=1){
    this.buffer(this.paint.get(tile)).face(a,b,c,d,ink,k,u,v,upper)
  }
  // Плитка торцов входит в тот же буфер, что и мрамор зала.
  marbleEnds(faces:Batch,level:number){
    const b=this.buffer(this.paint.get('marble')),start=b.pos.length/3
    for(let i=0;i<faces.pos.length;i+=3){
      const y=faces.pos[i+1]-level,k=.68+.26*Math.min(1,y/5)
      b.pos.push(faces.pos[i],y,faces.pos[i+2])
      b.rgb.push(faces.color[i]*k,faces.color[i+1]*k,faces.color[i+2]*k)
    }
    b.uv.push(...faces.uv)
    for(const i of faces.index)b.idx.push(start+i)
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,ink:Ink,tile:Surface='plain',yaw=0){
    const u=Math.cos(yaw),v=Math.sin(yaw)
    const p=(a:number,l:number,b:number):P=>[x+(u*a*w+v*b*d)/2,y+l*h,z+(u*b*d-v*a*w)/2]
    for(const i of [-1,1]){
      this.quad(p(-1,0,i),p(1,0,i),p(1,1,i),p(-1,1,i),ink,.68,.94,tile,w/3,h/3)
      this.quad(p(i,0,-1),p(i,0,1),p(i,1,1),p(i,1,-1),ink,.51,.76,tile,d/3,h/3)
    }
    for(const i of [0,1])this.quad(p(-1,i,-1),p(1,i,-1),p(1,i,1),p(-1,i,1),ink,i?1:.65,i?1:.65,tile,w/3,d/3)
  }
  post(x:number,y:number,z:number,r:number,h:number,ink:Ink,r2=r,n=12){
    n=this.low?4:Math.min(8,n)
    const p=(i:number,l:number):P=>[x+Math.cos(TAU*i/n)*(l?r2:r),y+h*l,z+Math.sin(TAU*i/n)*(l?r2:r)]
    for(let i=0;i<n;i++){
      const k=.74+.25*Math.sin((i+1)*TAU/n)
      this.quad(p(i,0),p(i+1,0),p(i+1,1),p(i,1),ink,k*.83,k)
      if(i>0&&i<n-1&&i%2===1)this.quad(p(0,1),p(i,1),p(i+1,1),p(Math.min(n-1,i+2),1),ink)
    }
  }
  arch(x:number,y:number,z:number,r:number,h:number,d:number,ink:Ink,n=24){
    if(this.low)n=12
    const p=(j:number,t:number):P=>[x+r*Math.cos(Math.PI*j/n),y+h*Math.sin(Math.PI*j/n),z+t*d]
    const lit=(i:number)=>.82+.58*(1-Math.sin(Math.PI*i/n))**4
    for(let i=0;i<n;i++)this.quad(p(i,0),p(i,1),p(i+1,1),p(i+1,0),ink,lit(i),lit(i+1))
  }
  sign(x:number,y:number,z:number,w:number,h:number,yaw:number,text:string,bg='#273443',fg='#fff8dc'){
    this.signs.put(x,y-h/2,z,yaw,w,h,text,bg,fg)
  }
  group(){
    const group=new T.Group()
    for(const [mat,b] of this.layers){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3))
      g.setAttribute('color',new T.Float32BufferAttribute(b.rgb,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
      g.setIndex(b.idx)
      group.add(new T.Mesh(g,mat))
    }
    this.layers.clear()
    return group
  }
}
