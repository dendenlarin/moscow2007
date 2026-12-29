import {Model, TAU, lit, glazed} from './geometry.ts'
import {perimeter, roof} from './courts.ts'
import {granite, silver, steel, flight, globe, title, sun} from './darwin-detail.ts'

const blush=0xe6c6b7, pink=0xd6b4a1, terra=0xd9896d, ivory=0xf6e8d2,
  chalk=0xe3d3bd, shade=0xb29680, charcoal=0x5c5b5e, plum=0x706569,
  zinc=0x666768, bronze=0x905e41, glass=0x3e5962, skyBlue=0x596e7c

// Контур 35575165 в осях косого торца. Две крайние точки примыкания
// к башне спрятаны под её объёмом. Вынесенные щиты фланкируют нишу.
const halls={p:[
  [-17.04,-17.53],[44.2,-60.7],[51.15,-49.66],[4.76,-17.5],[16.19,0],
  [4.92,0],[4.92,-1.08],[-.35,-1.08],[-.35,0],[-13.72,0],[-18.85,-7.26],[-22.8,-13.54]
]}

function windowBay(m:Model,w:number,h:number,arched=false){
  const arch=arched?w/2:0
  m.panel(0,-.076,.023,w+.253,h-arch+.178,shade)
  m.panel(0,0,.057,w+.12,h-arch+.061,ivory)
  m.panel(0,.086,.092,w-.11,h-arch-.117,glazed(glass))
  if(arched){
    m.arc(0,h-arch,.055,arch+.135,0,shade,8)
    m.arc(0,h-arch,.076,arch+.06,0,ivory,8)
    m.arc(0,h-arch,.112,arch-.06,0,glazed(glass),8)
  }
  m.panel(0,arched?h-arch-.032:h*.68,.14,w,.068,chalk)
  m.panel(0,.031,.151,.078,h-arch-.04,ivory)
  m.box(0,-.1,.089,w+.324,.103,.293,chalk,ivory)
}

function pediment(m:Model,w:number){
  const h=w*.179
  m.face(chalk,[-w/2,0,0],[w/2,0,0],[0,h,0])
  m.face(terra,[-w*.36,.08,.037],[w*.36,.08,.037],[0,h-.065,.037])
  m.box(0,-.14,-.066,w+.191,.19,.4,ivory,zinc)
  for(const s of [-1,1]){
    m.beam([s*(w*.5+.09),0,0],[0,h,0],.143,chalk,.316)
    m.beam([s*(w*.5+.121),.079,0],[0,h+.075,0],.067,zinc,.352)
  }
}

// Служебное крыло и хранилища. Окон у экспозиционных объёмов мало,
// верхняя полоса прорезана арочными проёмами и разбита лопатками.
function wing(m:Model,w:number,outer:boolean){
  const n=Math.max(2,Math.round(w/6.56)),step=w/n
  m.box(0,11.28,.071,w,.265,.225,chalk)
  m.box(0,15.78,-.19,w,2.53,.39,pink,zinc)
  for(let i=0;i<n;i++){
    const a=m.at((i+.5-n/2)*step,0,0)
    if(!outer||i%3!==1){
      windowBay(a.at(0,7.99,0),1.69,2.13,true)
      windowBay(a.at(0,4.02,0),.97,1.56)
      if(i%2===0)windowBay(a.at(0,.71,0),1.02,1.32)
    }
    if(i){
      a.box(-step/2,7.47,.132,.31,3.83,.268,chalk)
      a.box(-step/2,7.27,.147,.45,.217,.34,shade)
    }
    const cap=a.at(0,11.55,.105)
    cap.box(0,0,-.33,step*.519,7.06,.84,terra)
    if(i%2||!outer)windowBay(cap.at(0,.85,.11),.82,1.42)
    pediment(cap.at(0,7.07,.154),step*.55)
    a.box(step*.425,15.82,-.073,.182,2.79,.21,ivory)
    a.box(0,18.42,-.084,step,.168,.34,chalk,steel)
    if(!outer&&i%3===1){
      a.box(1.42,6.45,.319,1.08,.67,.64,ivory)
      a.arc(1.41,6.79,.648,.24,0,zinc,9,0,TAU)
      for(let j=0;j<4;j++)a.panel(1.42,6.63+j*.095,.669,.57,.036,silver)
    }
  }
  if(outer&&w>30){
    const d=m.at(-w*.26,0,.21)
    d.box(0,-.61,0,4.68,4.08,.57,charcoal)
    for(let i=0;i<14;i++)d.panel(0,-.15+i*.244,.325,4.33,.202,0x939693)
    d.box(0,3.45,1.12,5.08,.24,2.74,zinc)
    d.box(0,-3,.97,4.94,2.87,2.17,granite)
  }
}

