import {rinkHome} from '../world/rink-courts.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {doorwayOffsets,eachWall,type Elevation} from './architecture.ts'
import {BARE,FELT,GRAIN,LIT,LOGGIA,METAL,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import {services} from './housing-details.ts'
import type {Address} from './plates.ts'
import {apartments} from './residential.ts'

const ivory=0xf5f1e4,steel=0x6a7072

// Остекление и межэтажные плиты всей стопки задаёт материал.
// На ближнем плане видны нижняя плита и два скошенных стекла.
function loggia(a:Elevation,x:number,w:number,y:number,h:number,n:number,id:number,paint:number,near:boolean){
  if(!near){
    a.panel(x,y,.04,w,h,paint,LOGGIA,1,n,id,0,ivory)
    return
  }
  const d=a.at(x,0),r=w/2,k=r-.42,v=1.04
  d.panel(0,y,v,2*k,h,paint,LOGGIA,1,n,id,0,ivory)
  for(const s of [-1,1]){
    const side=d.at(s*(r+k)/2,v/2,s*Math.atan2(v,r-k))
    side.panel(0,y,0,Math.hypot(v,r-k),h,tint(paint,.82),LOGGIA,1,n,id+3,0,ivory)
    d.panel(s*k,y,v+.018,.101,h,ivory)
  }
  d.b.quad(d.pt(-r,y,0),d.pt(r,y,0),d.pt(k,y,v),d.pt(-k,y,v),0x897f74)
  d.b.quad(d.pt(-k,y+h,v),d.pt(k,y+h,v),d.pt(r,y+h,0),d.pt(-r,y+h,0),steel)
  d.panel(0,y,v+.027,k*2,.155,ivory)
  d.panel(0,y+h-.16,v+.027,k*2,.16,ivory)
}

/** У И-155 разный рисунок на торцах, в лоджиях и у лестниц.
 * Число этажей берём из дома, а не из цифр в индексе проекта. */
function panels(b:Batch,f:Feature,plates?:Address[]){
  const home=f.house!,n=home.levels,top=f.height-.74,base=.86,h=top-base,step=h/n
  const relief=home.no==='23 к4',bent=home.no==='23 к2'
  const body=relief?0xe4cfad:bent?0xedece3:home.no==='23 к3'?0xf1dfae:0xe9e1d3
  const accent=relief?0xc57944:bent?0xc2a683:home.no==='23 к3'?0xac503b:0x9e7057
  const stairs=doorwayOffsets(b,f)
  b.walls(f.p,-.16,base+.16,0x746d65,GRAIN,4,.28,0xb5ab9d)
  b.walls(f.p,top,.74,accent,BARE,3,1,ivory)
  b.plane(f.p,f.height,0x868682,FELT,9)
  eachWall(b,f.p,(a,w,i)=>{
    const wall=i/2,doors=stairs(a,w),id=(f.seed+i*31)%89
    const end=relief?wall===0||wall===10:!bent&&w<16
    const blank=w<5||end
    // У выступов по одному окну с каждой стороны лестницы.
    // Два обычных пролёта дали бы по половине окна за её откосами.
    const cols=relief&&(wall===3||wall===7)?3:w>48&&doors.length===2?18:Math.max(1,Math.round(w/3.15))
    const dx=w/cols
    a.panel(0,base,0,w,h,tint(body,.75),blank?BARE:WINDOWS,cols,n,id,0,body)
    if(end){
      // Две полосы окон по краям глухой торцевой панели.
      for(const s of [-1,1])a.panel(s*w*.31,base,.024,w*.225,h,ivory,WINDOWS,1,n,id+s,0,ivory)
      a.panel(0,base,.036,2.38,h,accent,BARE,1,n,0,0,tint(accent,1.22))
    }
    for(const x of doors){
      // Закрываем квартирные окна всей ячейки под лестницей.
      const span=Math.min(w-.18,Math.max(3.12,dx+.14))
      a.panel(x,base,.052,span,h,accent,BARE,1,n)
      a.panel(x,base+step,.079,2.27,h-step,ivory,WINDOWS,1,n-1,id+31,1,ivory)
      if(!plates)continue
      const [u,,v]=a.pt(x,0,.7),y=ground(u,v)-b.level!
      for(const s of [-1,1]){
        a.box(x+s*1.41,y-.11,.059,.15,2.81,.15,0xd4cabb)
        a.panel(x+s*(span*.5-.057),base+step,.085,.112,h-step,ivory)
      }
      // Сама дверь с домофоном и козырьком остаётся в mappedDoors.
      a.panel(x,y+2.505,1.493,2.86,.103,accent)
      if(relief&&wall===7)a.tag(plates,x,y+3.01,.209,home.street+'|'+home.no,2.14,.36)
      if(!relief||wall===11){
        a.box(x,f.height,-3.48,3.55,1.88,3.65,0xafaba1)
        a.box(x,f.height+1.88,-3.48,3.86,.19,3.95,steel)
        a.panel(x,f.height+.53,-1.64,1.47,.72,0x595c5c)
      }
    }
    const occupied=doors.slice()
    if(!blank&&w>9){
      // Смещаем остекление от подъездов и от внутренних углов.
      const count=Math.max(1,Math.round(cols/4))
      for(let j=0;j<count;j++){
        const col=Math.floor((j+.5)*cols/count),x=(col+.5-cols/2)*dx
        if(doors.some(t=>Math.abs(t-x)<3.15)||Math.abs(x)>w/2-2)continue
        loggia(a,x,Math.min(3.3,dx*.97),base+step,h-step,n-1,id+j,j%2?ivory:accent,!!plates)
        occupied.push(x)
      }
    }
    if(!plates)return
    a.ledge(0,f.height-.23,.074,w+.05,.23,.38,ivory)
    if(w>6.5){
      // Наружный блок кондиционера не должен торчать из стекла лоджии.
      services(a,w,f.height,cols,step,id,occupied,false,0xd6c9b8)
      a.panel(0,top-.21,.06,w,.21,ivory)
    }
  })
}

// По шесть углов на дом. Промежуточные точки входов на прямых
// стенах нужны для подъездов, но не должны ломать конёк и ендову.
const corners:Record<string,number[]>={
  '32 к2':[0,1,2,6,7,8],'32 к1':[6,0,1,2,3,4],
  '30 к2':[1,2,3,4,5,0],'30 к1':[2,3,4,5,0,1]
}
function wingRoof(b:Batch,f:Feature,near:boolean){
  const y=f.height,metal=0xa5aaa8
  const [o,a,c,i,d,e]=corners[f.house!.no].map((k):P3=>[f.p[k*2],y,f.p[k*2+1]])
  const r:P3=[(o[0]+i[0])/2,y+2.68,(o[2]+i[2])/2]
  const end=(p:P3,q:P3):P3=>{
    const x=(p[0]+q[0])/2,z=(p[2]+q[2])/2
    const t=Math.hypot(x-p[0],z-p[2])/Math.hypot(r[0]-x,r[2]-z)
    return [x+t*(r[0]-x),r[1],z+t*(r[2]-z)]
  }
  const u=end(a,c),v=end(d,e)
  b.quad(a,o,r,u,metal,METAL,12,1)
  b.triangle(c,a,u,metal,METAL,4,1)
  b.quad(i,c,u,r,metal,METAL,8,1)
  b.quad(d,i,r,v,metal,METAL,8,1)
  b.triangle(e,d,v,metal,METAL,4,1)
  b.quad(o,e,v,r,metal,METAL,12,1)
  if(!near)return
  for(const p of [u,v]){
    b.beam(r,p,.14,steel)
    const x=(p[0]+r[0])/2,z=(p[2]+r[2])/2,angle=Math.atan2(p[2]-r[2],p[0]-r[0])
    b.box(x,r[1]-.32,z,1.3,1.17,.73,0x965843,angle)
    b.box(x,r[1]+.85,z,1.5,.15,.93,steel,angle)
  }
}

function publicDoor(a:Elevation,x:number){
  const d=a.at(x,0),[u,,v]=d.pt(0,0,.68),y=ground(u,v)-d.b.level!
  d.box(0,y-.14,.54,2.44,.32,1.09,0x867c6f,0xbab4a9)
  d.box(0,y+.18,.074,2.3,2.38,.19,0xe3d7bd)
  d.panel(0,y+.18,.185,1.84,2.29,0x315557)
  for(const s of [-1,1]){
    d.glass(s*.44,y+.68,.21,.763,1.64)
    d.box(s*.11,y+.95,.246,.052,.39,.066,0xe1ce92)
  }
  d.ledge(0,y+2.6,.69,2.65,.17,1.44,0x365450)
  d.panel(0,y+2.48,.21,.35,.1,0xffdfa4,LIT)
}

export function rinkBuilding(b:Batch,f:Feature,plates?:Address[]){
  const h=rinkHome(f)
  if(!h)return false
  if(h.levels>5){
    panels(b,f,plates)
    return true
  }
  // Для труб и окон учитываем также нежилой вход. Эту копию
  // видит только типовой фасад, адресная запись не меняется.
  const service=h.service
  const facade=service?{...f,entrances:[...(f.entrances??f.estimatedDoors??[]),service[0],service[1]]}:f
  if(!apartments(b,facade,plates))return false
  wingRoof(b,f,!!plates)
  if(plates)eachWall(b,f.p,(a,w,i)=>{
    if(service&&service[0]===i/2)publicDoor(a,w/2-service[1]*.1)
    if(w<8)return
    const trim=h.no.endsWith('к2')?0xa35d49:0xeee1c6
    a.panel(0,f.height-1.09,.064,w,.19,trim)
    a.panel(0,3.92,.096,w,.17,trim)
  })
  return true
}
