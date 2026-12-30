import {nurseryExit,schoolLaneSpan} from './school-lane.ts'
import porches from '../world/academic-porches.json'
import {along,area,clamp,gridKey,inside} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {HOUSE,LOT,PATH,PAVING,PITCH,TREE,WATER,YARD,laneWidth,type CityData,type Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE,BARE_BRICK,type Batch,CURTAIN,FELT,GRAIN,OFFICE,PANE,SASH,SLABS,tint} from './batch.ts'
import type {Address} from './plates.ts'
import {wallTone} from './residential.ts'

const paints=[0xe7ac3f,0x4ca39b,0xd66a48,0x83a953]
const frame=0xeeeade,iron=0x354c56
const reach=30,look=50
type Door={a:Elevation,w:number,y:number}

function soil(a:Elevation,x:number,d:number){
  const [u,,v]=a.pt(x,0,d)
  return ground(u,v)-a.b.level!
}

// Ограды и посадки есть только в owned. Захватываем соседние ячейки
// с центрами длинных оград, один раз на корпус, а не для каждой двери.
function surroundings(f:Feature,world:CityData){
  const paths:Feature[]=[],blocks:Feature[]=[]
  const margin=CELL+look
  for(let i=Math.floor((f.minX-margin)/CELL);i*CELL<=f.maxX+margin;i++){
    for(let j=Math.floor((f.minZ-margin)/CELL);j*CELL<=f.maxZ+margin;j++){
      for(const o of world.owned(gridKey(i,j))){
        if(o.maxX<f.minX-look||o.minX>f.maxX+look||o.maxZ<f.minZ-look||o.minZ>f.maxZ+look)continue
        if(o.kind===PATH&&o.style<5||o.kind===LOT||o.kind===PAVING)paths.push(o)
        else if(o.kind===HOUSE||o.kind===PITCH||o.kind===WATER||o.kind===TREE||o.kind===YARD&&o.style<12)blocks.push(o)
      }
    }
  }
  return {paths,blocks,lanes:paths.filter(o=>o.kind===PATH&&o.style===2)}
}
type Yard=ReturnType<typeof surroundings>

function clearance(o:Feature){
  if(o.kind===PATH)return laneWidth(o)*.5
  if(o.kind===TREE)return o.style>=8?.85:.45
  if(o.kind!==YARD)return 0
  if(o.style===5||o.style===6)return 1.44 // Парковочный карман.
  return o.style===4?1:o.style<4?.32:.15
}

// Проверяем всю ширину полосы. В её системе координат отрезок отделён
// от прямоугольника по X, Z или нормали к самому отрезку.
function clear(blocks:Feature[],x:number,z:number,u:number,v:number,length:number,r:number){
  const h=length/2,cx=x+h*u,cz=z+h*v
  const rx=Math.abs(u)*h+Math.abs(v)*r+3,rz=Math.abs(v)*h+Math.abs(u)*r+3
  for(const o of blocks){
    if(o.maxX<cx-rx||o.minX>cx+rx||o.maxZ<cz-rz||o.minZ>cz+rz)continue
    const loop=o.kind===HOUSE||o.kind===PITCH||o.kind===WATER,p=o.p
    if(loop&&inside(cx,cz,p))return false
    const pad=clearance(o),w=r+pad,d=h+pad
    for(let i=loop||p.length===2?0:2;i<p.length;i+=2){
      const j=i?i-2:p.length-2
      const ax=p[j]-cx,az=p[j+1]-cz,bx=p[i]-cx,bz=p[i+1]-cz
      const a=ax*v-az*u,b=ax*u+az*v,c=bx*v-bz*u,e=bx*u+bz*v
      if(Math.min(a,c)>w||Math.max(a,c)<-w||Math.min(b,e)>d||Math.max(b,e)<-d)continue
      if(Math.abs(a*e-b*c)<=w*Math.abs(e-b)+d*Math.abs(c-a))return false
    }
  }
  return true
}