function terraces(m:Model){
  // Остекление отступает от края. Общая сетка открытых рам и четыре
  // разных отметки фронтонов образуют «лесенку» над главным входом.
  m.box(0,15.74,-6.47,22.02,3.73,7.65,pink,steel)
  m.box(2.12,19.41,-6.68,14.61,2.36,6.98,blush,zinc)
  for(const [x,w,h] of [[-10.43,3.1,20.06],[-4.13,3.45,20.98],[2.28,3.22,22.53],[8.65,3.36,23.09]]){
    const a=m.at(x,0,-1.01)
    const b=x<0?17.87:15.72
    a.box(0,b,-1.45,w,h-b,2.82,terra)
    pediment(a.at(0,h,0),w+.18)
    if(x>7){
      windowBay(a.at(0,16.33,0),1,1.64)
      pediment(a.at(0,18.08,.14),1.62)
    }
    for(const s of [-1,1]){
      a.box(s*(w/2-.046),b,.022,.126,h-b,.176,chalk)
      a.box(s*2.33,b,-2.14,1.33,h-b-.46,.18,glazed(glass))
      a.box(s*2.34,h-.34,-.16,1.59,.188,.23,chalk,steel)
      a.box(s*2.94,b,-.16,.19,h-b-.17,.235,chalk)
      a.box(s*2.94,h-.346,-1.64,.164,.175,3.06,ivory,steel)
      a.box(s*2.38,h-1.42,-2.026,1.27,.071,.091,chalk)
    }
  }
  m.box(1.9,21.32,-8.6,6.1,1.38,4.5,blush,zinc)
  m.box(1.9,22.61,-8.6,6.6,.27,4.98,ivory,steel)
}

function storageRoof(m:Model){
  // Верхний этаж утоплен за парапетами длинного корпуса.
  m.box(0,15.77,0,54.86,2.22,11.38,pink,zinc)
  m.box(0,17.92,0,55.02,.16,11.52,chalk,steel)
  for(const x of [-19.5,15.5]){
    const vent=m.at(x,18.05,0)
    vent.box(0,0,0,6.42,1.05,3.54,pink,zinc)
    for(const s of [-1,1]){
      vent.cyl(s*1.52,1,0,1.29,.34,silver,12,1.17)
      vent.cyl(s*1.52,1.334,0,1.04,.041,charcoal,12)
      for(let j=-3;j<=3;j++)vent.box(s*1.52,1.373,j*.246,Math.abs(j)<3?1.79:1.28,.036,.082,steel)
    }
  }
}

