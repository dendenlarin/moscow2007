import {ground} from '../world/relief.ts'
import {store} from '../world/kanatchikovo.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {Batch,GRAIN,METAL,tint,type P3} from './batch.ts'

/** Одноэтажный дом южнее станции Канатчиково со снимка с меткой «2011».
 * Начало в северном углу у проезда, X на север, D к проезду. */
export const storeFrame={x:-1731.64,z:5432.95,turn:1.9877}
export const isStore=(f:Feature)=>f.seed===store.seed&&Math.hypot(f.x-store.x,f.z-store.z)<1

const blue=0x5fa9cc,trim=0xdcdedb,dark=0x4b4d52,sheet=0xaaa39b
const L=25.2,W=12,belt=2.95,eave=3.35,apex=6.2

function wall(e:Elevation,l:number,r:number,near:boolean,seams:number[]=[]){
  const x=(l+r)/2,w=r-l
  e.panel(x,-1.2,0,w,1.25,0x9b9a92,GRAIN,w/2,.8);e.panel(x,.05,.02,w,belt-.05,blue)
  if(!near)return
  for(let y=.2;y<belt-.05;y+=.2)e.panel(x,y,.03,w,.045,tint(blue,.76))
  for(const s of [l+.05,...seams,r-.05])e.box(s,.05,.03,.08,belt,.05,trim)
}

export function kanatchikovoStoreHouse(b:Batch,f:Feature,near=false){
  if(!isStore(f))return false
  const a=new Elevation(b,storeFrame.x,storeFrame.z,storeFrame.turn)
  const p=a.pt(-2,0,1),level=b.level=ground(p[0],p[2]),m=-W/2
  const north=a.at(0,m,Math.PI/2),south=a.at(-L,m,-Math.PI/2)
  wall(a,-L,0,near);wall(a.at(0,-W,Math.PI),0,L,near)
  // Ось X северного торца направлена от проезда к путям.
  wall(north,m,-m,near,[-3.3]);wall(south,m,-m,near)
  for(const e of [a,a.at(0,-W,Math.PI)]){
    const s=e===a?-L/2:L/2
    e.panel(s,belt,.02,L,eave-belt,trim)
  }
  // Белые фронтоны из вертикального профлиста, под ними тёмный отлив.
  for(const e of [north,south]){
    e.panel(0,belt,.03,W,eave-belt,trim,METAL,W/1.4,.2)
    e.b.triangle(e.pt(m,eave,.03),e.pt(-m,eave,.03),e.pt(0,apex,.03),trim,METAL,W/2.8,1)
    if(near)for(let x=-5.8;x<5.9;x+=.2)e.panel(x,belt,.04,.03,(-m-Math.abs(x))/-m*(apex-eave)+eave-belt-.05,tint(trim,.86))
    e.box(0,belt-.04,.07,W+.1,.1,.16,dark)
  }
  // Двускатная крыша из серых листов с тёмной ветровой доской.
  const o=.4,k=(apex-eave)/-m,low=eave-o*k+.1,top=apex+.1,u=-L-o,v=o
  for(const [d,s] of [[o,1],[-W-o,-1]] as const){
    const q:P3[]=[a.pt(u,low,d),a.pt(v,low,d),a.pt(v,top,m),a.pt(u,top,m)],r=q.map(([x,y,z]):P3=>[x,y-.07,z])
    const quad=(c:P3[],flip:boolean,color:Parameters<Batch['quad']>[4],tile?:number)=>flip?
      b.quad(c[1],c[0],c[3],c[2],color,tile,18,4):b.quad(c[0],c[1],c[2],c[3],color,tile,18,4)
    quad(q,s<0,sheet,METAL);quad(r,s>0,tint(trim,.6))
    for(const x of [u,v])a.beam(x,low-.06,d,x,top-.06,m,.16,dark)
    a.beam(u,low-.04,d,v,low-.04,d,.08,dark)
    if(near)for(let i=1;i<5;i++){
      const t=i/5,y=low+(top-low)*t+.012,z=d+(m-d)*t
      a.beam(u,y,z,v,y,z,.03,tint(sheet,.72))
    }
  }
  a.beam(u,top,m,v,top,m,.16,tint(sheet,.85))
  // Дверь с козырьком и закрытый люк чердака левее конька.
  north.panel(.5,0,.04,1,2.15,0x35383a)
  if(near){
    north.panel(.5,1.05,.05,.8,.95,0x20262a)
    for(const s of [-1,1])north.box(.5+s*.54,0,.06,.08,2.2,.08,trim)
    north.box(.5,2.15,.06,1.16,.08,.08,trim);north.box(.5,0,.05,.05,2.15,.04,trim)
    north.beam(1.3,2.35,.95,1.3,0,.95,.05,trim)
    north.panel(-1.5,3.2,.06,1.05,1.55,tint(trim,.95))
    for(const s of [-1,1])north.box(-1.5+s*.54,3.2,.07,.05,1.55,.05,0x8b8d8d)
    for(const y of [3.17,4.75])north.box(-1.5,y,.07,1.13,.05,.05,0x8b8d8d)
  }
  const c=(x:number,y:number,d:number)=>north.pt(x,y,d)
  b.quad(c(-.2,2.42,1.05),c(1.4,2.42,1.05),c(1.4,2.68,0),c(-.2,2.68,0),0x3d4652)
  b.quad(c(1.4,2.38,1.05),c(-.2,2.38,1.05),c(-.2,2.64,0),c(1.4,2.64,0),tint(trim,.6))
  b.level=null
  return true
}
