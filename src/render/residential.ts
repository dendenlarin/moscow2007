import {ulyanovaP3,ulyanovaP3Wall} from './ulyanova-p3.ts'
import {dubrovskayaFront} from './dubrovskaya.ts'
import {schoolLaneHome} from './school-lane-yards.ts'
import {novo57} from './novocheryomushkinskaya-57.ts'
import {vavilovaHip} from './vavilova-hips.ts'
import {approach,frontage} from './storefronts.ts'
import {oldBalcony,porch,services} from './housing-details.ts'
import {avenueFloor,archedWindows} from './profsoyuznaya.ts'
import {area,clamp} from '../math.ts'
import {ground} from '../world/relief.ts'
import {cheryomushkiStairs} from '../world/cheremushkinskaya.ts'
import {CURRENT,RESIDENTIAL,STUDY,INDUSTRIAL,inFeature} from '../world/houses.ts'
import type {Feature} from '../world/tiles.ts'
import type {Address} from './plates.ts'
import {betweenCorners,doorwayOffsets,eachWall,Elevation} from './architecture.ts'
import {BARE,BARE_BRICK,BRICK_WINDOWS,FELT,GRAIN,LIT,LOGGIA,METAL,WINDOWS,
  type Batch,type Paint,tint,rgb} from './batch.ts'

// Обозначение проекта проверяем до выбора типового рисунка. Реконструкция
// цветов, шага лоджий и фактуры приближённая. Без номера проекта используем
// только известные материал, этажность, дату и назначение.
type Style={surface:number;trim:number;belts:number;bay:number;width:number;brick?:boolean;gable?:boolean}
const early:Style={surface:0xe9dcc1,trim:0xefeeea,belts:0x9ca39e,bay:4,width:2.96}
const slab:Style={surface:0xd9d3be,trim:0xf5ebd4,belts:0xbcb8af,bay:4,width:3.19}
const brick:Style={surface:0xdfb07d,trim:0xf4ddbc,belts:0x8c7c75,bay:3,width:2.92,brick:true}
const sand:Style={...brick,surface:0xe9d2a9,bay:4}
const block:Style={surface:0xe7ded2,trim:0xf8f2e5,belts:0xa5a39b,bay:3,width:3.28}
const rust:Style={surface:0xe4c6a9,trim:0xfff0cf,belts:0xb67c63,bay:5,width:3.04}
const white:Style={surface:0xede8de,trim:0xf5f2e5,belts:0x9b7662,bay:4,width:3.14}
const wide:Style={surface:0xe6ddbd,trim:0xfbfbf7,belts:0x91a0a5,bay:2,width:3.02}
const tower:Style={surface:0xdedacc,trim:0xf2eee3,belts:0xb2aaa2,bay:3,width:3.18}
const set44:Style={surface:0xe9e5d4,trim:0xffffff,belts:0x919ca6,bay:3,width:3.03}
const tile:Style={surface:0xbf7857,trim:0xfff8ec,belts:0xf7eee3,bay:4,width:3.03,brick:true,gable:true}
const oldBrick:Style={...sand,surface:0xe9c89e,trim:0xf6e6c6,belts:0xbb987a,width:3.29,gable:true}
const oldBlocks:Style={...slab,surface:0xe1d5bc,trim:0xf0e4cd,belts:0xbba994,width:3.32,gable:true}
const dorm:Style={...oldBrick,surface:0xb26247,trim:0xf0dfc3,belts:0xbf967c,width:3.17}
const yellow:Style={...sand,surface:0xe8c08f,trim:0xf7eee2,belts:0xab9575,width:3.13}
const palettes=[0x92a6ac,0xe2d9c0,0x88a192,0xab725b,0x9eaeae,0xf2e5d2]
const doors=[0x315556,0x495358,0x6a483d,0x594637,0x496460]

