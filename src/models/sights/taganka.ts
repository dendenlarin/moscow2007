import type {Sight} from '../sights.ts'
import type {Vec} from '../../math.ts'
import {Model,TAU,glazed,lit,type Point} from './geometry.ts'
import {belt,perimeter,roof,flag} from './courts.ts'
import {banners,blade,brick,brown,chalk,cornice,courses,door,iron,lamp,
  legend,pitch,poster,red,shade,windowFrame,zinc} from './taganka-detail.ts'
import {ringLobby} from './taganka-metro.ts'

// Оси всего театра идут вдоль Верхней Радищевской и поперёк неё.
// Ноль — срез угла у старой афишной фермы. Общие вершины трёх
// контуров совпадают и после поворота каждого Sight вокруг своего центра.
const corner={x:2133.5,z:814.7}
const old=[
  [-76,-18.9],[-77.13,-23.45],[-74.7,-33.42],[-72.01,-33.9],[-71.75,-36.01],
  [-60.41,-36.55],[-59.99,-46.49],[-65.09,-46.18],[-64.91,-57.16],[-12.72,-53.31],
  [.96,-1.25],[0,0],[-14.78,.052],[-34.31,.12],[-34.73,-5.51],[-37.64,-5.35],
  [-37.96,-3.68],[-42.71,-8.56],[-52.92,-8.67],[-56.1,-8.57],[-56.12,-20.74],
  [-72.13,-21.03],[-72,-18.71]
]
const stage=[
  old[9],[-9.55,-57.38],[-13.71,-57.47],[-25.1,-83.44],[-21.51,-91.18],
  [-26.68,-91.67],[-36.81,-111.86],[-39.75,-106.38],[-60.85,-106.36],
  [-62.9,-100.27],[-65.81,-100.84],[-68.09,-101.35],[-67.26,-97.45],
  [-66.6,-94.15],[-76.9,-67.05],[-72.95,-65.49],[-73.46,-63.57],
  [-76.21,-63.53],[-76.5,-56.82],old[8]
]
const wing=[old[8],stage[18],[-76.47,-46.94],[-76.46,-35.85],...old.slice(4,8)]

function block(m:Model,p:number[][],bottom:number,top:number,c:number){
  perimeter(m,{p},(f,w)=>f.panel(0,bottom,0,w,top-bottom,c))
  roof(m,{p},top,zinc)
}

function facade(m:Model,[x,z]:number[],[u,v]:number[]){
  return m.at(x,0,z,Math.atan2(z-v,u-x))
}

function fan(m:Model,x:number,y:number){
  const f=m.at(x,y,0)
  f.box(0,0,.2,.79,.53,.46,0x82342e)
  f.arc(-.083,.26,.45,.216,0,pitch,10,0,TAU)
  for(let i=0;i<5;i++)f.panel(-.086,.1+i*.077,.471,.35,.024,zinc)
}

function mask(m:Model,i:number){
  m.panel(0,-.52,.04,1.71,1.04,chalk)
  for(const s of [-1,1]){
    m.arc(s*.585,.225,.063,.151,.093,shade,9,0,TAU)
    m.beam([s*.61,.075,.079],[s*.412,-.292,.079],.05,shade)
  }
  m.oval(0,0,.172,.31,.405,.21,iron,9)
  m.oval(0,-.054,.338,.058,.094,.084,0x695345,6)
  for(const s of [-1,1]){
    m.oval(s*.126,.056,.365,.063,.035,.022,0x100f16,6)
    m.beam([s*.055,i===1?.175:.113,.369],[s*.199,i===1?.113:.166,.335],.046,zinc)
    if(!i)m.oval(s*.229,.267,.24,.14,.121,.11,iron,6)
  }
  m.arc(0,i===1?-.26:-.148,.368,.142,.082,0x110e13,8,i===1?0:Math.PI)
}

