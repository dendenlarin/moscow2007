import {gridKey} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {ASPHALT,Batch,GRAIN,SLABS} from './batch.ts'
import {boarding} from './petro-station.ts'
import {courtDetails} from './petro-courts.ts'
import {filling,fuelStop} from './petro-fuel.ts'
import {terminusBus} from './ikarus.ts'
import type {Address} from './plates.ts'
import type {Decor,Prop} from './streets.ts'

export const bus672={x:-2808.76,z:-9687.96,turn:.8398}
const cell=(x:number,z:number)=>gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
const stand=cell(bus672.x,bus672.z)
const court=cell(-2780,-9644)
const grocery=cell(-2907.25,-9461.05)
const dorms=cell(-3069.8,-9529.8)
const alley=cell(-3070.35,-9644.55)
const fuel=cell(filling.x,filling.z)
type Detail={decor:Decor;plates:Address[]}

function place(d:Decor,a:Elevation,kind:Prop['kind'],x:number,z:number,turn=0,stopName?:string){
  const [u,,v]=a.pt(x,0,z)
  d.props.push({x:u,z:v,kind,heading:-a.turn-turn,y:.044,stopName})
}
function walk(d:Decor,a:Elevation,start:number,end:number,z:number,style:number){
  const left=a.at(start,z),right=a.at(end,z)
  d.walks.push({a:{x:left.x,z:left.z},b:{x:right.x,z:right.z},style,phase:(.417*style+.506)%1})
}
function apron(a:Elevation,x:number,z:number,w:number,d:number,y:number,color:number,tile=GRAIN){
  a.b.quad(a.pt(x-w/2,y,z+d/2),a.pt(x+w/2,y,z+d/2),a.pt(x+w/2,y,z-d/2),a.pt(x-w/2,y,z-d/2),
    color,tile,w/7,d/7)
}

export function terminus(b:Batch,key:number,detail?:Detail){
  if(key===fuel)fuelStop(b,detail?.decor,detail?.plates)
  if(detail)courtDetails(b,key,detail.decor,detail.plates)
  if(detail&&key===alley){
    detail.decor.walks.push({a:{x:-3058.61,z:-9612.27},b:{x:-3072.31,z:-9649.93},
      style:2,phase:.54,kind:'walk',y:-.013})
  }
  if(detail&&key===dorms){
    // У 47 с3 оставляем дорожку шириной 1,88 м перед скамьями.
    const a=new Elevation(b,-3069.8,-9529.8,-2.813994)
    b.level=null
    for(const x of [-18,3.5]){
      apron(a,x-.52,4.61,3.62,1.66,-.036,0xcac1ac,SLABS)
      const p=a.at(x,4.52)
      detail.decor.props.push({x:p.x,z:p.z,y:-.036,heading:-a.turn,kind:'bench'})
    }
    const p=a.at(2,4.52)
    detail.decor.props.push({x:p.x,z:p.z,y:-.036,heading:-a.turn,kind:'bin'})
    detail.decor.walks.push({a:{x:-3043.07,z:-9545.45},b:{x:-3079.29,z:-9533.14},
      style:4,phase:.39,kind:'walk',y:-.013})
  }
  if(detail&&key===grocery){
    // Вдоль витрин Дмитровского, 24А, по дорожке 56707.
    detail.decor.walks.push({a:{x:-2894.4,z:-9498.1},b:{x:-2937.87,z:-9432.11},
      style:5,phase:.31,kind:'walk',y:-.026})
  }
  if(key===garden)komsomolGarden(b,detail)
  trading(b,key,detail?.decor)
  boarding(b,key,detail?.decor,detail?.plates)
  if(key===stand){
    const {x,z,turn}=bus672
    b.level=null
    const a=new Elevation(b,x,z,turn)
    // На площадке три параллельных дороги. Машина стоит в кармане
    // между двумя осями 2009 года. Свободная полоса остаётся справа.
    apron(a,0,-.18,26.8,3.54,.041,0xe7e5df,ASPHALT)
    apron(a,0,1.66,26.8,.22,.07,0xd7d1bb)
    terminusBus(b,x,z,turn,detail?.plates)
    if(detail){
      const d=detail.decor
      d.obstacles.push({x,z,w:17.9,d:2.5,heading:-turn})
      place(d,a,'busSign',10.34,2.1,Math.PI*.5)
      const board=a.at(10.3,2.14)
      board.sign(detail.plates,0,ground(board.x,board.z)+3.18,.05,1.64,.45,'672','#224a81','#fffad5')
      walk(d,a,-8,8,2.29,1)
      walk(d,a,-7.2,6,2.86,3)
      walk(d,a,9.85,13.4,1.18,6)
      const next=a.at(-8.5,11.02)
      place(d,next,'stop',0,0,Math.PI,'Метро «Петровско-Разумовская»')
      place(d,next,'busSign',3.47,-1.23,Math.PI/2)
      place(d,next,'bin',-3.1,-.28)
      place(d,next,'lamp',-13.4,.51)
      place(d,next,'lamp',16.65,.59)
      place(d,next,'bench',9.5,.57,Math.PI)
      place(d,next,'phone',-6.57,.14,Math.PI)
      walk(d,next,-11,11,-1.67,4)
      walk(d,next,-12.1,7.6,1.64,5)
    }
  }
  if(key!==court||!detail)return
  const d=detail.decor,a=new Elevation(b,-2774.9,-9648,2.815)
  b.level=null
  for(const s of [-1,1]){
    place(d,a,'bin',19.12*s,2.06)
    place(d,a,'lamp',19.1*s,6.45)
    place(d,a,'bench',16.7*s,6.34)
  }
  place(d,a,'kiosk',-25.73,2.68,.54)
  place(d,a,'flowers',-29.51,5.25,.54)
  place(d,a,'phone',-21.96,1.53)
  for(let i=0;i<5;i++){
    const u=i*.52+2.94
    walk(d,a,-17.5+i*1.98,21-i*1.41,u,(i+2)%8)
  }
  const along=new Elevation(b,-2801.8,-9636.3,-1.897)
  place(d,along,'lamp',-17.26,6.59)
  // Перед крайними дверями оставляем сквозной проход к торговым рядам.
  place(d,along,'kiosk',-4.4,3.75)
  place(d,along,'flowers',4.4,3.73)
  place(d,along,'bin',-8,3.12)
  place(d,along,'phone',-16.96,2.68)
  walk(d,along,-17,16,6.32,7)
  walk(d,along,-6.8,9.54,5.82,4)
  // Кирпичные клумбы с полосой низкого кустарника, за линией посадки.
  for(const [x,z,r] of [[-2738.18,-9645.2,-.33],[-2769.22,-9593.6,-.33],[-2801.83,-9604.6,-.33]]){
    const f=new Elevation(b,x,z,r)
    apron(f,0,0,14,4.7,.048,0xc0ad9c,SLABS)
    f.box(0,.075,0,12.2,.35,3.32,0x956956)
    f.box(0,.42,0,12.53,.1,3.54,0xbdab93,0x695a40)
    for(const s of [-1,0,1]){
      const t=f.at(s*4.5,0)
      d.plants.push({x:t.x,z:t.z,r:2.58,seed:Math.round(t.x*32),type:3,bed:.47})
    }
    d.obstacles.push({x,z,w:12.45,d:3.4,heading:-r})
  }
}

