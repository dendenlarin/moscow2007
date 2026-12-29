import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,shell} from './architecture.ts'
import {Batch,GRAIN,METAL,tint} from './batch.ts'

// Вавилова и Шверника. Исходная геометрия на обеих дистанциях,
// отдельно добавляем глухие оболочки, ворота и технические пояса.
const doors=[0x69716a,0x80939e,0x7d483d,0x505751,0xa38d6e,0x638384,0x4a615f]
const iron=0x46524e

function garages(b:Batch,f:Feature,detail:boolean){
  shell(b,f,0xb6a997,0x56514c,0x777269)
  if(!detail)return
  const y=b.level!
  eachWall(b,f.p,(a,w)=>{
    // Въезды на двух противоположных сторонах общего проезда.
    if(w<14||(Math.cos(a.turn)>0)!==(f.seed===19175))return
    // Перед гаражами между рядами — полоса вытертого щебня, два следа колёс.
    b.level=null
    const stripe=(offset:number,width:number,level:number,color:number)=>{
      const [x,,z]=a.pt(-w*.5,0,offset),[u,,v]=a.pt(w*.5,0,offset)
      b.strip(x,z,u,v,level,level,width,color,GRAIN,width/5,w/5)
    }
    stripe(2.05,4.27,-.052,0xab9d80)
    for(const delta of [-.78,.78])stripe(3.43+delta,.48,-.039,0x94876d)
    b.level=y
    const n=Math.floor(w/3.2),step=w/n
    for(let i=0;i<n;i++){
      const u=(i+.5)*step-w/2
      const [x,,z]=a.pt(u,0,.33),dy=ground(x,z)-y
      const c=doors[(f.seed+i*3+Math.floor(i/4))%doors.length]
      const h=Math.min(2.49,f.height-dy-.26)
      if(h<1.46)continue
      a.panel(u,dy-.14,.035,3.01,h+.26,iron)
      a.panel(u,dy-.09,.067,2.88,h+.09,tint(c,.67),GRAIN,.54,.67,.13,.22,c)
      a.panel(u,dy,.084,.036,h,iron)
      a.panel(u+.17,dy+.96,.093,.19,.084,0x282c2c)
      a.panel(u-1,dy+h-.46,.091,.35,.19,0xcacbc1)
      if(i%4===0)a.box(u,dy+h+.035,.12,3,.047,.35,0x796c59)
    }
  })
}

function tank(b:Batch,f:Feature,detail:boolean){
  const {p,height:h,x,z}=f
  const ring=(factor:number)=>p.map((v,k)=>v+factor*(v-(k%2?z:x)))
  b.walls(p,-.16,h+.16,0x788385,GRAIN,4,3,0xcecec0)
  const lip=ring(.006)
  b.walls(lip,h-.13,.21,iron)
  b.plane(lip,h+.08,0x888a82,GRAIN,9)
  if(!detail)return
  for(let i=1;i<5;i++)b.walls(lip,h*i/5,.08,0x636e6e)
  const perch=ring(.003)
  for(let i=0;i<p.length;i+=2){
    b.beam([perch[i],-.08,perch[i+1]],[perch[i],h+.89,perch[i+1]],.112,0xa3a59b)
  }
  b.walls(p,h+.83,.072,0x646e6a)
  b.walls(p,h+.45,.062,0x697270)
  b.box(x,h+.083,z,1.22,.91,1.5,0x748185)
}

const tanks=new Set([47140,49023,49024,60959,60962,60963,60964])

export function industrialYard(b:Batch,f:Feature,detail:boolean){
  if(f.z<5150||f.z>6520||f.x< -2750||f.x> -1280)return false
  if(f.x> -2230&&f.x< -2090&&f.style===7&&(f.seed===19170||f.seed===19174||f.seed===19175)){
    garages(b,f,detail)
  }else if(f.style===4&&((f.x> -1800&&f.seed>=15423&&f.seed<=15425)||tanks.has(f.seed))){
    tank(b,f,detail)
  }else if(f.style===4&&(f.x> -1700&&(f.seed===55109||f.seed===55107)||
    f.x< -2600&&f.seed===29839||f.x> -1350&&f.seed===48165)){
    shell(b,f,0xc7c8bb,0x6a6b63,0x918a7f)
    if(detail)eachWall(b,f.p,(a,w)=>{
      if(w<6.4)return
      const n=Math.floor(w/5.38)
      for(let i=0;i<n;i++){
        const x=(i+.5)*w/n-w*.5
        a.panel(x-w/n*.48,.18,.033,.24,f.height-.41,0xaba395)
        if((i===1||f.seed===29839&&i===n-2)&&w>18){
          const [u,,v]=a.pt(x,0,.28)
          const base=ground(u,v)-b.level!
          a.panel(x,base-.12,.084,4.27,Math.min(4.8,f.height-base-.44),0x56635d,METAL)
        }
        else a.glass(x,f.height-2.42,.09,w/n*.72,1.57,3,1)
      }
    })
  }else return false
  return true
}