// Три пары дубовых дверей, над ними три чёрных театральных маски.
function originalEntrance(m:Model){
  m.box(0,.01,.063,8.35,3.38,.165,chalk)
  for(const i of [-1,0,1]){
    const f=m.at(i*2.35,.143,.162)
    f.panel(0,0,0,1.89,2.966,shade)
    door(f,0,0,1.67)
    windowFrame(m,i*2.35,5.08,1.61,2.41,i+1)
    mask(m.at(i*2.35,8.28,0),i+1)
  }
  m.box(0,-.52,.34,8.51,.677,.77,0x715048,shade)
  m.box(0,3.16,.43,8.45,1.42,.95,iron)
  m.box(0,4.55,.47,8.66,.127,1.14,chalk,zinc)
  for(const s of [-1,1]){
    m.panel(s*3.59,3.25,.931,1.07,1.22,red)
    for(const a of [-1,1])m.beam([s*3.59-a*.56,3.25,.969],[s*3.59+a*.56,4.47,.969],.065,iron)
    lamp(m,4.77*s,3.7)
    poster(m,4.91*s,.83,1.17,2.11,s+1)
  }
  legend(m.at(0,3.99,.958),'ТЕАТР НА ТАГАНКЕ',5.81,.45,0xf2d5a0)
  legend(m.at(-1.612,3.35,.966),'СЕГОДНЯ',2.441,.338,chalk)
  legend(m.at(1.544,3.35,.966),'МЕДЕЯ',2.048,.337,chalk)
  m.panel(0,3.33,.977,.421,.447,lit(chalk))
  m.panel(0,3.462,.988,.289,.218,red)
}

function radischevskaya(m:Model){
  const f=facade(m,old[13],old[11])
  cornice(f.at(17.16,0,0),34.31,9.92)
  // Кассы и витрины слева от главного входа.
  for(const [i,x] of [2.26,5.04,7.82,10.67,25.44,28.28,31.12].entries()){
    windowFrame(f,x,5.05,1.48,2.49,i)
    if(i>2)windowFrame(f,x,.87,i===3?1.54:1.75,2.36,i)
    else poster(f,x,.74,2.41,2.67,i,['АНТИГОНА','ЗАМОК','АРАБЕСКИ'][i])
  }
  f.box(5.04,3.47,.21,8.25,.56,.52,iron)
  legend(f.at(5.04,3.55,.506),'ТЕАТРАЛЬНАЯ КАССА',5.96,.367,chalk)
  originalEntrance(f.at(17.87,0,0))
  for(const x of [9.18,23.98,33.58])f.cyl(x,.4,.14,.082,9.3,0x792829,7)
  for(const x of [8.78,26.86,29.79])fan(f,x,4.19)
  f.box(8.82,5.41,.627,.66,5.486,1.264,iron)
  for(const s of [-1,1]){
    const a=f.at(8.82+s*.34,5.67,.61,s*Math.PI/2)
    a.panel(0,-.157,.013,1.057,4.748,chalk)
    for(const [i,t] of [...'ШАРАШКА'].entries())legend(a.at(0,3.994-i*.654,.043),t,.721,.448,iron)
  }
  banners(f.at(16.99,9.97,-.45),33.64,[['МАСТЕР И МАРГАРИТА',11.52],
    ['ТЕАТР НА ТАГАНКЕ',9.21],['ЕВГЕНИЙ ОНЕГИН',8.04],['МЕДЕЯ',4.87]])
  blade(m.at(.37,0,-.46,.913))
}

// Фасады бывшего «Вулкана» по Земляному Валу. Два фронтона разной
// ширины сохранили собственный ритм под нависающей кирпичной стеной.
function pediment(m:Model,w:number,y:number,rise:number){
  m.panel(0,y-.49,.128,w,.51,chalk)
  m.face(chalk,[-w/2,y,.128],[w/2,y,.128],[0,y+rise,.128])
  for(const s of [-1,1]){
    m.beam([s*w*.52,y,.166],[0,y+rise+.053,.166],.162,chalk,.293)
    m.beam([s*w*.52,y+.142,.16],[0,y+rise+.213,.16],.087,shade,.35)
  }
}

