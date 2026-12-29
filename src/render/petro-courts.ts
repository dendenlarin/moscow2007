import {gridKey} from '../math.ts'
import {CURRENT} from '../world/houses.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {BARE_BRICK,BRICK_WINDOWS,FELT,GRAIN,PARAPET,SLABS,tint,type Batch} from './batch.ts'
import {oldBalcony,porch,services} from './housing-details.ts'
import {school} from './schools.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

// Конец дорожки заходит на тротуар, сама полоса лежит ниже его покрытия.
// Высота ступеней отсчитывается от земли, этажи остаются горизонтальными.
function path(a:Elevation,x:number,from:number,to:number,w:number,y:number){
  const b=a.b,level=b.level
  const [u,,v]=a.pt(x,0,from),[p,,q]=a.pt(x,0,to)
  b.level=null
  b.strip(u,v,p,q,y,y,w,0xd4cbb9,SLABS,w/6,(to-from)/6)
  b.level=level
}

// 27743498 и 27743499. Четыре подъезда дома 3 известны по описанию,
// три у дома 5 оценены по длине фасада и 60 квартирам на пяти этажах.
function brickRow(b:Batch,f:Feature,sections:number,plates?:Address[]){
  const first=sections===4,face=first?0xe2dcca:0xe6e1d6
  const belt=first?0x9d5642:0x9b9d99,shade=tint(face,.79)
  const base=.83,top=f.height-.48,h=top-base,step=h/5
  b.walls(f.p,-.13,base+.13,0x897d70,GRAIN,5,.24,0xad9b88)
  b.walls(f.p,top,.48,belt,BARE_BRICK,3,.16)
  b.plane(f.p,f.height,0x757675,FELT,9)
  eachWall(b,f.p,(a,w,i)=>{
    const yard=i===0,end=w<18
    const bays=first?6:7,cols=end?5:sections*bays
    const seed=(f.seed+i*11)%97
    a.panel(0,base,0,w,h,shade,end||yard?BARE_BRICK:BRICK_WINDOWS,cols,5,seed,0,face)
    if(end){
      a.panel(w*.18,base,.024,2.88,h,shade,BRICK_WINDOWS,1,5,seed,0,face)
      if(plates&&i===2)a.tag(plates,-w*.22,2.67,.074,'Локомотивный проезд|'+f.house!.no,2.92,.48)
      return
    }
    const span=w/sections,doors:number[]=[]
    for(let j=0;j<sections;j++){
      const x=(j+.5-sections/2)*span
      if(yard){
        const flank=(span-3.18)/2
        for(const s of [-1,1])a.panel(x+s*(span-flank)/2,base,.025,flank,h,
          shade,BRICK_WINDOWS,3,5,seed+7*j+2*s,0,face)
        if(!plates)continue
        const [u,,v]=a.pt(x,0,.68),y=ground(u,v)-b.level!
        doors.push(x)
        porch(a,x,y,2.52,f.seed+j)
        a.sign(plates,x,y+2.127,.334,1.08,.199,'ПОДЪЕЗД '+(sections-j),'#26465b','#fff7db')
        for(let k=1;k<5;k++){
          const sill=base+k*step-.28
          a.panel(x,sill,.035,1.73,1.47,0xe6e0d1)
          a.glass(x,sill+.08,.06,1.57,1.29,2,1,0x4a565a)
        }
        // Оси 149873–149876 идут под небольшим углом к стенам.
        // Оставляем 2,6 м до оси при полуширине асфальта 2,25 м.
        path(a,x,.94,(first?7.14-.029*x:5.85+.034*x)-2.6,1.94,-.018)
      }else if(plates){
        for(const s of [-1,1]){
          const u=x+s*(first?1.5:2)*span/bays
          for(let k=1;k<5;k++)oldBalcony(a,u,base+k*step,2.56,step,seed+j*41+s*7+k*13,k===4,k<4)
        }
      }
    }
    if(plates){
      services(a,w,f.height,cols,step,seed,doors,yard,0xb5a490)
      a.ledge(0,f.height-.17,.09,w+.14,.19,.41,0xe6dfcd)
      if(!yard)a.tag(plates,-w/2+2.12,3.31,.11,'Локомотивный проезд|'+f.house!.no,3.31,.42)
    }
  })
}