// Начало полосы внутри площадки перед нижней ступенью. За оградой
// дорожка только подсказывает сторону фасада, проход к ней не рисуем.
function approach(a:Elevation,w:number,yard:Yard){
  const u=Math.sin(a.turn),v=Math.cos(a.turn)
  if(!clear(yard.blocks,a.x+.05*u,a.z+.05*v,u,v,3.55,w/2)||
     !clear(yard.lanes,a.x,a.z,u,v,2.1,w/2))return false
  const [x,,z]=a.pt(0,0,2.85),width=Math.min(w,1.72)
  let score=2*look,strip:{x:number,z:number,bx:number,bz:number,width:number}|undefined
  for(const o of yard.paths){
    if(o.maxX<x-score-3||o.minX>x+score+3||o.maxZ<z-score-3||o.minZ>z+score+3)continue
    const p=o.p,line=o.kind===PATH
    if(!line&&inside(x,z,p))return
    const r=!line?0:o.style===2?laneWidth(o)*.5:o.style===3?.66:o.style===4?.94:o.style===1?1.075:.775
    for(let i=line?2:0;i<p.length;i+=2){
      const j=i?i-2:p.length-2,dx=p[i]-p[j],dz=p[i+1]-p[j+1]
      const t=along(x,z,p[j],p[j+1],dx,dz),lengthOnMap=Math.hypot(dx,dz)||1
      if(Math.hypot(p[j]+t*dx-x,p[j+1]+t*dz-z)>Math.min(score,look)+r)continue
      // Небольшой сдвиг вдоль дорожки позволяет пройти мимо дерева или стойки.
      for(const k of [0,-2.5,2.5,-5,5,-7.5,7.5,-10,10]){
        const s=clamp(t+k/lengthOnMap,0,1)
        if(k&&s===t)continue
        const ax=p[j]+s*dx-x,az=p[j+1]+s*dz-z,l=Math.hypot(ax,az)
        if(l<=r+.55)return
        const front=ax*u+az*v,cost=l-r+(l-front)*.6
        if(front<l*.45||cost>=score)continue
        const length=l-Math.max(0,r-.65)
        if(length>reach||!clear(yard.blocks,x,z,ax/l,az/l,length,width/2))continue
        score=cost
        strip={x,z,bx:x+ax*length/l,bz:z+az*length/l,width}
        if(!k)break
      }
    }
  }
  return strip
}

function paving(a:Elevation,w:number,yard:Yard){
  const link=approach(a,w,yard)
  if(link===false)return
  // Полоса выше травы, ниже дорожек. Площадка примыкает к ступеням
  // и уходит под асфальт. Обе поверхности повторяют сетку рельефа.
  const b=a.b,level=b.level
  b.level=null
  const [x,,z]=a.pt(0,0,2.04),[u,,v]=a.pt(0,0,3.6)
  b.strip(x,z,u,v,-.033,-.033,w,0xe1dacc,SLABS,w/6,1.56/6)
  if(link){
    const {x,z,bx,bz,width}=link
    b.strip(x,z,bx,bz,-.055,-.055,width,0xd7d0c0,SLABS,width/6,Math.hypot(bx-x,bz-z)/6)
  }
  b.level=level
}

// На поперечном склоне сужаем крыльцо, чтобы нижняя ступень не стала
// высоким цоколем с одной стороны или не утонула с другой.
function porchWidth(a:Elevation,space:number){
  const w=Math.min(5.2,space)-.08
  const rise=Math.abs(soil(a,-w/2,2.1)-soil(a,w/2,2.1))
  return rise>.16?Math.min(w,Math.max(3.1,w*.16/rise)):w
}

// Для 43 зданий без размеченных входов проверены места на фактических
// контурах. Номер стороны и смещение в дм, как у дверей в слое домов.
// Не перебираем заново каждый метр периметра при загрузке квартала.
const inferred:Record<number,number[]>=porches