function portal(m:Model){
  m.box(0,.013,-.106,5.23,18.35,.35,plum)
  m.box(0,.01,.095,3.31,18.48,.29,terra)
  m.box(0,3.37,.266,3.23,4.33,.64,charcoal)
  for(const s of [-1,1]){
    m.box(s*1.62,3.33,.54,.156,9.96,.237,ivory)
    m.box(s*1.36,0,.34,.241,3.55,.56,chalk)
    m.box(s*1.36,.06,.37,.391,.292,.632,shade)
    m.box(s*1.36,3.24,.381,.46,.206,.641,ivory)
    windowBay(m.at(s*2.04,.91,.107),.812,2.26)
  }
  for(const [y,w] of [[3.52,3.39],[7.54,3.45],[8.87,5.36],[12.68,3.92]]){
    const f=m.at(0,y,.617)
    for(const s of [-1,1]){
      f.beam([0,.156,0],[s*w*.307,.1,0],.16,ivory,.387)
      f.beam([s*w*.307,.1,0],[s*w*.5,0,0],.16,ivory,.387)
    }
  }
  m.arc(0,5.73,.637,.633,0,ivory,8,Math.PI/8,TAU)
  m.arc(0,5.73,.663,.533,0,glazed(glass),8,Math.PI/8,TAU)
  for(const x of [-.168,.168])m.panel(x,5.222,.69,.083,1.01,ivory)
  m.panel(0,5.67,.708,1.02,.087,chalk)
  for(const [y,h] of [[9.52,2.18],[14.12,1.87]]){
    const a=m.at(0,y,.27)
    a.box(0,-.245,.04,1.72,h+.59,.19,chalk)
    a.panel(0,-.153,.181,1.49,h+.41,terra)
    windowBay(a.at(0,0,.185),1.05,h,y<12)
    a.box(0,h+.332,.16,2.04,.136,.383,ivory)
  }
  m.box(0,0,.199,2.29,3.34,.173,chalk)
  m.arc(0,2.47,.328,.934,0,glazed(glass),12)
  for(let i=-1;i<=1;i++)m.beam([0,2.48,.363],[i*.642,i?3.12:3.39,.363],.045,chalk)
  m.panel(0,.06,.324,1.994,2.403,shade)
  for(const s of [-1,1]){
    m.panel(s*.5,.087,.352,.951,2.333,ivory)
    for(const j of [0,1])m.panel(s*.5,.259+j*.976,.381,.72,.821,chalk)
    m.box(s*.148,.982,.411,.059,.37,.136,bronze)
  }
  m.box(0,3.45,.823,3.44,.14,1.42,steel)
  m.box(0,3.394,1.12,.89,.081,.217,lit(0xffe6b0))
}

function spire(m:Model){
  const angle=Math.PI/8
  // Восьмигранный бельведер, сквозной ряд стоек и круглый иллюминатор
  // на скошенной грани. Выше — два яруса шестигранных окон.
  m.cyl(0,-4,0,6.58,24.49,blush,8)
  m.cyl(0,-3.96,0,6.64,4.27,granite,8)
  for(const y of [5.66,17.73,20.26])m.cyl(0,y,0,6.717,.224,chalk,8)
  m.cyl(0,20.43,0,5.21,4.426,glazed(glass),8)
  m.cyl(0,24.72,0,6.71,.265,ivory,8)
  m.cyl(0,24.948,0,6.8,.127,zinc,8)
  m.around(8,6.06,(a,i)=>{
    const w=5.05
    // На уличной грани остаётся почти глухая стена. Проёмы лестницы
    // идут по соседним граням, к хозяйственному проезду.
    if(i===0||i===1){
      for(const y of [2.28,7.36,11.02,14.61])windowBay(a.at(0,y,.065),1.01,1.76,y>14)
    }
    if(i===2){
      a.box(0,-.96,.14,2.27,3.48,.25,shade)
      a.panel(0,-.68,.284,2.04,3.03,steel)
      for(const x of [-.47,.47]){
        a.panel(x,-.61,.309,.872,2.86,0x737574)
        a.panel(x,1.27,.334,.68,.81,glazed(glass))
      }
      a.box(0,2.49,.62,2.65,.17,1.33,zinc)
      a.box(0,2.419,.899,.54,.091,.224,lit(0xffe6c6))
      flight(a.at(0,-.669,.22),2.46,.44,4,[])
    }
    for(const x of [-2.31,2.31]){
      a.box(x,5.87,.058,.176,11.91,.146,pink)
      a.box(x,17.3,.12,.333,.39,.244,chalk)
      a.box(x,18.03,.114,.331,2.24,.249,chalk)
    }
    a.box(0,19.65,.031,w,.089,.147,shade)
    if(i===3||i===7){
      a.box(0,18.89,.036,3.91,5.96,.261,terra)
      a.arc(0,23.14,.201,1.116,0,shade,24,0,TAU)
      a.arc(0,23.14,.232,1.013,0,ivory,24,0,TAU)
      a.arc(0,23.14,.256,.906,0,glazed(skyBlue),24,0,TAU)
      for(const x of [-.38,.38])a.panel(x,22.31,.28,.056,1.66,ivory)
      for(const y of [22.78,23.49])a.panel(0,y,.293,1.689,.063,ivory)
      a.arc(0,16.93,.077,1.81,1.728,chalk,15)
    }else{
      a.box(0,20.48,.023,.264,4.29,.341,ivory)
      a.box(-w/2,20.47,0,.28,4.33,.4,chalk)
      for(const x of [-1.27,1.27])a.panel(x,20.49,-1.205,.12,4.31,silver)
      a.box(0,22.29,-1.19,4.05,.125,.11,zinc)
      for(const x of [-1.24,1.24]){
        a.arc(x,16.78,.056,1.21,1.109,chalk,9)
        a.box(x,18.31,.079,.35,.297,.29,chalk)
      }
    }
    for(let j=0;j<3;j++)a.box((j-1)*1.69,25.062,.081,.045,.904,.052,steel)
    for(const y of [25.39,25.94])a.box(0,y,.085,5.16,.052,.054,steel)
  })
  m.cyl(0,25.04,0,4.55,1.34,chalk,8,2.46)
  m.cyl(0,26.31,0,2.54,4.68,pink,8)
  m.cyl(0,30.94,0,2.636,.187,zinc,8)
  m.around(8,2.361,a=>{
    for(const y of [27.67,29.52]){
      a.arc(0,y,.016,.512,0,shade,6,Math.PI/6,TAU)
      a.arc(0,y,.047,.427,0,glazed(skyBlue),6,Math.PI/6,TAU)
      a.panel(0,y-.383,.066,.059,.774,chalk)
    }
    a.box(-.945,26.36,.026,.097,4.61,.124,chalk)
    a.box(0,31.06,.015,.069,.97,.077,zinc)
    for(const y of [31.36,31.93])a.box(0,y,.016,2.02,.061,.071,zinc)
    a.beam([0,31.15,-1.08],[0,33.47,-2.36],.068,bronze)
  })
  m.cyl(0,31.083,0,.114,2.83,0xb19a71,8)
  for(const x of [-1.76,1.67]){
    m.cyl(x,31.08,-.42,.046,2.44,steel,6)
    m.cyl(x,32.39,-.42,.093,.88,silver,6)
    m.beam([x,32.18,-.42],[0,31.08,0],.042,steel)
  }
  const ladder=m.at(0,0,0,angle)
  for(const x of [-.35,.35])ladder.box(x,25,2.764,.065,7.33,.071,zinc)
  for(let i=0;i<19;i++)ladder.box(0,25.34+i*.363,2.773,.743,.046,.069,steel)
  for(const y of [26,27.7,29.4,31.1]){
    ladder.beam([-.35,y,2.69],[-.352,y,3.29],.052,steel)
    ladder.beam([.35,y,2.69],[.352,y,3.29],.052,steel)
    ladder.box(0,y,3.29,.712,.051,.056,steel)
  }
}