// Для обоих садов выбран центр стены к дворовому проезду. Оценка живёт
// только в отрисовке и не попадает в реестр размеченных входов.
function nursery(b:Batch,f:Feature,number:number,plates?:Address[]){
  const long=number===2195
  const doors=[2,long?168:173]
  school(b,{...f,entrances:doors},true,plates,'ДЕТСКИЙ САД № '+number)
  if(!plates)return
  eachWall(b,f.p,(a,w,i)=>{
    if(i!==4)return
    const x=(long?1:-1)*(w/2-doors[1]*.1)
    path(a,x,2.04,3.69,5.08,-.013)
    path(a,x,3.56,long?20.45:8.45,2.36,-.028)
  })
}

export function petroCourts(b:Batch,f:Feature,plates?:Address[]){
  const h=f.house
  if(!h||h.flags&CURRENT||f.p.length!==8||f.entrances||f.estimatedDoors)return false
  const at=(x:number,z:number,no:string,street='Локомотивный проезд')=>
    h.street===street&&h.no===no&&Math.abs(f.x-x)<.2&&Math.abs(f.z-z)<.2
  if(f.seed===21770&&at(-2756.8,-9863.85,'3'))brickRow(b,f,4,plates)
  else if(f.seed===21771&&at(-2688.2,-9925.8,'5'))brickRow(b,f,3,plates)
  else if(f.seed===55764&&at(-2732.05,-9988.35,'7А'))nursery(b,f,2195,plates)
  else if(f.seed===17287&&at(-2822.75,-10145,'8А','Линейный проезд'))nursery(b,f,29,plates)
  else return false
  return true
}

// Вход на участок 7А со стороны проезда между садом и домом 7.
// Секции и открытые створки условны. В створе нет поперечной перекладины.
const gate={x:-2702.716,z:-10001.183,turn:1.985085}
const cell=gridKey(Math.floor(gate.x/CELL),Math.floor(gate.z/CELL))
export function nurseryGate(b:Batch,key:number,d:Decor,plates:Address[]){
  if(key!==cell)return
  b.level=null
  const a=new Elevation(b,gate.x,gate.z,gate.turn),iron=0x32615d
  const bars=(p:Elevation,w:number)=>{
    for(const angle of [0,Math.PI])
      p.at(0,0,angle).panel(0,.09,.019,w,1.53,iron,PARAPET,Math.round(w/.156),1,0,1)
    p.box(0,1.6,0,w,.065,.09,iron)
  }
  for(const s of [-1,1]){
    for(let i=0;i<=6;i++){
      const x=s*(1.63+i*2.83),w=i?.098:.24
      a.box(x,-.17,0,w,i?1.94:2.27,w,iron,0xb5bbab)
      if(i)bars(a.at(x-s*1.415,0),2.83)
    }
    const side=a.at(s*(1.63+3*2.83),0),leaf=a.at(s*1.63,-.79,Math.PI/2)
    bars(leaf,1.58)
    d.obstacles.push({x:side.x,z:side.z,w:6*2.83+.18,d:.24,heading:-side.turn},
      {x:leaf.x,z:leaf.z,w:1.75,d:.24,heading:-leaf.turn})
    a.box(s*1.63,2.09,0,.31,.095,.31,0xb8b09a)
  }
  const sign=a.at(-3.04,.13)
  sign.box(0,1.08,0,2.28,.6,.078,0x2c546e)
  sign.sign(plates,0,ground(sign.x,sign.z)+1.16,.061,2.19,.416,'ДЕТСКИЙ САД № 2195','#2c546e','#fff4d8')
  const [x,,z]=a.pt(0,0,-12.1),[u,,v]=a.pt(0,0,3.62)
  d.walks.push({a:{x,z},b:{x:u,z:v},phase:.47,style:3,kind:'walk',y:-.018})
}
