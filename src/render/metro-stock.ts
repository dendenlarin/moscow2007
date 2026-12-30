import * as T from 'three'
import {metroCars,metroDoors,type Metro,type MetroRide,type MetroStation,type MetroTrain} from '../world/metro.ts'
import {Batch,LIT,PLAIN,type P3} from './batch.ts'
import {Elevation} from './architecture.ts'
import {metroGeometry} from './metro.ts'
import {metroDoorPair} from './metro-tretyakov.ts'
import {StockPaint,print,leafStep,numberStep,signStep,type Print} from './metro-stock-paint.ts'

const sides=[-1,1] as const
const blue=0x286779,navy=0x184658,rail=0xb4bbb6,rubber=0x172327,iron=0x384343
const ivory=0xe6dec6,ochre=0xc6b784,leather=0x754c35,light=0xfffce4
// Ось X направлена к обычной островной платформе, Z по ходу движения.
// Створки перемещаются в пазу между двумя стенками, во всю ширину проёма.
const skin=1.356,lining=1.294,half=.68,roof=2.04,length=9.12
const sill=.967,lintel=1.916

function picture(b:Batch,a:P3,d:P3,e:P3,f:P3,c:number,[x,y,w,h]:Print){
  b.quad(a,d,e,f,c,LIT,x<0?-w:w,-h,x,y+h)
}
function side(b:Batch,x:number,a:number,d:number,y:number,h:number,c:number,top=c){
  b.quad([x,y,a],[x,y,d],[x,h,d],[x,h,a],c,PLAIN,1,1,0,0,top)
}
function ledge(b:Batch,x:number,u:number,y:number,a:number,d:number,c:number){
  b.quad([x,y,a],[x,y,d],[u,y,d],[u,y,a],c)
}

// Четыре полосы вокруг настоящего проёма. Рисунок продолжается на всех
// четырёх, а стекло не требует прозрачного материала и сортировки.
function windowPanel(b:Batch,x:number,a:number,d:number,c:number,art:Print,opening?:[number,number]){
  const [u,v,w,h]=art,door=art===print.door,r=door?.18:.25
  const bottom=door?.99:sill,top=door?1.89:lintel
  const [left,right]=opening??[a+(d-a)*r,d-(d-a)*r]
  const strip=(l:number,m:number,p:number,q:number,y:number,t:number)=>{
    picture(b,[x,y,l],[x,y,m],[x,t,m],[x,t,l],c,
      [u+Math.sign(u)*w*p,v+h*(1-t/roof),w*(q-p),h*(t-y)/roof])
  }
  strip(a,left,0,r,0,roof);strip(right,d,1-r,1,0,roof)
  strip(left,right,r,1-r,0,bottom);strip(left,right,r,1-r,top,roof)
  if(art===print.wall)return
  const radius=door?.047:.079
  for(const s of sides)for(const e of sides){
    const y=e<0?bottom:top,k=s<0?left:right
    b.triangle([x,y,k],[x,y,k-s*Math.sign(d-a)*radius],[x,y-e*radius,k],rubber)
  }
}

function doors(dir:number){
  const b=new Batch()
  for(const z of metroDoors)windowPanel(b,1.33,z,z+dir*.69,blue,print.door)
  return b
}

function bench(b:Batch,s:number,a:number,d:number){
  // Верх подушки совпадает с poseSeated. Спинка наклонена к окну.
  const x=s*.775,u=s*1.173,v=s*1.25
  side(b,s*.835,a,d,.03,.405,0x44392c,0x968060)
  side(b,x,a,d,.39,.48,0x452a21,leather)
  picture(b,[x,.48,a],[x,.48,d],[u,.48,d],[u,.48,a],leather,print.bench)
  picture(b,[u,.48,a],[u,.48,d],[v,.927,d],[v,.927,a],leather,print.bench)
  for(const z of [a,d]){
    b.quad([x,.388,z],[s*lining,.388,z],[s*lining,1.02,z],[x,.585,z],0xc6bb9c)
    b.quad([s*.835,.03,z],[s*lining,.03,z],[s*lining,.388,z],[s*.835,.388,z],0x807157)
  }
}