export function exhibition(levels:number[]=[]){
  const root=new Model(),m=root.at(0,1.21+(levels[0]??0),0)
  const front=m.at(25.36,0,-10.8,2.608805)
  perimeter(front,halls,(a,w,_,j)=>{
    a.panel(0,-4,0,w,19.81,j===7?plum:blush)
    a.panel(0,-4,.012,w,4.36,granite)
    if(j>=1&&j<=4)wing(a,w,j===1||j===2)
    if(j===10)for(const y of [1.32,5.6,9.71])windowBay(a.at(0,y,0),1.17,1.77,y>9)
  })
  roof(front,halls,15.81,zinc)
  storageRoof(m.at(-15.53,0,10.36,.078))
  for(const [x,w,h] of [[-7.035,13.37,18.52],[10.555,11.27,16.15]]){
    front.box(x,15.81,-1.291,w,h-15.81,2.582,blush,zinc)
    front.box(x,h-.087,-1.281,w+.165,.168,2.86,zinc)
  }
  title(front.at(-7.015,16.39,.019),
    ['ВЫСТАВОЧНЫЕ ЗАЛЫ','ГОСУДАРСТВЕННОГО','ДАРВИНОВСКОГО','МУЗЕЯ'],9.52,.671)
  sun(front.at(10.21,11.21,.031))
  terraces(front)
  portal(front.at(2.285,0,-1.08))
  spire(m.at(37.53,0,11.87,.061))
  flight(front.at(1.24,0,0),29.92,4.86,8,[-13.75,-1.73,3.91,13.61])
  front.box(2.285,-2.99,-.57,5.285,2.989,1.19,granite,0xb7a69a)
  globe(front.at(-13.19,0,4.13))
  return root.finish('Выставочные залы Дарвиновского музея')
}