// Привязка входов дана в дециметрах от начала ребра исходного контура.
// У секций могут отличаться и порядок вершин, и разбиение этой стены.
function entrances(b:Batch,f:Feature,plates:Address[],accent:number,label:string,world?:CityData){
  const yard=world&&(label||f.entrances)?surroundings(f,world):undefined
  const doors:Door[]=[],points=f.entrances??(label?inferred[f.seed]:undefined)
  if(!points?.length)return doors
  const sign=area(f.p)>0?1:-1
  eachWall(b,f.p,(wall,width,i)=>{
    const xs:number[]=[]
    for(let k=0;k<points.length;k+=2){
      if(points[k]===i/2)xs.push(sign*(width/2-points[k+1]*.1))
    }
    xs.sort((a,b)=>a-b)
    for(let j=0;j<xs.length;j++){
      const x=xs[j]
      const a=wall.at(x,0)
      const span=schoolLaneSpan(f,i/2)??width-2*Math.abs(x)
      const w=porchWidth(a,Math.min(span,x-(xs[j-1]??-Infinity),(xs[j+1]??Infinity)-x))
      if(w<1.1)continue
      const r=w/2
      const corners=[soil(a,-r,0),soil(a,r,0),soil(a,-r,2.1),soil(a,r,2.1)]
      const low=Math.min(...corners)-.12,y=Math.max(soil(a,0,2.1)+.4,corners[2]+.32,corners[3]+.32)
      doors.push({a,w,y})
      if(yard)paving(a,w,yard)
      a.box(0,low,.68,w,y-low,1.52,0x817e76,0xc3bfb1)
      for(let s=0;s<2;s++)a.box(0,low,1.605+s*.33,w,y-low-.145*(s+1),.33,0x89857e,0xd6cfc0)
      for(const s of [0,2])a.panel(0,y-.145*s-.04,1.445+s*.33,w-.14,.04,0xe9b547)
      a.box(0,y,-.08,w-.12,2.5,.72,iron)
      const leaf=Math.min(.93,r-.125)
      for(const s of [-1,1]){
        a.panel(s*leaf/2,y+.03,.3,leaf-.04,2.05,frame)
        a.glass(s*leaf/2,y+.37,.32,leaf-.16,1.59,1,1,0x455662,OFFICE)
        a.box(s*.105,y+.79,.365,.054,.48,.075,0xebbc50)
        if(w>3.1)a.glass(s*(r+leaf)/2,y+.32,.31,r-leaf-.26,1.76,1,1,0x819daa,OFFICE)
        if(w>2.65){
          a.box(s*(r-.16),y,1.25,.19,2.5,.19,frame)
          a.beam(s*(r-.16),y+.92,1.25,s*(r-.16),y+.54,2.03,.06,iron)
          a.box(s*(r-.16),y-.3,2.03,.06,.85,.06,iron)
        }
      }
      a.ledge(0,y+2.49,.99,w,.49,2.2,accent)
      a.panel(0,y+2.49,2.105,w,.09,frame)
      if(label)a.sign(plates,0,y+2.59,2.12,Math.min(2.86,w-.1),.36,label,'#234859','#fff9df')
      if(f.house?.street&&f.house.no){
        a.tag(plates,0,y+2.13,.31,f.house.street+'|'+f.house.no,Math.min(2.28,w-.16),.29)
      }
    }
  })
  return doors
}

function openings(a:Elevation,w:number,foot:number,doors:Door[]){
  const u=Math.cos(a.turn),v=Math.sin(a.turn)
  const gaps=[]
  for(const door of doors){
    const dx=door.a.x-a.x,dz=door.a.z-a.z,x=dx*u-dz*v,r=door.w/2+.1
    if(Math.abs(dx*v+dz*u)<.6&&Math.abs(x)<w/2+r&&door.y+3>foot&&Math.cos(a.turn-door.a.turn)>.85){
      gaps.push({left:x-r,right:x+r,top:door.y+3})
    }
  }
  return gaps.sort((a,b)=>a.left-b.left)
}

/** У лестницы окна на пол-этажа. На простенке садика — цветные карандаши. */
function stair(a:Elevation,x:number,y:number,h:number,n:number,accent:number,kinder:boolean,detail:boolean){
  const d=detail?.28:.035
  if(detail)a.ledge(x,y,.1,4.9,h,.36,accent)
  else a.panel(x,y,d,4.9,h,accent)
  a.panel(x+.64,y+.14,d+.026,3.24,h-.28,frame)
  a.panel(x+.64,y+.23,d+.048,3.06,h-.46,0x94b8c5,CURTAIN,3,2*n)
  if(!kinder||!detail)return
  for(let i=0;i<3;i++){
    const u=x-2.22+i*.43,tip=y+h*[.62,.8,.69][i]
    a.panel(u,y,d+.02,.37,tip-y,paints[i])
    a.b.triangle(a.pt(u-.185,tip,d+.02),a.pt(u+.185,tip,d+.02),a.pt(u,tip+.35,d+.02),0xffe6ae)
  }
}