function bay(b:Batch,s:number,a:number,d:number){
  const x=s*skin,u=s*lining,l=a+(d-a)/4,r=d-(d-a)/4
  windowPanel(b,x,s>0?d:a,s>0?a:d,blue,print.side)
  windowPanel(b,u,s>0?a:d,s>0?d:a,ivory,print.wall)
  side(b,s*1.327,l,r,1.612,1.66,iron,rail)
  ledge(b,x,u,sill,l,r,rail)
  for(const z of [a,d])
    b.quad([x,0,z],[u,0,z],[u,roof,z],[x,roof,z],rubber)
  bench(b,s,a+.135,d-.135)
}

function lamp(b:Batch,z:number){
  picture(b,[-.212,2.235,z-.36],[-.212,2.235,z+.36],[.212,2.235,z+.36],[.212,2.235,z-.36],
    light,print.lamp)
}

function carriage(){
  const b=new Batch()
  b.box(0,-.224,0,2.7,.237,length*2,navy,0,iron)
  b.box(0,-.731,0,2.165,.5,8.85,0x273033)
  for(let i=0;i<8;i++){
    const a=length*(i/4-1),d=length*((i+1)/4-1)
    picture(b,[-1.32,.021,a],[-1.32,.021,d],[1.32,.021,d],[1.32,.021,a],0x756e61,print.floor)
  }
  ledge(b,-.92,.92,2.52,-length,length,0x6a949d)
  ledge(b,-.78,.78,2.31,-length,length,ivory)
  ledge(b,-.225,.225,2.266,-7.38,7.38,0xc0bcab)
  for(let i=-8;i<=8;i++)lamp(b,i*.855)
  for(const s of sides){
    b.box(0,-1.08,s*6.3,1.56,.86,2.79,0x262b2c)
    for(const i of [1,2,3])bay(b,s,metroDoors[i-1]+half,metroDoors[i]-half)
    const span=(x:number,y:number,u:number,h:number,c:number,top=c)=>
      b.quad([s*x,y,-length],[s*x,y,length],[s*u,h,length],[s*u,h,-length],c,PLAIN,1,1,0,0,top)
    span(skin,-.224,skin,0,navy,blue)
    span(skin,roof,skin,2.185,0x19475b,blue)
    span(skin,2.185,1.308,2.34,blue,0x428298)
    span(1.308,2.34,1.167,2.462,0x428298,0x568b98)
    span(1.167,2.462,.92,2.52,0x568b98,0x6a949d)
    span(lining,roof,1.13,2.238,0xcfc6ad,ivory)
    span(1.13,2.238,.78,2.31,ivory,0xf5eddc)
    span(.78,2.31,.78,2.24,0x474e48)
    span(.78,2.24,1.124,2.21,ivory)
    side(b,s*.73,-7.41,7.41,1.901,1.932,0x5d6866,0xf3f2e7)
    ledge(b,s*.715,s*.745,1.914,-7.41,7.41,rail)
    for(const z of metroDoors){
      ledge(b,s*1.186,s*1.354,.029,z-half,z+half,rail)
      ledge(b,s*lining,s*skin,roof,z-half,z+half,iron)
    }
    const sign=new Elevation(b,s*1.36,0,s*Math.PI/2)
    picture(b,sign.pt(.71,.55,0),sign.pt(1.17,.55,0),sign.pt(1.17,.69,0),sign.pt(.71,.69,0),
      rail,print.number)
  }
  return b
}

