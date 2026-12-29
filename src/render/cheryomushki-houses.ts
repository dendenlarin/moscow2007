import {mix} from '../math.ts'
import {cheryomushkiSite} from '../world/cheryomushki-houses.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {doorwayOffsets,eachWall,type Elevation} from './architecture.ts'
import {BARE,FELT,GRAIN,LIT,METAL,OFFICE,SLABS,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import {oldBalcony,porch} from './housing-details.ts'
import type {Address} from './plates.ts'

const chalk=0xf1ebda,metal=0x465152
const grade=(a:Elevation,x:number,d:number)=>{
  const [u,,v]=a.pt(x,0,d)
  return ground(u,v)
}

// Длинная ось идёт с севера на юг. Делим обе стены независимо,
// сохраняя углы и ширину исходного контура с точностью карты.
function section(p:Float32Array,i:number){
  const point=(k:number,t:number)=>[mix(p[k],p[6-k],t),mix(p[k+1],p[7-k],t)]
  const a=i/4,b=(i+1)/4
  return [...point(0,a),...point(2,a),...point(2,b),...point(0,b)]
}

function roof(b:Batch,p:number[],y:number,h:number,paint:number){
  const point=(i:number):P3=>[p[i],y,p[i+1]]
  const ridge=(i:number):P3=>[(p[i]+p[i+2])/2,h,(p[i+1]+p[i+3])/2]
  const n=ridge(0),s=ridge(4)
  b.quad(point(0),point(6),s,n,paint,METAL,3,1)
  b.quad(point(4),point(2),n,s,paint,METAL,3,1)
}

// На Гарибальди за 71 м земля падает почти на пять метров. У каждой
// секции свой цоколь и горизонтальные окна. Общий контур остаётся в физике.
function panels(b:Batch,f:Feature,wall:number,plates?:Address[]){
  const prof=wall===2,face=prof?0xe2d6bd:0xcdd4ce,trim=prof?0x91694c:0x527677
  const floors=f.house!.levels,step=2.8
  const entries=plates?doorwayOffsets(b,f):undefined
  const parts=Array.from({length:4},(_,i)=>{
    const p=section(f.p,i)
    const y=ground((p[0]+p[2]+p[4]+p[6])/4,(p[1]+p[3]+p[5]+p[7])/4)
    const bottom=Math.min(...[0,2,4,6].map(k=>ground(p[k],p[k+1])))-.28
    return {p,y,bottom,base:y+1.06,eave:y+1.06+floors*step}
  })
  for(const [j,{p,y,bottom,base,eave}] of parts.entries()){
    roof(b,p,eave,y+f.height,prof?0x747c7a:0x80584a)
    eachWall(b,p,(a,w,k)=>{
      const end=k===2||k===6,side=k/2===wall
      const id=(f.seed%87)+13*j+k,span=floors*step
      if(end){
        const next=parts[k===2?j-1:j+1]
        if(next&&next.eave>=eave)return
        b.triangle(a.pt(-w/2,eave,0),a.pt(w/2,eave,0),a.pt(0,y+f.height,0),face)
        if(next){
          a.panel(0,next.eave,0,w,eave-next.eave,face,GRAIN,w/4,.3)
          return
        }
      }
      a.panel(0,bottom,0,w,base-bottom,0x776f64,GRAIN,w/4,.45,0,0,0xa59684)
      const windows=(x:number,width:number,cols:number)=>
        a.panel(x,base,0,width,span,tint(face,.76),WINDOWS,cols,floors,id,2,face)
      if(end){
        const strip=w*.23
        a.panel(0,base,0,w-2*strip,span,face,BARE,3,floors)
        for(const s of [-1,1])windows(s*(w-strip)/2,strip,1)
        if(plates&&k===6)a.tag(plates,0,base+2.35,.09,f.house!.street+'|'+f.house!.no,2.65,.43)
      }else if(side){
        const band=2.82,width=(w-band)/2
        for(const s of [-1,1])windows(s*(width+band)/2,width,2)
        a.panel(0,base,0,band,span,trim,BARE,1,floors)
        a.panel(0,base+2.1,.035,band-.23,4*step,chalk,WINDOWS,1,4,id,1)
      }else windows(0,w,6)
      if(!plates)return
      a.ledge(0,eave-.15,.095,w+.04,.16,.32,chalk)
      a.panel(0,base-.12,.04,w,.12,trim)
      if(end)return
      // Две стопки небольших плит на каждом фасаде. У подъезда
      // оси балконов совпадают с внутренними окнами соседних квартир.
      const offset=side?1.41+(w-2.82)/8:w/4
      for(const s of [-1,1]){
        for(let i=1;i<floors;i++)
          oldBalcony(a,s*offset,base+i*step,2.55,step,id+9*s+17*i,i===floors-1,i<3)
        const x=s*(w/2-.97)
        if(grade(a,x,.1)<base-.46)a.panel(x,base-.46,.08,.72,.21,metal)
      }
      if(!side||!entries)return
      const pipe=w/2-.18,foot=grade(a,pipe,.19)
      a.box(pipe,foot+.34,.15,.13,eave-foot-.37,.15,0x84897e)
      a.beam(pipe,foot+.37,.15,pipe,foot+.15,.44,.13,0x84897e)
      for(const x of entries(a,w)){
        const sill=grade(a,x,.7)
        porch(a,x,sill,2.53,id)
        a.panel(x,sill+2.49,1.493,2.64,.098,trim)
        if(j===3)a.tag(plates,x,sill+2.82,.18,f.house!.street+'|'+f.house!.no,2.25,.36)
      }
    })
  }
}

const spruce=0x284e43,amber=0xde761f,cocoa=0x593225

function shopDoor(a:Elevation,x:number,paint:number){
  const y=grade(a,x,.7),d=a.at(x,0)
  d.box(0,y-.16,.52,2.52,.29,1.14,0x776b5c,0xbfb5a4)
  d.box(0,y+.13,.066,2.26,2.29,.17,paint)
  for(const s of [-1,1]){
    d.glass(s*.5,y+.38,.162,.89,1.91,1,1,0x36434a,OFFICE)
    d.panel(s*.5,y+.89,.183,.91,.095,chalk)
    d.box(s*.12,y+.96,.222,.045,.45,.114,0xe5cc8f)
  }
  d.ledge(0,y+2.44,.69,3.04,.16,1.51,paint)
  d.panel(0,y+2.46,1.454,3,.037,chalk)
  d.panel(0,y+2.32,.19,.61,.077,0xffdb9c,LIT)
}

// Рисунок кружки и леса набран из простых фигур. Атлас табличек общий,
// отдельные шрифты и изображения для квартала не нужны.
function emblem(a:Elevation,y:number,pub:boolean){
  if(pub){
    a.arc(.14,y+.28,0,.105,.054,chalk,.13,-Math.PI/2,Math.PI/2,8)
    a.panel(0,y+.045,.012,.33,.41,chalk)
    for(const x of [-.087,0,.087])a.panel(x,y+.105,.019,.052,.26,amber)
    for(const x of [-.11,0,.11])a.disk(x,y+.465,.023,.093,chalk,.073,7)
  }else{
    for(const x of [-.19,0,.19]){
      const top=x===0?.67:.47
      a.b.triangle(a.pt(x-.18,y+.055,0),a.pt(x+.18,y+.055,0),a.pt(x,y+top,0),chalk)
    }
  }
}

function windowRow(a:Elevation,w:number,sill:number,top:number,doors:number[],
                   pub:boolean,corner:boolean,paint:number){
  const edges=[-w/2+.24,...doors.flatMap(x=>[x-1.23,x+1.23]),w/2-.24]
  for(let k=0;k<edges.length;k+=2){
    const span=edges[k+1]-edges[k],n=Math.max(1,Math.round(span/2.63)),dx=span/n
    for(let i=0;i<n;i++){
      const x=edges[k]+(i+.5)*dx,y=Math.max(sill,grade(a,x,.2)+.32),h=top-y
      a.box(x,y-.07,.043,dx-.055,h+.12,.14,paint)
      const bar=pub&&(corner?x>0:x< -9)
      if(bar)a.display(x,y,.124,dx-.2,h,8+(i+k)%4)
      else a.glass(x,y,.124,dx-.2,h,2,1,0x42545b,OFFICE)
      a.panel(x,top-.38,.14,dx-.15,.063,chalk)
      a.ledge(x,y-.12,.13,dx-.025,.11,.32,0xadaca2)
    }
  }
}

// Ступени метро остаются западнее площадки. Обе половины стыкуются
// у угла дома 39. Плитка ниже пешеходных полос и повторяет уклон.
function forecourt(b:Batch,p:Float32Array,pub:boolean){
  const edge=pub?[-4039.78,8814.54,-4043.91,8821.39,-4046.16,8838.01,-4042.15,8843.76,-3997.83,8869.61]:
    [-4000.88,8804.12,-4024.82,8789.7,-4039.78,8814.54]
  const inner=pub?[p[10],p[11],p[0],p[1],p[2],p[3],-4032.7,8818.5]:[p[0],p[1],p[10],p[11],p[8],p[9]]
  b.level=null
  b.plane([...edge,...inner],-.048,0xc0b29e,SLABS,10)
  for(let i=2;i<edge.length;i+=2)
    b.strip(edge[i-2],edge[i-1],edge[i],edge[i+1],-.035,-.035,.23,0x92725e,GRAIN)
  b.level=0
}

function trade(b:Batch,f:Feature,pub:boolean,plates?:Address[]){
  const p=f.p,y=ground(f.x,f.z),h=y+f.height
  const paint=pub?cocoa:spruce,face=pub?0xe2c393:0xe9ddc9
  const entries=plates?doorwayOffsets(b,f):undefined
  if(plates)forecourt(b,p,pub)
  b.walls(p,y-.95,1.33,0x695f57,GRAIN,4,.4,0xaaa090)
  b.walls(p,y+.38,h-y-.38,tint(face,.8),GRAIN,5,1,face)
  b.plane(p,h,0x737676,FELT)
  eachWall(b,p,(a,w,k)=>{
    const wall=k/2,corner=pub?wall===1:wall===5
    if(!pub&&[0,2,5].includes(wall)){
      a.glass(0,y+3.89,.025,w-.72,1.77,Math.round(w/2.05),1,0x485a59,OFFICE)
      if(plates){
        a.ledge(0,y+3.73,.14,w-.53,.16,.37,chalk)
        const n=Math.round(w/3.95)
        for(let i=1;i<n;i++)a.box((i/n-.5)*(w-.72),y+3.89,.062,.105,1.77,.16,chalk)
      }
    }
    if(wall!==0&&!corner){
      if(plates&&w>10){
        a.glass(0,y+1.56,.04,w*.78,.84,Math.round(w/2.5),1,0x596467,OFFICE)
        a.ledge(0,h-.16,.065,w,.16,.21,metal)
      }
      return
    }
    const band=pub?amber:spruce
    a.panel(0,h-.96,.057,w,.96,band)
    if(!plates||!entries){
      a.glass(0,y+.54,.042,w-.51,2.08,Math.round(w/2.66),1,0x354549,OFFICE)
      return
    }
    const doors=entries(a,w).sort((l,r)=>l-r)
    windowRow(a,w,y+.22,y+2.65,doors,pub,corner,paint)
    for(const x of doors)shopDoor(a,x,paint)
    a.ledge(0,h-.11,.14,w+.1,.12,.38,metal)
    a.ledge(0,h-1.05,.13,w,.09,.3,chalk)
    if(pub){
      // Второй торец вывески виден от лестницы, до поворота за угол.
      const x=corner?w/2-5:doors[0]
      a.sign(plates,x,h-.902,.09,6.42,.755,'КРУЖКА','#db711d','#fff4d8')
      emblem(a.at(x-3.72,.121),h-.82,true)
      if(corner)a.tag(plates,-w/2+2.1,h-.76,.091,'Гарибальди|25 к1',2.92,.47)
    }else{
      a.ledge(0,y+2.96,.14,w,.38,.38,spruce)
      if(corner)a.tag(plates,w/2-2.37,y+2.97,.35,'Профсоюзная|39',2.71,.36)
      else{
        a.sign(plates,0,h-.9,.09,9.12,.76,'О Х О Т Н И К','#284e43','#ffefc0')
        emblem(a.at(-5.23,.113),h-.85,false)
      }
    }
  })
}

/** До общего foundation. Здесь Y абсолютный и у цоколя, и у табличек.
 * Один и тот же профиль крыши используется на обеих дистанциях. */
export function cheryomushkiBuilding(b:Batch,f:Feature,plates?:Address[]){
  const site=cheryomushkiSite(f)
  if(!site)return false
  b.level=0
  if(site.use==='panel')panels(b,f,site.wall,plates)
  else trade(b,f,site.use==='pub',plates)
  b.level=null
  return true
}
