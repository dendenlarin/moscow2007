import {mix} from '../math.ts'
import {kotlovkaEast51,kotlovkaEastHome} from '../world/kotlovka-east.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE,FELT,GRAIN,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import {mappedDoors} from './residential.ts'
import type {Address} from './plates.ts'

// Показываем конструкцию балкона, без бытовых деталей и остекления.
// Стойки до земли относятся только к II-32. Вдали остаются те же
// ряды плит на этажах со второго по пятый.
function stack(a:Elevation,x:number,base:number,step:number,posts:boolean,near:boolean){
  const half=posts?1.34:1.21,d=.82
  if(posts)for(const side of [-1,1]){
    const u=x+side*(half-.1)
    const [px,,pz]=a.pt(u,0,d-.07),y=ground(px,pz)-.12
    if(near)a.box(u,y,d-.07,.16,base+4*step-y,.16,0xbeb9ad)
    else a.panel(u,y,d-.07,.16,base+4*step-y,0xbeb9ad)
  }
  for(let n=1;n<5;n++){
    const y=base+n*step
    a.panel(x,y,d,2*half,.9,0xc0bbb0)
    if(!near)continue
    a.ledge(x,y-.13,d/2,2*half+.06,.13,d+.04,0xe0dcd1)
    for(const s of [-1,1])a.at(x+s*half,d/2,s*Math.PI/2).panel(0,y,0,d,.9,0xa7a49b)
  }
}

// Здесь перепад вдоль стены достигает 4,7 м. Секции опираются
// на свои отметки, их крайние грани остаются на архивном контуре.
function sections(f:Feature,count:number,stepped:boolean){
  const q=f.p,start=Math.hypot(q[2]-q[0],q[3]-q[1])>30?2:0
  const side=(k:number,j:number)=>{
    const a=(start+6-k)%8,b=(start+k)%8
    return [mix(q[a],q[b],j/count),mix(q[a+1],q[b+1],j/count)]
  }
  const level=ground(f.x,f.z)
  return Array.from({length:count},(_,j)=>{
    const p=[...side(0,j+1),...side(2,j+1),...side(2,j),...side(0,j)]
    const x=(p[0]+p[4])/2,z=(p[1]+p[5])/2
    const base=stepped?ground(x,z):level
    const bottom=Math.min(...[0,2,4,6].map(k=>ground(p[k],p[k+1])))-.28
    return {p,base,bottom,top:base+f.height}
  })
}

/** Серия и число секций определяют ритм обеих продольных стен.
 * Двери и надписи без адресной привязки не создаём. */
export function kotlovkaEastBuilding(b:Batch,f:Feature,plates?:Address[]){
  if(kotlovkaEast51(f)){
    const p=f.p
    const base=ground(f.x,f.z),bottom=Math.min(...[0,2,4,6].map(k=>ground(p[k],p[k+1])))-.28
    b.level=0
    b.walls(p,bottom,base+f.height-bottom,0xbfb9ad,GRAIN,5,2)
    b.plane(p,base+f.height,0x646c69,FELT,7)
    // Продольный фасад к улице. Две поверхности остекления, без
    // разбивки на двери, переплёты или витрины конкретного заведения.
    eachWall(b,p,(a,w,k)=>{
      if(k!==6)return
      for(const y of [base+1.15,base+4.85])a.glass(0,y,.025,w-1.6,2.52)
    })
    b.level=null
    return true
  }
  const home=kotlovkaEastHome(f)
  if(!home)return false
  const ii=home.design==='II-32',count=home.no==='20'||home.no==='22'?3:4
  const gable=!ii&&f.house?.roof===3
  const parts=sections(f,count,ii||gable),cols=ii?5:6,step=ii?2.8:2.72,span=5*step
  const paint=ii?0xdedacc:0xd9d6c9,shade=tint(paint,.76)
  b.level=0
  for(const [j,{p,base:grade,bottom,top:peak}] of parts.entries()){
    const top=gable?peak-.94:peak
    const base=grade+1.15,eave=base+span
    if(gable){
      // Винокурова 26 к2 и 28 к3. Низкий конёк ранней 1-515.
      // Два ската без промежуточных фронтонов, верх на отметке карты.
      const pt=(i:number):P3=>[p[i],top,p[i+1]]
      const ridge=(i:number):P3=>[(p[i]+p[i+2])/2,peak,(p[i+1]+p[i+3])/2]
      const l=ridge(4),r=ridge(0)
      b.quad(pt(0),pt(6),l,r,0x646c69,FELT,3,1)
      b.quad(pt(4),pt(2),r,l,0x646c69,FELT,3,1)
      if(!j)b.triangle(pt(6),pt(4),l,paint)
      if(j===count-1)b.triangle(pt(2),pt(0),r,paint)
    }else b.plane(p,top,0x646c69,FELT,7)
    eachWall(b,p,(a,w,k)=>{
      const end=k===2||k===6
      const neighbor=end?parts[k===2?j+1:j-1]:undefined
      if(neighbor){
        const rise=peak-neighbor.top
        if(rise>.001){
          if(gable){
            // Закрываем перепад двух соседних скатов только с высокой стороны.
            const left=-w/2,right=w/2
            for(const [x,y,u,v] of [[left,top,0,peak],[0,peak,right,top]])
              b.quad(a.pt(x,y-rise,0),a.pt(u,v-rise,0),a.pt(u,v,0),a.pt(x,y,0),paint)
          }else a.panel(0,neighbor.top,0,w,rise,paint,GRAIN,3,.4)
        }
        return
      }
      const windows=(x:number,width:number,n:number)=>
        a.panel(x,base,0,width,span,shade,WINDOWS,n,5,0,2,paint)
      a.panel(0,bottom,0,w,base-bottom,0x70695e,GRAIN,w/4,.55,0,0,0x9a9080)
      a.panel(0,eave,0,w,top-eave,paint,BARE,w/3,.38)
      if(end){
        const edge=w*.26
        for(const s of [-1,1])windows(s*(w-edge)/2,edge,1)
        a.panel(0,base,0,w-2*edge,span,paint,BARE,2,5)
      }else{
        windows(0,w,cols)
        if(ii&&k===0)stack(a,0,base,step,true,!!plates)
        else for(const s of [-1,1])stack(a,s*w/(ii?5:4),base,step,ii,!!plates)
      }
      if(plates)a.ledge(0,top-.14,.09,w,.14,.18,0xe5e0d4)
    })
  }
  // Восьми уже нанесённым входам оставляем ровно тот же обработчик,
  // который вызывает building. Здесь высоты изначально в системе мира.
  if(plates&&f.entrances)mappedDoors(b,f,plates)
  b.level=null
  return true
}