// Верх торца замыкает профиль крыши. В промежуточных вагонах за последними
// раздвижными дверями остаются короткие диваны и узкие боковые окна.
function crown(e:Elevation){
  const span=(x:number,y:number,u:number,h:number,c:number)=>
    e.b.quad(e.pt(-x,y,0),e.pt(x,y,0),e.pt(u,h,0),e.pt(-u,h,0),c)
  e.panel(0,roof,0,2.712,.145,blue)
  span(skin,2.185,1.308,2.34,blue)
  span(1.308,2.34,1.167,2.462,0x427987)
  span(1.167,2.462,.92,2.52,0x66909c)
}

function passengerEnd(b:Batch,end:number){
  const e=new Elevation(b,0,end*length,end>0?0:Math.PI),start=metroDoors[3]+half
  crown(e)
  e.panel(0,0,0,2.71,2.04,blue)
  e.panel(0,.026,-.036,2.59,2.26,ivory)
  e.panel(0,.026,-.042,.903,2.025,iron)
  e.panel(0,.037,-.055,.851,1.979,ochre)
  e.panel(.328,.7,-.064,.04,.176,rail)
  for(const j of [-1,0,1]){
    e.panel(.874*j,.951,-.067,.702,.914,rubber)
    e.panel(.874*j,.986,-.069,.632,.844,0x354244,PLAIN,1,1,0,0,0x18272e)
  }
  lamp(b,end*8.15)
  for(const s of sides){
    const x=s*skin,u=s*lining,l=end*8.035,r=end*8.923
    const a=end*start,d=end*length
    windowPanel(b,x,a,d,blue,print.side,[l,r])
    windowPanel(b,u,a,d,ivory,print.wall,[l,r])
    side(b,s*1.325,l,r,1.61,1.66,iron,rail)
    bench(b,s,7.99*end,8.98*end)
    side(b,.757*s,7.91*end,7.946*end,.423,1.922,rail)
  }
}

// Машинист сидит справа по ходу движения (−X). На другом борту его вход.
function cabSides(b:Batch){
  const a=metroDoors[3]+half
  for(const s of sides){
    const x=s*skin,u=s*lining
    windowPanel(b,x,a,length,blue,print.side,[8.287,8.957])
    side(b,u,a,length,.024,sill,0x60716e)
    side(b,u,a,8.287,sill,lintel,0x61716e)
    side(b,u,8.957,length,sill,lintel,iron)
    side(b,u,a,length,lintel,roof,iron)
    if(s>0){
      side(b,x+.009,8.153,9.063,.008,.837,navy,blue)
      for(const z of [8.153,9.063])side(b,x+.015,z-.014,z+.014,0,2.012,rubber)
      side(b,x+.02,8.202,8.229,.593,.833,rail)
    }else side(b,x-.009,8.27,8.973,1.42,1.462,iron,rail)
    // Жёлтая спинка сложенного зеркала в габарите платформы.
    b.box(s*1.386,1.193,8.98,.051,.284,.162,0xc08629,0,0xe8bc55)
    side(b,s*1.413,8.924,9.045,1.213,1.455,0x425255,rail)
  }
  const back=new Elevation(b,0,7.49,0)
  back.panel(0,.026,0,2.605,2.247,ivory)
  back.panel(0,.026,.008,2.605,2.247,0x354748,PLAIN,1,1,0,0,0x18272a)
  back.panel(0,.026,.024,.895,2.017,0x19272a)
  back.panel(0,.064,.03,.815,1.936,0x394642)
  back.panel(0,.026,-.02,.86,2.015,iron)
  back.panel(0,.035,-.026,.807,1.961,0xd3c8aa)
  back.panel(.312,.825,-.035,.051,.167,rail)
  picture(b,back.pt(.182,1.46,-.036),back.pt(-.182,1.46,-.036),back.pt(-.182,1.58,-.036),
    back.pt(.182,1.58,-.036),0x9b3425,print.notice)
  for(const s of sides){
    back.panel(.893*s,1.117,.02,.568,.797,0x263336)
    for(let i=0;i<5;i++)back.panel(.893*s,1.215+i*.123,.028,.518,.026,0x4c5550)
    back.panel(.893*s,.786,-.011,.623,.978,0x9d998d)
    back.panel(.893*s,.808,-.02,.59,.933,0xe8dfc7)
    back.panel(.893*s,1.214,-.031,.355,.362,0xf4f1d9)
    back.panel(.893*s,1.5,-.036,.355,.078,s>0?0xa73e2c:0x326081)
  }
}