export function school(b:Batch,f:Feature,kinder:boolean,plates?:Address[],label?:string,world?:CityData):void {
  const info=f.house,year=info?.year||0
  const modern=year>=2000||(!year&&info?.material!==1&&Math.abs(area(f.p))>3200)
  const brick=info?.material===1||(!info?.material&&!modern&&f.style===2)
  const wall=wallTone(f,brick?0xdfbc90:kinder?0xf0dfb8:modern?0xe4e3dc:0xd9d3bc)
  const shade=tint(wall,.72)
  const accent=kinder?0x398b95:modern?0xb95737:brick?0x975544:0x507987
  const doors=plates?entrances(b,f,plates,accent,label??(kinder?'ДЕТСКИЙ САД':'ШКОЛА'),world):[]
  const exit=plates&&nurseryExit(b,f)
  if(exit)doors.push(exit)
  const pitch=info?.levels?f.height/info.levels:0
  const step=pitch>=2.6&&pitch<=5?pitch:kinder?3.3:3.65
  const module=modern?6.4:kinder?5.1:brick?5.25:6.25
  const trim=modern?iron:brick?0xfff2d9:0xf7f8f2
  const glass=modern?0x718d9c:brick?0x9eafb8:0xa2bbc7
  const pane=modern?OFFICE:brick?SASH:PANE
  const row=(a:Elevation,left:number,right:number,sill:number,head:number,belt:number,first:boolean)=>{
    const span=right-left
    if(span<1.85)return
    // Вдали весь ряд читается одной лентой с теми же отметками подоконников.
    const cols=plates?Math.max(1,Math.round(span/module)):1
    const bay=span/cols,width=bay-Math.min(bay*.29,modern?.68:brick?1.38:1.04)
    const panes=plates&&!modern?Math.min(3,Math.max(1,Math.round(width/1.82))):Math.max(1,Math.round(width/1.65))
    if(!kinder&&!brick)a.panel((left+right)/2,sill-.4,.018,span,.22,belt)
    for(let k=0;k<cols;k++){
      const x=left+(k+.5)*bay
      const y=plates&&first?Math.max(sill,soil(a,x,0)+.42):sill
      if(head-y<.85)continue
      a.glass(x,y,.056,width,head-y,panes,1,glass,pane)
      if(kinder||brick&&!plates)a.panel(x,y-.41,.045,width+.28,.23,belt)
      if(!plates)continue
      // Общая рама с широким светлым подоконником и верхней фрамугой.
      a.panel(x,y-.18,.029,width+.26,head-y+.3,trim)
      a.panel(x,head-(head-y)*.27,.102,width,modern?.07:.112,trim)
      if(!modern){
        for(let i=1;i<panes;i++)a.panel(x+width*(i/panes-.5),y,.08,brick?.21:.16,head-y,trim)
        if(brick)a.panel(x,y-.2,.13,width+.45,.115,0xfffaeb)
      }
    }
  }
  const parts=f.volumes?.length?f.volumes:[{bottom:0,top:f.height,p:f.p,holes:f.holes??[]}]
  for(const {bottom,top,p,holes} of parts){
    const height=top-bottom
    if(height<=0)continue
    const n=Math.max(1,Math.round(height/step))
    const foot=bottom||Math.min(.56,height*.13),cap=Math.min(.31,height*.1)
    const h=top-cap-foot,dy=h/n
    let hasStair=false
    const facade=(ring:Float32Array,court=false)=>eachWall(b,ring,(side,w)=>{
      const a=court?side.at(0,0,Math.PI):side
      if(!bottom)a.panel(0,-.075,0,w,foot+.075,0x817c71,GRAIN,w/5,.22)
      a.panel(0,foot,0,w,h,shade,brick?BARE_BRICK:BARE,Math.max(1,Math.round(w/3.2)),n,0,0,wall)
      a.panel(0,top-cap,0,w,cap,modern?iron:accent)
      if(w<2.1||h<1.85)return
      const gaps=doors.length?openings(a,w,foot,doors):[]
      let start=-w/2
      if((n>1||bottom>0)&&(w>23||!hasStair&&w>=5.4)){
        let y=foot
        for(const gap of gaps)if(gap.left<start+5.25)y=Math.max(y,gap.top)
        if(plates)y=Math.max(y,soil(a,start+2.8,0)+.38)
        if(top-cap-y>1.8){
          stair(a,start+2.8,y,top-cap-y,n,accent,kinder,!!plates)
          // Изредка на торцевом простенке — мозаика из цветных ромбов.
          if(plates&&!hasStair&&!modern&&!kinder&&w<23&&f.seed%3===0&&top-y>5){
            const x=start+1.09
            for(let i=0;i<3;i++){
              const v=top-1.6-i*1.29
              b.quad(a.pt(x,v-.64,.31),a.pt(x+.61,v,.31),a.pt(x,v+.64,.31),a.pt(x-.61,v,.31),paints[i])
            }
          }
          hasStair=true
          start+=5.4
        }
      }
      for(let j=0;j<n;j++){
        const floor=foot+j*dy,sill=floor+dy*(modern?.23:brick?.28:.26),head=floor+dy*(modern?.88:.85)
        const belt=kinder?paints[(j+f.seed)%paints.length]:modern?iron:accent
        let left=start
        for(const gap of gaps){
          if(gap.top<=sill||gap.right<=left)continue
          row(a,left,Math.min(w/2,gap.left),sill,head,belt,!bottom&&!j)
          left=gap.right
        }
        row(a,left,w/2,sill,head,belt,!bottom&&!j)
      }
    })
    facade(p)
    for(const ring of holes)facade(ring,true)
    b.plane(p,top,info?.cover||0x767875,FELT,9,0,0,holes)
  }
}
