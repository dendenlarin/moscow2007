import * as T from 'three'
import {dist2, type Vec} from '../math.ts'
import {Batch,white,type P3} from './batch.ts'

export type Address=Vec&{name:string;y:number;ux:number;uz:number;w?:number;h?:number}
const cols=2,rows=16,units=cols*rows

/** Переиспользуем одну небольшую текстуру на все видимые с дороги таблички.
 * Номер добавляется, когда улица на фасаде совпала с адресом дома. */
export class Plates {
  private mesh:T.Mesh
  private canvas=document.createElement('canvas')
  private map:T.CanvasTexture
  private slots=new Map<string,number>()
  private last:Address[]=[]
  constructor(root:T.Group){
    this.canvas.width=512
    this.canvas.height=640
    const map=this.map=new T.CanvasTexture(this.canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    this.mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({map,alphaTest:.32}))
    this.mesh.visible=false
    this.mesh.name='Указатели'
    root.add(this.mesh)
  }
  private draw(name:string,slot:number){
    const c=this.canvas.getContext('2d')!
    const x=slot%cols*256,z=Math.floor(slot/cols)*40
    if(name.startsWith('@')){
      const [,back,ink,label,font]=name.split('|')
      // Отдельные буквы на стене остаются в том же атласе, что и щиты.
      if(back){
        c.fillStyle=back
        c.fillRect(x,z,256,40)
      }else c.clearRect(x,z,256,40)
      c.textAlign='center'
      c.font=font||'bold 29px Arial'
      c.fillStyle=ink
      c.fillText(label,x+128,z+30,243)
      this.map.needsUpdate=true
      return
    }
    c.fillStyle='#122e64'
    c.fillRect(x,z,256,40)
    c.strokeStyle='#e2f2ff'
    c.lineWidth=1.6
    c.strokeRect(x+3,z+3,250,34)
    c.fillStyle='#f9fbfe'
    c.font='bold 22px Arial'
    c.textAlign='center'
    const [street,no]=name.split('|')
    const room=no?Math.min(104,Math.max(45,18*no.length+14)):0
    c.fillText(street.toUpperCase(),x+128-room/2,z+28,237-room)
    if(no){
      c.fillRect(x+250-room,z+5,1.4,30)
      c.font='bold 27px Arial'
      c.fillText(no.toUpperCase(),x+250-room*.5,z+29,room-6)
    }
    this.map.needsUpdate=true
  }
  update(p:Vec,available:Address[]){
    const near=available.filter(o=>dist2(p,o)<100**2)
    if(near.length===this.last.length&&near.every((v,i)=>this.last[i]===v))return
    this.last=near
    this.mesh.visible=!!near.length
    if(!near.length)return
    const keep=new Set(near.map(o=>o.name))
    if(this.slots.size+keep.size>units){
      for(const key of this.slots.keys())if(!keep.has(key))this.slots.delete(key)
    }
    const b=new Batch()
    for(const a of near){
      if(!this.slots.has(a.name)){
        if(this.slots.size>=units)continue
        const occupied=new Set(this.slots.values())
        let index=0
        while(occupied.has(index))index++
        this.slots.set(a.name,index)
        this.draw(a.name,index)
      }
      const slot=this.slots.get(a.name)!
      const point=(d:number,h:number):P3=>[a.x+d*a.ux,a.y+h,a.z+d*a.uz]
      const w=(a.w??3.56)*.5,h=a.h??.56
      b.quad(point(-w,0),point(w,0),point(w,h),point(-w,h),white,0,
        1/cols-.005,1/rows-.002,slot%cols/cols+.0025,1-(1+Math.floor(slot/cols))/rows+.001)
    }
    this.mesh.geometry.dispose()
    this.mesh.geometry=b.geometry()
  }
}
