import {exhibition} from '../world/academic.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {type Batch,FELT,GRAIN,SASH,WINDOWS} from './batch.ts'
import type {Decor} from './streets.ts'
import type {Address} from './plates.ts'

const red=0xc66050,base=0x91382f,white=0xfff9ed,stone=0xd4c9ba,iron=0x524b46

function porch(a:Elevation,plates?:Address[]){
  const soil=(x:number,d:number)=>{
    const [u,,v]=a.pt(x,0,d)
    return ground(u,v)-a.b.level!
  }
  const l=soil(-1.9,2.6),r=soil(1.9,2.6)
  const y=Math.max(l,r)+.75,foot=Math.min(l,r,soil(0,0))-.28
  a.box(0,foot,.62,4,y-foot,1.4,base,stone)
  a.panel(0,y,.25,3.84,4.1,white)
  a.panel(0,y,.28,1.68,2.54,0x783822)
  if(!plates)return

  for(let i=0;i<4;i++)a.box(0,foot,1.48+i*.32,3.78,y-foot-(i+1)*.15,.32,base,stone)
  a.panel(.21,y,.3,.025,2.24,iron)
  a.panel(0,y+2.23,.3,1.68,.035,iron)
  a.box(.12,y+1.07,.33,.2,.05,.12,iron)
  a.arc(0,y+3.42,.29,.72,.11,stone,.57,Math.PI,2*Math.PI,12)
  a.panel(0,y+3.08,.31,.72,.34,stone)
  a.panel(0,y+3.12,.33,.65,.31,white)
  for(const s of [-1,1]){
    const x=s*1.62
    a.beam(x,y+.88,.45,x,y+.88,1.32,.055,iron)
    a.beam(x,y+.88,1.32,x,y+.28,2.56,.055,iron)
    a.box(x,y,1.32,.06,.88,.06,iron)
    a.box(x,y-.6,2.56,.06,.88,.06,iron)
    a.box(s*1.43,y,.21,1.03,3.28,.55,white)
    for(let i=-2;i<=2;i++)a.panel(s*1.43+i*.18,y+.05,.5,.061,3.18,stone)
    a.ledge(s*1.43,y+3.28,.25,1.2,.21,.65,white)
    // Две дуги разорванного фронтона оставляют просвет для фонаря.
    const start=s>0?.55:Math.PI-1.26
    a.arc(0,y+3.42,.48,1.79,.77,white,.82,start,start+.71,6)
    a.arc(0,y+3.42,.51,2.56,.045,iron,1.59,start,start+.71,6)
  }
  a.disk(0,y+4.55,.38,.16,iron,.16,10)
  a.disk(0,y+4.53,.4,.115,0xffdfa1,.115,10)
  a.ledge(0,y+3.49,.21,4.05,.57,.59,white)
  a.ledge(0,y+4.06,.27,4.36,.16,.75,white)
  a.sign(plates,0,y+3.54,.53,3.75,.46,'СЕВАСТОПОЛЕЦ','#fff9ed','#91382f')
}

// Постоянная выставка под открытым небом. Подставка на тротуаре и
// наклонный серебристый силуэт с красным носом слева от главного входа.
function exhibit(b:Batch){
  const level=b.level!
  const {x,z}=exhibition,a=new Elevation(b,x,z,.538)
  const y=ground(x,z)-level
  // Сварная рама на покрытии, а не сплошной постамент. Высоту основания
  // берём по каждой ноге — плоскость площадки чуть уходит под уклон.
  const metal=0xc6cbca,shadow=0x5c6468,frame=0x362f2b
  const axis=(u:number)=>y+1.336-u*.258
  const point=(u:number,v:number,d:number)=>a.pt(u,axis(u)+v,d)
  const foot=(u:number,d:number)=>{
    const [px,,pz]=a.pt(u,0,d)
    return ground(px,pz)-level+.032
  }
  for(const s of [-1,1]){
    const d=s*.46
    a.beam(-1.85,foot(-1.85,d),d,2.24,foot(2.24,d),d,.086,frame)
    for(const u of [-1.76,2.16])a.beam(u,foot(u,d),d,u,axis(u)-.28,s*.29,.064,frame)
  }
  const ring=(u:number,r:number,i:number)=>point(u,r*Math.sin(i*Math.PI/5),r*Math.cos(i*Math.PI/5))
  for(let i=0;i<10;i++){
    const c=i<5?metal:0x9b9e99
    b.triangle(point(-3.78,0,0),ring(-2.94,.286,i),ring(-2.94,.286,i+1),0xbc3826)
    for(const [u,r,v,q,col] of [
      [-2.94,.286,-2.83,.31,0x737572],[-2.83,.31,-2.78,.5,shadow],
      [-2.78,.5,-2.68,.514,0xe6e5db],[-2.68,.514,-1.81,.523,c],
      [-1.81,.523,-1.73,.523,0x767c7b],[-1.73,.523,1.96,.483,c],
      [1.96,.483,3.49,.33,0xa7aea9]
    ])b.quad(ring(u,r,i),ring(v,q,i),ring(v,q,i+1),ring(u,r,i+1),col,GRAIN,v-u,.33)
    b.triangle(point(3.49,0,0),ring(3.49,.33,i+1),ring(3.49,.33,i),shadow)
  }
  for(const s of [-1,1]){
    for(const [u,v,w,m,span,h] of [[-.74,1.39,2.06,1.04,2.15,0],[2.22,3.24,3.63,3.02,1.28,.65]]){
      const l=point(u,h,0),r=point(v,h,0)
      const p=point(w,h,s*span),q=point(m,h,s*span)
      b.quad(l,r,p,q,s<0?metal:shadow)
      b.quad(q,p,r,l,s>0?metal:shadow)
      b.beam(q,p,.073,shadow)
      b.beam(l,q,.063,0xd1d2c8)
    }
  }
  const l=point(1.48,.21,0),r=point(3.24,.21,0),p=point(3.47,1.59,0),q=point(2.87,1.59,0)
  b.quad(l,r,p,q,0xb7bfbb)
  b.quad(q,p,r,l,0xb7bfbb)
  b.beam(q,p,.105,metal)
}