function gallery(f:Model){
  // Каркас вынесенного над тротуаром застеклённого короба.
  const m=f.at(0,0,2.47),w=16.48,n=12
  for(let i=0;i<=n;i++){
    const x=(i/n-.5)*w
    m.box(x,.97,0,.091,2.67,.16,iron)
    m.beam([x,3.59,0],[x,4.35,-1.25],.087,iron)
    if(i%2===0)m.box(x,-1.42,-.22,.119,2.49,.18,iron)
    if(i===n)break
    m.panel(x+w/(2*n),1.08,-.049,w/n-.035,2.44,glazed(i%3?0x99a3a2:0xb6b8ad))
    m.panel(x+w/(2*n),1.085,.024,w/n-.067,.48,red)
  }
  m.box(0,.91,-1.22,16.58,.22,2.61,iron)
  m.box(0,3.52,-.03,w+.1,.112,.16,iron)
  m.box(0,4.3,-1.82,w+.1,.142,1.36,iron)
  m.face(0x596068,[-w/2,3.56,-.03],[w/2,3.56,-.03],[w/2,4.31,-1.28],[-w/2,4.31,-1.28])
  for(const s of [-1,1]){
    const a=m.at(s*w*.5,0,-1.208,s*Math.PI/2)
    a.panel(0,1.093,0,2.34,2.46,glazed(0x374852))
    a.panel(0,1.104,.026,.097,2.44,iron)
  }
  for(const x of [-7,-3.5,0,3.5,7]){
    m.box(x,3.89,-.53,.39,.189,.246,iron)
    m.panel(x,3.927,-.394,.32,.12,lit(chalk))
  }
  // К галерее ведёт короткая лестница вдоль стены старого зала.
  for(let i=0;i<10;i++)m.box(-11.09+i*.3,-1.24,-1.247,.31,.842+i*.17,1.622,0x88776d,shade)
  for(const z of [-.372,-2.116]){
    for(let i=0;i<4;i++)m.box(-11.224+i*.979,-.43+i*.551,z,.055,1.046,.058,iron)
    m.beam([-11.25,.592,z],[-8.248,2.284,z],.061,iron)
    m.beam([-11.25,.084,z],[-8.248,1.766,z],.045,iron)
  }
}