function desk(b:Batch){
  b.box(-.39,.03,8.934,1.518,.795,.37,0x384848)
  b.box(-.39,.778,8.885,1.545,.108,.465,0x263c48,0,0x435964)
  picture(b,[.225,.886,8.775],[-1.005,.886,8.775],[-1.005,1.126,9.047],[.225,1.126,9.047],
    0x526962,print.desk)
  const front=new Elevation(b,0,9.056,0)
  front.panel(-.39,.796,0,1.245,.34,0x253234)
  front.box(-.39,1.115,0,1.262,.027,.039,0x52605f,0x939d93)
  for(const x of [-1.005,.225]){
    b.triangle([x,.886,8.775],[x,.886,9.056],[x,1.126,9.056],0x243b45)
    b.beam([x,.886,8.773],[x,1.13,9.05],.019,rail)
  }
  b.box(.723,.04,8.93,.488,.789,.372,0x4e5e56,0,0x717e72)
  b.beam([-.917,.891,8.728],[-.917,1.021,8.73],.042,0x653924)
  b.box(-.842,1.021,8.73,.207,.04,.05,0x683824,0,0x945638)
  b.box(-.39,.039,7.949,.494,.422,.426,iron)
  b.box(-.39,.469,7.771,.504,.807,.125,0x43332a)
}

function headlight(e:Elevation,x:number,on:boolean){
  const b=e.b,i=b.size
  for(let n=0;n<12;n++){
    const a=n*Math.PI/6,u=Math.cos(a),v=Math.sin(a)
    b.put(e.pt(x+.126*u,.467+.126*v,.023),on?0xfffde5:0x37484e,0,0,1,LIT,
      990+29*u,(on?383:445)-29*v)
    if(n>=2)b.index.push(i,i+n-1,i+n)
  }
}

