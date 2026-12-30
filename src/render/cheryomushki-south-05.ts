import {inside} from '../math.ts'
import {ground} from '../world/relief.ts'
import {HOUSE,type Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE_BRICK,BRICK_WINDOWS,FELT,GRAIN,LOGGIA,OFFICE,type Batch} from './batch.ts'

// Гарибальди 36. Пятно 2009 года, восемь ярусов из housing/-2_4.
// Координаты относятся только к этому дому, включая обе загнутые секции.
const outline=[-3950.8,8964.6,-3623.9,9166.6,-3612.5,9148.3,-3600.2,9156,
  -3617.8,9184.3,-3621.5,9182.1,-3624,9186.1,-3968.5,8973.2,
  -3964.6,8967,-3970.2,8963.6,-3953.7,8936.9,-3939.2,8945.9]
const tiers=[
  [0,237,13,-3970.2,8963.6],[237,296,8,-3970.2,8963.6],
  [237,326,4,-3889.3,9022.2],[237,355,4,-3778.2,9090.8],
  [237,326,8,-3668.2,9158.8],[326,414,4,-3861,9039.6],
  [326,414,8,-3640.8,9175.6],[355,444,4,-3750.9,9107.6]
]

export function garibaldi36(f:Feature){
  if(f.seed!==(29093479&65535)||f.kind!==HOUSE||f.house?.street!=='улица Гарибальди'||
     f.house.no!=='36'||f.house.year!==1996||f.house.design||f.house.entranceCount||
     f.house.levels||f.style!==3||Math.abs(f.height-10)>.01||f.arcade||f.entrances||f.estimatedDoors||
     f.holes||Math.hypot(f.x+3785.2,f.z-9061.5)>.06||f.p.length!==outline.length||
     !outline.every((v,i)=>Math.abs(v-f.p[i])<.055))return false
  return f.volumes?.length===tiers.length&&f.volumes.every(({bottom,top,p,holes},i)=>{
    const [lo,hi,n,x,z]=tiers[i]
    return !holes.length&&p.length===2*n&&Math.hypot(p[0]-x,p[1]-z)<.08&&
      Math.round(10*bottom)===lo&&Math.round(10*top)===hi
  })
}

// Разрезы двух длинных стен следуют проекциям верхних ярусов на ось
// корпуса. В двойном пролёте разбиваем только сетку для привязки к склону.
const cuts=[17.6,50.1,82.6,115.8,147.7,180.45,213.2,245.2,277.2,309.85,342.5,374.6]
const axis=Math.atan2(outline[3]-outline[1],outline[2]-outline[0])
const along=(x:number,z:number)=>(x-outline[0])*Math.cos(axis)+(z-outline[1])*Math.sin(axis)
function breaks(a:Elevation,w:number){
  const ends=[-w/2,w/2]
  if(w>41){
    const u=along(a.x,a.z),sign=Math.cos(a.turn+axis)>0?1:-1
    for(const k of cuts){
      const x=(k-u)*sign
      if(Math.abs(x)<w/2-2.8)ends.push(x)
    }
    ends.sort((x,y)=>x-y)
  }
  return ends
}

// У земли перепад почти 10 м. Уровень крыши общий для каждого исходного
// многоугольника, подоконники первого ряда не должны уходить под уклон.
function footing(a:Elevation,x:number,w:number,y:number){
  const soil=(u:number)=>{
    const [px,,pz]=a.pt(x+u,0,0)
    return ground(px,pz)-y
  }
  const l=soil(-w/2),r=soil(w/2),c=soil(0)
  const base=Math.min(l,r,c)-.53,top=Math.max(l,r,c)+.17
  a.panel(x,base,0,w,top-base,0x908176,GRAIN,w/5,.22)
  return top
}

// Снимок Voltmetro 26.09.2012. Дворовая сторона до последней видимой
// низкой секции. На обратной стороне не повторяем ни лоджии, ни остекление.
const brick=0xd9b484,shade=0xb48c6a,terra=0xb46a4e,edge=0x875341
function crown(a:Elevation,y:number,r:number,h:number,near:boolean){
  const n=near?10:5
  const p=(j:number)=>a.pt(r*Math.cos(Math.PI*j/n),y+h*Math.sin(Math.PI*j/n),.215)
  for(let i=0;i<n;i++)a.b.triangle(a.pt(0,y,.215),p(i),p(i+1),terra)
  if(near)a.arc(0,y,.23,r-.16,.16,edge,h-.16,0,Math.PI,n)
  a.disk(0,y+h*.45,.25,h*.3,0x382e2b,h*.3,near?10:6)
}

// Верхние дуги — рамки остекления, без вырезов в физике. Положение
// четырёх видимых внизу пролётов задано вдоль оси длинной стены в метрах.
const lowerGlazing=[[245,6.1],[252.5,5.6],[271.2,7.1],[288,7.5]]
function lower(a:Elevation,u:number,w:number,y:number,h:number){
  for(const [s,span] of lowerGlazing){
    const x=s-u
    if(x< -w/2||x>=w/2)continue
    const rise=Math.min(.57,h*.12),top=y+h-rise-.18
    a.glass(x,y+.12,.15,span,top-y-.12,3,2,0x848e95,OFFICE)
    a.arc(x,top,.18,span/2,.14,edge,rise,0,Math.PI,7)
    a.panel(x,(top+y)/2-.07,.18,span,.22,brick)
    for(const k of [-1,1])a.panel(x+k*(span/2+.065),y,.18,.13,top-y,edge)
  }
}