function gardenRing(m:Model){
  const f=facade(m,old[10],old[9])
  cornice(f.at(11.04,0,0),22.08,9.92)
  for(const [i,x] of [1.71,3.75,5.78,7.83,9.9,12.85,15.73,17.78,19.82].entries())
    windowFrame(f,x,5,1.125,2.33,i)
  for(const [i,x] of [2.11,5.6,9.08,12.57,16.07].entries())windowFrame(f,x,.85,1.835,2.59,i)
  for(const [x,y] of [[4.13,3.44],[8.02,7.75],[10.49,3.39],[12.68,4.04],[14.46,6.96],[17.71,3.56]])fan(f,x,y)
  f.panel(2.77,4.21,.074,1.4,.327,0x244069)
  f.arc(2.77,4.815,.088,.232,0,chalk,12,0,TAU)
  f.arc(2.77,4.815,.109,.183,0,0x2d4669,12,0,TAU)
  legend(f.at(2.77,4.303,.098),'ЗЕМЛЯНОЙ ВАЛ',1.31,.119,chalk)
  legend(f.at(2.77,4.724,.133),'76',.274,.17,chalk)
  poster(f,19.94,.97,1.608,3.043,3)
  lamp(f,.69,3.95)
  f.cyl(21.86,-.61,.12,.086,10.4,0x762823,8)
  f.beam([21.86,9.29,.135],[21.86,9.95,.49],.169,chalk)
  banners(f.at(11.04,9.975,-.29),21.98,[['АНТИГОНА',5.66],['МЕДЕЯ',3.24],['ВЛАДИМИР ВЫСОЦКИЙ',7.29],['ЕВГЕНИЙ ОНЕГИН',5.79]])
  // Маленький портал и лучковые гирлянды над ним.
  const a=f.at(25.88,0,.062)
  a.panel(0,-.73,.039,6.96,6.246,chalk)
  pediment(a,6.37,5.97,.59)
  a.panel(0,-.73,.121,2.02,3.044,iron)
  a.panel(0,-.73,.153,.049,3.04,zinc)
  for(const i of [-1,0,1]){
    windowFrame(a,i*2.131,3.23,.909,1.352,i+1)
    a.arc(i*2.13,2.94,.152,.39,.278,red,9,Math.PI,Math.PI)
    if(i)a.panel(i*2.11,-.74,.116,.965,2.982,red)
  }
  fan(a,0,5.039)
  belt(f.at(33.91,0,.028),9.33,2.89,.161,.31,chalk)
  for(const x of [31.05,34.49,37.94]){
    windowFrame(f,x,3.79,1.96,1.27,Math.round(x))
    f.panel(x,1.24,.099,1.61,1.17,chalk)
    f.panel(x,1.24,.119,.746,1.17,red)
  }
  // Большой фронтон с медальоном вставлен в контур глухой стены.
  const b=f.at(46.04,0,0)
  b.box(0,6.02,-.58,15.55,7.665,1.15,brick,zinc)
  courses(b,15.55,6.16,13.63)
  b.panel(0,-.77,.063,14.61,9.23,red)
  b.panel(0,8.43,.093,14.61,.49,chalk)
  pediment(b,14.67,9.24,2.07)
  for(const s of [-1,1]){
    b.beam([s*7.75,9.05,.34],[0,11.44,.34],.24,brown,.79)
    b.beam([s*7.75,8.94,.203],[0,11.33,.203],.147,pitch,.39)
    for(const x of [1.18,2.02,2.894,3.89,5,5.87,6.72]){
      b.box(s*x,2.39,.118,x===3.89?.794:.114,6.21,.116,chalk)
      b.arc(s*(x-.35),8.09,.191,.099,0,chalk,6,0,TAU)
    }
    b.arc(s*3.86,8.56,.199,.481,.346,red,9,Math.PI,Math.PI)
    b.arc(s*1.467,9.807,.198,.451,.306,red,10,0,TAU)
  }
  b.oval(0,9.89,.23,1.195,.715,.156,red,14)
  b.oval(0,9.89,.284,1.031,.578,.132,chalk,14)
  gallery(b.at(-.627,0,0))
}

