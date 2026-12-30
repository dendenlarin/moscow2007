import {gridKey} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {Batch,GRAIN,METAL,tint} from './batch.ts'
import {atStationHouse,station} from './kanatchikovo-station.ts'
import type {Decor} from './streets.ts'

/** Две мачты с площадками у путей южнее вокзала Канатчиково. Места найдены
 * по направлениям с трёх снимков, расхождение между снимками до 3,5 м. */
export const masts=[[-53,-11.5],[-101,-11]].map(([x,d])=>atStationHouse(x,d))
/** Отметка площадок. Снимки дают от 4 до 7 м, взята общая для обеих мачт. */
export const deck=6.6

const concrete=0xa7a69f,steel=0x34373a,rust=0x54433a

function mast(a:Elevation,h:number){
  const n=10,foot=.38,head=.23,r=(y:number)=>foot+(head-foot)*Math.max(0,y)/h
  const ring=(i:number,y:number,k=0)=>{const t=i/n*Math.PI*2;return a.pt(Math.cos(t)*(r(y)+k),y,Math.sin(t)*(r(y)+k))}
  for(let i=0;i<n;i++)a.b.quad(ring(i+1,-1),ring(i,-1),ring(i,h),ring(i+1,h),concrete,GRAIN,1,h/2)
  // Стальные хомуты держат лестницу. Верх мачты в кожухе.
  for(let y=2.6;y<h-.6;y+=1.75)for(let i=0;i<n;i++)
    a.b.quad(ring(i+1,y,.04),ring(i,y,.04),ring(i,y+.12,.04),ring(i+1,y+.12,.04),steel)
  for(let i=0;i<n;i++)a.b.quad(ring(i+1,h-1.1,.07),ring(i,h-1.1,.07),ring(i,h-.1,.07),ring(i+1,h-.1,.07),rust,METAL)
  // Лестница начинается выше человеческого роста, вокруг неё дуги.
  const d=.72,low=2.5
  for(const s of [-1,1])a.beam(s*.22,low,d,s*.22,h,d,.045,steel)
  for(let y=low+.15;y<h;y+=.35)a.beam(-.22,y,d,.22,y,d,.025,steel)
  for(let y=2.6;y<h-.6;y+=1.75)a.beam(0,y+.06,r(y),0,y+.06,d,.05,steel)
  const hoop=(i:number,y:number):[number,number,number]=>{
    const t=Math.PI*i/6
    return [Math.cos(t)*.36,y,d+Math.sin(t)*.68]
  }
  for(let y=low+2.2;y<h;y+=1.45)for(let i=0;i<6;i++)a.beam(...hoop(i,y),...hoop(i+1,y),.03,steel)
  for(const i of [1,2,3,4,5])a.beam(...hoop(i,low+2.2),...hoop(i,h-.2),.02,steel)

  // Решётчатая площадка: рама, прутья настила и люк над лестницей.
  const w=.78
  for(const s of [-1,1]){
    a.box(s*w,h-.05,0,.07,.1,w*2,steel);a.box(0,h-.05,s*w,w*2,.1,.07,steel)
    a.box(s*.4,h-.06,0,.06,.08,w*2,steel)
  }
  for(let z=-w+.1;z<w;z+=.1){
    if(z>.42)for(const s of [-1,1])a.beam(s*.4,h+.02,z,s*w,h+.02,z,.025,steel)
    else a.beam(-w,h+.02,z,w,h+.02,z,.025,steel)
  }
  for(const y of [.58,1.12])for(const s of [-1,1]){
    a.beam(-w,h+y,s*w,w,h+y,s*w,.04,steel);a.beam(s*w,h+y,-w,s*w,h+y,w,.04,steel)
  }
  for(let i=-2;i<=2;i++)for(const s of [-1,1]){
    a.beam(i*w/2,h,s*w,i*w/2,h+1.12,s*w,.035,steel);a.beam(s*w,h,i*w/2,s*w,h+1.12,i*w/2,.035,steel)
  }
  // Ящик на стойке и громоотвод.
  a.box(0,h,0,.12,1.6,.12,steel);a.box(.02,h+.3,-.02,.32,.62,.3,tint(rust,.8))
  a.beam(0,h+1.6,0,0,h+2.5,0,.03,steel)
}

export function stationMasts(b:Batch,key:number,{decor}:{decor:Decor}){
  for(const p of masts){
    if(gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))!==key)continue
    decor.plants=decor.plants.filter(q=>Math.hypot(q.x-p.x,q.z-p.z)>2.6)
    const y=b.level=ground(p.x,p.z)
    mast(new Elevation(b,p.x,p.z,station.turn+Math.PI/2),deck-y)
    b.level=null
    decor.obstacles.push({...p,w:.8,d:.8,heading:-station.turn})
  }
}