// В OSM «red» может означать кирпич или красную штукатурку. Для таких
// пометок берём тон материала, а точные оттенки сохраняем ближе к исходным.
const coating=new Map([
  [0xffa500,0xd78c5c],[0xffff00,0xe6bf74],[0xa52a2a,0x966049],
  [0x008000,0x568270],[0x00ff00,0x78a680],[0x0000ff,0x527293],
  [0xffc0cb,0xe4afa1],[0x800000,0x904646],[0x000001,0x403f3c]
])
export function wallTone(f:Feature,base:number){
  const h=f.house
  if(!h?.walls)return base
  const tone=h.walls===0xff0000?(h.material===1?0xa3543c:h.material===3?0xc57159:0xb65a47):
    coating.get(h.walls)??h.walls
  return rgb(base).clone().lerp(rgb(tone),tone===h.walls?.82:.87)
}

function scheme(f:Feature){
  const h=f.house
  if(!h||h.flags&(STUDY|INDUSTRIAL)||f.height<8.5||h.levels===1)return
  const label=h.design
  const local=!!(h.flags&CURRENT&&h.flags&RESIDENTIAL)
  if(label){
    const s=label.toUpperCase().replace(/^I-(?=\d)/,'1-').replace(/^(П|И)-/,'$1')
    if(local){
      if(s.includes('ОБЩЕЖИТИ')||s.includes('САКБ'))return dorm
      if(s.startsWith('II-05'))return h.material===1?oldBrick:oldBlocks
      if(s.startsWith('1-410')||s.startsWith('1-801'))return oldBrick
      if(s.startsWith('СМ-6')||s.startsWith('II-28'))return yellow
      if(s.startsWith('1МГ-600'))return wide
    }
    if(s.startsWith('П44Т')||s.startsWith('П44К'))return tile
    if(s.startsWith('П44'))return set44
    if(/^(П30|П3[-/М]|П3$|П55|П46М|КОПЭ)/.test(s))return s.startsWith('КОПЭ')?white:rust
    if(/^(И209|II-68|П46|И522|П43|1МГ-601)/.test(s))return wide
    if(/^(II-18|1605|П47)/.test(s))return tower
    if(/^(II-49|II-57|1-515.+9)/.test(s))return block
    if(/^(1-515|1-510|К-?7)/.test(s))return early
    if(/^(1-511|1-447|II-14|II-29|II-28|БАШНЯ ВУЛЫХА|II-67)/.test(s))return f.seed%3===0?brick:sand
  }
  if(local&&h.year>=1930&&h.year<=1955&&f.style===1)return oldBrick
  if(local&&f.seed===17488&&h.street==='улица Ферсмана')return wide
  if(!(h.flags&RESIDENTIAL)||!h.year||h.year<1956||f.style===6||f.style===5)return
  if(h.material===1||f.style===2)return f.seed%2===0?brick:sand
  return h.levels>12?white:h.levels<=5?early:slab
}

// null оставляет форму существующего входа без оформления и оборудования.
export function mappedDoors(b:Batch,f:Feature,plates:Address[]|null){
  const points=f.entrances??(ulyanovaP3(f)?undefined:f.estimatedDoors)
  if(!points)return
  const forward=area(f.p)>0
  eachWall(b,f.p,(a,w,i)=>{
    for(let k=0;k<points.length;k+=2){
      if(points[k]!==i/2)continue
      const x=(forward?1:-1)*(w*.5-points[k+1]*.1)
      entrance(a,x,f,k/2,w,plates)
    }
  })
}