function fellowship(m:Model){
  // Вход большого зала находится в южном контуре. Пилоны по бокам
  // открытого двора несут козырёк, его центральная часть свободна.
  const f=facade(m,old[19],old[17])
  for(let i=0;i<3;i++)door(f,2.51+i*2.164,-.012,1.827,true)
  f.box(4.64,2.875,.164,6.645,.216,.436,brown)
  poster(f,4.58,3.29,6.36,2.51,1,'ВОКЗАЛ НА ТРОИХ')
  poster(f,10.41,3.29,5.21,2.51,0,'СКАЗ ПРО ФЕДОТА')
  for(let i=0;i<4;i++)poster(f,8.63+i*1.298,.67,1.21,1.827,i+2)
  for(let i=0;i<5;i++)poster(m.at(-54.77,0,-8.57,Math.PI/2),-1.159-i*1.264,.47,1.21,2.01,i)
  const r=facade(m,old[17],old[16])
  for(let i=0;i<3;i++)poster(r,.97+i*1.61,.46,1.49,2.17,i+1)
  m.box(-55.45,-.66,-4.88,1.347,8.64,7.89,brick,zinc)
  m.box(-38.63,-.69,-3.91,1.35,9.806,3.439,brick,zinc)
  m.box(-47.283,7.42,-6.211,18.64,2.624,6.991,brick,zinc)
  m.box(-47.28,7.325,-6.263,15.164,.101,6.881,pitch)
  const beam=m.at(-47.29,7.42,-2.715)
  courses(beam,18.633,0,2.606)
  legend(beam.at(0,1.349,.182),'ТЕАТР',4.08,.788,chalk)
  legend(beam.at(.174,.496,.181),'СОДРУЖЕСТВО АКТЕРОВ ТАГАНКИ',14.64,.684,chalk)
  for(const x of [-6.15,-3,0,3,6])beam.box(x,-.182,-2.2,.89,.105,.474,lit(0xffe6bc))
  for(const x of [-55.45,-38.63]){
    const a=m.at(x,0,x<-40?-.928:-2.18)
    courses(a,1.337,0,7.894)
    poster(a,0,.719,1.141,2.13,x<-40?3:2)
    a.panel(0,5.79,.029,.438,.946,brown)
  }
  m.box(-47.29,-.62,-5.16,14.88,.653,7.191,0x957764,0xa88875)
  m.box(-58.44,7.11,-21.41,3.811,9.76,3.58,brick,zinc)
  const tower=m.at(-58.44,0,-19.62)
  tower.panel(0,11,.036,2.06,4.25,shade)
  for(const s of [-1,1]){
    tower.panel(s*.399,11.25,.05,.318,3.81,iron)
    tower.cyl(s*.64,16.87,-1.5,.061,1.48,iron,6)
    tower.box(s*.64,17.53,-1.505,.254,1.06,.231,shade)
  }
  m.beam([-38.91,3.02,-2.22],[-38.91,3.428,-1.546],.063,iron)
  flag(m.at(-38.91,3.326,-1.546),.077,1.69,1.164)
}

function south(m:Model){
  perimeter(m,{p:old},(f,w,_,j)=>{
    const deep=j===17||j===18||j===19, street=j>=10&&j<=13
    f.panel(0,-4,0,w,10.22,street?red:deep?brown:brick)
    f.panel(0,-4,.022,w,street?4.557:4.203,0x67463d)
    if(j===1||j===2)courses(f,w,.07,6.18)
  })
  roof(m,{p:old},6.22,zinc)
  // Под коньком старой сцены остаётся косая торцевая линия Садового.
  const main=[old[13],old[14],[-34.77,-22.38],[-4.647,-22.605],old[10],old[11],old[12]]
  block(m,main,6.22,9.91,red)
  const l:Point=[-26,11.28,-11.63],r:Point=[-11,11.28,-11.63]
  const a:Point=[-34.31,9.91,.12],b:Point=[.58,9.91,-.77],c:Point=[-4.647,9.91,-22.605],d:Point=[-34.77,9.91,-22.38]
  m.face(0x73706a,a,b,r,l)
  m.face(zinc,b,c,r)
  m.face(0x646263,c,d,l,r)
  m.face(0x777572,d,a,l)
  m.beam(l,r,.113,iron)
  block(m,[old[0],...old.slice(1,10),[-16.1,-37.4],[-34.77,-22.38],old[14],old[15],old[16],
    ...old.slice(17)],6.22,9.11,brick)
  // Старый зрительный зал, карманы сцены и высокая кровля за портиком.
  m.box(-30.16,9.081,-43.27,20.78,3.198,16.734,brick,zinc)
  m.taper(-30.16,12.26,-43.27,20.78,2.251,16.73,20.78,0,0x705952,zinc,brick)
  m.box(-51.814,9.101,-37.61,15.714,3.104,27.773,brick,zinc)
  m.box(-35.28,9.104,-27.596,8.53,2.693,9.872,red,zinc)
  for(const x of [-55,-51,-47])m.box(x,12.21,-37,2.5,.697,4.78,zinc,shade)
  for(const x of [-21.11,-13.4])m.cyl(x,10.46,-12,.14,2.04,zinc,7)
  radischevskaya(m)
  gardenRing(m)
  fellowship(m)
}

