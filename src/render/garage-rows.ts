import {clamp,inside,randomSequence,segmentDistance2} from '../math.ts'
import {ground} from '../world/relief.ts'
import type {CityData,Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {FELT,GLASS,GRAIN,MASONRY,METAL,tint,type Batch} from './batch.ts'
import type {Address} from './plates.ts'

type Wall={a:Elevation;w:number}
const enamel=[0x65746b,0x806057,0x54676e,0x757b77,0x4e6662,0x8c5848,0x737058,0x70858e,0x56595a]
const iron=0x343936

// Промежуточные точки на прямой не должны делить один ряд на короткие торцы.
function outline(p:Float32Array){
  if(p.length<=8)return p
  const n=p[0]===p[p.length-2]&&p[1]===p[p.length-1]?p.length-2:p.length
  const corners:number[]=[]
  for(let i=0;i<n;i+=2){
    const l=(i+n-2)%n,r=(i+2)%n
    if(segmentDistance2(p[i],p[i+1],p[l],p[l+1],p[r],p[r+1])>.002**2)
      corners.push(p[i],p[i+1])
  }
  return corners.length>=6?corners:p
}

// У одиночного бокса въезд с торца. У короткого ряда из двух боксов
// обе оси почти равны, и важнее, с какой стороны проходит проезд.
function frontage(walls:Wall[],f:Feature,world?:CityData){
  const axis=walls.reduce((l,r)=>l.w>=r.w?l:r)
  const nx=Math.sin(axis.a.turn),nz=Math.cos(axis.a.turn)
  let depth=0
  for(let i=0;i<f.p.length;i+=2)
    depth=Math.max(depth,(axis.a.x-f.p[i])*nx+(axis.a.z-f.p[i+1])*nz)
  const single=depth<4.8&&axis.w<8.6
  const across=single||depth>axis.w*1.3
  const along=!single&&depth<axis.w*.77
  let front=axis,best=-Infinity
  for(const side of walls){
    const {a,w}=side,parallel=Math.abs(Math.cos(a.turn-axis.a.turn))
    if(w<2.45||across&&parallel>.4||along&&parallel<.88)continue
    // При равенстве оценок соседние боксы смотрят в одну сторону
    // независимо от начальной вершины и порядка обхода контура.
    let score=w/axis.w+.03*Math.cos(a.turn)+.01*Math.sin(a.turn)
    if(world){
      const count=w>13?3:1
      for(let i=0;i<count;i++){
        const [x,,z]=a.pt(w*((i+.5)/count-.5),0,2.8)
        score+=(world.blocked(x,z,1)?-6:world.onPath(x,z,1.3,true)?4:world.onPaving(x,z,.6)?2:0)/count
      }
    }
    if(score>best){best=score;front=side}
  }
  return {front,double:depth>=9.8&&axis.w>=9.8,single}
}

function level(a:Elevation,u:number,d:number){
  const [x,,z]=a.pt(u,0,d)
  return ground(x,z)-a.b.level!
}

function row({a,w}:Wall,seed:number,roof:(x:number,z:number)=>number,plates?:Address[]){
  const n=Math.max(1,Math.min(Math.round(w/3.36),Math.floor(w/2.8))),step=w/n
  const random=randomSequence(seed)
  if(plates){
    // Отмостка ниже дворового асфальта, но выше газона. Сами пороги
    // лежат поперёк уклона, поэтому основание под ними драпируем отдельно.
    const {b}=a,base=b.level
    b.level=null
    const reach=w>8?2.36:1.75
    const p=a.pt(-w/2,-.019,reach),q=a.pt(w/2,-.019,reach)
    b.quad(p,q,a.pt(w/2,-.019,0),a.pt(-w/2,-.019,0),0x897f71,GRAIN,w/4,reach/4)
    b.level=base
  }
  for(let i=0;i<n;i++){
    const x=(i+.5)*step-w/2,width=Math.min(step-(step<2.8 ? .18 : .26),2.76+random()*.19)
    const color=enamel[Math.floor(random()*enamel.length)]
    const l=x-width/2,r=x+width/2
    const left=level(a,l,.1),right=level(a,r,.1),sill=Math.max(left,right)+.018
    const [px,,pz]=a.pt(x,0,0)
    const h=Math.min(2.35+random()*.12,roof(px,pz)-sill-.32)
    if(h<1.6)continue
    const bottom=Math.min(left,right)-.18,top=sill+h
    if(!plates){
      a.panel(x,bottom,.065,width,top-bottom,tint(color,.58),GRAIN,.7,.8,0,0,color)
      continue
    }
    // Общая коробка видна между створками. Порог горизонтальный,
    // внешний край бетонного въезда опирается на склон с обеих сторон.
    a.panel(x,bottom,.035,width+.14,top-bottom+.076,iron)
    const p=a.pt(l,level(a,l,.94)-.14,.94),q=a.pt(r,level(a,r,.94)-.14,.94)
    const backL=a.pt(l,sill,.045),backR=a.pt(r,sill,.045)
    a.b.quad(p,q,backR,backL,0x9c9486,GRAIN,.75,.22)
    a.b.triangle(p,backL,a.pt(l,left-.14,.045),0x827b70)
    a.b.triangle(q,a.pt(r,right-.14,.045),backR,0x827b70)
    const ribbed=(seed+i)%5===0
    for(const s of [-1,1]){
      const u=x+s*width*.25,edge=x+s*width*.5
      const paint=s<0?color:tint(color,.91)
      a.panel(u,sill,.068,width*.5-.025,h,tint(paint,.52),ribbed?METAL:GRAIN,
        ribbed?.34:.53,.77,i*.13,.07,paint)
      for(const y of [sill+.32,top-.4]){
        a.panel(edge-s*.095,y,.085,.23,.055,iron)
        a.panel(edge,y-.062,.105,.064,.18,0x54524b)
      }
    }
    if((seed+i)%6===1&&h>2.08){
      const u=x+width*.26
      a.panel(u,sill+.11,.081,.87,1.92,iron)
      a.panel(u,sill+.15,.092,.8,1.84,tint(color,.6),GRAIN,.3,.62,0,0,color)
      a.panel(u-.29,sill+1,.108,.14,.045,iron)
    }
    a.panel(x+.04,sill+.98,.096,.39,.066,iron)
    a.panel(x+.12,sill+.93,.11,.082,.16,0x777368)
    a.panel(x-.043,sill+.89,.125,.09,.11,0x2a2926)
    if((seed+i)%7===0)
      a.sign(plates,x-width*.28,top-.43,.09,.44,.17,String(10+seed%80+i),'#dedbca','#2b3535','bold 34px Arial')
  }
}

function parking({a,w}:Wall,front:boolean,h:number,floors:number,plates?:Address[]){
  if(w<2.5)return
  const step=h/floors,ramp=front&&w>=14?Math.min(24,w*.57):0
  const span=w-ramp,bays=Math.max(1,Math.round(span/6.1)),bay=span/bays
  for(let i=0;i<floors;i++){
    const y=i*step
    a.panel(-ramp/2,y+step*.29,.034,span-.42,step*.55,0x526066,GLASS,span/10,.25)
    if(plates)a.box(-ramp/2,y+step*.84,.055,span,.13,.21,0xcac6b9)
  }
  if(plates)for(let i=1;i<bays;i++)a.panel(i*bay-w/2,0,.083,.38,h-.18,0xbdb9ae)
  if(!front)return
  if(ramp){
    const r=w/2-.23,l=r-ramp+.46
    a.panel((l+r)/2,.14,.036,r-l,h-.43,0x333a3c)
    // Открытая клетка пандуса. Марши сходятся на отметках перекрытий.
    for(let i=0;i<floors-1;i++){
      const y=i*step+.16,lo=i%2?y+step:y,hi=i%2?y:y+step
      a.b.quad(a.pt(l,lo,.08),a.pt(r,hi,.08),a.pt(r,hi+.59,.08),a.pt(l,lo+.59,.08),0xb9b5a9)
      if(plates)a.beam(l,lo+.98,.09,r,hi+.98,.09,.064,0x818682)
    }
  }
  const x=(Math.floor(bays/2)+.5)*bay-w/2
  const width=Math.min(5.5,bay-.54),top=step*.84
  const left=level(a,x-width/2,.19),right=level(a,x+width/2,.19)
  const bottom=Math.min(left,right)-.17
  if(top-Math.max(left,right)<1.8)return
  a.panel(x,bottom,.13,width,top-bottom,0x252a2b)
  if(!plates)return
  a.ledge(x,top,.32,width+.32,.32,.91,0x747e7d)
  a.sign(plates,x,top+.035,.79,2.04,.26,'ВЪЕЗД','#244969','#f7f5e9')
  for(const s of [-1,1])a.box(x+s*(width/2-.15),(s<0?left:right)-.16,.19,.16,1.1,.23,0xd4a23b)
}

// Продольный уклон длинного ряда сохраняет просвет над верхними
// воротами. У многоярусной стоянки все перекрытия горизонтальны.
function roofLine(b:Batch,f:Feature,{a,w}:Wall,floors:number){
  const ux=Math.cos(a.turn),uz=-Math.sin(a.turn)
  const [x,,z]=a.pt(-w/2,0,0),[u,,v]=a.pt(w/2,0,0)
  const slope=floors>1||w<9?0:clamp((ground(u,v)-ground(x,z))/w,-.12,.12)
  const rise=(x:number,z:number)=>slope*((x-f.x)*ux+(z-f.z)*uz)
  let h=f.height,low=0,corner=0
  const p=f.p
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const dx=p[j]-p[i],dz=p[j+1]-p[i+1],n=Math.ceil(Math.hypot(dx,dz)/7)
    for(let k=0;k<n;k++){
      const x=p[i]+dx*k/n,z=p[i+1]+dz*k/n,y=ground(x,z)-b.level!
      if(!k)corner=Math.min(corner,y)
      low=Math.min(low,y)
      if(floors===1)h=Math.max(h,Math.max(.32,y+2.55)-rise(x,z))
    }
  }
  // foundation учитывает только углы. Закрываем просвет в ложбине
  // строго до нижней кромки существующего цоколя.
  if(low-.2<corner-.37)b.walls(f.p,low-.2,corner-.37-(low-.2),0x867969,GRAIN,7,.2)
  return {h,rise}
}

