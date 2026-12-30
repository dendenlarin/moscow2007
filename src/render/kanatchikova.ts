import {gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {ASPHALT,BARE_BRICK,Batch,GRAIN,METAL,tint,type P3,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import {clearOfRoads,type Decor} from './streets.ts'

/** Психиатрическая больница имени Алексеева, Загородное шоссе, 2.
 * Каждый корпус разложен на прямоугольники в собственных осях: X вдоль
 * фасада, D от задней стены к парадному двору. Последнее число — карниз. */
type Block=[x0:number,x1:number,d0:number,d1:number,h:number]
type Plan={no:string;turn:number;blocks:Block[]}
const plans=new Map<number,Plan>([
  [57109,{no:'2',turn:2.1328,blocks:[
    [-5.4,12.4,8,19.5,12.2],[-2.45,10.1,10.5,23,12.2],
    [-2.15,12.5,-6,8.5,11.1],[-5,16.45,-17.1,-5.3,11.1],
    [-12.4,-5.3,11.2,19.5,5.9],[12.3,14.8,7.95,19.5,5.9],
    [-7.35,-2.1,7.3,11.3,4.2],[-19.65,-4.9,-11.8,-5.35,4.2]]}],
  [57108,{no:'2 с1Г',turn:2.1031,blocks:[
    [-59.1,-55,3.7,8.5,4.2],[-55.5,-28.8,-1.6,8.45,7.6],[-29,-12.8,-20,11.05,5.2],
    [-12.9,-6.9,-1.5,11.05,4.6],[-7,23.2,-4.05,11.05,5.2],[23.1,37.1,-18.9,11.05,5.2],
    [37,41.25,-18.9,-9.4,4.6],[36.3,52.3,-1.05,7.8,4.6]]}],
  [48132,{no:'2 с1А',turn:2.0612,blocks:[
    [28.3,42.35,-.55,10,4.2],[12.75,28.5,-18.2,13.4,7.6],[28.4,30.6,-18.2,-9.6,4.2],
    [-17.9,12.85,-.95,13.4,7.6],[-23.65,-17.8,.3,13.4,4.6],[-39.55,-23.55,-15.35,13.4,5.2]]}],
  [31789,{no:'2 с3',turn:2.0804,blocks:[
    [-14.4,-2.2,-22.1,17.9,5.4],[-2.3,16.7,6.1,17.9,5.4],[6.55,16.7,-.55,6.2,4.8],[-2.3,6.9,-22.1,-13.25,4.8]]}],
  // Высота 29 м в слое карты противоречит снимкам, где за главным корпусом чистое небо.
  [48131,{no:'2 с2',turn:2.0787,blocks:[[-5.6,9.3,6.2,54.95,8.4],[-10.45,9.35,-52.85,6.3,8.4]]}],
  [48137,{no:'2 с1Б',turn:2.0595,blocks:[
    [-13.85,4.55,-51.25,-26.2,8.4],[4.5,13.65,-37.9,-26.2,5.2],[.1,11.05,-26.3,-16.5,8.4],
    [.1,13.7,-16.6,12.9,8.4],[-2.8,13.7,12.8,27.15,8.4],[-2.8,10.3,27,37.15,8.4],[-2.8,13.35,37.1,52.2,8.4]]}]
])
const mainPlan=plans.get(57109)!
export const hospitalPlan=(f:Feature)=>{
  const plan=plans.get(f.seed)
  return plan&&f.house?.no===plan.no&&f.house.street==='Загородное шоссе'?plan:undefined
}

// До реставрации 2017–2020 годов кирпич был закрашен, белым выделяли декор.
const brick=0x8b4539,white=0xe8e2d5,roof=0x7fa38e,plinth=0x8b8d86,dark=0x2b2a2a,pipe=0x9b9f9e
type Face={a:Elevation;w:number;at:(t:number)=>[number,number]}
function faces(a:Elevation,[x0,x1,d0,d1]:Block):Face[]{
  const x=(x0+x1)/2,d=(d0+d1)/2,out=.35
  return [
    {a:a.at(x,d1),w:x1-x0,at:t=>[x+t,d1+out]},
    {a:a.at(x,d0,Math.PI),w:x1-x0,at:t=>[x-t,d0-out]},
    {a:a.at(x1,d,Math.PI/2),w:d1-d0,at:t=>[x1+out,d-t]},
    {a:a.at(x0,d,-Math.PI/2),w:d1-d0,at:t=>[x0-out,d+t]}
  ]
}
/** Части стены, которые на высоте y не закрыты соседними блоками. */
function open(face:Face,blocks:Block[],y:number){
  const over=(t:number)=>{
    const [x,d]=face.at(t)
    return blocks.some(b=>b[4]>y&&x>b[0]&&x<b[1]&&d>b[2]&&d<b[3])
  }
  const spans:[number,number][]=[],n=Math.ceil(face.w/.2)
  let from:number|undefined
  for(let i=0;i<=n;i++){
    const free=i<n&&!over(face.w*((i+.5)/n-.5)),t=face.w*(i/n-.5)
    if(free)from??=t
    else if(from!==undefined){
      if(t-from>.5)spans.push([from,t])
      from=undefined
    }
  }
  return spans
}

function hip(a:Elevation,[x0,x1,d0,d1,h]:Block,near:boolean){
  const o=.72,l=x0-o,r=x1+o,p=d0-o,q=d1+o,half=Math.min(r-l,q-p)/2,top=h+half*.36
  const along=r-l>q-p,x=(l+r)/2,d=(p+q)/2
  const s=along?[l+half,r-half]:[x,x],e=along?[d,d]:[p+half,q-half]
  const c=a.pt(l,h,q),u=a.pt(r,h,q),v=a.pt(r,h,p),w=a.pt(l,h,p)
  const side=(m:P3,n:P3,i:P3,j:P3)=>
    a.b.quad(m,n,i,j,roof,METAL,Math.hypot(m[0]-n[0],m[2]-n[2])/6,half/6)
  // Конёк идёт вдоль длинной стороны, у квадрата сходится в точку.
  const pt=(i:number,j:number)=>a.pt(s[i],top,e[j])
  if(along){
    side(c,u,pt(1,1),pt(0,1));side(v,w,pt(0,0),pt(1,0))
    a.b.triangle(u,v,pt(1,0),roof,METAL,half/3,half/6);a.b.triangle(w,c,pt(0,0),roof,METAL,half/3,half/6)
  }else{
    side(u,v,pt(1,0),pt(1,1));side(w,c,pt(0,1),pt(0,0))
    a.b.triangle(c,u,pt(0,1),roof,METAL,half/3,half/6);a.b.triangle(v,w,pt(0,0),roof,METAL,half/3,half/6)
  }
  if(near)a.b.quad(w,v,u,c,0x514238)
  return top
}

/** Белые кирпичики под карнизом. Плоские, рельеф читается по цвету. */
/** Ромб в тёмном углублении посреди белого квадрата. */
function rhomb(a:Elevation,x:number,y:number,d:number,s:number){
  a.panel(x,y-s*.33,d,s*.66,s*.66,tint(brick,.42))
  a.disk(x,y,d+.012,s*.25,white,s*.25,4)
}
function dentils(a:Elevation,l:number,r:number,y:number,h:number,step:number){
  const n=Math.max(1,Math.round((r-l)/step)),s=(r-l)/n
  for(let i=0;i<n;i++)a.panel(l+s*(i+.5),y,.075,s*.55,h,white)
}
/** Килевидный наличник из белёного кирпича, выступает из стены. */
function hood(a:Elevation,x:number,y:number,r:number,keel:boolean){
  const n=12,p=(i:number)=>{const t=Math.PI*i/n;return [x+Math.cos(t)*r,y+Math.sin(t)*r*.86] as const}
  for(let i=0;i<n;i++){
    const [u,v]=p(i),[m,k]=p(i+1)
    a.beam(u,v,.1,m,k,.1,.19,i%2?white:tint(white,.94))
  }
  if(keel){
    const h=y+r*.86
    for(const s of [-1,1])a.beam(x+s*.34,h+.02,.1,x,h+.42,.1,.17,white)
    a.b.triangle(a.pt(x-.3,h+.04,.13),a.pt(x+.3,h+.04,.13),a.pt(x,h+.4,.13),tint(white,.9))
  }
  for(const s of [-1,1]){a.box(x+s*r,y-.36,.1,.24,.36,.2,white);a.box(x+s*r,y-.5,.08,.17,.15,.15,tint(white,.88))}
}
/** Железный отлив, под ним два белых кронштейна и три кирпичика. */
function sill(a:Elevation,x:number,y:number,w:number,fine:boolean){
  a.box(x,y-.12,.1,w+.5,.07,.24,0x9b9e9a)
  if(!fine){
    for(const s of [-1,1])a.panel(x+s*w*.46,y-.46,.03,.24,.3,white)
    a.panel(x,y-.36,.012,.3,.07,white)
    return
  }
  a.box(x,y-.22,.05,w+.4,.1,.12,tint(brick,.82))
  for(const s of [-1,1]){a.box(x+s*w*.46,y-.42,.06,.26,.2,.12,white);a.box(x+s*w*.46,y-.52,.05,.13,.1,.1,tint(white,.88))}
  for(const s of [-1,0,1])a.panel(x+s*.12,y-.36,.012,.075,.075,white)
}

type Hole={x:number;y:number;w:number;h:number;arc:number}
/** Кирпич в размер: 26 см по длине и 7,7 см по высоте. */
const bu=3.12,bv=2.77
/** Стена с проёмами. Ряды режутся по высоте окон, верх проёма слегка дугой. */
function masonry(a:Elevation,w:number,h:number,holes:Hole[],fine:boolean){
  const ys=[...new Set([-.12,h,...holes.flatMap(o=>[o.y,o.y+o.h,o.y+o.h+o.arc])])].filter(y=>y<=h).sort((p,q)=>p-q)
  const c=(y:number)=>tint(brick,.84+.16*Math.min(1,Math.max(0,y)/2.4)-.14*Math.max(0,1-(h-y)/1.4))
  const part=(l:number,r:number,y0:number,y1:number)=>{
    if(r-l>.01&&y1-y0>.01)a.panel((l+r)/2,y0,0,r-l,y1-y0,c(y0),BARE_BRICK,(r-l)/bu,(y1-y0)/bv,l/bu+20,y0/bv+1,c(y1))
  }
  for(let i=1;i<ys.length;i++){
    const y0=ys[i-1],y1=ys[i],mid=(y0+y1)/2
    let x=-w/2
    for(const o of holes.filter(o=>o.y<mid&&o.y+o.h+o.arc>mid).sort((p,q)=>p.x-q.x)){
      part(x,o.x-o.w/2,y0,y1)
      x=o.x+o.w/2
    }
    part(x,w/2,y0,y1)
  }
  for(const o of holes)recess(a,o,c,fine)
}
const curve=(o:Hole,x:number)=>o.y+o.h+o.arc*Math.sqrt(Math.max(0,1-(2*(x-o.x)/o.w)**2))
function recess(a:Elevation,o:Hole,c:(y:number)=>Paint,fine:boolean){
  const l=o.x-o.w/2,r=o.x+o.w/2,top=o.y+o.h,D=.24,n=fine?8:4,side=tint(brick,.62)
  a.b.quad(a.pt(l,o.y,0),a.pt(l,o.y,-D),a.pt(l,top,-D),a.pt(l,top,0),side)
  a.b.quad(a.pt(r,o.y,-D),a.pt(r,o.y,0),a.pt(r,top,0),a.pt(r,top,-D),side)
  a.b.quad(a.pt(l,o.y,0),a.pt(r,o.y,0),a.pt(r,o.y,-D),a.pt(l,o.y,-D),0x9b9e9a)
  for(let i=0;i<n;i++){
    const u=l+o.w*i/n,v=l+o.w*(i+1)/n,p=curve(o,u),q=curve(o,v)
    a.b.quad(a.pt(u,p,0),a.pt(v,q,0),a.pt(v,top+o.arc,0),a.pt(u,top+o.arc,0),c(top),BARE_BRICK,o.w/n/bu,o.arc/bv,u/bu+20,top/bv+1)
    a.b.quad(a.pt(u,p,-D),a.pt(v,q,-D),a.pt(v,q,0),a.pt(u,p,0),tint(brick,.4))
    // Белая коробка окна повторяет дугу проёма.
    a.b.quad(a.pt(u,p-.1,-D+.07),a.pt(v,q-.1,-D+.07),a.pt(v,q,-D+.07),a.pt(u,p,-D+.07),white)
    if(o.arc>.2)a.b.quad(a.pt(u,top,-D+.004),a.pt(v,top,-D+.004),a.pt(v,q,-D+.004),a.pt(u,p,-D+.004),0x39444a)
    else a.b.quad(a.pt(u,top-.02,-D+.03),a.pt(v,top-.02,-D+.03),a.pt(v,q,-D+.03),a.pt(u,p,-D+.03),white)
  }
  a.glass(o.x,o.y,-D,o.w,o.h)
  const k=o.y+o.h*.64
  for(const s of [-1,1])a.box(o.x+s*(o.w/2-.045),o.y,-D+.04,.09,o.h,.08,white)
  a.box(o.x,o.y,-D+.05,.11,o.h+o.arc*.9,.09,white)
  a.box(o.x,o.y,-D+.04,o.w,.1,.08,white);a.box(o.x,k,-D+.05,o.w,.11,.09,white)
}
/** Перемычка из поставленных на ребро кирпичей. */
function lintel(a:Elevation,o:Hole,fine:boolean){
  // У боковых корпусов перемычка одним рядом, их стены видны издалека.
  if(!fine)return a.panel(o.x,o.y+o.h+o.arc,.02,o.w+.34,.24,tint(brick,.84),BARE_BRICK,.9,.09)
  const n=11
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,x=o.x+(t-.5)*(o.w+.34),y=o.y+o.h+o.arc*Math.sin(Math.PI*t)+.03
    a.box(x,y,.03,.09,.27,.07,tint(brick,i%2?.96:.84))
  }
  for(const s of [-1,1])a.box(o.x+s*(o.w/2+.2),o.y+o.h-.12,.04,.2,.13,.09,tint(brick,.88))
}

function wall(face:Face,block:Block,blocks:Block[],near:boolean,main:boolean){
  const {a}=face,h=block[4],others=blocks.filter(b=>b!==block)
  const two=h>7,flat=h===5.9
  const visible=open(face,others,h-.8)
  if(!visible.length&&!open(face,others,1).length)return
  const holes:Hole[]=[]
  if(!near)a.panel(0,-.12,0,face.w,h+.12,tint(brick,.86),BARE_BRICK,face.w/bu,h/bv,0,0,brick)
  const levels=main&&two?[[1.3,2.1],[5.85,1.85]]:two?[[1.15,1.75],[4.45,1.65]]:[[1.2,h>5?2.15:1.8]]
  for(const [i,[y,height]] of levels.entries()){
    for(const [l,r] of open(face,others,y+.5)){
      const len=r-l
      if(len<1.7)continue
      // Над порталом три окна, внизу среднее место занимает дверь.
      const entrance=main&&block[3]===23&&a.turn===mainPlan.turn
      // У крыльев с парапетом спереди по одному окну.
      const lone=flat&&a.turn===mainPlan.turn
      const step=main?3.05:3.3,n=entrance?3:lone?1:Math.max(1,Math.round(len/step-.25))
      for(let k=0;k<n;k++){
        const x=entrance?(k-1)*3.1:l+len*(k+.5)/n,arched=main&&i===1
        if(entrance&&!i&&k===1)continue
        if(!near){
          a.panel(x,y-.12,.04,1.36,height+.3+(arched?.4:0),white)
          a.panel(x,y,.06,1.08,height+(arched?.4:0),0x39444a)
          continue
        }
        const o={x,y,w:1.12,h:height-(arched?.16:.06),arc:arched?.5:.14}
        holes.push(o)
        if(arched)hood(a,x,y+height-.02,.98,len/n>2.2)
        else lintel(a,o,main)
        if(entrance&&arched)for(const s of [-1,1])for(let q=0;q<7;q++)
          a.box(x+s*.68,y+.02+q*height/7,.05,q%2?.16:.1,height/7,q%2?.13:.09,q%2?white:tint(white,.88))
        sill(a,x,y,1.12,main)
      }
    }
  }
  if(near)masonry(a,face.w,h,holes,main)
  for(const [l,r] of open(face,others,.4)){
    const w=r-l
    a.box((l+r)/2,-.3,.03,w,main?1.05:.8,.14,main?plinth:tint(brick,.72))
  }
  if(two){
    const y=main?4.95:3.55
    for(const [l,r] of open(face,others,y)){
      a.box((l+r)/2,y,.04,r-l,.13,.2,main?white:tint(brick,.8))
      if(near)dentils(a,l,r,y-.42,.27,.52)
    }
  }
  for(const [l,r] of visible){
    const x=(l+r)/2,w=r-l
    if(flat){
      a.box(x,4.95,.04,w,.13,.2,white)
      a.box(x,h-.14,.02,w+.1,.16,.34,roof)
      if(near){
        dentils(a,l,r,4.53,.27,.52)
        const n=Math.max(1,Math.round(w/.7))
        for(let i=0;i<n;i++){
          a.panel(l+w*(i+.5)/n,5.24,.06,.4,.4,white)
          rhomb(a,l+w*(i+.5)/n,5.44,.07,.4)
        }
      }
      continue
    }
    const y=h-(main&&two?1.95:1.25)
    a.box(x,y+.42,.05,w,.1,.18,main&&two?white:tint(brick,.9))
    if(near)dentils(a,l,r,y,.42,.62)
    else a.panel(x,y+.1,.06,w,.2,tint(white,.85))
    if(!near)continue
    // Кирпичный карниз расширяется ступенями, между ними идут сухарики.
    const steps=main&&two?6:3,from=y+.56,rise=(h-from)/steps
    for(let i=0;i<steps;i++){
      const out=.07+i*(main&&two?.075:.1)
      a.box(x,from+i*rise,out/2,w+out,rise*(i%2?1:.6),out+.04,tint(brick,.96-i*.035))
      if(i%2===0){
        const m=Math.round(w/(main?.24:.5))
        for(let k=0;k<m;k++)a.panel(l+w*(k+.5)/m,from+(i+.6)*rise,out+.05,main?.12:.25,rise*.4,tint(brick,.8))
      }
    }
    if(w>4)for(const s of [l+.2,r-.2]){
      a.beam(s,h-.12,.72,s,h-.9,.22,.13,pipe);a.beam(s,h-.9,.22,s,.4,.2,.13,pipe);a.beam(s,.4,.2,s,.2,.42,.13,pipe)
      a.box(s,h-.24,.72,.28,.22,.28,pipe)
      for(let v=1.4;v<h-1.5;v+=2.1)a.box(s,v,.2,.19,.05,.19,tint(pipe,.7))
    }
  }
}

/** Деревянное слуховое окно с двускатной крышей. */
function dormer(a:Elevation,x:number,d:number,y:number,s=1){
  const w=1.5*s,h=1.5*s,l=2.6*s
  a.box(x,y-.9,d-l/2,w,h+.9,l,0x5b3b32)
  a.panel(x,y+.12,d+.03,w*.62,h*.68,dark)
  const e=w/2+.32,p=(u:number,v:number,z:number)=>a.pt(x+u,y+h+v,d+z)
  a.b.triangle(p(-e,-.1,.02),p(e,-.1,.02),p(0,.72*s,.02),0x5b3b32)
  a.b.quad(p(e,-.1,.35),p(e,-.1,-l),p(0,.75*s,-l),p(0,.75*s,.35),roof)
  a.b.quad(p(-e,-.1,-l),p(-e,-.1,.35),p(0,.75*s,.35),p(0,.75*s,-l),roof)
}
function flue(a:Elevation,x:number,d:number,y:number){
  a.box(x,y,d,.95,1.9,.95,tint(brick,1.05))
  a.box(x,y+1.55,d,1.2,.2,1.2,brick)
  a.box(x,y+1.95,d,1.5,.1,1.5,0x68706d)
}
/** Портал из фигурных столбов под кирпичным парапетом. */
function portal(a:Elevation){
  for(const s of [-1,1]){
    const x=s*1.72
    a.box(x,-.3,.42,.85,4.7,.84,brick)
    for(let i=0;i<4;i++){
      const y=.95+i*.84
      a.panel(x,y,.86,.5,.5,white)
      rhomb(a,x,y+.25,.87,.5)
      for(const k of [-1,1])a.box(x+k*.45,y+.12,.6,.1,.22,.2,white)
      a.box(x,y+.58,.43,.98,.13,.94,tint(brick,.86))
    }
  }
  a.ledge(0,4.4,.45,4.6,.72,1,brick)
  dentils(a.at(0,.9),-2.2,2.2,4.62,.3,.42)
  a.box(0,5.1,.5,4.9,.12,1.15,white)
  a.box(0,5.22,.42,4.3,.86,.84,tint(brick,.93))
  for(let i=-2;i<=2;i++){
    a.panel(i*.62,5.42,.86,.44,.44,white)
    rhomb(a,i*.62,5.64,.87,.44)
  }
  for(const s of [-1,1])a.b.triangle(a.pt(s*1.75-.42,6.08,.85),a.pt(s*1.75+.42,6.08,.85),a.pt(s*1.75,6.6,.85),white)
  a.panel(0,-.1,.04,2.4,4.2,tint(brick,.7))
  for(const s of [-1,1]){
    a.panel(s*.4,.1,.07,.79,2.5,0x35221c)
    for(const [y,h] of [[.25,.7],[1.1,1.3]]){a.panel(s*.4,y,.08,.56,h,0x241612);a.panel(s*.4,y+.06,.085,.44,h-.12,0x3f2a22)}
    a.box(s*.09,1.05,.12,.04,.3,.06,0xa79a72)
  }
  a.panel(0,.1,.09,.05,2.5,dark)
  a.glass(0,2.75,.08,1.6,.75)
  a.box(0,-.4,.75,3.4,.5,1.7,0x9a9890)
  // Чёрный кованый козырёк. Скаты видны сверху и с крыльца.
  for(const s of [-1,1]){
    const q:P3[]=[a.pt(s*1.45,2.75,2),a.pt(s*1.45,2.75,.1),a.pt(0,3.5,.1),a.pt(0,3.5,2)]
    a.b.quad(q[0],q[1],q[2],q[3],dark)
    a.b.quad(q[3],q[2],q[1],q[0],dark)
    a.beam(s*1.5,2.72,2,0,3.5,2,.14,dark)
  }
  for(const s of [-1,1])a.beam(s*1.4,1.7,.9,s*1.4,2.75,1.9,.06,dark)
}
function cross(a:Elevation,x:number,d:number,y:number){
  const c=0xb8bdbd
  a.beam(x,y-.3,d,x,y+2.7,d,.1,c)
  for(const [w,h] of [[.36,2.3],[.72,1.85]])a.beam(x-w,y+h,d,x+w,y+h,d,.09,c)
  a.beam(x-.38,y+1.12,d,x+.38,y+.82,d,.09,c)
}
/** Труба котельной с кирпичными поясами. */
function chimney(a:Elevation,x:number,d:number,near:boolean){
  a.box(x,3,d,3,5.6,3,tint(brick,1.04))
  a.box(x,8.4,d,3.5,.35,3.5,white)
  const [cx,,cz]=a.pt(x,0,d),n=near?14:7
  const tube=(y:number,h:number,r:number,s:number,c:Paint)=>{
    for(let i=0;i<n;i++){
      const p=(k:number,v:number,q:number):P3=>[cx+Math.cos(k*Math.PI*2/n)*q,v,cz+Math.sin(k*Math.PI*2/n)*q]
      a.b.quad(p(i+1,y,r),p(i,y,r),p(i,y+h,s),p(i+1,y+h,s),c)
    }
  }
  tube(8.7,13.8,1.3,.95,tint(brick,1.05))
  tube(22.4,1,1,1.3,brick)
  tube(23.4,1.5,1.3,1.15,tint(brick,1.05))
  const [,y]=a.pt(0,24.9,0)
  a.b.disk(cx,y,cz,1.15,dark,undefined,12,n)
  if(near)for(const v of [10.6,12,15.5,18.4,21.6])tube(v,.22,1.42-(v-8.7)*.0253,1.42-(v-8.7)*.0253,white)
}

/** Вызывается, когда уже собран фундамент и задан уровень дома. */
export function hospital(b:Batch,f:Feature,plates?:Address[]){
  const plan=hospitalPlan(f)
  if(!plan)return false
  const near=!!plates,main=f.seed===57109,a=new Elevation(b,f.x,f.z,plan.turn)
  for(const block of plan.blocks){
    for(const face of faces(a,block))wall(face,block,plan.blocks,near,main)
    const [x0,x1,d0,d1,h]=block
    if(h===5.9)b.quad(a.pt(x0,h-.05,d1),a.pt(x1,h-.05,d1),a.pt(x1,h-.05,d0),a.pt(x0,h-.05,d0),roof,METAL,1,1)
    else hip(a,block,near)
  }
  if(f.seed===31789){
    chimney(a,-8.5,14.7,near)
    if(near)dormer(a.at(-8.3,-22.1,Math.PI),0,-1.2,6)
  }
  if(!main){
    if(near)for(const [x0,x1,d0,d1,h] of plan.blocks)if(h>5&&(x1-x0)*(d1-d0)>150)
      flue(a,x0+(x1-x0)*.31,(d0+d1)/2-.9,h+1.4)
    return true
  }
  const middle=3.825
  cross(a,middle,16.75,14.7)
  if(!plates)return true
  portal(a.at(middle,23))
  dormer(a,middle,22.4,12.9,1.05)
  dormer(a.at(12.4,13.8,Math.PI/2),0,-1.3,13,.8)
  dormer(a.at(-5.4,13.8,-Math.PI/2),0,-1.3,13,.8)
  dormer(a.at(16.45,-11.2,Math.PI/2),0,-1.6,12,.8)
  flue(a,5.4,.8,13)
  flue(a,9,-9.6,12.6)
  for(const s of [-1,1]){
    const x=middle+s*4.75
    a.beam(x,3.75,23,x,3.75,23.55,.05,dark);a.beam(x,3.15,23,x,3.5,23.45,.04,dark)
    a.box(x,3.06,23.55,.24,.44,.24,0xb3ac90);a.box(x,3.5,23.55,.34,.07,.34,dark);a.box(x,3.57,23.55,.2,.14,.2,dark);a.box(x,3,23.55,.28,.06,.28,dark)
    for(const u of [-.12,.12])for(const v of [-.12,.12])a.box(x+u,3.06,23.55+v,.03,.44,.03,dark)
  }
  a.box(middle-5.05,2.33,23.06,1.2,.46,.06,0xc9c5bb)
  a.sign(plates,middle-5.05,2.66,23.12,1.12,.2,'АДМИНИСТРАТИВНЫЙ','#762420','#f0dfb8','bold 34px Arial')
  a.sign(plates,middle-5.05,2.46,23.12,1.12,.2,'КОРПУС','#762420','#f0dfb8','bold 34px Arial')
  a.box(middle-5.05,1.5,23.06,.8,.66,.06,0x2c4d92)
  return true
}

const centre={x:-914.4,z:5750}
/** Координаты двора в осях главного корпуса. */
export const atHospital=(x:number,d:number):Vec=>({x:centre.x+Math.cos(mainPlan.turn)*x+Math.sin(mainPlan.turn)*d,
  z:centre.z-Math.sin(mainPlan.turn)*x+Math.cos(mainPlan.turn)*d})
const cellOf=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const keys=new Set<number>()
for(let x=-54;x<=30;x+=8)for(let d=-14;d<=60;d+=8)keys.add(cellOf(atHospital(x,d)))

const middleOfDoor=3.825
/** Арка над дорожкой стоит в просвете между контурами корпуса и строения 1А. */
export const gate={x:-22.04,d:-5.2,w:4.72,depth:6.5,open:1.5}
type Pot=[x:number,d:number,flower:number]
// Места посчитаны по трём снимкам 2006–2007 годов, привязка — углы корпуса.
export const pots:Pot[]=[[-12.9,37.6,0xb8413c],[-15.1,37.7,0xb8413c],[-17.3,37.8,0xb8413c],[-19.4,37.9,0xb8413c],[-21.5,37.9,0xb8413c],
  [16.6,18.4,0xd8b13e],[18.7,17.7,0xb8413c]]

function flowers(b:Batch,p:Vec,y:number,r:number,n:number,c:number){
  for(let k=0;k<n;k++){
    const t=k*2.4,q=r*Math.sqrt((k+.5)/n),x=p.x+Math.cos(t)*q,z=p.z+Math.sin(t)*q,h=.13+(k%3)*.04
    b.box(x,y,z,.14,h,.14,k%2?0x4b6a35:0x3d5a2c,t)
    b.box(x,y+h,z,.09,.07,.09,k%5?c:0xe6e0d2,t)
  }
}
/** Чаша из колец [низ, верх, радиус внизу, радиус вверху]. */
function bowl(b:Batch,p:Vec,rings:[number,number,number,number][],sides:number,c:number,fill:number){
  const q=(k:number,y:number,r:number):P3=>{
    const t=(k+.5)*Math.PI*2/sides-mainPlan.turn
    return [p.x+Math.cos(t)*r,y,p.z+Math.sin(t)*r]
  }
  const [,top,,rim]=rings[rings.length-1]
  for(let k=0;k<sides;k++){
    for(const [y,v,m,o] of rings)b.quad(q(k+1,y,m),q(k,y,m),q(k,v,o),q(k+1,v,o),tint(c,.86+.14*(k%2)),GRAIN,.2,.3)
    b.quad(q(k+1,top,rim),q(k,top,rim),q(k,top,rim-.08),q(k+1,top,rim-.08),tint(c,1.06))
    b.triangle([p.x,top-.03,p.z],q(k+1,top-.03,rim-.08),q(k,top-.03,rim-.08),fill)
  }
}

/** Проход с иконой между корпусами, снимок 26 мая 2009 года. */
function archway(b:Batch){
  const {x,d,w,depth,open}=gate,a=new Elevation(b,centre.x,centre.z,mainPlan.turn).at(x,d)
  const half=open/2,spring=1.35,top=4.2,pale=0xe9e6dc,tan=0x9c7f6b,stoneC=0x8d8a7c,low=-1.2
  const back=a.at(0,-depth,Math.PI),n=12
  // Проём с приподнятой серединой, одинаковый с обеих сторон.
  const arc=(i:number,r=half):[number,number]=>{const t=Math.PI*i/n;return [Math.cos(t)*r,spring+Math.sin(t)*r*1.28]}
  for(const e of [a,back]){
    for(const s of [-1,1])e.panel(s*(half+w/2)/2,low,0,w/2-half,top-low,brick,BARE_BRICK,(w/2-half)/bu,(top-low)/bv)
    for(let i=0;i<n;i++){
      const [u,v]=arc(i),[m,k]=arc(i+1)
      b.quad(e.pt(m,k,0),e.pt(u,v,0),e.pt(u,top,0),e.pt(m,top,0),brick,BARE_BRICK,(u-m)/bu,(top-v)/bv)
    }
  }
  // Свод и стенки прохода.
  for(const s of [-1,1])a.at(s*half,-depth/2,-s*Math.PI/2).panel(0,low,0,depth,spring-low,0xc9c5b8)
  for(let i=0;i<n;i++){
    const [u,v]=arc(i),[m,k]=arc(i+1)
    b.quad(a.pt(u,v,0),a.pt(m,k,0),a.pt(m,k,-depth),a.pt(u,v,-depth),0xb9b5a8)
  }
  // Природный камень у арки, над ним белая штукатурка.
  for(const s of [-1,1]){
    a.panel(s*1.2,low,.03,.62,1.95-low,stoneC,GRAIN,.4,1.5)
    a.panel(s*1.2,2.12,.03,.95,1.2,pale)
    a.box(s*1.98,low,.07,.62,3.42-low,.2,tint(brick,1.06))
    for(let y=.35;y<1.8;y+=.62)a.panel(s*1.98,y,.175,.4,.3,stoneC)
    a.box(s*1.98,1.95,.12,.78,.15,.34,tint(brick,.92))
  }
  a.panel(0,2.4,.025,1.6,.92,pale)
  // Кольцо из поставленных на ребро кирпичей.
  for(const s of [-1,1])for(let y=.1;y<spring;y+=.15)a.box(s*(half+.15),y,.08,.3,.135,.16,Math.round(y/.15)%2?tan:tint(brick,1.05))
  for(let i=0;i<20;i++){
    const t=Math.PI*(i+.5)/20,[u,v]=[Math.cos(t),Math.sin(t)*1.28]
    a.beam(u*half,spring+v*half,.09,u*(half+.3),spring+v*(half+.24),.09,.135,i%2?tan:tint(brick,1.05))
  }
  // Килевидная дуга поверх штукатурки.
  const keel:[number,number][]=[[1.95,2.13],[1.5,2.2],[1.2,2.45],[.98,2.8],[.7,3.1],[.35,3.26],[0,3.5]]
  for(const s of [-1,1])for(let i=1;i<keel.length;i++){
    const [u,v]=keel[i-1],[m,k]=keel[i]
    a.beam(s*u,v,.12,s*m,k,.12,.19,tint(brick,1.1))
  }
  a.box(0,2.47,.1,.72,.82,.16,tint(brick,1.04))
  a.panel(0,2.58,.185,.36,.5,0xd8cda4);a.panel(0,2.61,.19,.3,.44,0x4f7f9a);a.panel(0,2.72,.195,.14,.24,0x8a5a3c)
  dentils(a,-w/2,w/2,3.55,.27,.42)
  a.box(0,3.9,.08,w,.12,.22,tint(brick,.86))
  a.box(0,top-.1,-depth/2,w,.12,depth+.7,roof)
  a.box(0,top,-.3,2.9,.5,.8,tint(brick,.95))
  a.box(0,top+.5,-.3,3.15,.09,1.05,roof)
  for(const s of [-1,1]){
    a.beam(s*1.72,2.75,.1,s*1.72,2.95,.4,.045,dark)
    a.box(s*1.72,2.95,.4,.2,.4,.2,0xd9d8d0);a.box(s*1.72,3.35,.4,.3,.08,.3,dark);a.box(s*1.72,2.9,.4,.12,.06,.12,dark)
  }
}

/** Площадка перед входом с бордюром, проезд вокруг неё и проход с иконой. */
export function hospitalYard(b:Batch,key:number,{decor,roads:g}:{decor:Decor;roads:Roads}){
  if(!keys.has(key))return
  const own=(p:Vec)=>cellOf(p)===key
  b.level=null
  const lane=(ax:number,ad:number,bx:number,bd:number,w:number,y:number)=>{
    const n=Math.ceil(Math.hypot(bx-ax,bd-ad)/4)
    for(let i=0;i<n;i++){
      const at=(t:number)=>atHospital(ax+(bx-ax)*t,ad+(bd-ad)*t),p=at(i/n),q=at((i+1)/n)
      if(own(at((i+.5)/n)))b.strip(p.x,p.z,q.x,q.z,y,y,w,0xf4f0e8,ASPHALT,w/12,4/12)
    }
  }
  const field=(x0:number,x1:number,d0:number,d1:number,y:number)=>{
    const n=Math.ceil((d1-d0)/4),s=(d1-d0)/n
    for(let i=0;i<n;i++)lane(x0,d0+s*(i+.5),x1,d0+s*(i+.5),s,y)
  }
  // Подъезд от местной дороги условный, асфальт у корпуса виден на снимках.
  lane(-49.4,52.1,-22,43,6,.018)
  field(-23.5,26,38,46,.022)
  field(-18.2,-12.4,21,38,.022)
  field(-20.3,-18.2,22,38,.022)
  field(-22.4,-20.3,23.2,38,.022)
  field(14.8,24,4,38,.022)
  field(-12.4,14.8,19.4,38,.05)
  for(const [ax,ad,bx,bd] of [[-22,-12.6,-22,-4],[-22,-4,-19,7],[-19,7,-15.4,16.5],[-15.4,16.5,-14,21]])lane(ax,ad,bx,bd,1.9,.03)
  // Красный бордюр. Площадка перед входом выше проезда.
  const kerb=[[14.8,19.4],[14.8,36.9],[13.6,38],[-11.2,38],[-12.4,36.9],[-12.4,20.9],[-18.2,20.9],[-22.3,23.4]]
  for(let i=1;i<kerb.length;i++){
    const [ax,ad]=kerb[i-1],[bx,bd]=kerb[i],l=Math.hypot(bx-ax,bd-ad),n=Math.ceil(l/2)
    for(let k=0;k<n;k++){
      const t=(k+.5)/n,p=atHospital(ax+(bx-ax)*t,ad+(bd-ad)*t)
      if(!own(p))continue
      b.level=ground(p.x,p.z)
      b.box(p.x,-.12,p.z,l/n-.015,.26,.17,k%2?0x91504e:0x8a4a49,-mainPlan.turn+Math.atan2(bd-ad,bx-ax),0xa0605c)
    }
  }
  b.level=null
  const solid=(p:Vec,w:number,d=w)=>decor.obstacles.push({...p,w,d,heading:-mainPlan.turn})
  const place=(x:number,d:number)=>{const p=atHospital(x,d);return own(p)&&clearOfRoads(g,p.x,p.z,.7)?p:undefined}
  const stand=(x:number,d:number,make:(p:Vec)=>void)=>{
    const p=place(x,d)
    if(!p)return
    b.level=ground(p.x,p.z);make(p);b.level=null
  }
  // Гранёные бетонные вазоны, у входа пара низких чаш и пара ваз на ножке.
  for(const [x,d,c] of pots)stand(x,d,p=>{
    bowl(b,p,[[0,.07,.4,.4],[.07,.46,.47,.54]],8,0xb4b6b5,0x3f3427)
    flowers(b,p,.43,.42,22,c);solid(p,1)
  })
  for(const s of [-1,1]){
    stand(middleOfDoor+s*3.35,24.55,p=>{
      bowl(b,p,[[.05,.12,.16,.3],[.12,.24,.3,.44]],16,0xd8d8d2,0x3f3427)
      flowers(b,p,.21,.32,14,0xb8413c);solid(p,.8)
    })
    stand(middleOfDoor+s*4.05,23.45,p=>bowl(b,p,[[.05,.12,.17,.17],[.12,.22,.09,.09],[.22,.62,.17,.25]],12,0xa9aba8,0x55524b))
  }
  // Таксофон под козырьком на стойке у правого угла.
  stand(11.9,20.25,p=>{
    const e=new Elevation(b,p.x,p.z,mainPlan.turn),grey=0xb9bfc1
    e.box(.38,0,0,.12,1.95,.16,grey)
    e.box(0,1.05,-.2,.7,.9,.05,0x3f6f9e);e.box(0,1.95,0,.74,.06,.46,grey);e.box(0,1,0,.74,.05,.46,grey)
    for(const s of [-1,1])e.box(s*.35,1.05,0,.04,.9,.44,grey)
    e.box(0,1.15,-.1,.3,.55,.16,0x2c5f96);e.box(-.1,1.3,.01,.07,.3,.07,dark)
    solid(p,.8,.5)
  })
  const mid=atHospital(gate.x,gate.d-gate.depth/2)
  if(own(mid)){
    b.level=ground(centre.x,centre.z)
    archway(b)
    b.level=null
    const w=(gate.w-gate.open)/2
    for(const s of [-1,1])solid(atHospital(gate.x+s*(gate.open+w)/2,gate.d-gate.depth/2),w,gate.depth)
  }
  // Высокая сосна и две ели левее крыла, снимок 11 октября 2006 года.
  for(const [x,d,r,type] of [[-20,17.5,5.2,7],[-14.3,-2.4,2,4],[-11.2,2,2.3,4]]){
    const p=place(x,d)
    if(p)decor.plants.push({...p,r,seed:Math.round(1000+x*13+d*7),type})
  }
  const walk=(x:number,d:number,u:number,v:number,style:number)=>{
    const p=atHospital(x,d)
    if(own(p))decor.walks.push({a:p,b:atHospital(u,v),style,phase:(style*.317)%1})
  }
  walk(middleOfDoor,25.6,middleOfDoor,35,2)
  walk(-8,28.6,15,28.6,4)
}