function entrance(a:Elevation,x:number,f:Feature,id:number,width:number,plates:Address[]|null) {
  const b=a.b
  const [u,,v]=a.pt(x,0,.7)
  if(!f.entrances&&approach(u,v))return
  const y=ground(u,v)-b.level!
  const w=Math.min(2.69,width-.08)
  if(w<1.46)return
  const house=f.house
  if(plates!==null&&house&&house.flags&CURRENT&&house.flags&RESIDENTIAL&&w>2.2){
    const fers=house.street==='улица Ферсмана'
    if(fers&&house.no==='3 к1'){
      a.arc(x,y+2.01,.082,1.26,.205,0xeed8b2,1.21,0,Math.PI,12)
      for(const s of [-1,1])a.box(x+s*1.36,y,.064,.209,2.035,.13,0xe6d6ba)
    }
    porch(a,x,y,w,f.seed+id,fers&&house.no==='1 к1'?0xeac349:undefined)
    if(house.street&&house.no&&id===0){
      a.tag(plates,x,y+3.01,.206,house.street+'|'+house.no,2.14,.36)
    }
    return
  }
  const tone=doors[(f.seed+id)%doors.length]
  a.box(x,y-.07,.42,w,.28,1.08,0x8a8881,0xc0baac)
  a.box(x,y+.21,.25,w-.16,2.25,.56,0x8b877e)
  a.panel(x,y+.21,.55,Math.min(w-.22,1.48),2.21,0x272d2f)
  if(plates!==null){
    a.panel(x,y+.24,.575,1.18,2.11,tone)
    a.panel(x+.24,y+.28,.589,.025,2.01,0x272a28)
    a.box(x+.13,y+1.02,.618,.068,.36,.076,0xc7c4ac)
    a.box(x-.45,y+1.38,.618,.14,.23,.087,0x252928)
  }
  a.ledge(x,y+2.49,.77,w+.34,.22,1.78,0x79776d)
  if(plates===null)return
  a.panel(x,y+2.35,.61,.41,.13,0xffdb9c,LIT)
  if(f.house?.street&&f.house.no&&id===0){
    a.tag(plates,x,y+2.86,.24,f.house.street+'|'+f.house.no,2.24,.39)
  }
}

/** Лоджия — призма на всю стопку этажей. Остекление и плиты между
 * этажами считаются в материале без отдельных мешей, окон и источников. */
function balcony(a:Elevation,x:number,y:number,w:number,h:number,n:number,id:number,style:Style,close:boolean){
  if(h<=1||w<1)return
  const length=style===early?.78:style===wide?1.26:1
  const col=style===tile||style===white?style.trim:palettes[id%palettes.length]
  const top=y+h, shade=tint(col,.65)
  const screen=a.at(x,0)
  const count=style===wide?Math.max(1,Math.round(w/2.5)):1
  screen.panel(0,y,length,w,h,shade,LOGGIA,count,n,id%100,Math.floor(id*.67)%100,col)
  for(const s of [-1,1]){
    screen.at(s*w*.5,length*.5,s*Math.PI/2).panel(0,y,0,length,h,shade,BARE,1,n,0,0,style.trim)
  }
  const cap=(u:number,down:boolean,paint:Paint)=>{
    const l=down?-w*.5:w*.5,r=-l
    a.b.quad(screen.pt(l,u,0),screen.pt(r,u,0),screen.pt(r,u,length),screen.pt(l,u,length),paint)
  }
  cap(top,false,style.trim)
  cap(y,true,shade)
  if(!close)return
  // Тонкий профиль и верхний отлив сохраняют читаемость по касательной.
  screen.panel(0,top-.12,length+.025,w+.08,.15,style.trim)
  screen.panel(0,y,length+.025,w+.1,.12,style.trim)
  if(style===early||style===brick||style===sand){
    for(let i=1;i<n;i++)screen.panel(0,y+h*i/n,length+.033,w+.09,.145,0xd4ccc1)
  }else if(style===tile||style===white||style===set44){
    for(const s of [-1,1])screen.panel(s*(w/2-.08),y,length+.021,.16,h,style.trim)
  }
}

/** Трапециевидный эркер перед кухонными окнами. Верхняя кромка
 * продолжается отбортовкой, откосы остеклены под углом к стене. */