// Два марша к игровому окну. Под поднятой сценической коробкой
// остаётся просвет, косой торец выступает над нижним ярусом стены.
function playWindow(f:Model){
  const end=Math.hypot(stage[3][0]-stage[2][0],stage[3][1]-stage[2][1])
  const x0=16.48,x1=26.94,mid=(x0+x1)/2,w=x1-x0
  f.panel(end/2,2.38,0,end,.966,brick)
  f.panel(end/2,7.88,0,end,7.216,brick)
  for(const [x,width] of [[x0/2,x0],[(end+x1)/2,end-x1]]){
    f.panel(x,3.346,0,width,4.534,brick)
    courses(f.at(x,0,0),width,3.346,7.88)
  }
  courses(f.at(end/2,0,0),end,7.88,15.07)
  f.box(mid,3.31,-.906,w,4.632,.26,brown)
  for(const x of [x0,x1])f.box(x,3.34,-.39,.082,4.58,.81,brown)
  f.box(mid,7.85,-.37,w,.116,.84,pitch)
  poster(f.at(0,0,-.741),mid,3.582,w-.48,4.06,0,'СОДРУЖЕСТВО')
  for(let i=0;i<2;i++){
    const a=f.at(7.06+i*5.79,-1.43+i*2.39,0)
    for(let k=0;k<14;k++)a.box(.165+.33*k,-.444,1.142,.337,(k+1)*2.39/14+.444,2.29,0x897367,0xb5a798)
    a.box(5.205,1.934,1.141,1.18,.453,2.29,zinc,shade)
    const side=a.at(0,0,2.304)
    side.face(brown,[0,-.29,0],[4.62,-.302-i*2.39,0],[4.62,2.577,0],[0,.191,0])
    side.beam([0,.164,0],[4.62,2.56,0],.152,pitch)
    side.beam([0,1.117,0],[4.62,3.512,0],.092,iron)
    side.beam([4.62,3.512,0],[5.79,3.512,0],.092,iron)
    side.box(5.204,-.29-i*2.39,0,1.176,2.837+i*2.39,.149,brown)
    for(let j=0;j<=8;j++){
      const x=j*.5775,y=.172+j*.29875
      side.box(x,y,0,.056,.96,.08,iron)
      if(j<8)side.beam([x,y+(j%2?.925:0),0],[x+.5775,y+(j%2?.299:1.226),0],.059,iron)
    }
    side.box(5.18,2.52,0,.057,1,.063,iron)
  }
  f.box(22.313,3.068,1.146,7.35,.299,2.32,brown,shade)
  for(const y of [3.44,4.456])f.box(22.333,y,2.291,7.56,.078,.091,iron)
  for(let i=0;i<=8;i++)f.box(18.64+i*.927,3.41,2.291,.078,1.078,.091,iron)
  for(let i=0;i<6;i++){
    const x=2.878+i*4.238
    f.beam([x,11.38,.03],[x,11.2,.65],.073,iron)
    f.box(x,11.02,.656,.54,.316,.329,brown)
    f.panel(x,11.073,.829,.43,.194,lit(0xf4c496))
  }
}

