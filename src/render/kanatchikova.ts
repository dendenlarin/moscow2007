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
const brick=0x94483a,white=0xe8e2d5,roof=0x7fa38e,plinth=0x8b8d86,dark=0x2b2a2a,pipe=0x9b9f9e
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
function dentils(a:Elevation,l:number,r:number,y:number,h:number,step:number){
  const n=Math.max(1,Math.round((r-l)/step)),s=(r-l)/n
  for(let i=0;i<n;i++)a.panel(l+s*(i+.5),y,.075,s*.55,h,white)
}
function hood(a:Elevation,x:number,y:number,r:number,keel:boolean){
  a.arc(x,y,.13,r,.16,white,r*.86,0,Math.PI,10)
  if(keel)a.b.triangle(a.pt(x-.27,y+r*.86+.1,.13),a.pt(x+.27,y+r*.86+.1,.13),a.pt(x,y+r*.86+.52,.13),white)
  for(const s of [-1,1])a.box(x+s*(r+.08),y-.34,.1,.32,.34,.2,white)
}
function sill(a:Elevation,x:number,y:number,w:number){
  for(let i=0;i<4;i++)a.panel(x+w*(i/3-.5),y-.52,.08,.17,.28,white)
}

function wall(face:Face,block:Block,blocks:Block[],near:boolean,main:boolean){
  const {a}=face,h=block[4],others=blocks.filter(b=>b!==block)
  const two=h>7,flat=h===5.9
  const visible=open(face,others,h-.8)
  if(!visible.length&&!open(face,others,1).length)return
  a.panel(0,-.12,0,face.w,h+.12,tint(brick,.86),BARE_BRICK,face.w/12.48,h/12.48,0,0,brick)
  const levels=main&&two?[[1.3,2.1],[5.85,1.85]]:two?[[1.15,1.75],[4.45,1.65]]:[[1.2,h>5?2.15:1.8]]
  for(const [i,[y,height]] of levels.entries()){
    for(const [l,r] of open(face,others,y+.5)){
      const len=r-l
      if(len<1.7)continue
      // Над порталом три окна, внизу среднее место занимает дверь.
      const entrance=main&&block[3]===23&&a.turn===mainPlan.turn
      const step=main?3.05:3.3,n=entrance?3:Math.max(1,Math.round(len/step-.25))
      for(let k=0;k<n;k++){
        const x=entrance?(k-1)*3.1:l+len*(k+.5)/n,arched=main&&i===1
        if(entrance&&!i&&k===1)continue
        if(!near){
          a.panel(x,y-.12,.04,1.36,height+.3+(arched?.4:0),white)
          a.panel(x,y,.06,1.08,height+(arched?.4:0),0x39444a)
          continue
        }
        a.window(x,y,.03,1.08,height,white,arched)
        a.beam(x,y,.1,x,y+height,.1,.07,white)
        a.panel(x,y+height*.64,.1,1,.07,white)
        if(arched)hood(a,x,y+height+.02,.95,len/n>2.2)
        else for(let q=-2;q<=2;q++)a.panel(x+q*.28,y+height+.2-Math.abs(q)*.03,.06,.15,.22,white)
        sill(a,x,y,1.1)
      }
    }
  }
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
          a.panel(l+w*(i+.5)/n,5.36,.075,.17,.17,tint(brick,.6))
        }
      }
      continue
    }
    const y=h-(main&&two?1.95:1.25)
    a.box(x,y+.42,.05,w,.1,.18,main&&two?white:tint(brick,.9))
    if(near)dentils(a,l,r,y,.42,.62)
    else a.panel(x,y+.1,.06,w,.2,tint(white,.85))
    if(!near)continue
    a.box(x,h-.62,.07,w,.2,.3,tint(brick,.9))
    a.box(x,h-.32,.13,w,.32,.5,tint(brick,.8))
    if(w>4)for(const s of [l+.2,r-.2])a.beam(s,.4,.2,s,h-.2,.3,.13,pipe)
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
      a.panel(x,y+.13,.875,.24,.24,dark)
      a.box(x,y+.58,.43,.98,.13,.94,tint(brick,.86))
    }
  }
  a.ledge(0,4.4,.45,4.6,.72,1,brick)
  dentils(a.at(0,.9),-2.2,2.2,4.62,.3,.42)
  a.box(0,5.1,.5,4.9,.12,1.15,white)
  a.box(0,5.22,.42,4.3,.86,.84,tint(brick,.93))
  for(let i=-2;i<=2;i++){
    a.panel(i*.62,5.42,.86,.44,.44,white)
    a.panel(i*.62,5.54,.875,.2,.2,dark)
  }
  for(const s of [-1,1])a.b.triangle(a.pt(s*1.75-.42,6.08,.85),a.pt(s*1.75+.42,6.08,.85),a.pt(s*1.75,6.6,.85),white)
  a.panel(0,-.1,.04,2.4,4.2,tint(brick,.7))
  a.panel(0,.1,.07,1.6,2.5,0x3a2620)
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
  a.box(middle-5.05,2.35,23.06,1.25,.42,.06,0x7a2622)
  a.sign(plates,middle-5.05,2.56,23.12,1.2,.38,'БОЛЬНИЦА № 1','#762420','#f0dfb8','bold 34px Arial')
  a.box(middle-5.05,1.5,23.06,.8,.66,.06,0x2c4d92)
  return true
}

