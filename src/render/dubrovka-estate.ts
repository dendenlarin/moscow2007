import {area} from '../math.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import type {Elevation} from './architecture.ts'
import {METAL,SASH,tint,type Batch,type P3} from './batch.ts'
import type {Decor} from './streets.ts'

// У каждой вершины карниза своя точка на ломаном коньке. На торцах
// два ската сходятся в одну точку. Общая сетка не закрывает двор.
export function foldedRoof(b:Batch,f:Feature,ridge:P3[],joint:number[],tone:number){
  const p=f.p,n=p.length/2,reverse=area(p)>0
  const edge=(i:number):P3=>[p[2*i],f.height,p[2*i+1]]
  for(let i=0,j=n-1;i<n;j=i++){
    const l=reverse?i:j,r=reverse?j:i
    const a=edge(l),c=edge(r),u=ridge[joint[l]],v=ridge[joint[r]]
    const w=Math.hypot(a[0]-c[0],a[2]-c[2])
    if(u===v)b.triangle(a,c,u,tone,METAL,w/5,1.3)
    else b.quad(a,c,v,u,tone,METAL,w/5,1.3)
  }
}

export function atGrade(a:Elevation,x=0,d=0){
  const [u,,v]=a.pt(x,0,d)
  return ground(u,v)-(a.b.level??0)
}

// Отлив, плоскость стекла и откосы. В первом ряду виден срез проёма,
// у верхних окон вместо четырёх отдельных граней остаётся общая рама.
export function sash(a:Elevation,x:number,y:number,w:number,h:number,frame:number,deep=false){
  const r=w/2
  if(deep){
    const l=x-r,k=x+r
    const side=tint(frame,.76)
    a.b.quad(a.pt(l-.1,y-.09,.145),a.pt(l,y,.052),a.pt(l,y+h,.052),a.pt(l-.1,y+h+.09,.145),side)
    a.b.quad(a.pt(k,y,.052),a.pt(k+.1,y-.09,.145),a.pt(k+.1,y+h+.09,.145),a.pt(k,y+h,.052),side)
    a.b.quad(a.pt(l,y+h,.052),a.pt(k,y+h,.052),a.pt(k+.1,y+h+.09,.145),a.pt(l-.1,y+h+.09,.145),tint(frame,.53))
    a.box(x,y-.09,.119,w+.26,.09,.28,frame)
  }else a.panel(x,y-.07,.035,w+.15,h+.14,frame)
  a.glass(x,y,.052,w,h,1,1,0x939fa1,SASH)
}

// Срезы по биссектрисе совмещают верх и низ тяги у обоих углов.
// Стены передаются подряд, слева направо при взгляде с улицы.
export function cornice(faces:{a:Elevation;w:number}[],y:number,h:number,depth:number,paint:number){
  for(const [i,{a,w}] of faces.entries()){
    const l=faces[i-1]?.a.turn??a.turn,r=faces[i+1]?.a.turn??a.turn
    const x=-w/2+depth*Math.tan((l-a.turn)/2),u=w/2+depth*Math.tan((r-a.turn)/2)
    const p=a.pt(x,y,depth),q=a.pt(u,y,depth),s=a.pt(x,y+h,depth),t=a.pt(u,y+h,depth)
    a.b.quad(a.pt(-w/2,y,0),a.pt(w/2,y,0),q,p,tint(paint,.62))
    a.b.quad(p,q,t,s,paint)
    a.b.quad(s,t,a.pt(w/2,y+h,0),a.pt(-w/2,y+h,0),paint)
    if(i===0)a.b.quad(a.pt(-w/2,y,0),p,s,a.pt(-w/2,y+h,0),paint)
    if(i===faces.length-1)a.b.quad(q,a.pt(w/2,y,0),a.pt(w/2,y+h,0),t,paint)
  }
}

// Низкие крестовые ограды видны на фото 2008 г. у двух концов
// Большого Симоновского. Стойки и диагонали повторяют склон.
export function crossFence(a:Elevation,d:Decor,width:number,count:number){
  const green=0x32634d,ochre=0xc6a044
  const pitch=width/count
  for(let i=0;i<=count;i++){
    const x=i*pitch
    a.box(x,-.11,0,.074,.77,.074,green)
    if(i===count)break
    for(const y of [.12,.58])a.beam(x+.032,y,0,x+pitch-.032,y,0,.043,green)
    for(const s of [-1,1])a.beam(x+.032,.35+.22*s,.016*s,x+pitch-.032,.35-.22*s,.016*s,.026,green)
    a.box(x+pitch/2,.22,.025,.04,.26,.04,ochre)
  }
  const p=a.at(width/2,0)
  d.obstacles.push({x:p.x,z:p.z,w:width,d:.09,heading:-a.turn})
}
