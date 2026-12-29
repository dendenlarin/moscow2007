import {gridKey,mix,randomSequence} from '../math.ts'
import {CELL} from '../world/roads.ts'
import {ox,oz,east,south} from '../world/petro-rail.ts'
import type {Decor} from './streets.ts'
import type {Feature} from '../world/tiles.ts'
import {ground} from '../world/relief.ts'
import {eachWall,Elevation,shell} from './architecture.ts'
import {Batch,GRAIN,LIT,MASONRY,METAL,PARAPET,SLABS} from './batch.ts'
import type {Address} from './plates.ts'

const white=0xe6ddc7,brick=0x9b4431,dark=0x69402d,copper=0x416343
const green=0x2d523e,sand=0xcabc9e,blue=0x306991
function roof(a:Elevation,x:number,z:number,y:number,w:number,d:number,h:number,inset:number){
  const u=w/2,v=d/2,r=u-inset,t=v-inset
  const p=(s:number,f:number)=>a.pt(x+s*u,y,z+f*v)
  const q=(s:number,f:number)=>a.pt(x+s*r,y+h,z+f*t)
  for(const s of [-1,1]){
    a.b.quad(p(-s,s),p(s,s),q(s,s),q(-s,s),copper,METAL,w*.16,h*.31)
    a.b.quad(p(s,s),p(s,-s),q(s,-s),q(s,s),green,METAL,d*.16,h*.31)
  }
  a.box(x,y+h,z,r*2+.17,.13,t*2+.17,green)
}

/** Станционный дом с полукруглыми завершениями и парными шатрами.
 * Силуэт по фотографии марта 2003 года со стороны Валаамской улицы. */
function station(b:Batch,f:Feature,detail:boolean){
  const a=new Elevation(b,f.x,f.z,-.85)
  shell(b,{...f,height:4.85},brick,white,copper,MASONRY,8)
  a.ledge(0,4.59,0,31.42,.32,13.91,white)
  roof(a,0,0,4.91,31.46,13.86,1.08,2.4)
  for(const s of [-1,1]){
    const x=s*8.46
    roof(a,x,0,5.02,9.45,12.18,3.17,1.72)
    if(detail){
      for(const j of [-1,1]){
        const face=a.at(x,j*4.29,j<0?Math.PI:0)
        face.rail(0,8.29,0,6.11,.48,0x554f43,.55)
        face.box(j*2.85,8.18,0,.074,1.09,.074,0x604e37)
      }
      a.box(x-1.42,6.27,-1.7,.73,2.52,.69,brick)
      a.box(x-1.42,8.7,-1.7,.89,.24,.8,sand)
    }
  }
  eachWall(b,f.p,(p,w)=>{
    const long=w>23
    p.panel(0,-.8,.019,w,1.32,0x857467)
    const n=long?11:5,step=(w-1.45)/n
    for(const s of [-1,1])p.box(s*(w/2-.31),.31,.063,.64,4.41,.23,white)
    for(let i=0;i<n;i++){
      const x=(i+.5-n*.5)*step,portal=i===Math.floor(n/2)
      const floor=portal?.27:1.04
      const gable=long?i===2||i===8:portal
      if(gable){
        p.box(x,4.39,.12,3.38,.67,.59,white)
        p.disk(x,5.04,.45,1.64,white,1.58,14)
        p.disk(x,5.04,.46,1.29,brick,1.22,12)
        p.panel(x,4.04,.47,2.43,.97,brick)
        if(detail){
          p.arc(x,5.11,.494,.66,.16,white,.61,0,Math.PI,8)
          p.disk(x,5.13,.492,.607,0x492f20,.536,12)
          for(const j of [-1,1])p.panel(x+.213*j,5.13,.507,.064,.49,sand)
          p.panel(x,5.09,.52,1.66,.102,white)
          p.box(x,6.47,.38,.26,.49,.21,white)
          p.disk(x,6.96,.473,.187,white,.193,9)
        }
      }
      const d=gable?.5:.045
      p.panel(x,floor,d,1.68,3.28-floor,white)
      p.panel(x,floor+.14,d+.016,1.25,3.23-floor,0x2f3431)
      if(!detail)continue
      p.arc(x,3.29,d+.022,.612,.234,white,.48,0,Math.PI,7)
      p.disk(x,3.31,d+.012,.62,dark,.468,10)
      p.panel(x,3.64,d+.029,.236,.395,white)
      p.glass(x,floor+.19,d+.033,1.13,3.07-floor,1,1,0x303334)
      p.panel(x,floor+.18,d+.043,.067,3.48-floor,dark)
      p.panel(x,2.66,d+.043,1.26,.058,dark)
      p.box(x,floor,.175,1.94,.16,.51,sand,white)
      if(portal){
        p.box(x,-.45,.52,2.6,.59,1.28,0x908679)
        p.box(x,.12,.43,2.32,.19,.99,0xb1a38f)
      }
    }
  })
}

