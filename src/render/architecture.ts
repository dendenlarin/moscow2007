import {TAU,area,type Ring} from '../math.ts'
import type {Feature} from '../world/tiles.ts'
import type {Address} from './plates.ts'
import {Batch,FELT,GRAIN,MASONRY,PLAIN,PANE,METAL,SHOWCASE,tint,type P3,type Paint} from './batch.ts'

/** Метры на фасаде. Локальная ось X направлена вправо, Z — от здания к зрителю.
 * Все детали сразу складываются в общий буфер квартала. */
export class Elevation {
  private u:number
  private v:number
  constructor(readonly b:Batch,readonly x:number,readonly z:number,readonly turn:number) {
    this.u=Math.cos(turn)
    this.v=Math.sin(turn)
  }
  pt(x:number,y:number,d:number):P3 {
    return [this.x+this.u*x+this.v*d,y,this.z-this.v*x+this.u*d]
  }
  at(x:number,d:number,angle=0) {
    const [u,,v]=this.pt(x,0,d)
    return new Elevation(this.b,u,v,this.turn+angle)
  }
  tag(out:Address[],x:number,y:number,d:number,name:string,w?:number,h?:number){
    const [u,,v]=this.pt(x,0,d)
    out.push({x:u,y,z:v,ux:this.u,uz:-this.v,name,w,h})
  }
  sign(out:Address[],x:number,y:number,d:number,w:number,h:number,text:string,bg='#413736',ink='#ffdfa8',font=''){
    this.tag(out,x,y,d,['@',bg,ink,text,font].join('|'),w,h)
  }
  panel(x:number,y:number,d:number,w:number,h:number,c:Paint,tile=PLAIN,
        u=1,v=1,s=0,t=0,upper?:Paint){
    this.b.quad(this.pt(x-w/2,y,d),this.pt(x+w/2,y,d),this.pt(x+w/2,y+h,d),
      this.pt(x-w/2,y+h,d),c,tile,u,v,s,t,upper)
  }
  masonry(x:number,y:number,d:number,w:number,h:number,c:Paint){
    this.panel(x,y,d,w,h,tint(c,.73),MASONRY,w/1.26,h/.64,0,0,c)
  }
  box(x:number,y:number,d:number,w:number,h:number,depth:number,c:Paint,top:Paint=c){
    const [a,,b]=this.pt(x,y,d)
    this.b.box(a,y,b,w,h,depth,c,-this.turn,top)
  }
  /** Фриз со свисающим нижним краем, видным с тротуара. */
  ledge(x:number,y:number,d:number,w:number,h:number,depth:number,c:Paint){
    this.box(x,y,d,w,h,depth,c)
    const l=x-w/2,r=x+w/2,a=d-depth/2,b=d+depth/2
    this.b.quad(this.pt(l,y,a),this.pt(r,y,a),this.pt(r,y,b),this.pt(l,y,b),tint(c,.56))
  }
  beam(x:number,y:number,z:number,u:number,v:number,t:number,w:number,c:Paint){
    this.b.beam(this.pt(x,y,z),this.pt(u,v,t),w,c)
  }
  disk(x:number,y:number,d:number,r:number,c:Paint,ry=r,sides=16) {
    const p=(n:number)=>this.pt(x+Math.cos(n)*r,y+Math.sin(n)*ry,d)
    for(let i=0;i<sides;i++)this.b.triangle(this.pt(x,y,d),p(TAU*i/sides),p(TAU*(i+1)/sides),c)
  }
  arc(x:number,y:number,d:number,r:number,w:number,c:Paint,ry=r,from=0,to=Math.PI,steps=16) {
    const p=(n:number,k:number)=>this.pt(x+Math.cos(n)*(r+k),y+Math.sin(n)*(ry+k),d)
    for(let i=0;i<steps;i++){
      const a=from+(to-from)*i/steps,b=from+(to-from)*(i+1)/steps
      this.b.quad(p(a,0),p(a,w),p(b,w),p(b,0),c)
    }
  }
  /** Каменная колонна с основанием, сужением ствола и капителью. */
  column(x:number,y:number,d:number,r:number,h:number,c:Paint,n=10){
    const collar=(bottom:number,top:number,r1:number,r2:number,color:Paint)=>{
      const p=(i:number,dy:number,w:number)=>{
        const angle=i*TAU/n
        return this.pt(x+Math.cos(angle)*r*w,y+dy,d+Math.sin(angle)*r*w)
      }
      for(let i=0;i<n;i++)this.b.quad(p(i+1,bottom,r1),p(i,bottom,r1),p(i,top,r2),p(i+1,top,r2),color)
    }
    const a=Math.min(h*.18,r*1.35)
    this.box(x,y,d,2.66*r,a*.41,2.66*r,c)
    collar(.41*a,.76*a,1.31,1,c)
    collar(.76*a,.95*a,1.12,1.12,tint(c,.9))
    collar(.95*a,h-a,1,.84,c)
    collar(h-a,h-.62*a,1,1.05,c)
    collar(h-.62*a,h-.24*a,1,1.39,c)
    this.box(x,y+h-.24*a,d,2.7*r,.24*a,2.7*r,c)
  }
  glass(x:number,y:number,d:number,w:number,h:number,cols=1,rows=1,tone:Paint=0x323132,pane=PANE) {
    this.panel(x,y,d,w,h,tone,pane,cols,rows,Math.round(this.x+x*7),Math.round(this.z+y*3))
  }
  // Витрины нумеруются слева направо сверху вниз. UV идут от нижнего левого угла.
  display(x:number,y:number,d:number,w:number,h:number,slot:number,s=0,t=0,u=1,v=1,color=0xffffff){
    this.panel(x,y,d,w,h,color,SHOWCASE,u,v,slot%4+s,5-Math.floor(slot/4)+t)
  }
  window(x:number,y:number,d:number,w:number,h:number,frame:Paint,arched=false,pane=PANE) {
    const top=y+h,jamb=Math.min(.13,w*.078)
    if(arched){
      const ry=w*.38
      this.disk(x,top,d,w*.5+jamb,frame,ry+jamb)
      this.disk(x,top,d+.025,w*.5,0x293340,ry)
      this.arc(x,top,d+.055,w*.5,jamb,frame,ry)
    }
    this.panel(x,y-jamb,d,w+jamb*2,h+jamb+(arched?0:jamb),frame)
    this.panel(x,y,d+.02,w,h,0x302a25)
    this.glass(x,y+.045,d+.044,w-.1,h-.1,1,1,0x35312f,pane)
    this.ledge(x,y-jamb,d,w+jamb*3,jamb,.35,frame)
  }
  rail(x:number,y:number,d:number,w:number,h:number,c:Paint,spacing=.22) {
    this.box(x,y+h,d,w,.075,.09,c)
    this.panel(x,y+.12,d,w,.05,c)
    const count=Math.ceil(w/spacing)
    for(let i=0;i<=count;i++)this.panel(x+w*(i/count-.5),y,d+.012,.044,h,c)
  }
  pediment(x:number,y:number,d:number,w:number,h:number,c:Paint,surface:Paint) {
    this.b.triangle(this.pt(x-w/2,y,d),this.pt(x+w/2,y,d),this.pt(x,y+h,d),surface,GRAIN,w/4,h/4)
    for(const s of [-1,1]){
      this.beam(x+s*w/2,y,d,x,y+h,d,.42,c)
      this.beam(x+s*(w/2+.24),y+.33,d,x,y+h+.43,d,.23,c)
      this.beam(x+s*(w/2-.83),y,d+.03,x,y+h-.36,d+.03,.15,c)
    }
    this.ledge(x,y-.19,d,w+.4,.3,.78,c)
  }
  star(x:number,y:number,d:number,r:number,c:Paint) {
    const p=(i:number)=>{
      const a=Math.PI*.5+i*TAU/10,k=i%2?r*.41:r
      return this.pt(x+Math.cos(a)*k,y+Math.sin(a)*k,d)
    }
    for(let i=0;i<10;i++)this.b.triangle(this.pt(x,y,d+r*.32),p(i),p(i+1),c)
  }
}