function court(a:Elevation,u:number,w:number,base:number,top:number,near:boolean){
  // В высокой секции видны 13 жилых рядов над высоким первым этажом.
  const n=Math.round(top/2.96)-2,step=(top-base)/(n+2.42)
  const bottom=base+1.57*step,h=step*n,head=bottom+h,r=w*.099,side=w/2-r
  const seed=Math.round(u/3.15)
  if(u<213.2){
    // На дальнем от камеры участке точного рисунка низа не разобрать.
    // Сохраняем один ряд штатного оконного материала.
    a.panel(0,base,.12,w,bottom-base,shade,BRICK_WINDOWS,Math.round(w/3.15),1,seed,0,brick)
  }else if(near)lower(a,u,w,base,bottom-base)
  for(const k of [-1,1]){
    const x=k*(r+side/2)
    if(near&&k<0){
      // Узкая скошенная грань перед двумя окнами слева от лоджии.
      const bay=side/3,s=bay*.76,t=bay-s,depth=.61
      const facet=a.at(-w/2+s/2,.13+depth/2,-Math.atan2(depth,s))
      const back=a.at(-w/2+s+t/2,.13+depth/2,Math.atan2(depth,t))
      facet.panel(0,bottom,0,Math.hypot(s,depth),h,shade,BRICK_WINDOWS,1,n,seed-3,0,brick)
      back.panel(0,bottom,0,Math.hypot(t,depth),h,edge,BARE_BRICK,.43,n,0,0,shade)
      const left=-w/2
      a.b.triangle(a.pt(left,bottom,.13),a.pt(left+bay,bottom,.13),a.pt(left+s,bottom,.13+depth),shade)
      a.b.triangle(a.pt(left,head,.13),a.pt(left+s,head,.13+depth),a.pt(left+bay,head,.13),brick)
      a.panel(-r-bay,bottom,.13,2*bay,h,shade,BRICK_WINDOWS,2,n,seed-2,0,brick)
    }else a.panel(x,bottom,.13,side,h,shade,BRICK_WINDOWS,3,n,seed+3*k,0,brick)
    a.panel(x,head,.13,side,top-head,edge,BARE_BRICK,3,.85,0,0,terra)
    if(near)a.box(k*(r+.18),bottom,.24,.36,top-bottom,.36,brick)
  }
  a.panel(0,bottom,.175,2*r,h,edge,LOGGIA,1,n,seed,0,terra)
  if(near){
    for(const k of [-1,1])a.panel(k*(r-.06),bottom,.21,.115,h,0xe7d5bd)
    a.panel(0,head-.08,.21,2*r,.11,0xe7d5bd)
  }
  crown(a,head,r,top-head-.095,near)
}

// Поднимаем фасад по исходным ярусам, не меняя ни плана, ни коллизий.
// Семь этажей у нижней части, четырнадцать у высокого уступа.
export function garibaldi36Building(b:Batch,f:Feature,near:boolean){
  if(!garibaldi36(f))return false
  const y=ground(f.x,f.z),parts=f.volumes!
  b.level=y
  for(const {bottom,top,p} of parts){
    const rows=bottom?Math.round((top-bottom)/2.96):7
    eachWall(b,p,(a,w)=>{
      const ends=breaks(a,w),dir=Math.cos(a.turn+axis)
      const rear=dir>.999&&w>19
      for(let j=1;j<ends.length;j++){
        const x=(ends[j-1]+ends[j])/2,span=ends[j]-ends[j-1]
        const base=bottom||footing(a,x,span,y)
        const [px,,pz]=a.pt(x,0,-.4),u=along(px,pz),origin=Math.round(u/3.15)
        const cols=Math.max(1,Math.round(span/3.15))
        if(rear&&u>17.6&&u<309.85){
          // Кирпич за рамами перекрывает небольшие расхождения
          // границ ярусов. Вертикаль остекления непрерывна до верха.
          a.panel(x,base,0,span,top-base,shade,BARE_BRICK,cols,rows,origin,0,brick)
          if(!bottom){
            let height=top
            for(const v of parts)if(v.top>height&&inside(px,pz,v.p))height=v.top
            court(a.at(x,0),u,span,base,height,near)
          }
          continue
        }
        // Глухие торцы возвышающихся секций обращены к понижению кровли.
        const end=bottom&&Math.sin(a.turn+axis)>.999&&u>115&&u<310
        const wall=end||span<2.7?BARE_BRICK:BRICK_WINDOWS
        const exposed=near&&!parts.some(v=>Math.abs(v.bottom-top)<.05&&inside(px,pz,v.p))
        const cap=exposed?.24:0
        a.panel(x,base,0,span,top-base-cap,shade,wall,cols,rows,origin,0,brick)
        if(cap)a.panel(x,top-cap,0,span,cap,0x937961,BARE_BRICK,cols,.12)
      }
    })
    b.plane(p,top,0x737576,FELT,9)
  }
  b.level=null
  return true
}