// Отдельные лотки перед капитальными рядами. Две линии прилавков
// оставляют пешеходный проход шириной не менее двух с половиной метров.
const stands=[
  {x:-2926.1,z:-9696,h:2.298,groups:[[-96,4],[-67,3],[-32,3],[16,3],[51,4],[84,3]]},
  {x:-2766.8,z:-9538.6,h:2.285,groups:[[-31,4],[1,3],[28,4]]},
  {x:-2824.6,z:-9599.7,h:2.299,groups:[[-12,2],[5,2]]}
]
const fabrics=[0x23568b,0xbb3b2c,0x297967,0x395389,0x9b3631]
const outfits=[0x3e5284,0xe7dcb6,0xb9473e,0x39787a,0x694567,0x9f8b54,0x5c6678,0x42413d]
function tray(a:Elevation,i:number,d?:Decor){
  const b=a.b,color=fabrics[i%fabrics.length]
  b.level=ground(a.x,a.z)
  const spot=(x:number,y:number,z:number)=>a.pt(x,y,z)
  a.box(0,.27,.54,3.54,.66,.68,0x6a665b,0xc0ad8e)
  a.panel(0,.18,.89,3.58,.63,color)
  for(const s of [-1,1]){
    const corner=1.38*s
    b.quad(spot(-1.92*s,2.32,corner),spot(1.92*s,2.32,corner),spot(1.92*s,2.91,0),spot(-1.92*s,2.91,0),color)
    a.box(0,2.17,corner,3.84,.155,.066,color)
    if(s===1)a.panel(0,.28,-1.07,3.65,1.93,color)
    if(!d)continue
    b.quad(spot(-1.92*s,2.91,0),spot(1.92*s,2.91,0),spot(1.92*s,2.32,corner),spot(-1.92*s,2.32,corner),color)
    b.triangle(spot(1.91*s,2.32,1.38*s),spot(1.91*s,2.32,-1.38*s),spot(1.91*s,2.91,0),color)
    for(const z of [-1.05,1.06])a.box(s*1.78,-.2,z,.06,2.54,.06,0x9badaf)
    for(let j=0;j<4;j++)a.box(j*.93-1.42,2.17,corner,.38,.16,.083,0xf6e6c6)
    if(s===1)b.quad(spot(1.8,.29,-1.074),spot(-1.8,.29,-1.074),spot(-1.8,2.18,-1.074),spot(1.8,2.18,-1.074),color)
  }
  if(d){
    if(i%3===0){
      a.display(0,.79,-1.05,3.42,1.32,i%16)
      for(let j=0;j<6;j++){
        const x=(j-2.5)*.546
        a.box(x,.93,.58,.52,.155,.57,0xa48d59)
        a.box(x,1.078,.58,.43,.128,.39,[0xbb3324,0xce8829,0x91a13c,0xbf5035][(i+j)%4])
      }
    }else{
      a.panel(0,2.07,-.82,3.48,.052,0xb0a992)
      for(let j=0;j<6;j++){
        const x=(j-2.5)*.538,c=outfits[(j+i*5)%8]
        a.panel(x,1.35,-.73,.377,.65,c)
        a.panel(x,1.73,-.731,.525,.242,c)
        a.panel(x,1.96,-.727,.238,.052,0xc1aa90)
        a.panel(x+.08,1.45,-.718,.122,.106,0xf3db81)
        a.box(x,.93,.58,.46,.085+.067*((i+j)%3),.4,outfits[(i+j*3)%8])
      }
    }
    d.obstacles.push({x:a.x,z:a.z,heading:-a.turn,w:3.58,d:2.18})
  }
  b.level=null
}
function trading(b:Batch,key:number,d?:Decor){
  for(const row of stands){
    if(cell(row.x,row.z)!==key)continue
    const a=new Elevation(b,row.x,row.z,row.h)
    let id=0
    for(const [x,count] of row.groups){
      for(let j=0;j<count;j++)tray(a.at(x+j*4.08,5.46),++id,d)
      if(!d)continue
      walk(d,a,x-4,x+count*4.08+1,2.55,id%8)
      walk(d,a,x+count*4.08,x-4,3.3,(id+1)%8)
      place(d,a,'bin',x-3.61,4.59)
    }
  }
}

