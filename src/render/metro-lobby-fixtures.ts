import type {MetroBlock} from '../world/metro.ts'
import {Elevation} from './architecture.ts'
import {LIT,PLAIN,tint,type Batch} from './batch.ts'

export type LobbySigns={put(x:number,y:number,z:number,angle:number,w:number,h:number,text:string,bg?:string,ink?:string):void}
const sides=[-1,1] as const
const rubber=0x252928,steel=0xa9b1ae,rim=0xdde0d6,shadow=0x465052

// Положительная глубина указывает навстречу пассажиру, идущему с улицы.
// У последней тумбы слева нет своего прохода. Створки убраны в корпус.
export function turnstile(b:Batch,o:MetroBlock,low:boolean){
  const {x,y,z,w,d}=o,side=z<0?-1:1,reader=x*side>-3
  const f=new Elevation(b,x,z,side>0?0:Math.PI),u=w*.47,v=d*.47
  b.box(x,y,z,w*.78,.105,d*.85,rubber,0,shadow)
  // Профиль корпуса с обоими скосами. Не оставляем за головкой пустой торец.
  const pt=(s:number,h:number,k:number)=>f.pt(s*u,y+h,k*v)
  for(const k of sides){
    const l=pt(-1,.84,k),r=pt(1,.84,k),a=pt(-1,.945,k*.78),c=pt(1,.945,k*.78)
    b.quad(pt(-1,.105,k),pt(1,.105,k),r,l,0x69716f,PLAIN,1,1,0,0,rim)
    b.quad(l,r,c,a,steel,PLAIN,1,1,0,0,rim)
    b.quad(pt(k,.105,-1),pt(k,.105,1),pt(k,.84,1),pt(k,.84,-1),0x717a79,PLAIN,1,1,0,0,steel)
    b.quad(pt(k,.84,-1),pt(k,.84,1),pt(k,.945,.78),pt(k,.945,-.78),shadow)
    const end=f.at(0,k*v,k<0?Math.PI:0)
    end.panel(0,y+.59,.004,u*1.65,.21,rubber)
    if(k===1?reader:x*side<3){
      end.panel(u*.21,y+.642,.009,u*.72,.032,0x49ff83,LIT)
      b.triangle(end.pt(-u*.58,y+.658,.01),end.pt(-u*.14,y+.725,.01),end.pt(-u*.14,y+.591,.01),0x49ff83,LIT)
    }else{
      end.panel(0,y+.66,.009,u*.91,.042,0xf34c33,LIT)
    }
    if(!low){
      const cover=f.at(k*(u+.004),0,k*Math.PI/2)
      cover.panel(0,y+.225,0,v*.64,.52,shadow)
      cover.panel(0,y+.24,.003,v*.54,.485,0x767f7c,PLAIN,1,1,0,0,steel)
      for(const p of sides)cover.panel(p*v*.78,y+.53,0,.065,.09,0x252c2e)
      end.panel(0,y+.32,.005,.038,.17,shadow)
    }
  }
  b.quad(pt(-1,.945,.78),pt(1,.945,.78),pt(1,.945,-.78),pt(-1,.945,-.78),rim)
  if(!reader)return
  const [a,,c]=f.pt(0,0,v*.38)
  b.box(a,y+.945,c,u*1.68,.041,v*.73,0x242d30,0,0x364043)
  b.disk(a,y+.99,c+side*v*.09,u*.62,0xffcb37,LIT,1,low?8:12)
  if(!low){
    b.disk(a,y+.994,c+side*v*.09,u*.38,0x303935,PLAIN,1,10)
    // Окно индикатора остатка поездок на крышке считывателя.
    b.box(a,y+.99,c-side*v*.208,u*1.14,0,.069,0x142423)
    b.box(a,y+.994,c-side*v*.208,u*.54,0,.014,0x9aca83)
  }
}

// Небольшой ценник у окошка. Две печатные двойки на листке 2009 года.
function price(f:Elevation,x:number,y:number,z:number){
  f.panel(x,y,z,.249,.29,0xfff8dc)
  f.panel(x,y+.245,z+.003,.249,.045,0xad352d)
  for(const u of [x-.05,x+.05]){
    for(const dy of [.042,.123,.204])f.panel(u,y+dy,z+.006,.081,.017,0x5c2522)
    f.panel(u-.032,y+.059,z+.006,.017,.064,0x5c2522)
    f.panel(u+.032,y+.14,z+.006,.017,.064,0x5c2522)
  }
}