function towers(m:Model){
  const fly=[[-54.14,-91.4],stage[4],stage[3],[-27.76,-77.26],[-54.14,-77.26]]
  block(m,fly,15.092,24.17,0x9f4432)
  perimeter(m,{p:fly},(f,w)=>{
    courses(f,w,15.116,24.12)
    belt(f,w,24.06,.076,.158,brown,zinc)
    if(w>12)f.panel(0,16.18,.039,w,.094,brown)
  })
  m.box(-39.744,24.162,-84.83,20.06,.897,10.053,brown,zinc)
  for(const [x,z,w,d,h] of [[-48.5,-93.32,6.71,4.27,26.01],[-59.74,-92.64,7.784,5.622,21.21],
      [-64.75,-77.37,8.52,10.51,16.76],[-62.79,-60.72,7.18,5.82,17.41]]){
    m.box(x,11.22,z,w,h-11.22,d,brick,zinc)
    const f=m.at(x,0,z-d*.5,Math.PI)
    courses(f,w,15.13,h-.128)
    f.panel(0,h-4.36,.055,w*.43,1.21,pitch)
    for(let j=0;j<5;j++)f.panel(0,h-4.3+j*.23,.094,w*.43,.065,zinc)
    belt(f,w,h-.15,.088,.173,brown)
    if(x<-50)continue
    f.box(0,15.1,.079,1.068,5.718,.181,brown)
    f.panel(0,15.23,.214,.776,5.341,glazed(0x454046))
    for(let i=0;i<3;i++)f.box(0,16+i*1.52,.343,1.853,.08,.56,iron)
  }
  m.at(-39.75,0,-84.83).walls(20.09,10.08,(f,w)=>{
    for(const y of [25.54,25.967])f.box(0,y,-.15,w,.067,.067,iron)
    const n=Math.round(w/2.5)
    for(let i=0;i<n;i++)f.box(w*(i/n-.5),25.03,-.15,.058,.978,.064,iron)
  })
  for(const x of [-47,-42,-37,-32]){
    m.box(x,25.03,-86.72,2.47,.928,2.091,brown)
    m.box(x,25.95,-86.72,2.56,.115,2.24,zinc)
    m.panel(x,25.389,-85.661,1.951,.359,iron)
  }
  for(const z of [-92.31,-94.5]){
    m.cyl(-60.21,21.18,z,.079,2.81,zinc,6)
    m.box(-60.17,22.17,z,.18,1.78,.417,shade)
  }
}

function north(m:Model){
  // В плане OSM два острых мыса и южная консоль даны по верху.
  const lower=[stage[0],stage[2],stage[3],stage[5],...stage.slice(7)]
  block(m,lower,-5,2.38,brown)
  const notices=facade(m,stage[5],stage[7])
  for(let i=0;i<8;i++)poster(notices,1.312+i*2.466,-2.16,1.66,1.778,i)
  for(const [a,b,c] of [[0,1,2],[3,4,5],[5,6,7]]){
    const p=(i:number):Point=>[stage[i][0],2.38,stage[i][1]]
    m.face(pitch,p(c),p(b),p(a))
  }
  perimeter(m,{p:stage},(f,w,_,j)=>{
    if(j===3)return
    f.panel(0,2.38,0,w,12.72,j===8?brown:brick)
    if(j!==0&&j!==8)courses(f,w,2.43,15.01)
    belt(f,w,15.011,.088,.128,brown,zinc)
    if(j===4||j===5||j===1||j===7){
      for(const x of [-w*.31,0,w*.31]){
        f.box(x,2.94,.165,.413,.317,.35,brown)
        f.panel(x,2.97,.353,.337,.226,lit(0xf6c48f))
      }
    }
    if(j===6)poster(f,-2.43,2.851,5.51,5.75,2,'ТАГАНКА')
    if(j===8){
      // Пилообразная стена артистических, узкие вертикальные простенки.
      for(let i=0;i<6;i++){
        const x=-9.96+i*3.254, g=f.at(x,0,0,-.413)
        const p=[x,0],q=[x+2.855,1.249],r=[x+3.254,0]
        block(f,[p,q,r],-4.18,15.16,brick)
        const s=facade(f,q,r)
        s.panel(.632,-1.7,.044,.76,15.82,shade)
        for(let k=0;k<4;k++)s.panel(.607,-1.501+k*3.96,.071,.478,3.54,glazed(0x536069))
        courses(g.at(1.551,0,0),3.08,-1.96,15.05)
      }
    }
    if(j===14){
      for(let i=0;i<6;i++){
        const x=(i-2.5)*4.382
        f.panel(x,1.187,.046,1.422,11.31,0x552f28)
        for(let k=0;k<3;k++)f.panel(x,1.42+3.62*k,.071,1.13,3.39,glazed(0x415159))
      }
      f.box(-3.861,-1.07,.098,7.211,5.513,.287,iron)
      for(let i=0;i<14;i++)f.panel(-3.861,-.859+i*.362,.259,7.032,.294,zinc)
      f.box(-3.86,4.421,.704,7.764,.198,1.617,iron)
      f.box(-3.86,-3,.46,7.47,1.956,1.032,0x684d40,shade)
    }
  })
  roof(m,{p:stage},15.1,zinc)
  playWindow(facade(m,stage[2],stage[3]))
  towers(m)
}