export const eachWall=(b:Batch,p:Ring,fn:(a:Elevation,w:number,i:number)=>void)=>{
  const reverse=area(p)<0
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const a=reverse?j:i,v=reverse?i:j
    const dx=p[v]-p[a],dz=p[v+1]-p[a+1],w=Math.hypot(dx,dz)
    if(w<.075)continue
    fn(new Elevation(b,p[a]+dx/2,p[a+1]+dz/2,Math.atan2(-dz,dx)),w,i)
  }
}

// Входы и стыки подъездов разбивают длинную стену на короткие звенья.
// Торец должен иметь повороты в обоих концах, а не только малую длину.
export function betweenCorners(p:Ring,i:number){
  const n=p.length,j=(i+n-2)%n
  const dx=p[i]-p[j],dz=p[i+1]-p[j+1]
  const turn=(k:number,l:number)=>{
    const u=p[k]-p[l],v=p[k+1]-p[l+1]
    return (u*dz-v*dx)**2>.035*(u*u+v*v)*(dx*dx+dz*dz)
  }
  return turn((i+2)%n,i)&&turn(j,(j+n-2)%n)
}

/** У одной двери могут оказаться две соседние секции стены.
 * Отступы окон и наружных труб считаются в плоскости каждой из них. */
export function doorwayOffsets(b:Batch,f:Feature){
  const doors:Array<[number,number]>=[]
  const p=f.entrances??f.estimatedDoors
  if(p){
    const forward=area(f.p)>0
    eachWall(b,f.p,(a,w,i)=>{
      for(let k=0;k<p.length;k+=2)if(p[k]===i/2){
        const [u,,v]=a.pt((forward?1:-1)*(w*.5-p[k+1]*.1),0,0)
        doors.push([u,v])
      }
    })
  }
  return (a:Elevation,w:number)=>{
    const entries:number[]=[]
    const c=Math.cos(a.turn),s=Math.sin(a.turn)
    for(const [u,v] of doors){
      const x=(u-a.x)*c-(v-a.z)*s
      if(Math.abs(x)<w*.5+2.25&&Math.abs((u-a.x)*s+(v-a.z)*c)<.23)entries.push(x)
    }
    return entries
  }
}

/** Используем точный многоугольник, включая проёмы дворов.
 * Отдельный декор и рельеф достраиваются поверх этой оболочки. */
export function shell(b:Batch,f:Feature,wall:Paint,cap:Paint,roof:Paint,face=GRAIN,levels=1){
  const h=f.height
  b.walls(f.p,-.13,h+.13,tint(wall,.72),face,face===GRAIN?5:12.48,levels,wall)
  if(f.holes)for(const p of f.holes){
    b.walls(p,0,h,tint(wall,.62),face,face===GRAIN?5:12.48,levels,wall,true)
    b.walls(p,h-.4,.44,cap,METAL,10,1,undefined,true)
  }
  b.plane(f.p,h+.015,roof,FELT,12,0,0,f.holes)
  b.walls(f.p,h-.35,.38,cap)
}
