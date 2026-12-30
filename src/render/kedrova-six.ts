import {ground} from '../world/relief.ts'
import {HOUSE,type Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {BARE_BRICK,BRICK_WINDOWS,GRAIN,METAL,SASH,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import {oldBalcony,porch} from './housing-details.ts'
import type {Address} from './plates.ts'

type House={
  way:number;no:string;x:number;z:number;corner:number;doors:number[];points:number[]
  brick:number;stone:number;roof:number;plinth:number
}

// Кедрова, 6. В каждом контуре три промежуточные вершины на прямых
// участках стен. Менять привязку после обновления контура автоматически нельзя.
const homes:House[]=[
  {way:30350527,no:'6 к1',x:-3372.2,z:7201.15,corner:6,doors:[5,8,5,163,7,172],
    points:[-3371.4,7231.6,-3348.9,7194.1,-3388.1,7170.7,-3395.5,7183,-3385.3,7189.1,
      -3370.6,7197.8,-3368.1,7199.3,-3377.4,7214.7,-3383.3,7224.5],
    brick:0xd3aa7a,stone:0xf0dfbb,roof:0x736a60,plinth:1.26},
  {way:30350526,no:'6 к2',x:-3411.3,z:7262.35,corner:5,doors:[5,8,7,8,7,132],
    points:[-3442,7262.3,-3404.8,7285.5,-3380.6,7246.8,-3392.8,7239.2,-3397.8,7247.1,
      -3409.7,7266.2,-3412.7,7264.3,-3424.6,7256.9,-3434.7,7250.6],
    brick:0xc99770,stone:0xe9ddc9,roof:0x767975,plinth:.88},
  {way:30350518,no:'6 к3',x:-3469.8,z:7224.9,corner:6,doors:[5,8,5,196,7,183],
    points:[-3469.2,7194.2,-3492.9,7230.9,-3454.4,7255.6,-3446.7,7243.6,-3452.8,7239.7,
      -3470,7228.7,-3474.2,7226,-3463.9,7209.9,-3458.3,7201.2],
    brick:0xc69c78,stone:0xf1e3c9,roof:0x697476,plinth:1.02}
]

export function kedrovaSix(f:Feature){
  if(f.house?.street!=='улица Кедрова'||f.kind!==HOUSE||f.house.levels!==5||
     f.house.entranceYear!==2026||f.arcade||f.volumes||f.holes||f.estimatedDoors)return
  const h=homes.find(o=>o.no===f.house!.no),d=f.entrances
  if(h&&f.seed===(h.way&65535)&&Math.hypot(f.x-h.x,f.z-h.z)<.1&&Math.abs(f.height-18.5)<.05&&
     f.p.length===h.points.length&&h.points.every((v,i)=>Math.abs(f.p[i]-v)<.05)&&
     d?.length===h.doors.length&&h.doors.every((v,i)=>d[i]===v))return h
}

// Только для фасадов. Проекция вершины на целое крыло снимает сдвиг
// на 0,8 м от ложного «угла». Координаты физики и массив входов не меняются.
export function kedrovaWalls(b:Batch,f:Feature,h:House,
  draw:(a:Elevation,w:number,wall:number,doors:number[])=>void){
  const p=f.p,k=h.corner*2
  const ring=[...p.subarray(0,8),p[k],p[k+1],p[16],p[17]]
  eachWall(b,ring,(a,w,i)=>{
    const doors:number[]=[]
    if(i===8||i===10){
      const start=i===8?6:k,end=i===8?k:16
      for(let j=start+2;j<end;j+=2){
        doors.push(((p[j]-p[start])*(p[end]-p[start])+(p[j+1]-p[start+1])*(p[end+1]-p[start+1]))/w-w/2)
      }
    }
    draw(a,w,i/2,doors)
  })
}

// Стык двух скатов проходит от внешнего угла через поворот конька
// к внутреннему углу. Ни один скат не перекрывает вогнутую часть двора.
function roof(b:Batch,f:Feature,h:House,near:boolean){
  const y=f.height,p=f.p
  const edge=(i:number):P3=>[p[2*i],y,p[2*i+1]]
  const ridge=(a:P3,c:P3):P3=>[(a[0]+c[0])/2,y+2.25,(a[2]+c[2])/2]
  const [a,c,e,g,k,l]=[0,1,2,3,h.corner,8].map(edge)
  const left=ridge(l,a),elbow=ridge(c,k),right=ridge(e,g)
  for(const [u,v,s,t] of [[a,c,elbow,left],[c,e,right,elbow],[g,k,elbow,right],[k,l,left,elbow]]){
    b.quad(u,v,s,t,h.roof,METAL,5,1.3)
  }
  for(const [u,v,r] of [[l,a,left],[e,g,right]]){
    b.triangle(u,v,r,h.brick,BARE_BRICK,4,.72)
    if(near){
      b.beam(u,r,.17,h.stone)
      b.beam(v,r,.17,h.stone)
    }
  }
  if(near){
    b.beam(left,elbow,.14,0x676563)
    b.beam(elbow,right,.14,0x676563)
  }
}

function windowBase(a:Elevation,x:number,h:House,court:boolean){
  const y=h.plinth+.78,arch=court&&h.no==='6 к3'
  if(arch){
    // Полукруглая фрамуга во дворе к3, над ней массивный наличник.
    const top=y+1.31
    a.panel(x,y-.1,.036,1.86,1.41,h.stone)
    a.glass(x,y,.071,1.52,1.31,1,1,0x403a32,SASH)
    a.arc(x,top,.065,.76,.17,h.stone,.76,0,Math.PI,10)
    for(let i=0;i<10;i++){
      const point=(j:number)=>a.pt(x+.76*Math.cos(j*Math.PI/10),top+.76*Math.sin(j*Math.PI/10),.077)
      a.b.triangle(a.pt(x,top,.077),point(i),point(i+1),0x445159)
    }
    a.panel(x,top,.088,.05,.76,h.stone)
    a.panel(x,top-.036,.09,1.54,.073,h.stone)
  }else{
    a.panel(x,y-.066,.035,1.68,1.99,h.stone)
    a.glass(x,y,.067,1.53,1.83,1,1,0x403931,SASH)
  }
  a.panel(x,y-.11,.128,1.84,.113,h.stone)
}

function flowerBox(a:Elevation,x:number,y:number,h:House,planted:boolean){
  const box=h.no==='6 к2'
  a.ledge(x,y-.23,.16,1.89,.2,box?.51:.38,h.stone)
  for(const s of [-1,1])a.box(x+s*.61,y-.49,.106,.166,.27,.25,h.stone)
  if(box&&planted){
    a.box(x,y-.03,.231,1.53,.126,.234,0x586637)
    for(const s of [-.51,0,.49])a.panel(x+s,y+.044,.34,.175,.094,s?0xb54832:0xf0be61)
  }
}

// Верхние этажи и дальние окна — целые полосы атласа. Промежутки
// между лестницами набираются отдельно, окон за дверями нет.
function wing(a:Elevation,w:number,wall:number,doors:number[],h:House,height:number,near:boolean){
  const y=h.plinth,step=(height-y-.56)/5,trim=h.stone,court=wall>=4
  const end=wall===0||wall===3,key=(h.way&255)+wall*23
  const face=tint(h.brick,.73)
  const span=(l:number,r:number)=>{
    const width=r-l,x=(r+l)/2
    if(width<.01)return
    const n=width<2.5?0:Math.max(1,Math.round(width/(end?4.6:3.26)))
    const rows=near&&n?1:0
    if(rows){
      a.panel(x,y,0,width,step,face,BARE_BRICK,n,1,key,0,tint(h.brick,.84))
      for(let j=0;j<n;j++)windowBase(a,l+width*(j+.5)/n,h,court)
    }
    a.panel(x,y+step*rows,0,width,step*(5-rows),rows?tint(h.brick,.84):face,
      n?BRICK_WINDOWS:BARE_BRICK,n||1,5-rows,key,rows,h.brick)
    if(!near||!n)return
    for(let j=0;j<n;j++){
      const u=l+width*(j+.5)/n
      if(h.no!=='6 к1')flowerBox(a,u,y+step+.76,h,(key+j)%4===0)
      if(end||n<4||j!==(n>9?2:Math.floor(n/2))&&!(n>9&&j===n-3))continue
      const start=h.no==='6 к1'?1:2
      for(let floor=start;floor<5;floor++){
        const level=y+step*floor
        oldBalcony(a,u,level,2.4,step,key+j*11+floor*7,floor===4,floor<4)
        if(h.no==='6 к3')for(const s of [-.82,.82]){
          a.beam(u+s,level-.45,.045,u+s,level,.57,.136,trim)
        }
      }
    }
  }
  let edge=-w/2
  for(const u of doors){
    span(edge,u-1.54)
    a.panel(u,y,0,3.08,step*5,face,BARE_BRICK,1,5,key,0,h.brick)
    a.panel(u,y+step-.46,.041,2.18,step*4,trim,WINDOWS,1,4,key,0)
    edge=u+1.54
  }
  span(edge,w/2)
  a.panel(0,height-.56,0,w,.56,trim)
  if(!near)return
  a.box(0,y-.095,.029,w,.139,.223,trim)
  a.ledge(0,height-.21,.126,w+.08,.203,.39,trim)
  a.panel(0,height-.475,.051,w,.086,tint(trim,.72))
  if(end){
    a.disk(0,height+.77,.047,.39,trim,.39,10)
    a.disk(0,height+.77,.058,.277,0x4e5053,.277,10)
  }
}

export function kedrovaHouse(b:Batch,f:Feature,plates?:Address[]){
  const h=kedrovaSix(f)
  if(!h)return false
  const base=b.level!,height=f.height
  b.walls(f.p,-.16,h.plinth+.16,0x756455,GRAIN,5,.31,0x9c8979)
  kedrovaWalls(b,f,h,(a,w,wall,doors)=>{
    wing(a,w,wall,doors,h,height,!!plates)
    if(!plates)return
    for(const [i,x] of doors.entries()){
      const step=a.at(x,.68),y=ground(step.x,step.z)-base
      porch(a,x,y,2.56,f.seed+wall+i,h.stone)
      if(wall===4&&i===0)a.tag(plates,x,y+3,.171,'Кедрова|'+h.no,2.19,.379)
    }
  })
  roof(b,f,h,!!plates)
  return true
}
