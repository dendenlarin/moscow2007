import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE,FELT,GRAIN,LOGGIA,WINDOWS,type Batch} from './batch.ts'
import {porch} from './housing-details.ts'
import type {Address} from './plates.ts'

const concrete=0xd5d4cb,shadow=0x8c938f,edge=0xefe9dc,slate=0x607a7d

// Одна плоскость на 15 этажей. Остекление и полосы перекрытий задаёт
// материал лоджии, вблизи добавляем только боковины, козырёк и низ.
function gallery(a:Elevation,x:number,w:number,y:number,h:number,id:number,near:boolean){
  const d=near?.92:.08,r=w/2
  a.panel(x,y,d,w,h,slate,LOGGIA,2,15,id,0,concrete)
  if(!near)return
  for(const s of [-1,1]){
    a.at(x+s*r,d/2,s*Math.PI/2).panel(0,y,0,d,h,shadow,BARE,1,15,0,0,concrete)
    a.panel(x+s*(r-.074),y,d+.029,.148,h,edge)
  }
  const p=(u:number,z:number)=>a.pt(x+u,y,z)
  a.b.quad(p(-r,0),p(r,0),p(r,d),p(-r,d),0x827e73)
  a.box(x,y+h-.08,d/2,w+.23,.16,d+.23,edge,shadow)
  a.panel(x,y,d+.026,w,.18,edge)
}

/** Вавилова, 8. Две смещённые половины одного контура 1Мг-601/Ж.
 * Угловой подъезд на юго-востоке обращён к стоянке, не к павильону. */
export function vavilovaTower(b:Batch,f:Feature,plates?:Address[]){
  const top=f.height-.78,base=1.12,h=top-base,step=h/16
  b.walls(f.p,-.14,base+.14,0x64645e,GRAIN,4,.4,0x9a9488)
  b.walls(f.p,top,.78,shadow,BARE,3,1,edge)
  b.plane(f.p,f.height,0x787c77,FELT,9)
  eachWall(b,f.p,(a,w,i)=>{
    const wall=i/2,id=(f.seed+i*19)%117
    const end=wall%2===0,cols=Math.round(w/3),dx=w/cols
    a.panel(0,base,0,w,h,shadow,end?BARE:WINDOWS,cols,16,id,2,concrete)
    if(end){
      if(!plates)return
      // Глухие торцы и вертикальный шов между крупными панелями.
      a.panel(0,base,.032,.117,h,0xa4a69e)
      if(wall===4)a.tag(plates,0,5.08,.117,'улица Вавилова|8',3.3,.55)
      return
    }
    // Уступ у входа нужен для лестничных окон. У остальных стен
    // оставляем по две группы лоджий с простенками между ними.
    const entrance=wall===3
    for(const s of entrance?[-1]:[-1,1])
      gallery(a,s*(w/2-2*dx),2*dx-.09,base+step,h-step,id+s,!!plates)
    if(plates){
      a.panel(0,base-.12,.092,w,.16,edge)
      a.box(0,top+.51,.083,w+.06,.23,.26,edge)
    }
    if(!entrance)return
    const centre=w/2-dx
    a.panel(centre,base,.034,2*dx,h,slate,BARE,2,16,0,0,shadow)
    a.panel(centre,base+step,.067,3.55,h-step,shadow,WINDOWS,1,15,id,1,edge)
    if(!plates)return
    const x=w/2-f.entrances![1]*.1
    const [u,,v]=a.pt(x,0,.7),y=ground(u,v)-b.level!
    for(const s of [-1,1])a.panel(centre+2.01*s,base,.094,.18,h,edge)
    porch(a,x,y,2.94,f.seed,0xb3b6a8)
    a.sign(plates,x,y+2.42,1.51,1.26,.205,'ПОДЪЕЗД 1','#244365','#f2f1e7')
    a.box(centre,f.height,-4.2,5.2,1.94,4.3,0xacaea3)
    a.box(centre,f.height+1.94,-4.2,5.55,.18,4.68,0x777a72)
    a.panel(centre,f.height+.53,-2.02,2.09,.73,0x444b49)
  })
}