function ticketHall(b:Batch,f:Feature,plates?:Address[]){
  shell(b,f,0xcac1a3,blue,0x8b8880,GRAIN,2)
  eachWall(b,f.p,(a,w)=>{
    // Поперечный корпус примыкает к северной стене продольного.
    // Продают билеты с улицы. Название станции обращено к путям.
    const street=f.seed===61045?a.turn< -2:f.seed===19442?a.turn>2:a.turn<0
    const blank=f.seed===61045&&a.turn>0&&a.turn<1
    const top=f.height-.98
    a.panel(0,-.8,.025,w,1.27,0x787263)
    if(!plates){
      a.panel(0,top,.048,w,.89,blue)
      if(w>10&&!blank)a.panel(0,1.14,.043,w-.72,1.99,0x445556)
      return
    }
    a.ledge(0,top,.31,w+.47,.89,1.11,blue)
    if(w<10||blank)return
    const n=Math.round(w/4.62),t=w/n
    for(let j=0;j<n;j++){
      const p=a.at((j+.5-n/2)*t,0),gate=j===Math.floor(n/2)
      const y=ground(p.x,p.z)-b.level!
      const sill=y+(gate?.13:street?.94:1.09)
      p.panel(0,y-.37,.034,t-.08,.93,0x787263)
      p.panel(0,sill,.045,t-.32,top-.24-sill,white)
      p.glass(0,sill+.09,.069,t-.55,top-.42-sill,4,2,0x445556)
      if(gate){
        p.box(0,y-.26,.32,t-.3,.4,.74,0x877d6a,0xb7af9d)
        for(const s of [-1,1])p.box(s*.17,y+1.12,.131,.054,.51,.084,white)
        p.box(0,top-.12,.79,t-.42,.13,.17,0x596568)
        p.panel(0,top-.09,.89,t-.5,.067,0xffe6b6,LIT)
      }else if(street){
        p.panel(0,y+1.01,.087,1.63,1.31,blue)
        p.panel(0,y+1.12,.101,1.43,1.09,0x233d47)
        p.panel(0,y+1.43,.123,1.43,.058,white)
        p.ledge(0,y+.97,.23,1.87,.11,.44,0x969187)
        p.panel(.46,y+1.58,.128,.31,.45,white)
        for(let i=0;i<4;i++)p.panel(.46,y+1.66+i*.095,.135,.262,.031,blue)
      }
    }
    a.sign(plates,0,top+.08,.905,street?10.43:12.57,.74,
      street?'ПРИГОРОДНЫЕ КАССЫ':'ПЕТРОВСКО-РАЗУМОВСКОЕ','#356a94','#fff6da')
  })
}

// В адресном слое кассы без номера, поэтому проверяем и центр контура.
const halls=new Map<number,[number,number]>([
  [19442,[-3189.5,-9978.8]],[19443,[-3222.85,-9960.2]],[61045,[-3199.5,-10002.5]]
])
export function railStation(b:Batch,f:Feature,plates?:Address[]){
  if(f.seed===2877)station(b,f,!!plates)
  else{
    const loc=halls.get(f.seed)
    if(!loc||Math.abs(loc[0]-f.x)>.2||Math.abs(loc[1]-f.z)>.2)return false
    ticketHall(b,f,plates)
  }
  return true
}

// Общая ось платформ и перехода совпадает с линией Октябрьской дороги.
const crossing=-727
const frame=(b:Batch)=>new Elevation(b,ox,oz,Math.atan2(east,south))
const platforms=[[-8.26,3.54],[4.3,4.21],[11.71,2.85]]
// Конец дорожки 174869489 расположен на поперечной отметке +31,78 м.
// Оставляем его снаружи марша. Внутренние сходы по центрам платформ.
const outside=[-31,28.7],inside=platforms.map(([x])=>x)
const parts=[-788,-705,-622].map(t=>{
  const mid=t+41.5
  return {mid,k:gridKey(Math.floor((ox+east*mid)/CELL),Math.floor((oz+south*mid)/CELL))}
})

function parapet(a:Elevation,h:number,w:number,detail:boolean){
  a.box(0,h+1.12,0,w,.093,.083,green)
  if(!detail)return
  for(const angle of [0,Math.PI]){
    a.at(0,0,angle).panel(0,h,.024,w,1.14,green,PARAPET,Math.round(w/.17),1,0,1)
  }
  const n=Math.ceil(w/2.5)
  for(let i=0;i<=n;i++)a.box(w*(i/n-.5),h,0,.068,1.13,.074,green)
}

