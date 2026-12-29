import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {FELT,GLASS,GRAIN,LIT,MASONRY,METAL,OFFICE,tint,type Batch} from './batch.ts'
import type {Address} from './plates.ts'

const block=0xd2c7af,steel=0x394342,enamel=0x427373,frame=0xddd8c6,zinc=0x898c85

function level(a:Elevation,x:number,d:number){
  const [u,,v]=a.pt(x,0,d)
  return ground(u,v)-a.b.level!
}

function glazing(a:Elevation,x:number,y:number,lower:boolean,detail:boolean){
  const w=2.61,h=lower?1.42:1.19
  if(!detail){
    a.panel(x,y,.04,w,h,0xb7bdba,GLASS,.5,.25)
    return
  }
  a.panel(x,y-.09,.038,w+.2,h+.19,steel)
  a.panel(x,y-.048,.055,w+.11,h+.105,frame)
  a.glass(x,y,.074,w,h,2,1,0x586365,OFFICE)
  for(const s of [-1,0,1])a.panel(x+s*w/4,y,.092,.057,h,frame)
  a.panel(x,y+h*.73,.095,w,.056,frame)
  a.box(x,y-.095,.086,w+.29,.072,.23,zinc)
  if(lower){
    for(let i=-4;i<=4;i++)a.panel(x+i*w/10,y,.129,.027,h,steel)
    a.panel(x,y+.38,.132,w,.038,steel)
  }
}

// Уровень створок общий, передняя кромка бетонного порога уходит в уклон двора.
function bay(a:Elevation,x:number,wash:boolean,plates?:Address[]){
  const l=x-1.88,r=x+1.88,left=level(a,l,.08),right=level(a,r,.08)
  const sill=Math.max(left,right)+.08,low=Math.min(left,right)-.26,top=sill+3.04
  const paint=wash?0x4a7483:enamel,board=wash?0x285583:0x90372b
  a.panel(x,low,.052,3.98,top-low+.1,steel)
  a.panel(x,top+.21,.252,2.79,.48,board)
  if(!plates){
    a.panel(x,sill,.074,3.73,3.04,paint)
    a.panel(x,top-1.42,.091,3.38,.65,0xac9986,GLASS,.5,.25)
    a.panel(x,top-.73,.091,3.38,.22,0xc4b88f,LIT)
    a.panel(x,sill,.11,.073,3.04,steel)
    a.panel(x,top+.07,.26,4.35,.14,steel)
    return
  }
  const p=a.pt(l,level(a,l,1.42)-.12,1.42),q=a.pt(r,level(a,r,1.42)-.12,1.42)
  const u=a.pt(l,sill,.066),v=a.pt(r,sill,.066)
  a.b.quad(p,q,v,u,0xa8a393,GRAIN,1,.4)
  a.b.triangle(p,u,a.pt(l,left-.14,.066),0x726f66)
  a.b.triangle(q,a.pt(r,right-.14,.066),v,0x726f66)
  for(const s of [-1,1]){
    const mid=x+s*.94,edge=x+s*1.91
    a.box(edge,low,.084,.144,top-low+.07,.2,steel)
    a.panel(mid,sill,.077,1.842,3.04,tint(paint,.6),METAL,.57,.91,0,0,paint)
    a.panel(mid,sill+.04,.092,1.84,.17,0x344746)
    a.panel(mid,top-1.49,.098,1.66,1.05,steel)
    a.glass(mid,top-1.42,.114,1.53,.65,1,1,0x837960,OFFICE)
    a.panel(mid,top-.73,.114,1.53,.22,0xc4b88f,LIT)
    a.panel(mid,top-1.43,.134,.052,.96,steel)
    for(const y of [sill+.43,top-.29]){
      a.panel(edge-s*.21,y,.11,.38,.07,steel)
      a.box(edge-s*.08,y-.07,.154,.072,.21,.084,zinc)
    }
    a.beam(edge,top-.39,.14,edge,top+.07,.74,.064,steel)
  }
  a.box(x,sill+.99,.13,.48,.078,.115,steel)
  a.panel(x+.08,sill+.925,.204,.085,.16,0xb2a685)
  a.ledge(x,top+.07,.38,4.35,.11,.93,steel)
  a.box(x,top-.06,.24,1.63,.13,.18,zinc)
  a.panel(x,top-.041,.347,1.52,.083,0xffedbf,LIT)
  a.box(x,top+.18,.1,2.91,.54,.27,frame)
  a.sign(plates,x,top+.21,.271,2.79,.48,wash?'МОЙКА':'АЛАН',wash?'#285583':'#90372b','#fff5d9')
}

