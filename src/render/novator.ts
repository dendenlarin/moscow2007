import {area} from '../math.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,GRAIN,METAL,OFFICE,SASH,WINDOWS} from './batch.ts'
import type {Address} from './plates.ts'
import {shops} from './storefronts.ts'

const bank=shops.find(p=>p.seed===54547)!
const yellow=0xf5c858,white=0xfffaf0,stone=0xded5c6,wood=0x5e3926,iron=0x704638

// Свес и скат стыкуются по биссектрисе и в двух внутренних углах со двора.
function roof(b:Batch,faces:{a:Elevation,w:number}[],h:number){
  const corners=faces.map(({a,w},i)=>{
    const prev=faces[(i+faces.length-1)%faces.length].a
    const side=Math.tan((prev.turn-a.turn)/2)
    const at=(d:number,y:number)=>a.pt(-w/2+side*d,y,d)
    return {wall:at(0,h-.23),lip:at(.58,h-.23),edge:at(.58,h),top:at(-3.7,h+1.12)}
  })
  for(let i=0;i<corners.length;i++){
    const p=corners[i],q=corners[(i+1)%corners.length]
    b.quad(p.wall,q.wall,q.lip,p.lip,0x714022)
    b.quad(p.lip,q.lip,q.edge,p.edge,iron)
    b.quad(p.edge,q.edge,q.top,p.top,iron,METAL,faces[i].w/6,1)
  }
  b.plane(corners.flatMap(({top:[x,,z]})=>[x,z]),h+1.12,iron,METAL,9)
}

function opening(a:Elevation,x:number,y:number,w:number,h:number,near:boolean){
  if(!near){
    a.panel(x,y,.04,w,h,white)
    a.glass(x,y+.13,.066,w-.26,h-.26,1,1,0x394147,SASH)
    return
  }
  a.box(x,y,.056,w,h,.14,white)
  a.panel(x,y+.12,.14,w-.26,h-.24,wood)
  a.glass(x,y+.2,.161,w-.42,h-.4,1,1,0x404346,SASH)
  a.panel(x,y+.19,.181,.074,h-.38,wood)
  a.ledge(x,y-.048,.12,w+.16,.094,.36,stone)
}

function entrance(a:Elevation,x:number,y:number,near:boolean){
  if(!near){
    a.panel(x,y,.061,2.05,2.62,wood)
    return
  }
  a.box(x,y,.093,2.34,2.76,.21,white)
  a.panel(x,y,.218,2.02,2.61,wood)
  a.glass(x,y+2.15,.237,1.83,.37,2,1,0x465059,OFFICE)
  for(const s of [-1,1]){
    a.glass(x+s*.465,y+.47,.24,.787,1.57,1,1,0x344047,OFFICE)
    a.panel(x+s*.465,y+.075,.24,.787,.29,0x805038)
    a.box(x+s*.143,y+.82,.276,.051,.47,.135,0xd7b171)
  }
}

