import {ShapeUtils,Vector2} from 'three'
import {Model,TAU,type Point} from './geometry.ts'
import plans from './cathedral-plans.json'

export type CoreId=keyof typeof plans
export const ivory=0xf4e6cc, stone=0xcbbaa2, light=0xfff2d9,grey=0x9e9186,
  gilt=0xf2bd47,bronze=0xad7431,pine=0x266a5e,lead=0x44565b,shade=0x373230,
  glass=0x415259,ochre=0xe6b464,sand=0xefd197,earth=0xb08e71
type Loop=number[][]
type Footprint=CoreId|{p:Loop;holes?:Loop[]}

/** Один набор рёбер для цоколя, стен и завершающих поясов. Локальная
 * ось Z обращена на улицу или в соответствующий внутренний двор. */
export function perimeter(m:Model,id:Footprint,fn:(m:Model,l:number,inside:boolean,i:number)=>void){
  const plan=typeof id==='string'?plans[id]:id
  function walk(ring:Loop,court:boolean){
    let area=0
    for(let i=0,j=ring.length-1;i<ring.length;j=i++)area+=ring[j][0]*ring[i][1]-ring[i][0]*ring[j][1]
    const reverse=area>0!==court
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [x,z]=ring[reverse?i:j],[u,v]=ring[reverse?j:i]
      const len=Math.hypot(u-x,v-z)
      if(len<.02)continue
      fn(m.at((x+u)/2,0,(z+v)/2,Math.atan2(z-v,u-x)),len,court,i)
    }
  }
  walk(plan.p,false)
  for(const hole of plan.holes??[])walk(hole,true)
}

export function roof(m:Model,id:Footprint,y:number,c:number){
  const v=(p:Loop)=>p.map(([x,z])=>new Vector2(x,z))
  const {p,holes=[]}=typeof id==='string'?plans[id]:id
  const points=[...p,...holes.flat()].map(([x,z]):Point=>[x,y,z])
  for(const [a,b,d] of ShapeUtils.triangulateShape(v(p),holes.map(v)))m.face(c,points[d],points[b],points[a])
}

/** Тонкие полочки рисуем с трёх сторон. Тыльная грань всегда
 * примыкает к фасаду. Верх утоплен на несколько сантиметров в стену. */
export function belt(m:Model,w:number,y:number,d:number,h:number,c:number,up=c){
  const x=w*.5
  m.face(c,[-x,y,d],[x,y,d],[x,y+h,d],[-x,y+h,d])
  m.face(up,[-x,y+h,d],[x,y+h,d],[x,y+h,-.04],[-x,y+h,-.04])
  m.face(grey,[-x,y,-.04],[x,y,-.04],[x,y,d],[-x,y,d])
}

export function flag(m:Model,y:number,h:number,w:number){
  m.cyl(0,y,0,.065*h/7,h,0xc3bdb3,7,.056*h/7)
  const n=7
  for(let i=0;i<3;i++){
    const c=[0xfff8ec,0x163597,0xcd2d2b][i]
    const point=(k:number,j:number):Point=>[w*k/n,y+h-w*(i+j)*.213-.26*k/n,.46*Math.sin(k*1.04)]
    for(let k=0;k<n;k++){
      const a=point(k,1),b=point(k+1,1),d=point(k+1,0),e=point(k,0)
      m.face(c,a,b,d,e)
      m.face(c,e,d,b,a)
    }
  }
}

export function cross(m:Model,y:number,h:number){
  const r=h*.037
  m.cyl(0,y,0,r,h,gilt,6,r*.67)
  m.oval(0,y+.038*h,0,r*2.7,r*2.7,r*2.7,gilt,6)
  m.box(0,y+h*.63,0,h*.53,r*1.5,r*1.6,0xffdb87)
  m.box(0,y+h*.85,0,h*.22,r*1.4,r*1.6,gilt)
  m.beam([-h*.14,y+h*.34,0],[h*.14,y+h*.25,0],r*1.4,gilt)
}

export function head(m:Model,y:number,r:number,h:number,grey=false){
  const profile:[number,number][]=[[0,.84],[.16,1.01],[.32,.99],[.53,.81],[.66,.53],[.83,.21],[1,.046]]
  const paint=grey?[0x889299,0x9ea5a4,0xb7bbb4,0xa0aaa6]:[0xe0a12a,0xf2ba40,0xffcf5a,0xe9a933]
  const n=r>3.1?24:12
  m.lathe(0,0,profile.map(([u,v])=>[y+u*h,r*v]),n,(k,j)=>paint[(k+j%2)%4],Math.PI/n)
  m.cyl(0,y-.16,0,r*.91,.22,grey?lead:bronze,n)
}

export function barrel(m:Model,y:number,h:number,r:number,n=10){
  m.cyl(0,y,0,r,h,light,n*2)
  m.cyl(0,y+h-.76,0,r+.14,.26,stone,n*2)
  m.cyl(0,y+h-.35,0,r+.23,.42,ivory,n*2)
  const w=Math.min(r*.31,2.4*r/n)
  m.around(n,r,f=>{
    f.archPanel(0,y+h*.21,.014,w*1.4,h*.58,stone,4)
    f.archPanel(0,y+h*.236,.034,w*.68,h*.527,shade,4)
  },TAU/(n*2))
}