function bayWindow(a:Elevation,x:number,y:number,width:number,h:number,n:number,id:number){
  const half=width*.5,edge=width*.27,depth=1.01
  const lines=[[-half,0],[-edge,depth],[edge,depth],[half,0]]
  for(let i=1;i<lines.length;i++){
    const [x0,d0]=lines[i-1],[x1,d1]=lines[i]
    const pane=a.at(x+(x0+x1)/2,(d0+d1)/2,Math.atan2(d0-d1,x1-x0))
    const w=Math.hypot(x1-x0,d1-d0)
    pane.panel(0,y,0,w,h,0xc3b3a5,WINDOWS,1,n,id+i,19,0xfffcf4)
    pane.panel(-w/2+.033,y,.021,.067,h,0xf5eddf)
    pane.panel(0,y,.024,w,.15,0xf2eee6)
    pane.panel(0,y+h-.23,.023,w,.23,0xfff7f1)
  }
  const p=(i:number,top:number)=>a.pt(x+lines[i][0],top,lines[i][1])
  a.b.quad(p(0,y+h),p(1,y+h),p(2,y+h),p(3,y+h),0x726963)
  a.b.quad(p(3,y),p(2,y),p(1,y),p(0,y),0x9e8d82)
}

export function slopeRoof(b:Batch,f:Feature,y:number,tone:number){
  if(y===f.height&&vavilovaHip(b,f))return true
  if(f.holes||f.p.length!==8||f.house?.roof===1)return false
  let size=0,turn=0
  eachWall(b,f.p,(a,w)=>{if(w>size){turn=a.turn;size=w}})
  const d=Math.abs(area(f.p))/size
  if(!(d>7&&d<21&&size>=d))return false
  const a=new Elevation(b,f.x,f.z,turn)
  const l=size/2+.29,r=d*.5+.32,h=y+clamp(r*.38,1.81,3.8)
  const p=a.pt(-l,y,r),q=a.pt(l,y,r),u=a.pt(l,y,-r),v=a.pt(-l,y,-r)
  const left=a.pt(-l+r*.37,h,0),right=a.pt(l-r*.37,h,0)
  b.quad(p,q,right,left,tone,METAL,l/6,r/10)
  b.quad(u,v,left,right,tone,METAL,l/6,r/10)
  b.triangle(q,u,right,tone,METAL,r/6,r/10)
  b.triangle(v,p,left,tone,METAL,r/6,r/10)
  return true
}