// 15Б, мастерская «Алан». Крупный блок и два этажа по описи.
// Раскладка проёмов, цвет эмали и тексты вывесок условны.
export function workshop(b:Batch,f:Feature,plates?:Address[]){
  const h=f.height,detail=!!plates
  b.walls(f.p,-.075,h-.105,tint(block,.69),MASONRY,2.42,5,block)
  b.walls(f.p,h-.18,.18,steel)
  b.plane(f.p,h,0x706d65,FELT,9)
  eachWall(b,f.p,(a,w)=>{
    const long=w>20,front=long&&Math.sin(a.turn)<0,south=!long&&Math.cos(a.turn)>0
    const low=Math.min(0,level(a,-w/2,0),level(a,w/2,0))-.38
    a.panel(0,low,.016,w,.81-low,0x627775,GRAIN,w/5,.53)
    if(detail)a.box(0,h-.136,.043,w,.154,.17,steel,zinc)
    const count=long?9:2,step=w/count
    for(let i=0;i<count;i++){
      const x=(i+.5)*step-w/2
      // На востоке к южной половине стены вплотную подходит соседний корпус.
      if(long&&!front&&i<5||front&&(i===1||i===5))continue
      glazing(a,x,h-1.97,false,detail)
      if(front&&(i===2||i===3||i>=7)){
        const floor=level(a,step*(i<4?-1.5:3.5),.1)
        glazing(a,x,Math.min(h-3.79,Math.max(.97,floor+1.04)),true,detail)
      }
    }
    if(south){
      // С поворота во двор соседний дом закрывает правую часть торца.
      a.panel(-1.85,h-3.07,.149,4.52,.7,0x90372b)
      if(plates){
        a.box(-1.85,h-3.13,.052,4.64,.82,.16,frame)
        a.sign(plates,-1.85,h-3.07,.17,4.52,.7,'АВТОСЕРВИС','#90372b','#fff5d9')
      }
    }
    if(!front)return
    // Вдоль западной стены идёт проезд 565931831. Напротив него два
    // просвета между гаражами по осям 682514497 и 682514498.
    for(const x of [-15.5,4]){
      bay(a,x,x<0,plates)
      a.box(x,h,-2.63,.88,.53,.83,zinc)
      if(detail){
        a.box(x,h+.33,-2.63,.91,.2,.86,0x282e2d)
        a.box(x,h+.42,-2.63,.94,.027,.89,zinc)
      }
      a.box(x,h+.53,-2.63,1.12,.1,1.06,steel)
    }
    const x=step*2,y=level(a,x,.14)
    a.panel(x,y-.18,.05,1.26,2.53,steel)
    if(!plates)return
    a.panel(x,y+.12,.072,1.09,2.13,enamel,GRAIN)
    a.glass(x,y+1.37,.094,.86,.72,1,1,0x585956,OFFICE)
    a.box(x+.37,y+1.02,.134,.066,.32,.092,frame)
    a.box(x,y-.23,.25,1.52,.35,.58,0x948e80)
    a.ledge(x,y+2.36,.41,1.73,.095,.96,steel)
    for(const u of [-w/2+.63,step*1.5,w/2-.63]){
      const foot=level(a,u,.16)+.28
      a.box(u,foot,.123,.114,h-foot-.11,.127,zinc)
      a.beam(u,foot,.123,u,foot-.17,.36,.115,zinc)
      for(const v of [foot+.48,h-1.86])a.box(u,v,.124,.14,.069,.15,steel)
    }
  })
}