// Стекло утоплено за полкой. Даже козырёк, лотки и лицевая надпись
// укладываются в существующий прямоугольник коллизии.
export function ticketOffice(b:Batch,signs:LobbySigns,o:MetroBlock,stone:number,frame:number,low:boolean){
  const {x,y,z,d}=o,w=o.w-.036,side=z<0?-1:1,turn=side>0?Math.PI:0
  const f=new Elevation(b,x,z,turn),front=d*.48,glass=front-.19
  const caseDepth=glass+front
  f.box(0,y,-.095,w,.115,caseDepth,shadow)
  f.box(0,y+.115,-.095,w,.805,caseDepth,stone)
  f.ledge(0,y+.92,-.01,w,.077,d*.96-.02,frame)
  f.box(0,y+.997,-.095,w,1.31,caseDepth,frame)
  f.ledge(0,y+2.307,0,w,.49,2*front,frame)
  f.panel(0,y+2.352,front+.004,w-.12,.4,0xffefcd,LIT)
  signs.put(x,y+2.36,z-side*(front+.012),turn,w-.16,.383,'КАССА','#f3e5c4','#9d2c28')
  const pane=w*.5-.098
  for(const k of sides){
    // С торца видны световой короб и боковое остекление. Обе вывески
    // повторяют лицевую ячейку атласа, в том числе при низкой детализации.
    const end=f.at(k*w/2,0,k*Math.PI/2)
    const [ex,ey,ez]=end.pt(0,y+2.42,.012)
    signs.put(ex,ey,ez,end.turn,d*.819,.226,'КАССА','#f3e5c4','#9d2c28')
    end.panel(k*.084,y+1.075,.005,d*.69,1.136,0x283a41,PLAIN,1,1,0,0,0x8caaad)
    end.panel(k*.084,y+2.112,.009,d*.69,.059,0xfff3cf,LIT)
    if(!low){
      end.panel(k*.084,y+1.075,.009,.054,1.036,steel)
      end.panel(k*.084,y+.195,.005,d*.61,.565,tint(stone,.71))
      for(let j=0;j<5;j++)end.panel(k*.084,y+.251+j*.101,.009,d*.56,.037,shadow)
    }
    const u=k*w*.25
    f.panel(u,y+1,glass+.005,pane,1.254,0x26373a,PLAIN,1,1,0,0,0x95afb2)
    f.panel(u,y+1.01,glass+.012,pane*.42,.105,rubber)
    f.box(u,y+.997,glass+.085,pane*.43,.018,.163,steel,shadow)
    f.panel(u,y+2.12,glass+.012,pane,.075,0xfff6d5,LIT)
    f.panel(u,y+.16,glass+.006,pane,.71,tint(stone,.68),PLAIN,1,1,0,0,stone)
    // Обод и тёмная сетка переговорного отверстия.
    f.disk(u,y+1.49,glass+.017,.136,rim,.136,low?8:12)
    f.disk(u,y+1.49,glass+.022,.112,0x273333,.112,low?8:12)
    if(low)continue
    for(const dy of [-.045,0,.045])f.panel(u,y+1.481+dy,glass+.027,.164,.016,steel)
    f.panel(u,y+2.018,glass+.013,.208,.058,k<0?0x83df90:0xb53f33,LIT)
    f.panel(u,y+1.025,glass+.018,.2,.04,steel)
    f.panel(u-k*pane*.34,y+1.185,glass+.013,.19,.265,0xe9e5d6)
    for(let i=0;i<4;i++)f.panel(u-k*pane*.34,y+1.216+i*.059,glass+.018,.141,.015,i===3?0xab4236:shadow)
    // Два отражения потолочных трубок только в верхней части стекла.
    for(const a of [-.31,-.23]){
      const p=(dx:number,dy:number)=>f.pt(u+pane*(a+dx),y+dy,glass+.011)
      b.quad(p(0,1.76),p(.04,1.76),p(.21,2.1),p(.17,2.1),0xb2c6c1)
    }
  }
  if(!low)price(f,-w*.11,y+1.685,glass+.025)
}