// Вавилова, 27 и ГСК «Монолит» у 60-летия Октября, 19 к1. Форма
// навеса и окраска примерные. Оси ворот заданы узлами parking_entrance.
function rampGates(b:Batch,walls:Wall[],roof:(x:number,z:number)=>number,monolit:boolean,plates?:Address[]){
  const portals=monolit?
    [[-2655.9,6202.4,2.955],[-2668.1,6200.1,2.955],[-2677.8,6187.6,-3.04]]:
    [[-3170.9,6005.2,-2.35]]
  for(const {a,w} of walls){
    if(w<16)continue
    const n=Math.floor(w/4.2),step=w/n
    for(let i=0;i<n;i++){
      const u=(i+.5)*step-w/2,[x,,z]=a.pt(u,0,0),top=roof(x,z)-.48
      a.panel(u,top-.69,.04,step-.57,.69,0x263336,METAL,2,1)
      if(plates)for(let k=1;k<5;k++)a.panel(u,top-.14*k,.06,step-.55,.046,0x839499)
    }
  }
  for(const [index,[x,z,r]] of portals.entries()){
    const a=new Elevation(b,x,z,r)
    const y=ground(x,z)-b.level!,top=Math.min(roof(x,z)-.49,y+2.35)
    a.box(0,y-.22,.035,3.98,top-y+.58,.34,0x46575e)
    a.panel(0,y-.21,.218,3.62,top-y+.21,0x252f35)
    if(!plates)continue
    a.panel(0,y,.229,3.42,top-y-.08,0x556569,METAL,2,1)
    for(let i=1;i<=9;i++)a.panel(0,y+(top-y)*i/10,.24,3.42,.032,0x283336)
    a.ledge(0,top+.33,.37,4.14,.095,1.04,0x727d7b)
    const label=monolit&&index===0?'ГСК  МОНОЛИТ':monolit&&index===1?'ВЫЕЗД':'ВЪЕЗД'
    a.sign(plates,0,top+.014,.22,2.35,.28,label,'#164d78','#fff8e6')
    for(const s of [-1,1]){
      a.box(s*1.77,y-.12,.41,.13,.92,.16,0xe6b141)
      a.box(s*1.77,y+.48,.41,.14,.14,.17,iron)
    }
    a.box(0,y+.61,.36,3.41,.11,.08,0xf5eddc)
    for(let i=-3;i<=3;i++)a.box(i*.46,y+.61,.41,.23,.11,.035,0xa52d20)
  }
}

