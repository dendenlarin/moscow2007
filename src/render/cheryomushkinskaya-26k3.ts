import type {Feature} from '../world/tiles.ts'
import {doorwayOffsets,eachWall,type Elevation} from './architecture.ts'
import {Batch,FELT,PANE,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'

const pale=0xdedbd0,beige=0xd2c4ab,grey=0x9ba4a1,white=0xdcdfdf,sill=0xb9bebe,glass=0x4b535a,seam=0xb9b9b0
const storey=2.8,floors=14,out=.8,edge=.35
/** Пол этажа над землёй, первый этаж имеет номер 0. */
const floor=(k:number)=>.5+storey*k

/** Башня за трамвайным кольцом. Короткий seed повторяется, поэтому
 * сверяются адрес, место и простой прямоугольный контур. */
export const isTower26=(f:Feature)=>f.seed===46022&&f.p.length===8&&
  f.house?.street==='Большая Черёмушкинская улица'&&f.house.no==='26 к3'&&Math.hypot(f.x+2157,f.z-7699)<5

function field(a:Elevation,l:number,r:number,h:number,c:number){
  a.panel((l+r)/2,-.6,0,r-l,h+.6,c)
}
/** Тонкие горизонтальные швы плитки, три на этаж. */
function joints(a:Elevation,x:number,w:number,h:number){
  for(let y=.4;y<h-.4;y+=storey/3)a.panel(x,y,.013,w,.035,seam)
}
function column(a:Elevation,x:number,w:number,sashes:number,near:boolean,skip=false){
  if(!near){
    a.panel(x,floor(skip?1:0)+.45,.03,w,storey*(floors-(skip?1:0)),0xa9aeb0,WINDOWS,sashes,floors-(skip?1:0))
    return
  }
  for(let k=skip?1:0;k<floors;k++){
    a.panel(x,floor(k)+.7,.025,w,1.6,white)
    a.glass(x,floor(k)+.82,.04,w-.24,1.38,sashes,1,glass,PANE)
  }
}

/** Столбец сплошь остеклённых лоджий. turn: 1 открыт вправо, -1 влево. */
function loggias(a:Elevation,l:number,r:number,turn:number,near:boolean,pier=-1){
  const x=(l+r)/2,w=r-l,side=a.at(turn>0?r:l,out/2,turn*Math.PI/2)
  a.box(x,-.6,out/2,w,floor(floors-1)+3.25,out,white)
  for(let k=0;k<floors;k++){
    const y=floor(k)+1.08
    if(k===pier){
      // На пятом сверху этаже ленту делит белый простенок.
      a.glass(x-w*.19,y,out+.02,w*.56,1.42,6,1,glass,PANE)
      a.glass(x+w*.32,y,out+.02,w*.33,1.42,4,1,glass,PANE)
    }else a.glass(x,y,out+.02,w-.2,1.42,10,1,glass,PANE)
    if(!near)continue
    side.glass(0,y,.02,out-.14,1.42,1,1,glass,PANE)
    a.box(x,y-.07,out+.03,w,.06,.08,sill)
  }
}

/** Юго-западная стена к дому 26 к1. Отсчёт от северного угла. */
function long(a:Elevation,w:number,h:number,near:boolean){
  const at=(s:number)=>s*w/30.2-w/2
  const cuts=[0,13.1,14.3,16.7,18,30.2]
  ;[pale,grey,beige,grey,pale].forEach((c,i)=>field(a,at(cuts[i]),at(cuts[i+1]),h,c))
  if(near)joints(a,at(15.475),10.05*w/30.2,h)
  loggias(a,at(edge),at(10.45),1,near)
  loggias(a,at(20.5),at(30.2-edge),-1,near,9)
  column(a,at(12.5),1.05,1,near)
  column(a,at(15.95),1.4,2,near)
  column(a,at(18.9),1.1,1,near)
  // Края торцевых стен выступают вровень с лоджиями.
  for(const s of [-1,1])a.box(s*(w-edge)/2,-.6,out/2,edge,h+.85,out,pale)
}

/** Торец к кольцу шире контура на выступ лоджий, он слева от зрителя. */
function end(a:Elevation,w:number,h:number,near:boolean){
  const x=(s:number)=>s-w/2-out
  const cuts=[0,4.5,5.6,12.7,13.85,w+out],top=h+.25
  ;[pale,grey,beige,grey,pale].forEach((c,i)=>field(a.at(0,.01),x(cuts[i]),x(cuts[i+1]),top,c))
  if(near)joints(a.at(0,.01),-out/2,w+out,top)
  column(a.at(0,.01),x(9.4),1.9,2,near)
}

/** Башня 26 к3 в облицовке, снятой 16 октября 2010 года. */
export function tower26(b:Batch,f:Feature,plates?:Address[]){
  if(!isTower26(f))return false
  const h=f.height,near=!!plates,doors=doorwayOffsets(b,f)
  b.plane(f.p,h-.3,0x74726d,FELT)
  eachWall(b,f.p,(a,w)=>{
    const south=Math.cos(a.turn)>0,west=Math.sin(a.turn)<0
    if(w<20){
      // Противоположный торец на снимках не виден: без серых полос.
      if(south)end(a,w,h,near)
      else{
        field(a.at(0,.01),-w/2,w/2+out,h+.25,pale)
        if(near)joints(a.at(0,.01),out/2,w+out,h)
        column(a.at(0,.01),0,1.9,2,near)
      }
      a.box(south?-out/2:out/2,h-.3,-edge/2,w+out,.55,edge,pale,sill)
      return
    }
    a.box(0,h-.3,-.15,w,.34,.3,pale,sill)
    if(west){
      long(a,w,h,near)
      // Надстройка лифта видна только в 2005 году. Глубина оценена.
      a.box(14.1-w/2,h-.3,-7,3.2,3.85,5.5,tint(beige,.85))
      a.box(14.1-w/2,h+3.55,-7,3.7,.18,6,0x4b4743)
      return
    }
    // Стена к улице не снята: ровный ряд окон без лоджий, условно.
    field(a,-w/2,w/2,h,pale)
    if(near)joints(a,0,w,h)
    const door=doors(a,w)
    for(let i=0;i<8;i++){
      const x=(i-3.5)*w/8
      column(a,x,1.4,2,near,door.some(d=>Math.abs(d-x)<2.6))
    }
  })
  if(plates)mappedDoors(b,f,plates)
  return true
}