// Штатная двусторонняя навигация над фактической линией АКП.
// Нижняя кромка таблички — y в Signs.put, как в Elevation.panel.
export function gateBoard(b:Batch,signs:LobbySigns,gate:MetroBlock,ceiling:number){
  const {y,z}=gate,side=z<0?-1:1,face=side>0?0:Math.PI
  const f=new Elevation(b,0,z,face)
  f.ledge(0,y+2.36,0,6.17,.54,.126,0x293740)
  for(const k of sides){
    f.box(k*2.1,y+2.9,0,.037,ceiling-y-2.9,.037,steel)
    const mark=f.at(k*2.71,0)
    mark.panel(0,y+2.41,.067,.594,.435,0xfff8de,LIT)
    const path=[[-.216,0],[-.123,.308],[0,.083],[.123,.308],[.216,0]]
    for(let i=1;i<path.length;i++){
      const [x,h]=path[i-1],[u,v]=path[i]
      const p=(a:number,t:number)=>mark.pt(a,y+2.47+t,.073)
      b.quad(p(x-.033,h),p(x+.033,h),p(u+.033,v),p(u-.033,v),0xe23128,LIT)
    }
  }
  signs.put(0,y+2.41,z+side*.07,face,4.67,.43,'К ПОЕЗДАМ  ↓')
  signs.put(0,y+2.41,z-side*.07,side>0?Math.PI:0,4.67,.43,'ВЫХОД В ГОРОД  ↑')
}

// Схема за стеклом и настенный терминал проверки билета. Условные
// цветные линии и кольцо нарисованы здесь, без сторонних изображений.
export function information(f:Elevation,y:number,low:boolean){
  f.panel(0,y+.87,.012,1.04,1.26,shadow)
  f.panel(0,y+.912,.017,.962,1.17,0xf6edd7)
  f.panel(0,y+1.97,.021,.962,.112,0x235072)
  const line=(x:number,h:number,u:number,v:number,color:number,z:number)=>{
    const a=Math.atan2(v-h,u-x),dx=.014*Math.sin(a),dy=.014*Math.cos(a)
    f.b.quad(f.pt(x-dx,y+h+dy,z),f.pt(x+dx,y+h-dy,z),f.pt(u+dx,y+v-dy,z),f.pt(u-dx,y+v+dy,z),color)
  }
  line(-.37,1.84,.342,1.15,0xac3628,.024)
  line(-.347,1.32,.391,1.74,0x18639e,.027)
  line(-.15,1.88,.141,1.065,0x36885b,.03)
  line(-.295,1.047,.139,1.874,0xe68c23,.033)
  f.arc(0,y+1.463,.037,.21,.03,0x815236,.21,0,Math.PI*2,low?8:14)
  if(low)return
  f.panel(-.155,y+1.992,.025,.5,.036,0xecefe3)
  for(const k of sides){
    f.panel(.098*k,y+1.43+.199*k,.041,.066,.066,0x795133)
    f.panel(.098*k,y+1.444+.199*k,.045,.038,.038,0xfffcf0)
  }
  const reader=f.at(.844,0)
  reader.ledge(0,y+1.025,.049,.368,.643,.088,0x515e60)
  reader.panel(0,y+1.046,.097,.325,.598,0x234367)
  reader.panel(0,y+1.445,.1,.25,.13,0x9cad85,LIT)
  reader.disk(0,y+1.247,.101,.112,0xf5c73c,.112,12)
  reader.disk(0,y+1.247,.105,.069,0x233541,.069,10)
}

// Бумажные афиши в тонкой подсвеченной раме. Собственные рисунки
// кнопочного телефона и компакт-диска без брендов и новых строк атласа.
export function poster(f:Elevation,y:number,phone:boolean){
  f.panel(0,y+.61,.014,1.174,1.722,shadow)
  f.panel(0,y+.653,.02,1.086,1.636,phone?0x194677:0x9e3b2e,LIT,1,1,0,0,phone?0x71bfcc:0xf2bc59)
  f.panel(0,y+.714,.025,.88,.056,0xffefd7,LIT)
  f.panel(-.173,y+.815,.025,.529,.022,0xffefd7,LIT)
  if(phone){
    f.panel(0,y+.984,.024,.493,1.161,0x293342)
    f.panel(0,y+1.013,.028,.414,1.103,0xd4d8da)
    f.panel(0,y+1.596,.034,.347,.421,0x194576,LIT,1,1,0,0,0x5dcad5)
    f.panel(0,y+2.056,.034,.16,.026,rubber)
    f.panel(0,y+1.455,.034,.17,.112,shadow)
    for(let i=0;i<4;i++)f.panel(0,y+1.057+i*.096,.034,.327,.066,shadow)
    for(const k of sides)f.panel(k*.058,y+1.047,.039,.023,.383,0xd4d8da)
  }else{
    f.panel(0,y+1.063,.024,.858,.858,0x322c34)
    f.disk(0,y+1.492,.028,.381,0xb7c9ca,.381,12)
    f.disk(0,y+1.492,.033,.125,0x493027,.125,8)
    f.panel(-.084,y+2.02,.024,.705,.103,0xffefcc,LIT)
  }
}