const centre={x:-914.4,z:5750}
/** Координаты двора в осях главного корпуса. */
export const atHospital=(x:number,d:number):Vec=>({x:centre.x+Math.cos(mainPlan.turn)*x+Math.sin(mainPlan.turn)*d,
  z:centre.z-Math.sin(mainPlan.turn)*x+Math.cos(mainPlan.turn)*d})
const cellOf=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const keys=new Set<number>()
for(let x=-54;x<=28;x+=8)for(let d=18;d<=60;d+=8)keys.add(cellOf(atHospital(x,d)))

/** Подъезд от местной дороги и площадка перед главным входом. */
export function hospitalYard(b:Batch,key:number,{decor,roads:g}:{decor:Decor;roads:Roads}){
  if(!keys.has(key))return
  const own=(p:Vec)=>cellOf(p)===key
  b.level=null
  const lane=(ax:number,ad:number,bx:number,bd:number,w:number,y:number)=>{
    const n=Math.ceil(Math.hypot(bx-ax,bd-ad)/5)
    for(let i=0;i<n;i++){
      const at=(t:number)=>atHospital(ax+(bx-ax)*t,ad+(bd-ad)*t),p=at(i/n),q=at((i+1)/n)
      if(own(at((i+.5)/n)))b.strip(p.x,p.z,q.x,q.z,y,y,w,0xf4f0e8,ASPHALT,w/12,5/12)
    }
  }
  lane(-49.4,52.1,-13,31.2,6,.02)
  lane(-15,30.4,21,30.4,13,.032)
  const place=(x:number,d:number)=>{const p=atHospital(x,d);return own(p)&&clearOfRoads(g,p.x,p.z,.7)?p:undefined}
  // Бетонные вазоны с цветами у входа.
  for(const [i,[x,d]] of [[-.2,26.2],[7.8,26.2],[-6.8,25.2],[14.6,25.2]].entries()){
    const p=place(x,d)
    if(!p)continue
    b.level=ground(p.x,p.z)
    b.box(p.x,0,p.z,1.15,.45,1.15,0xc3c1b8,-mainPlan.turn,0x4b5a35)
    b.box(p.x,.45,p.z,.8,.22,.8,[0xb8413c,0xd8b13e,0xb8413c,0xc9708f][i],-mainPlan.turn)
    b.level=null
    decor.obstacles.push({...p,w:1.15,d:1.15,heading:-mainPlan.turn})
  }
  // Сосна и ели видны на снимках 2006–2007 годов слева от входа.
  for(const [x,d,r,type] of [[-15.5,20.5,3.1,4],[-18.5,17.5,2.6,4],[-25,25,4.2,0],[25,21,4,0],[30,34,4.4,0],[27,45,4,0],[-36,30,4.3,0]]){
    const p=place(x,d)
    if(p)decor.plants.push({...p,r,seed:Math.round(1000+x*13+d*7),type:type||undefined})
  }
  const walk=(x:number,d:number,u:number,v:number,style:number)=>{
    const p=atHospital(x,d)
    if(own(p))decor.walks.push({a:p,b:atHospital(u,v),style,phase:(style*.317)%1})
  }
  walk(middleOfDoor,25.6,middleOfDoor,35,2)
  walk(-8,28.6,15,28.6,4)
}
const middleOfDoor=3.825