function stationBridge(a:Elevation,decor?:Decor){
  const b=a.b
  const h=ground(a.x,a.z)+8.53
  b.level=0
  a.box(0,h-.84,0,66.4,.84,3.82,0x897e68,sand)
  b.quad(a.pt(-33.2,h-.84,-1.91),a.pt(33.2,h-.84,-1.91),
    a.pt(33.2,h-.84,1.91),a.pt(-33.2,h-.84,1.91),0x6a6255)
  for(const s of [-1,1]){
    a.box(0,h-.79,1.96*s,66.3,.21,.23,green)
    parapet(a.at(s*33.15,0,Math.PI/2),h,3.72,!!decor)
    let start=-33.15
    const section=(end:number)=>{
      parapet(a.at((start+end)/2,s*1.86),h,end-start,!!decor)
    }
    for(const side of s<0?outside:inside){
      section(side-1.14)
      start=side+1.14
    }
    section(33.15)
  }
  for(const side of [...outside,...inside]){
    const f=a.at(side,0),street=outside.includes(side)
    const base=ground(f.x,f.z)
    f.box(0,base-.5,0,1.12,h-base-.49,1.38,0x948771)
    f.box(0,h-1.6,0,2.1,.81,3.62,0xa29680)
    const s=street?-1:1,depth=street?16.1:14.26
    const foot=f.at(0,s*(depth+1.91))
    const y=ground(foot.x,foot.z)+(street?.04:1.134)
    // Улица, перроны и настил на разных отметках. В середине каждого
    // схода горизонтальная площадка, высота ступени не больше 19 см.
    const mid=(h+y)/2,run=(depth-1.72)/2
    const n=decor?Math.ceil((h-y)/.38):1
    const flight=(start:number,length:number,top:number,bottom:number)=>{
      const l=start*s,r=(start+length)*s
      for(const x of [-1.14,1.14]){
        f.beam(x,top-.16,l,x,bottom-.16,r,.37,0x817965)
        f.beam(x,top+1.12,l,x,bottom+1.12,r,.088,green)
      }
      const steps=top===bottom?1:n
      for(let i=0;i<steps;i++){
        const u=i/steps,v=(i+1)/steps,p=mix(l,r,u),q=mix(l,r,v)
        const step=mix(top,bottom,u),next=mix(top,bottom,v),rise=decor?step:next
        b.quad(f.pt(-1.16*s,step,p),f.pt(-1.16*s,rise,q),f.pt(1.16*s,rise,q),f.pt(1.16*s,step,p),0xbcb49e)
        if(!decor)continue
        if(top!==bottom)b.quad(f.pt(-1.16*s,next,q),f.pt(1.16*s,next,q),f.pt(1.16*s,step,q),f.pt(-1.16*s,step,q),0x897d6c)
        if(i%3===0)for(const x of [-1.14,1.14])f.box(x,step-.12,p,.052,1.25,.052,green)
      }
      b.quad(f.pt(-1.16*s,top-.28,l),f.pt(1.16*s,top-.28,l),
        f.pt(1.16*s,bottom-.28,r),f.pt(-1.16*s,bottom-.28,r),0x746e5f)
    }
    flight(1.91,run,h,mid)
    flight(1.91+run,1.72,mid,mid)
    flight(1.91+run+1.72,run,mid,y)
    if(decor)for(const x of [-1.14,1.14])f.box(x,y-.12,(1.91+depth)*s,.065,1.26,.065,green)
    if(street&&decor){
      const o=f.at(0,-depth*.5-.57)
      decor.obstacles.push({x:o.x,z:o.z,heading:-f.turn,w:2.51,d:depth+3.26})
    }
  }
  b.level=null
}

// Наземные подходы. С Валаамской можно обойти лестницу вдоль
// старого вокзала, с востока выходы связаны с дорожкой 174869489.
function approaches(a:Elevation,d:Decor){
  const strip=(x:number,z:number,u:number,v:number,w:number,y:number)=>{
    const [x0,,z0]=a.pt(x,0,z),[x1,,z1]=a.pt(u,0,v)
    a.b.strip(x0,z0,x1,z1,y,y,w,0xcac1ae,SLABS,w/6,Math.hypot(u-x,v-z)/6)
  }
  strip(-35,-790.2,-35,-693.8,2.85,-.045)
  strip(-48.3,-747.35,-29.52,-747.35,2.91,-.037)
  strip(-36.4,-695.5,-24,-695.5,2.95,-.037)
  strip(27.22,-747.35,39.27,-747.35,2.91,-.037)
  for(const x of outside)strip(x,-748.8,x,-744.89,2.96,-.029)
  strip(32,-691.1,41.85,-691.1,3.05,-.037)
  const walk=(x:number,start:number,end:number,style:number,y:number)=>{
    const [u,,v]=a.pt(x,0,start),[p,,q]=a.pt(x,0,end)
    d.walks.push({a:{x:u,z:v},b:{x:p,z:q},phase:.17*style,style,kind:'walk',y})
  }
  walk(-35,-783,-697,2,-.035)
  walk(30.4,-703,-673,5,-.006)
}