function cab(b:Batch,front:boolean){
  crown(new Elevation(b,0,length,0))
  cabSides(b)
  desk(b)
  const e=new Elevation(b,0,9.183,0)
  // Три стекла с широким средним, тёмная маска, нижний ряд 1–4–1.
  e.panel(0,-.224,0,2.466,.409,blue)
  e.panel(0,.185,0,2.466,.582,0x162126)
  e.panel(0,1.947,0,2.466,.319,0x152127)
  ledge(b,-1.233,1.233,2.266,length,9.183,blue)
  e.panel(0,.767,0,1.269,.166,iron)
  e.panel(0,.772,.014,1.219,.147,ivory)
  picture(b,e.pt(-.59,.78,.018),e.pt(.59,.78,.018),e.pt(.59,.91,.018),e.pt(-.59,.91,.018),
    ivory,print.sign)
  e.panel(.913,.77,0,.564,.148,rubber)
  picture(b,e.pt(.873,.777,.013),e.pt(1.047,.777,.013),e.pt(1.047,.91,.013),e.pt(.873,.91,.013),
    ivory,print.route)
  for(const s of sides){
    b.quad(e.pt(s*1.232,-.224,0),e.pt(s*skin,-.224,-.063),e.pt(s*skin,2.185,-.063),e.pt(s*1.232,2.263,0),blue)
    b.triangle(e.pt(s*1.233,.185,.002),e.pt(s*1.098,.185,.002),e.pt(s*1.233,.32,.002),blue)
    b.triangle(e.pt(s*1.233,2.266,.002),e.pt(s*1.105,2.266,.002),e.pt(s*1.233,2.129,.002),blue)
    e.panel(s*.632,.756,.004,.087,1.204,rubber)
    e.panel(s*1.207,.756,.004,.057,1.204,rubber)
    e.panel(s*.632,.756,.009,.019,1.204,0x556263)
    // Закруглённые углы рам и щётки стеклоочистителей.
    for(const x of [.589,.675,1.18]){
      const u=x===.675?x+.057:x-.057
      b.triangle(e.pt(s*x,1.947,0),e.pt(s*u,1.947,0),e.pt(s*x,1.878,0),rubber)
    }
    const a=s*.272,d=s*.548
    b.quad(e.pt(a,.927,.022),e.pt(a+.013,.927,.022),e.pt(d+.013,1.323,.022),e.pt(d,1.323,.022),rubber)
    e.panel(d,1.08,.024,.022,.527,0x22282a)
    e.panel(s*.966,2.005,.008,.446,.205,0x293438)
    e.disk(s*.983,2.103,.015,.083,iron,.083,8)
    e.disk(s*.983,2.103,.02,.061,front?0x772c27:0xff3820,.061,8)
    e.panel(s*.961,.29,.007,.409,.344,0x0d1418)
    e.panel(s*.964,-.41,-.019,.518,.263,navy)
  }
  // Небольшая металлическая монограмма по оси козырька.
  for(const s of sides){
    b.triangle(e.pt(0,2.11,.013),e.pt(.089*s,2.182,.013),e.pt(.089*s,2.057,.013),rail)
    b.triangle(e.pt(.084*s,2.158,.013),e.pt(.22*s,2.177,.013),e.pt(.084*s,2.058,.013),rail)
  }
  e.panel(0,.289,.007,1.239,.344,0x0d1418)
  for(const x of [-.967,-.397,-.132,.132,.397,.967])headlight(e,x,front)
  // Накладки буферного бруса и утопленная автосцепка.
  for(let i=-2;i<=2;i++)e.panel(i*.474,-.136,.032,.458,.244,rubber)
  e.box(0,-.753,-.113,.766,.581,.177,rubber,iron)
  e.box(0,-.751,-.1,.466,.37,.352,iron,rail)
  e.disk(0,-.565,.084,.144,0x818582,.144,10)
  e.disk(.03,-.568,.089,.073,rubber,.073,8)
}

function ends(dir:number){
  const b=new Batch()
  passengerEnd(b,-1)
  if(dir)cab(b,dir>0)
  else passengerEnd(b,1)
  return b
}