// Сквер между кинотеатром и остановками. Точка бюста из карты,
// силуэт и оформление постамента приблизительные.
const garden=cell(-3178,-10160.8)
function komsomolGarden(b:Batch,detail?:Detail){
  const a=new Elevation(b,-3178,-10160.8,1.779)
  b.level=ground(a.x,a.z)
  const granite=0x5c4439
  a.box(0,-.37,0,3.8,.59,2.94,granite,0xb4a897)
  a.box(0,.22,0,2.58,.22,2.21,0x897569)
  a.box(0,.44,0,1.5,2.16,1.33,granite)
  a.box(0,2.57,0,1.57,.14,1.42,0x735447)
  const shape=[[2.71,.57,.46,0],[3.14,.91,.45,0],[3.32,.82,.39,0],[3.55,.29,.28,0],
    [3.71,.25,.25,.02],[3.81,.26,.33,.15],[4.12,.33,.36,.15],[4.44,.32,.36,.109],
    [4.57,.19,.276,.08],[4.62,.037,.044,.09]]
  const n=detail?13:7
  const point=(k:number,j:number)=>{
    const [y,w,l,off]=shape[k],angle=j*Math.PI*2/n
    return a.pt(Math.sin(angle)*w,y,off+Math.cos(angle)*l)
  }
  for(let k=1;k<shape.length;k++)for(let j=0;j<n;j++)
    b.quad(point(k-1,j),point(k-1,j+1),point(k,j+1),point(k,j),k===9?0x383931:0x555445)
  if(detail){
    for(const s of [-1,1]){
      a.beam(0,3.05,.48,s*.37,3.47,.27,.12,0x413d30)
      a.beam(s*.016,4.27,.494,s*.24,4.29,.389,.036,0x34362f)
    }
    a.beam(0,4.23,.491,0,4.068,.567,.086,0x636257)
    a.sign(detail.plates,0,1.85,.68,1.32,.179,'КОМСОМОЛЕЦ','#5c4439','#ddba86')
    const d=detail.decor
    d.obstacles.push({x:a.x,z:a.z,w:3.58,d:2.73,heading:-a.turn})
    for(const s of [-1,1]){
      place(d,a,'bench',s*6.43,2.7,.48*s)
      place(d,a,'bin',s*8.15,3.03)
      place(d,a,'lamp',s*9.52,3.3)
    }
    walk(d,a,-14,17,5.08,4)
    walk(d,a,-8,12,4.02,6)
    const door=new Elevation(b,-3178.4,-10110.8,1.789)
    for(const s of [-1,1]){
      place(d,door,'lamp',s*11.16,5.72)
      place(d,door,'bench',s*9.54,4.54)
      place(d,door,'bin',s*8.12,4.52)
    }
    walk(d,door,-15,14,7.88,2)
  }
  b.level=null
}