function stageDoor(m:Model){
  block(m,wing,-4.8,11.07,0xa54a3d)
  const f=facade(m,wing[1],wing[3]),w=20.97
  cornice(f.at(w/2,0,0),w,11.08)
  belt(f.at(w/2,0,0),w,6.88,.153,.156,chalk)
  belt(f.at(w/2,0,0),w,-1.08,.083,1.74,0x79564b)
  m.taper(-70.63,11.05,-46.54,11.45,1.917,20.78,0,13.54,zinc)
  for(let i=0;i<7;i++){
    const x=1.575+i*2.965
    for(let k=0;k<2;k++)windowFrame(f,x,3.968+k*3.514,1.336,2.01,i+k)
    if(i===3)continue
    f.panel(x,-.354,.117,1.65,2.169,chalk)
    f.panel(x,1.005,.148,1.16,.517,glazed(pitch))
  }
  const a=f.at(10.47,-.535,.091)
  door(a,0,.139,2.075,true)
  a.box(0,-.29,.29,2.491,.472,.819,shade)
  a.box(0,3.224,.822,3.12,.148,1.86,iron)
  for(const s of [-1,1]){
    a.beam([s*1.436,2.564,.089],[s*1.436,3.186,1.592],.067,iron)
    a.beam([s*1.436,2.284,.089],[s*1.436,3.186,.712],.05,iron)
    lamp(a,1.62*s,2.28)
  }
  a.box(0,3.58,.619,.228,3.42,1.27,iron)
  for(const s of [-1,1]){
    const b=a.at(.115*s,0,.652,s*Math.PI/2)
    for(const [i,t] of [...'ТЕАТР'].entries())legend(b.at(0,6.12-i*.593,.023),t,.718,.499,chalk)
    b.panel(0,6.723,.026,.356,.22,lit(red))
  }
}

function theatre(id:string,name:string,x:number,z:number,rotation:number,dy:number,draw:(m:Model)=>void):Sight&Vec{
  return {id,name,x,z,rotation,radius:0,range:850,samples:[corner],build(levels){
    const root=new Model()
    draw(root.at(0,levels?.[0]??dy,0,-rotation).at(corner.x-x,0,corner.z-z,-.594))
    return root.finish(name)
  }}
}

export const taganka:(Sight & Vec)[]=[
  theatre('tagankaOld','Театр на Таганке',2118.31,771.15,2.474014,.38,south),
  theatre('tagankaNew','Содружество актёров Таганки',2145.4,721.94,-.648824,1.85,north),
  theatre('tagankaWing','Театр на Таганке · служебный вход',2102.98,737.97,-2.162767,.67,stageDoor),
  {id:'tagankaMetro',name:'Таганская · Кольцевая линия',x:2095.8,z:843.1,rotation:-.345077,
    radius:0,range:760,build:ringLobby}
]