// Ближний слой не дублирует кузов. Светотень в гофрах сохраняется
// на рисунке борта и после отключения объёмного профиля.
function trim(){
  const b=new Batch()
  for(const s of sides){
    for(let i=-6;i<=6;i++){
      const z=1.35*i,a=z-s*.34,d=z+s*.34
      b.quad([s*.956,2.502,a],[s*1.265,2.372,a],[s*1.265,2.548,d],[s*.956,2.557,d],0x668d94)
      b.quad([s*.956,2.491,d],[s*1.265,2.372,d],[s*1.265,2.548,d],[s*.956,2.557,d],iron)
      b.triangle([s*1.265,2.372,a],[s*1.265,2.372,d],[s*1.265,2.548,d],0x436d76)
    }
    const bogie=new Elevation(b,s*.856,0,s*Math.PI/2)
    for(const z of [-7.35,-5.25,5.25,7.35]){
      bogie.disk(z,-.69,0,.39,rubber,.39,12)
      bogie.disk(z,-.69,.019,.173,0x535753,.173,8)
      bogie.panel(z,-.739,.025,.225,.124,iron)
    }
    for(const z of [-6.3,6.3]){
      bogie.panel(z,-.666,.072,2.457,.162,iron)
      bogie.panel(z,-.906,.117,.569,.149,0x252c2d)
    }
    for(const z of metroDoors){
      ledge(b,s*1.31,s*1.354,.032,z-half,z+half,0x67696a)
      for(const q of sides){
        const u=z+q*.705
        side(b,s*1.365,u-.024,u+.024,.017,2.014,rubber,navy)
        side(b,s*1.285,u-.018,u+.018,.025,2.011,iron,rail)
      }
      side(b,s*1.279,z-.681,z+.681,2.04,2.104,ivory)
    }
    for(const i of [1,2,3]){
      const a=metroDoors[i-1]+half,d=metroDoors[i]-half,l=(3*a+d)/4,r=(a+3*d)/4
      for(const [z,t] of [[a,l],[r,d]]){
        for(const y of [1.124,1.413,1.698])side(b,s*1.367,z,t,y,y+.022,navy,0x61929e)
      }
      for(const y of [.092,.299,.503,.708])side(b,s*1.367,a,d,y,y+.021,navy,0x76a1a8)
      side(b,s*1.377,a,d,.842,.926,0xacae9e,0xf6f1db)
      ledge(b,s*1.356,s*1.377,.926,a,d,ivory)
      for(const z of [l,r])b.quad([s*lining,sill,z],[s*skin,sill,z],[s*skin,lintel,z],[s*lining,lintel,z],iron)
      ledge(b,s*lining,s*skin,lintel,l,r,iron)
      side(b,s*1.318,l,r,1.644,1.66,rail)
      ledge(b,s*1.295,s*1.356,1.617,l,r,rail)
      side(b,s*1.286,l-.025,r+.025,.931,.966,0x897d6a,rail)
      // Хромированные поручни и наклонные боковины дивана.
      for(const z of [a+.129,d-.129]){
        b.beam([s*.772,.455,z],[s*.772,.675,z],.029,rail)
        b.beam([s*.772,.675,z],[s*1.072,1.041,z],.029,rail)
        b.beam([s*1.072,1.041,z],[s*1.282,1.041,z],.029,rail)
        side(b,s*.745,z-.015,z+.015,.48,1.923,rail,0xe3e6e3)
        b.quad([s*.73,.48,z],[s*.76,.48,z],[s*.76,1.923,z],[s*.73,1.923,z],0x808d8c)
      }
      picture(b,[s*.829,.118,a+.18],[s*.829,.118,d-.18],[s*.829,.223,d-.18],[s*.829,.223,a+.18],
        iron,print.vent)
      // Повторитель над окном с тремя маленькими линзами.
      side(b,s*1.367,l-.082,l-.02,1.679,1.90,iron)
      for(const j of [0,1,2])side(b,s*1.372,l-.072,l-.03,1.69+.07*j,1.736+.07*j,[0xcc8b32,0xcacdbb,0x7f5650][j])
    }
    for(let i=-5;i<=5;i++){
      const z=i*1.38
      b.beam([s*.734,1.915,z],[s*.87,2.12,z],.026,rail)
      b.beam([s*.87,2.12,z],[s*1.177,2.168,z],.026,rail)
      picture(b,[s*.765,2.228,z-.689],[s*.765,2.228,z+.689],[s*.765,2.303,z+.689],[s*.765,2.303,z-.689],
        iron,print.vent)
    }
    for(let i=-8;i<=8;i++){
      const z=i*.855
      side(b,s*.212,z-.36,z+.36,2.235,2.285,light,0xc3bca7)
    }
  }
  return b
}

// В отличие от матрицы положения рисунок редко меняется в пути.
function selectPrint(mesh:T.InstancedMesh,index:number,pixels:number){
  const attr=mesh.geometry.attributes.stockShift,u=pixels/1024
  if(attr.getX(index)===u)return
  attr.setX(index,u)
  attr.needsUpdate=true
}

export class RollingStock{
  private paint:StockPaint
  private body:T.InstancedMesh
  private left:T.InstancedMesh
  private right:T.InstancedMesh
  private head:T.InstancedMesh
  private tail:T.InstancedMesh
  private middle:T.InstancedMesh
  private trim?:T.InstancedMesh
  private meshes:T.InstancedMesh[]=[]
  private incoming?:MetroTrain
  private car=new T.Object3D()
  private matrix=new T.Matrix4()