export function boarding(b:Batch,k:number,d?:Decor,signs?:Address[]){
  for(const part of parts){
    if(k!==part.k)continue
    const a=frame(b)
    b.level=null
    if(part.mid< -705){
      stationBridge(a.at(0,crossing),d)
      if(d)approaches(a,d)
    }
    if(d){
      const rnd=randomSequence(k)
      for(const s of [-1,1])for(let i=0;i<19;i++){
        const t=part.mid-40+i*4.22
        if(Math.abs(t-crossing)<8||Math.abs(t+692)<26)continue
        const x=(18.5+rnd()*(s===1?10:17))*s
        if(part.mid< -705&&s<0&&t< -765)continue
        const r=2.68+rnd(),type=i%3===0?8:rnd()>.6?3:1
        if(t< -718&&(x< -28||x>25&&t> -752))continue
        const tree=a.at(x,t)
        d.plants.push({x:tree.x,z:tree.z,r,seed:Math.round(t*41),type})
      }
    }
    for(const [side,w] of platforms){
      const p=a.at(side,part.mid)
      d?.obstacles.push({x:p.x,z:p.z,w,d:83,heading:-p.turn})
      const island=side===4.3,n=d?12:6,base=d?.84:-.16
      for(let j=0;j<n;j++){
        const step=83/n,z=step*(j+.5-n/2)
        const half=w*.5,h=1.134,v=step*.5
        b.quad(p.pt(-half,h,z+v),p.pt(half,h,z+v),p.pt(half,h,z-v),p.pt(-half,h,z-v),0xc7b99f,SLABS,w*.35,step*.35)
        if(j===0&&part.mid< -705||j===n-1&&part.mid> -622){
          const sign=j===0?-1:1
          p.at(0,z+v*sign,j===0?Math.PI:0).panel(0,base,0,w,h-base,0x81796a)
        }
        for(const s of [-1,1]){
          const x=s*(half-.43),u=half*s
          b.quad(p.pt(u,base,z+s*v),p.pt(u,base,z-s*v),p.pt(u,h,z-s*v),p.pt(u,h,z+s*v),0x897d6d)
          if(!d||!island&&s===Math.sign(side))continue
          b.quad(p.pt(x-.075,1.148,z+v),p.pt(x+.075,1.148,z+v),
            p.pt(x+.075,1.148,z-v),p.pt(x-.075,1.148,z-v),white,GRAIN,.06,step*.25)
        }
        if(d)p.box(0,-.33,z,w-.78,1.21,.68,0x9e9585)
      }
      if(!d||!signs)continue
      // Пассажирские платформы. Уличный инвентарь стоит выше рельса.
      const border=Math.sign(side)*(w*.5-.19)
      if(!island){
        const face=p.at(border,0,Math.PI/2)
        const gap=part.mid< -705?-1:part.mid> -622?1:0
        if(gap){
          const start=gap*12.7
          for(const h of [1.32,1.88,2.18])face.box(-start,h,0,56.9,.068,.071,green)
          for(let j=0;j<=38;j++)face.box(-start-28.45+j*56.9/38,1.13,0,.056,1.08,.056,green)
        }
        for(const dt of [-11,12]){
          if(Math.abs(part.mid+dt-crossing)<12)continue
          const v=p.at(border*.56,dt)
          d.props.push({x:v.x,z:v.z,kind:'bench',heading:-p.turn+Math.sign(side)*Math.PI/2,y:1.145})
        }
      }
      for(const dt of [-24,21]){
        if(Math.abs(part.mid+dt-crossing)<18)continue
        const lamp=p.at(island?0:Math.sign(side)*.97,dt)
        lamp.box(0,1.12,0,.136,4.81,.136,0x605e55)
        lamp.box(0,5.9,0,.32,.16,1.72,0xa59f94,white)
      }
      if(part.mid< -705||part.mid> -622){
        const face=p.at(island?0:Math.sign(side)*.92,part.mid< -705?-7:0,side>0?-Math.PI/2:Math.PI/2)
        const level=ground(face.x,face.z)
        b.level=level
        for(const s of [-1,1]){
          const leg=face.at(s*2.35,0),base=1.12+ground(leg.x,leg.z)-level
          leg.box(0,base,0,.083,3.68-base,.085,green)
        }
        face.box(0,3.08,0,5.84,.63,.089,blue)
        for(const angle of island?[0,Math.PI]:[0])face.at(0,0,angle).sign(signs,0,level+3.115,.072,5.67,.536,
          'ПЕТРОВСКО-РАЗУМОВСКОЕ','#356a94','#fff6da')
        b.level=null
      }
    }
  }
}