/** Зелёно-жёлтая кромка аллеи. У входа оставлен разрыв до тротуарной
 * плитки, вдоль парковочных карманов камни не продолжаются. */
export function palaceDrive(b:Batch,p:Float32Array,d:Decor){
  const a=new Elevation(b,p[0],p[1],Math.atan2(p[1]-p[3],p[2]-p[0]))
  const kerb=(a:Elevation,from:number,to:number,side:number)=>{
    const n=Math.round((to-from)/1.25),step=(to-from)/n
    const l=2.175*side,r=2.365*side
    for(let i=0;i<n;i++){
      const u=from+i*step,v=u+step-.012,c=i%2?0x258451:0xe9b52f
      const x=side>0?u:v,y=side>0?v:u
      b.quad(a.pt(x,.11,l),a.pt(x,.11,r),a.pt(y,.11,r),a.pt(y,.11,l),c)
      b.quad(a.pt(x,-.018,l),a.pt(x,.11,l),a.pt(y,.11,l),a.pt(y,-.018,l),c)
    }
  }
  kerb(a,2.42,30,1)
  kerb(a,2.42,19.37,-1)
  // Противоположная кромка поперечного проезда.
  const cross=a.at(0,0,-Math.PI/2)
  kerb(cross,-15.34,-4.15,1)
  kerb(cross,4,15.2,1)
  for(const [u,v,r,type] of [[-4.1,-9.6,4.1,2],[-4.22,15.8,4,2],[5.16,7.2,3.8,2],
    [5.13,-6.84,3.8,1],[16.4,6.3,4.2,3],[24.4,6.4,3.7,1],[16.82,-8.25,4.12,2]]){
    const [x,,z]=a.pt(u,0,v)
    d.plants.push({x,z,r,type,seed:Math.round(135*u)})
  }
}

// Большая Черёмушкинская, 38. Школа Т2, белые подоконные вставки между красными простенками.
export function sevastopolets(b:Batch,f:Feature,plates?:Address[]){
  if(plates)exhibit(b)
  const h=f.height,step=(h-2.3)/5
  b.walls(f.p,-.08,.84,base,GRAIN,5)
  b.walls(f.p,.76,h-1.44,0xad493c,GRAIN,5,4,red)
  b.walls(f.p,h-.68,.68,white)
  b.plane(f.p,h,0x736e67,FELT,9)
  eachWall(b,f.p,(a,w)=>{
    const front=w>40&&Math.abs(a.turn-.538)<.01
    const n=front?19:Math.round(w/3),pitch=w/n
    for(let i=0;i<n;i++){
      const x=(i-(n-1)/2)*pitch,first=front&&x===0?1:0
      const bottom=.76+first*step,height=(5-first)*step
      if(!plates){
        a.panel(x,bottom,.035,1.37,height,white,WINDOWS,.66,5-first,i+.17,first)
        continue
      }
      a.panel(x,bottom,.035,1.37,height,white)
      if(front&&i>0)a.box(x-pitch/2,.76,.047,pitch-1.37,5*step,.16,red)
      for(let j=first;j<5;j++){
        const y=.76+j*step+.69
        a.glass(x,y,.061,1.24,2.28,1,1,0x535457,SASH)
        if(!front)continue
        a.panel(x,y,.085,.064,1.5,white)
        a.panel(x,y+1.47,.087,1.24,.07,white)
        if(!j)a.box(x,y-.09,.09,1.39,.09,.24,stone)
      }
    }
    for(let j=1;j<=5;j++){
      const y=.76+j*step-.11
      if(front&&plates)a.ledge(0,y,.08,w,.23,.31,white)
      else a.panel(0,y,.073,w,.23,white)
    }
    if(plates||front)a.ledge(0,h-.27,.14,w,.24,.42,white)
    if(!front)return
    if(plates)for(let i=-41;i<=41;i++)a.panel(i*.56,h-.59,.039,.24,.29,0xa69687)
    porch(a,plates)
  })
}