export function garageRows(b:Batch,f:Feature,plates?:Address[],world?:CityData):void{
  const walls:Wall[]=[]
  eachWall(b,outline(f.p),(a,w)=>walls.push({a,w}))
  if(!walls.length)return
  const {front,double,single}=frontage(walls,f,world)
  const {seed}=f,floors=f.house?.levels||1
  const monolit=seed===39675&&f.house?.street==='проспект 60-летия Октября'
  const ramp=monolit||seed===58386&&f.house?.street==='улица Вавилова'
  const metal=f.house?.material===6||single&&!f.house?.material
  const wall=ramp?0xa9a89f:floors>1?0xc7c5bc:metal?0x8c9089:seed%3===0?0xb3957c:0xc2b7a3
  const face=ramp||floors>1?GRAIN:metal?METAL:MASONRY
  const {h,rise}=roofLine(b,f,front,floors)
  const roof=(x:number,z:number)=>h+rise(x,z)
  const fronts=walls.filter(side=>{
    const dot=Math.cos(side.a.turn-front.a.turn)
    return side.w>=2.45&&(dot>.91||double&&dot<-.91)
  })
  const facade=({a,w}:Wall)=>{
    const l=a.pt(-w/2,-.075,0),r=a.pt(w/2,-.075,0)
    b.quad(l,r,[r[0],roof(r[0],r[2])-.15,r[2]],[l[0],roof(l[0],l[2])-.15,l[2]],
      tint(wall,.63),face,w/(face===MASONRY?1.26:5),h/(face===MASONRY?.64:4),0,0,wall)
  }
  walls.forEach(facade)
  for(const p of f.holes??[])eachWall(b,p,(a,w)=>facade({a:a.at(0,0,Math.PI),w}))
  const previous=b.profile
  try{
    b.profile=rise
    b.walls(f.p,h-.15,.15,0x534f4a)
    for(const p of f.holes??[])b.walls(p,h-.15,.15,iron,undefined,10,1,undefined,true)
    // Полосы рубероида идут по осям ряда, в том числе у косых корпусов.
    const start=b.uv.length,c=Math.cos(front.a.turn),s=Math.sin(front.a.turn)
    b.plane(f.p,h,0x696765,FELT,8,f.x,f.z,f.holes)
    for(let i=start;i<b.uv.length;i+=2){
      const u=b.uv[i],v=b.uv[i+1]
      b.uv[i]=c*u+s*v
      b.uv[i+1]=c*v-s*u
    }
    if(plates&&floors===1&&!ramp)for(const {a,w} of fronts){
      a.ledge(0,h-.097,.103,w+.07,.11,.29,0x635f59)
      // Низкие вытяжки с жестяным колпаком на заплатах рубероида.
      for(let x=-w/2+1.4+seed%9;x<w/2-.6;x+=15.5){
        const [u,,v]=a.pt(x,0,-1.2)
        if(!inside(u,v,f.p)||f.holes?.some(p=>inside(u,v,p)))continue
        b.quad(a.pt(x-.43,h+.012,-.74),a.pt(x+.43,h+.012,-.74),
          a.pt(x+.43,h+.012,-1.69),a.pt(x-.43,h+.012,-1.69),0x494848,FELT,.12,.13)
        a.box(x,h,-1.2,.26,.34,.26,0x787970)
        a.box(x,h+.34,-1.2,.4,.065,.4,0x4d514f)
      }
    }
  }finally{b.profile=previous}
  if(ramp)rampGates(b,walls,roof,monolit,plates)
  else if(floors>1){
    for(const side of walls)parking(side,side===front,h,floors,plates)
  }else{
    for(const side of fronts)row(side,seed+(side===front?0:113),roof,plates)
  }
}
