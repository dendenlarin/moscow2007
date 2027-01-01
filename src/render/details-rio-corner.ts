import {TAU,gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {GRAIN,LIT,METAL,tint,type Batch,type P3} from './batch.ts'
import type {Decor} from './streets.ts'

// Восточный торец РИО, выемка Малого кольца и путепровод Севастопольского
// проспекта. Два снимка 14.10.2007, 14:08:31 и 14:08:38:
// https://commons.wikimedia.org/wiki/File:RZD_2M62U_MKZD_Kanatchikovo_(29163340701).jpg
// https://commons.wikimedia.org/wiki/File:RZD_2M62U_MKZD_Kanatchikovo_(29163340771).jpg
// Почти общая точка съёмки дальность не даёт. Её дают рельсы, край моста
// и третий кадр с другой стороны, 25.03.2013:
// https://commons.wikimedia.org/wiki/File:Moscow_Rio_Sevastopolskiy_2013-03_1364238821.JPG

/** Точка съёмки 2007 года, северный склон выемки. По рельсам карты точность
 * около 3 м, но на снимках между ней и путями нет 4-го Загородного проезда.
 * Если проезд на карте верен, точка на 10 м южнее. */
export const camera:Vec={x:-1010,z:6581}

/** Три флагштока у торца. Точность 2–3 м при любой из этих точек. */
export const flags=[
  {x:-1010.3,z:6741.6,color:0x74302d,top:0x3f3836},
  {x:-1013.2,z:6744,color:0x4b524d,top:0x474c48},
  {x:-1016.2,z:6745.8,color:0x74302d,top:0x5f3533},
]
/** Верх на 26–27 м выше рельсов, земля там выше рельсов на 12–14 м. */
export const flagHeight=13.5

/** Фонари снаружи перил: направление со снимка, место на краю моста.
 * Вдоль моста точность 5 м, при южной точке съёмки до 8 м. */
export const lamps:Vec[]=[
  {x:-944.7,z:6725.9},{x:-955.3,z:6745.5},  // западный край
  {x:-927.5,z:6743.2},{x:-942.6,z:6771.9},  // восточный край
]
/** Мачта светофора севернее ближнего пути. Точность 2–3 м. */
export const mast:Vec={x:-1018,z:6612}
/** Рельс, лежащий на траве севернее дальнего пути. Точность 1–2 м. */
export const rail=[{x:-990.8,z:6665.3},{x:-1002.6,z:6654.2}]

/** Дальний путь: за ним на снимках начинаются заросли, перед ним трава. */
const edge=[[-1075.6,6597],[-1034.7,6632.1],[-999,6664.9],[-972.1,6695.6]]
/** Открытая трава, видная на обоих снимках между камерой и дальним путём. */
export function meadow(x:number,z:number){
  const dx=x-camera.x,dz=z-camera.z,d=Math.hypot(dx,dz)
  if(d<2||d>125)return false
  const angle=Math.atan2(dx,-dz)*180/Math.PI,azimuth=(angle+360)%360
  if(azimuth<149||azimuth>189.5)return false
  for(let i=1;i<edge.length;i++){
    const [ax,az]=edge[i-1],[bx,bz]=edge[i]
    if(x>=ax&&x<bx)return (bx-ax)*(z-az)-(bz-az)*(x-ax)<0
  }
  return false
}

const steel=0x8b9496,iron=0x43484a,stone=0xb3b0a5,pale=0xd4d2c8

function shaft(a:Elevation,y:number,top:number,r:number,q:number,c:number,tile=METAL,n=8){
  const p=(i:number,h:number,k:number)=>a.pt(Math.cos(i/n*TAU)*k,h,Math.sin(i/n*TAU)*k)
  for(let i=0;i<n;i++)a.b.quad(p(i+1,y,r),p(i,y,r),p(i,top,q),p(i+1,top,q),c,tile,.3,(top-y)/2)
}

function flagpole(b:Batch,p:typeof flags[number]){
  // Полотнища обвисли к западу, рисунок на них не читается.
  const a=new Elevation(b,p.x,p.z,Math.PI),h=flagHeight
  shaft(a,-.2,h,.08,.05,0xa9adac,METAL,6)
  a.box(0,h,0,.13,.06,.13,0xa9adac)
  const rows=[[.95,.03,0],[1.55,.26,.05],[2.1,.52,-.06],[2.55,.46,.04]]
  for(let i=1;i<rows.length;i++){
    const [y0,w0,s0]=rows[i-1],[y1,w1,s1]=rows[i]
    const q:P3[]=[a.pt(.05,h-y1,0),a.pt(w1,h-y1,s1),a.pt(w0,h-y0,s0),a.pt(.05,h-y0,0)]
    const low=i===1?p.top:p.color,high=i<3?p.top:p.color
    b.quad(q[0],q[1],q[2],q[3],low,GRAIN,1,1,0,0,high)
    b.quad(q[1],q[0],q[3],q[2],low,GRAIN,1,1,0,0,high)
  }
}

/** Лицом вдоль x: рожки тянутся над проезжей частью. Ноль — полотно. */
function lamp(a:Elevation){
  // Каменная тумба свисает за плиту, у верха два светлых пояса.
  a.box(0,-1.3,0,.66,3.35,.66,stone,pale)
  for(const y of [1.6,2.05])a.ledge(0,y,0,.84,.13,.84,pale)
  shaft(a,2.1,8.3,.155,.14,steel)
  shaft(a,8.3,10.55,.085,.06,steel,METAL,6)
  for(const [out,top] of [[1.55,11.35],[1.22,10.8]]){
    const low=top-.95
    let x=0,y=low
    for(let i=1;i<=4;i++){
      const t=i/4*Math.PI/2,u=(out-.3)*(1-Math.cos(t)),v=low+(top-low)*Math.sin(t)
      a.beam(x,y,0,u,v,0,.055,steel)
      x=u;y=v
    }
    a.box(out,top-.07,0,.62,.14,.25,0x9aa2a4)
    a.b.quad(a.pt(out-.25,top-.075,-.1),a.pt(out+.25,top-.075,-.1),
      a.pt(out+.25,top-.075,.1),a.pt(out-.25,top-.075,.1),0xcf9a4a,LIT)
  }
}

/** Лицом к поездам с юго-востока, на снимках виден сзади и сбоку. */
function railSignal(a:Elevation){
  shaft(a,-.3,5.55,.135,.125,0x9ca19f)
  shaft(a,5.55,6.7,.1,.1,0x9ca19f)
  const head=(y:number,h:number,lights:number)=>{
    a.box(0,y,.62,.56,h,.05,iron)
    const step=h/lights
    for(let i=0;i<lights;i++){
      const v=y+(i+.5)*step
      a.box(0,v-step*.4,.5,.36,step*.8,.2,tint(iron,1.25))
      a.disk(0,v,.65,.1,0x17191a,.1,10)
      // Глубокий козырёк хорошо виден на верхней головке.
      a.box(0,v+.12,.98,.3,.03,.68,iron)
      for(const s of [-1,1])a.box(s*.14,v-.02,.88,.025,.15,.46,iron)
    }
    for(const v of [y+.12,y+h-.12])a.beam(0,v,.1,0,v,.5,.06,iron)
  }
  head(5.1,1.2,2)
  head(2.85,1.65,3)
  // Лестница с тыльной стороны.
  for(const s of [-.18,.18])a.beam(s,-.1,-.42,s,5.5,-.3,.045,0x9ca19f)
  for(let y=.3;y<5.4;y+=.38)a.beam(-.18,y,-.42+y*.022,.18,y,-.42+y*.022,.028,0x9ca19f)
  for(const y of [1.7,3.6,5.4])a.beam(0,y,-.1,0,y,-.42+y*.022,.04,iron)
}

export function detailsRioCorner(b:Batch,key:number,d:Decor,roads:Roads){
  if(![-9,-8,-7].some(i=>[51,52,53].some(j=>gridKey(i,j)===key)))return
  const level=b.level
  const own=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))===key
  // Мачта светофора видна до земли, кустов перед ней нет.
  d.plants=d.plants.filter(p=>!meadow(p.x,p.z)
    &&flags.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>2)&&Math.hypot(p.x-mast.x,p.z-mast.z)>6)
  for(const p of flags)if(own(p)){
    b.level=ground(p.x,p.z)
    flagpole(b,p)
    d.obstacles.push({x:p.x,z:p.z,w:.2,d:.2,heading:0})
  }
  for(const p of lamps)if(own(p)){
    const near=roads.nearest(p,9,id=>roads.raised(id))
    if(!near)continue
    b.level=ground(p.x,p.z)+roads.levelAt(near.id,p.x,p.z)
    // Ось x направлена от перил к середине проезжей части.
    lamp(new Elevation(b,p.x,p.z,Math.atan2(p.z-near.z,near.x-p.x)))
  }
  if(own(mast)){
    b.level=ground(mast.x,mast.z)
    railSignal(new Elevation(b,mast.x,mast.z,Math.atan2(.8,.6)))
    d.obstacles.push({x:mast.x,z:mast.z,w:.5,d:.5,heading:0})
  }
  const [from,to]=rail
  if(own(from)){
    // Рельс следует за землёй.
    b.level=null
    const at=(t:number,y:number):P3=>[from.x+(to.x-from.x)*t,y,from.z+(to.z-from.z)*t]
    for(let i=0;i<8;i++){
      b.beam(at(i/8,.05),at((i+1)/8,.05),.13,0x57463c)
      b.beam(at(i/8,.15),at((i+1)/8,.15),.07,0x6a5a50)
    }
  }
  b.level=level
}