  constructor(private parent:T.Group,material:T.MeshBasicMaterial){
    this.paint=new StockPaint(material)
    this.body=this.instances(carriage(),'Вагоны')
    this.left=this.instances(doors(-1),'Левые створки',4*metroCars.length)
    this.right=this.instances(doors(1),'Правые створки',4*metroCars.length)
    this.middle=this.instances(ends(0),'Торцы 81-714.5М',2*(metroCars.length-2))
    this.head=this.instances(ends(1),'Голова 81-717.5М',2)
    this.tail=this.instances(ends(-1),'Хвост 81-717.5М',2)
    // Меняем ориентацию только геометрии торцов. Оси посадки и матрицы
    // обоих бортов на последнем вагоне те же, что на остальных семи.
    this.tail.geometry.rotateY(Math.PI)
  }

  private instances(b:Batch,name:string,count=2*metroCars.length){
    const g=metroGeometry(b,true)
    this.paint.prepare(g,count)
    const m=new T.InstancedMesh(g,this.paint.material,count)
    m.name=name;m.count=0;m.frustumCulled=false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.meshes.push(m)
    this.parent.add(m)
    return m
  }

  update(metro:Metro,s:MetroStation|undefined,x:number,z:number,low:boolean,ride?:MetroRide,elapsed=0){
    if(!low&&!this.trim)this.trim=this.instances(trim(),'Отделка салона')
    for(const mesh of this.meshes)mesh.count=0
    const add=(train:MetroTrain,t:number)=>{
      const {distance,doors}=train.state(t),line=train.side>0?1:0
      this.paint.destination(line,train.to.name)
      for(let i=0;i<metroCars.length;i++){
        const p=train.at(distance+metroCars[i]),d=(p.x-x)**2+(p.z-z)**2
        if(d>(low?126:190)**2)continue
        this.car.position.set(p.x,p.y,p.z)
        this.car.rotation.set(-p.pitch,Math.PI-p.heading,0,'YXZ')
        this.car.updateMatrix()
        const m=this.car.matrix,index=this.body.count++
        this.body.setMatrixAt(index,m)
        selectPrint(this.body,index,(line*metroCars.length+i)*numberStep)
        const ends=i===0?this.tail:i===metroCars.length-1?this.head:this.middle
        if(ends!==this.middle)selectPrint(ends,ends.count,line*signStep)
        ends.setMatrixAt(ends.count++,m)
        metroDoorPair(this.left,this.right,this.matrix,m,index,train,distance,doors)
        // Борт задаёт metroDoorPair. Сдвиг вдоль вагона не больше 68 см,
        // поперечный перенос на второй борт — 2,66 м даже при закрытии.
        this.left.getMatrixAt(index*2,this.matrix)
        const v=this.matrix.elements,other=(v[12]-p.x)**2+(v[14]-p.z)**2>1
        // Нормали у правой и левой створок противоположны.
        const inner=2*index+(other?0:1),outer=2*index+(other?1:0)
        selectPrint(this.left,inner,leafStep);selectPrint(this.left,outer,0)
        selectPrint(this.right,outer,leafStep);selectPrint(this.right,inner,0)
        if(!low&&this.trim&&d<27**2)this.trim.setMatrixAt(this.trim.count++,m)
      }
    }
    if(ride){
      this.incoming=ride.train
      add(ride.train,elapsed)
    }else if(this.incoming?.to!==s)this.incoming=undefined
    let parked=false
    if(s)for(const train of metro.trains)if(train.from===s&&train.side!==ride?.train.side){
      add(train,0)
      if(train.side===this.incoming?.side)parked=true
    }
    if(!ride&&this.incoming&&!parked)add(this.incoming,this.incoming.duration)
    this.left.count=this.right.count=2*this.body.count
    for(const mesh of this.meshes){
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
    }
  }
}