export function apartments(b:Batch,f:Feature,plates?:Address[]) {
  if(novo57(b,f,plates))return true
  const style=scheme(f)
  if(!style)return false
  const info=f.house!,detail=!!plates
  const n=info.levels||Math.max(2,Math.round(f.height/3))
  const district=!!(info.flags&CURRENT&&info.flags&RESIDENTIAL)
  const traditional=style===oldBrick||style===dorm||style===oldBlocks
  const period=district&&(traditional||style===yellow||style===early||
    style.brick&&style!==tile&&n<=9)
  const firstFersmana=district&&info.street==='улица Ферсмана'&&info.no==='1 к1'
  const height=f.height
  const p3=ulyanovaP3(f)
  const base=p3?1.7:Math.min(height*.14,.83)
  const cap=p3?1.7:style.gable?.87:.57
  const h=height-base-cap
  const step=h/n
  const face=wallTone(f,firstFersmana?0xf2c488:style.surface)
  const edge=style===set44&&info.walls===0xffffff?0x95afb8:style.belts
  const bottom=tint(face,.71+(f.seed%7)*.016)
  const window=style.brick?BRICK_WINDOWS:WINDOWS
  const bare=style.brick?BARE_BRICK:BARE
  const plinth=firstFersmana?0xab3c35:period?([0x8c7965,0xa18b76,0x8c8275,0x90786b])[f.seed%4]:0xa29988
  b.walls(f.p,-.16,base+.16,tint(plinth,.62),GRAIN,5,.24,plinth)
  if(!p3)b.walls(f.p,height-cap,cap,style.belts,BARE,3.2,1,style.trim)
  let longest=0,angle=0
  const hasDoors=!!(f.entrances??f.estimatedDoors)
  const shops=district&&detail?frontage(f):undefined
  const doorsOn=hasDoors&&district&&detail?doorwayOffsets(b,f):undefined
  const laneHome=doorsOn&&schoolLaneHome(f)
  const stairWindows=!!laneHome||!!doorsOn&&cheryomushkiStairs(f)
  let first=0
  if(!hasDoors&&detail){
    for(let i=0,j=f.p.length-2;i<f.p.length;j=i,i+=2){
      const size=Math.hypot(f.p[i]-f.p[j],f.p[i+1]-f.p[j+1])
      if(size>longest){first=i;longest=size}
    }
  }
  eachWall(b,f.p,(a,w,i)=>{
    if(p3&&ulyanovaP3Wall(a,w,i,base,h,cap,detail))return
    if(f.seed===30382&&dubrovskayaFront(f,a,w,base,h,detail))return
    const small=w<1.51
    const end=w<15.2&&n>=5&&w>7.5&&Math.max(f.maxX-f.minX,f.maxZ-f.minZ)>w*1.72&&style!==wide&&
      (!district||betweenCorners(f.p,i))
    const cols=Math.max(1,Math.round(w/style.width))
    const dx=w/cols
    const plain=small||end&&(style===set44||style===slab||style===early||style===block||style===rust)
    const seed=(i*17+f.seed)%7919
    const retail=district?avenueFloor(f,a):0
    if(retail)archedWindows(f,a,w,retail,detail)
    const floor=retail||base,rows=retail?n-1:n
    const pitch=(height-cap-floor)/rows
    a.panel(0,floor,0,w,pitch*rows,bottom,plain?bare:window,cols,rows,seed%127,Math.floor(seed/4)%127,face)
    if(small)return
    if(w>=longest){longest=w;angle=a.turn}
    let stairs:number[]|undefined
    if(detail){
      a.box(0,height-.32,.06,w+.055,.32,.38,style.trim,0x777775)
      if(traditional&&w>2.1){
        a.panel(0,height-.88,.035,w,.76,face,GRAIN,w/4,.19)
        a.box(0,height-.64,.096,w+.065,.143,.33,style.trim)
        a.ledge(0,height-.22,.2,w+.21,.13,.61,style.trim)
      }
      if(n>6&&w>7&&!retail){
        a.panel(0,base-.17,.13,w,.23,style.trim)
        if(style===white||style===rust||style===tile){
          for(const s of [-1,1])a.panel(s*(w/2-.16),base,.046,.32,h,edge)
        }
      }
      const entries=doorsOn?.(a,w)??[]
      if(!hasDoors&&i===first&&w>=7&&!retail){
        const groups=clamp(Math.round(w/26),1,7)
        for(let k=0;k<groups;k++){
          const x=w*((k+.5)/groups-.5)
          entries.push(x)
          entrance(a,x,f,k,w,plates!)
        }
      }
      const store=shops?.some(s=>Math.cos(s.r-a.turn)>.97&&Math.hypot(s.x-a.x,s.z-a.z)<w*.5+1.)
      if(district&&!retail&&entries.length&&!plain){
        // У трёх корпусов над козырьком оставляем полосу лестничных
        // окон. Одна плоскость на всю высоту, без поэтажных рам.
        if(stairWindows){
          stairs=entries
          for(const x of stairs)a.panel(x,base+step,.065,2.4,h-step,edge,WINDOWS,1,n-1,seed%127,1,style.trim)
        }
        for(let j=0;j<cols;j++){
          const x=(j+.5-cols*.5)*dx
          if(entries.some(u=>Math.abs(u-x)<1.238+.29*dx)){
            a.panel(x,base,.028,dx,stairs?h:step,bottom,bare,1,stairs?n:1,seed%127+j,Math.floor(seed/4)%127,
              stairs?face:rgb(bottom).clone().lerp(rgb(face),1/n))
          }
        }
      }
      if(district&&!store&&!retail&&w>6.5){
        const gas=!!(period&&n<=5&&(firstFersmana||f.seed%3!==1))
        services(a,w,height,cols,step,seed,entries,gas,firstFersmana?0xd05845:tint(plinth,1.2))
      }
      if(w>12&&(style===rust||style===white||style===set44)&&cols>=5){
        const k=Math.max(1,Math.floor(cols/7))
        for(let j=0;j<k;j++){
          const x=(Math.round(cols*(j+.5)/k)-cols*.5)*dx
          if(stairs?.some(u=>Math.abs(u-x)<dx*.16+1.2))continue
          const accent=style===rust?style.belts:edge
          a.panel(x,base,.073,dx*.32,h,accent,BARE,1,n,0,0,style.trim)
        }
      }
    }
    if(plain||n<3||w<6.35||!detail||style===dorm)return
    if(period){
      if(end||w<11.5)return
      const count=Math.max(1,Math.round(cols/(retail?6:style.bay)))
      for(let k=0;k<count;k++){
        const col=Math.floor((k+.5)*cols/count)
        const x=(col+.5-cols/2)*dx
        const span=Math.min(2.71,dx*.83,w-2*Math.abs(x)-.27)
        if(span<1.55)continue
        if(laneHome&&stairs?.some(u=>Math.abs(u-x)<span*.5+1.2))continue
        for(let j=1;j<rows;j++){
          oldBalcony(a,x,floor+j*pitch,span,pitch,seed+k*37+j*13,j===rows-1,j<4)
        }
      }
      return
    }
    const start=(style===tower||style===wide||style===early)&&n>4?2:1
    const count=Math.max(1,Math.round(cols/style.bay))
    for(let k=0;k<count;k++){
      const c=clamp(Math.floor((k+.5)*cols/count),0,cols-1)
      const extent=style===wide&&cols>=3?1.79:style===early?.78:.91
      const x=(c+.5-cols/2)*dx
      const span=Math.min(dx*extent,w-Math.abs(x)*2-.24)
      if(stairs?.some(u=>Math.abs(u-x)<span*.5+1.2))continue
      const key=seed+k*17
      if(style===tile&&k%2&&span>=1.8)bayWindow(a,x,base+step*start,span,step*(n-start),n-start,key%163)
      else balcony(a,x,base+step*start,span,step*(n-start),n-start,key,style,true)
    }
  })
  b.plane(f.p,height,info.cover||0x81827f,FELT,9,0,0,f.holes)
  if(f.holes)for(const ring of f.holes)b.walls(ring,-.16,height+.16,bottom,window,3.14,n,face,true)
  const sloped=style.gable&&slopeRoof(b,f,height,info.cover||0x994937)
  if(detail&&longest>11&&!sloped&&!p3){
    const roof=new Elevation(b,f.x,f.z,angle)
    const small=style.gable?2.45:n>8?1.85:.93
    if(!f.holes&&Math.min(f.maxX-f.minX,f.maxZ-f.minZ)>8&&inFeature(f,f.x,f.z)&&
      [-1,1].every(s=>[-1,1].every(t=>inFeature(f,f.x+2.7*s,f.z+2.7*t)))){
      roof.box(0,height,0,4.52,small,3.23,style.belts)
      roof.box(0,height+small,0,4.91,.16,3.62,style.gable?0x9b6244:0x616668)
      if(f.seed%3){
        roof.beam(.5,height,0,.5,height+small+3.1,0,.095,0x555559)
        roof.beam(-.6,height+small+2.8,0,1.6,height+small+2.8,0,.064,0x777675)
      }
    }
  }
  return true
}