function portico(a:Elevation,h:number,plates?:Address[]){
  const b=a.b,near=!!plates,beam=h-1.94
  const x=(bank.x-a.x)*bank.c-(bank.z-a.z)*bank.s
  const y=ground(bank.x+.92*bank.s,bank.z+.92*bank.c)-b.level!+.36
  const sill=Math.max(beam-4.82,y+3.48)
  const foot=Math.min(y-.6,...[-13.5,13.5].map(u=>{
    const [px,,pz]=a.pt(u,0,3.4)
    return ground(px,pz)-b.level!-.32
  }))
  // Общая площадка над уклоном. Три дверных проёма остаются снаружи стены.
  a.box(0,foot,1.36,26.94,y-foot,2.88,0x82685b,0xc0ad96)
  if(near)for(let i=1;i<=2;i++)
    a.box(0,foot,2.65+i*.31,27+i*.16,y-foot-i*.12,.34,0x967f70,0xc0ad96)
  for(const u of [-x,0,x])entrance(a,u,y,near)
  for(let i=-2;i<=2;i++){
    const u=i*5
    if(Math.abs(i)===2)opening(a,u,y+.58,1.83,2.13,near)
    opening(a,u,sill,2.31,beam-.66-sill,near)
    if(near){
      a.panel(u,beam-2.02,.195,1.93,.085,wood)
      a.panel(u,sill+.11,.264,2.27,.09,white)
      for(let j=-4;j<=4;j++)a.panel(u+j*.25,sill,.234,.093,.66,stone)
      a.box(u,sill+.63,.235,2.38,.11,.21,white)
    }
  }
  if(plates){
    a.ledge(x,y+2.765,.23,2.48,.46,.49,0xb79962)
    a.sign(plates,x,y+2.81,.497,2.38,.37,bank.title,bank.bg,'#fff2cd')
  }
  for(let i=0;i<6;i++){
    const u=(i-2.5)*5
    if(!near)a.box(u,y,1.97,1.02,beam-y,1.02,white)
    else{
      a.column(u,y,1.97,.55,beam-y,white)
      for(const s of [-1,1]){
        a.ledge(u+s*.48,beam-.44,2.425,.32,.28,.51,white)
        a.disk(u+s*.48,beam-.303,2.697,.123,stone,.12,8)
      }
    }
  }
  a.ledge(0,beam,1.38,26.68,1.38,2.98,white)
  a.panel(0,beam+.31,2.893,26.62,.76,yellow,GRAIN,5,1)
  a.ledge(0,h-.56,1.46,27.2,.36,3.24,white)
  if(near){
    a.ledge(0,beam+.18,1.41,26.95,.13,3.09,stone)
    a.ledge(0,beam+1.05,1.43,27,.135,3.18,stone)
    for(let i=-14;i<=14;i++)a.box(i*.914,beam+1.18,2.87,.35,.2,.29,white)
  }
  // У фронтона есть оба ската и задняя стенка, в том числе в дальнем плане.
  const l=a.pt(-13.55,h-.2,3),r=a.pt(13.55,h-.2,3),t=a.pt(0,h+2.12,3)
  const p=a.pt(-13.55,h-.2,-3),q=a.pt(13.55,h-.2,-3),v=a.pt(0,h+2.12,-3)
  b.triangle(l,r,t,white)
  b.triangle(q,p,v,stone)
  b.quad(l,t,v,p,iron,METAL,3,1)
  b.quad(t,r,q,v,iron,METAL,3,1)
  b.triangle(a.pt(-10.9,h-.04,3.031),a.pt(10.9,h-.04,3.031),a.pt(0,h+1.79,3.031),yellow,GRAIN,5,1)
  if(near)for(const s of [-1,1])a.beam(0,h+2.03,3.06,s*13.57,h-.29,3.06,.275,white)
}

// Кедрова, 5А. Высота до свеса оценена по нижнему окну на правом крыле.
export function novator(b:Batch,f:Feature,plates?:Address[]){
  const h=Math.max(f.height,10.8),near=!!plates
  const faces:{a:Elevation,w:number}[]=[]
  b.walls(f.p,-.08,.64,0x784735,GRAIN,5)
  b.walls(f.p,.56,h-.79,0xdba642,GRAIN,5,2,yellow)
  eachWall(b,f.p,(a,w)=>{
    faces.push({a,w})
    const front=Math.abs(a.turn-bank.r)<.01&&w>30
    if(!front){
      const n=Math.max(1,Math.floor(w/4.5))
      if(!near)a.panel(0,.63,.035,w-1,h-1.29,yellow,WINDOWS,n,2)
      else for(let i=0;i<n;i++){
        const x=w*((i+.5)/n-.5)
        for(const y of [1.14,5.24]){
          const height=y<2?1.92:2.84
          a.panel(x,y,.034,1.74,height,white)
          a.glass(x,y+.13,.058,1.46,height-.26,1,1,0x423e3d,SASH)
        }
      }
      return
    }
    portico(a,h,plates)
    for(const s of [-1,1]){
      const x=s*(w/2-3.19)
      opening(a,x,1.12,1.69,1.92,near)
      opening(a,x,3.65,1.88,2.66,near)
      opening(a,x,7.23,1.66,1.61,near)
      if(!near)continue
      a.ledge(x,6.31,.122,2.19,.158,.45,white)
      b.triangle(a.pt(x-1.08,6.46,.22),a.pt(x+1.08,6.46,.22),a.pt(x,7.02,.22),white)
      b.triangle(a.pt(x-.71,6.54,.24),a.pt(x+.71,6.54,.24),a.pt(x,6.89,.24),stone)
      for(const k of [-1,1])a.beam(x+k*1.08,6.46,.117,x,7.02,.117,.232,white)
      // Чередующиеся камни охватывают угол и выходят на боковую стену.
      for(let i=0;i<19;i++){
        const u=i%2?.38:.73,d=i%2?.73:.38
        a.box(s*(w/2+.088-u/2),.59+i*.52,.088-d/2,u,.37,d,white)
      }
      a.box(s*(w/2-.14),.29,.168,.132,h-.55,.143,0x503b34)
    }
  })
  roof(b,area(f.p)>0?faces.reverse():faces,h)
}
