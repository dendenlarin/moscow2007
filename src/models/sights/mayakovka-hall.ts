import {Model,TAU,glazed,lit,type Point} from './geometry.ts'
import {belt,perimeter,roof} from './courts.ts'
import {legend,sash} from './rail-detail.ts'
import {chalk,frame,glass,iron,numberLine,shade,stroke,windowPane,zinc} from './mayakovka-detail.ts'

// Контур -16682984 без выступа портика. Между пилонами фасад отступает
// на четыре метра, слева к нему примыкает старый выход «Маяковской».
const wall={p:[
  [43.12,17.06],[45.25,-14.29],[45.61,-21.35],[-27.41,-20.97],[-44.45,-21.3],
  [-44.84,-4.33],[-45.41,-4.35],[-45.62,9.15],[-44.35,9.19],[-44.4,17.33]
]}
const ash=0xc6b7a3,stone=0xdacec1,shadow=0x897f73,slate=0x494647,bronzeCap=0x5c5143,
  granite=0x3e3534,wood=0x755034,brass=0xc49b61,clay=0xc49883,
  rose=0xd2a891,biscuit=0xe0c2a3,red=0xc93430,paleGold=0xe4c18c
const sides=[-1,1]

function cornice(m:Model,w:number){
  belt(m,w,26.26,.19,.32,frame)
  belt(m,w,26.59,.23,.69,stone)
  const n=Math.round(w/.99)
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5)
    m.box(x,26.64,.339,.32,.61,.59,frame)
    m.box(x,27.04,.47,.42,.23,.74,chalk)
  }
  belt(m,w,27.23,.96,.32,chalk,zinc)
  belt(m,w,27.56,.64,.53,frame)
  belt(m,w,28.09,.75,.112,zinc)
}

// Ромбовая кладка верхней стены. Ряд за рядом меняется только смещение
// светлых камней. Тёмные квадраты в середине ромбов остаются материалом стены.
function masonry(m:Model){
  const w=66.92,n=107,dx=w/n,dy=.351
  for(let j=0;j<29;j++){
    const k=j%24,offset=Math.abs(12-k)
    for(let i=0;i<n;i++){
      const d=Math.abs(12-i%24)
      const gap=Math.min(Math.abs(d-offset),Math.abs(d+offset-12))
      if(gap<2||(i*7+j*3)%11===0)
        m.panel((i+.5)*dx-w/2,16.28+j*dy,.041,dx-.013,dy-.012,
          gap===0?biscuit:gap===1?rose:0xb98d78)
    }
  }
}

function lyre(m:Model,x:number,y:number,r:number){
  const a=m.at(x,y,.23)
  a.box(0,0,0,r*.91,.15*r,.12*r,frame)
  for(const s of sides){
    a.sweep([[.26*r*s,.08*r,0,.088*r],[.44*r*s,.33*r,0,.08*r],
      [.35*r*s,.91*r,0,.059*r],[.54*r*s,1.15*r,0,.076*r]],chalk,5)
    a.arc(.52*r*s,1.11*r,.054,.146*r,.057*r,frame,9,0,TAU)
  }
  a.panel(0,.88*r,.086,.76*r,.084*r,frame)
  for(let i=-1;i<=1;i++)a.panel(i*r*.176,.13*r,.073,.028*r,.78*r,paleGold)
}

// Свой рисунок печатных афиш. Дата, цветные полосы, инструменты и
// заголовки остаются геометрией, отдельных материалов и текстур нет.
function poster(m:Model,i:number){
  const colors=[0xf1dfbc,0x972d2d,0x43354b,0x283e51,0xefdfca,0x9c4635,0xd18f52,0x4f2528,0x973737]
  const ink=i===0||i===4||i===6?0x543234:chalk
  const face=colors[i],accent=i%3?0xe9b764:0xbe473c
  const title=['БАЛЕТ','ОРГАН','МОЦАРТ','БРАМС','АРИИ','РОЯЛЬ','СОЛО','ДЖАЗ','ВАЛЬС'][i]
  m.box(0,0,0,4.32,7.44,.103,iron)
  m.panel(0,.11,.08,4.1,7.22,face)
  for(const s of sides){
    m.box(s*2.08,7.35,0,.04,.84,.05,iron)
    m.box(s*2.08,-.29,0,.043,.33,.06,slate)
  }
  m.panel(0,6.21,.117,4.1,1.09,i%2?granite:red)
  numberLine(m,-1.37,6.42,.151,String(11+i*2),.66,chalk)
  for(let j=0;j<3;j++)m.panel(.59,6.44+j*.21,.156,2.24-.195*j,.092,paleGold)
  if(i===0||i===4){
    // Условный профиль исполнителя в круге.
    m.arc(.08,4.2,.121,1.576,0,i===0?accent:granite,22,0,TAU)
    const a=m.at(0,0,.165)
    const c=i===0?granite:chalk
    a.arc(-.104,4.656,0,.602,0,c,15,0,TAU)
    a.face(c,[-.389,4.326,.025],[.496,4.355,.025],[.686,4.598,.025],[.357,4.869,.025])
    a.panel(-.149,3.717,.025,.541,.653,c)
    a.arc(-.172,2.77,.034,1.205,0,c,12)
    for(let k=0;k<4;k++)a.arc(-.67+k*.274,4.937,.043,.236,0,c,9,0,TAU)
  }else if(i===8){
    for(let j=0;j<9;j++){
      const r=1.65-j*.156
      m.arc(0,4.09,.135,r,r-.071,j%2?chalk:accent,18,.371*j,Math.PI*1.52)
    }
  }else if(i%3===0){
    // Веер клавиш.
    for(let j=0;j<10;j++){
      const x=-1.86+.381*j,y=2.49+.117*j
      m.panel(x,y,.166,.354,1.49,j%3===0?accent:ink)
      if(j%4!==0)m.panel(x-.189,y+.67,.21,.17,.895,slate)
    }
    m.arc(.15,4.64,.145,1.34,.927,accent,16)
  }else if(i%3===1){
    m.arc(0,4.01,.138,1.61,0,0x542c26,16,0,TAU)
    lyre(m,0,2.74,2.25)
  }else{
    m.arc(.18,4.18,.122,1.47,0,accent,19,0,TAU)
    for(const s of sides){
      m.arc(.43*s,3.54,.169,.77,0,slate,12,0,TAU)
      m.arc(.28*s,4.55,.17,.57,0,slate,12,0,TAU)
    }
    stroke(m,-.18,3.13,.205,.48,5.84,.216,ink)
    stroke(m,-1.44,3.82,.226,1.22,4.73,.062,paleGold)
  }
  m.panel(0,1.37,.19,4.1,1.01,face)
  legend(m.at(0,1.64,.243),title,3.63,.536,ink)
  m.panel(0,.11,.137,4.1,1.24,ink)
  for(let j=0;j<4;j++)m.panel(0,.346+j*.211,.173,j%2?3.44:2.61,.083,face)
}

// Портик. В трёх филёнках группы музыкантов, между ними круглые
// отверстия и узкие ниши с фигурами. Формы отлиты по своим сечениям.
function relief(m:Model,i:number,h:number){
  const a=m.at(0,0,.11)
  const k=h/2.5,s=i%2?1:-1
  a.oval(.076*s,h*.843,.078,.164*k,.219*k,.151*k,frame,7)
  a.oval(.028*s,h*.901,.042,.183*k,.117*k,.138*k,stone,6)
  a.sweep([[0,.35*h,0,.268*k],[.018*s,.51*h,0,.221*k],
    [0,.686*h,0,.295*k],[.045*s,.768*h,0,.133*k]],stone,6)
  if(i%3===1){
    a.taper(-.03*s,.04,0,.83*k,h*.43,.24,.46*k,.31,stone)
    for(const t of sides)a.beam([.174*t,h*.445,.163],[.331*t,.084,.144],.056,frame)
  }else{
    for(const t of sides)a.sweep([[.136*t,h*.427,.062,.157*k],
      [.17*t,h*.23,.145,.116*k],[.254*t,.08,.113,.087*k]],stone,6)
  }
  for(const t of sides){
    const raise=t===s&&i%3===1
    const elbow:Point=[t*.366*k,h*(raise?.747:.548),.147]
    const hand:Point=[(raise?.359:i%3===0?.12:.264)*t*k,h*(raise?.938:t===s?.389:.642),.276]
    a.sweep([[t*.208*k,h*.68,.03,.11*k],[...elbow,.086*k]],frame,5)
    a.sweep([[...elbow,.086*k],[...hand,.071*k]],frame,5)
  }
  if(i%3===0){
    a.oval(.156*s,.457*h,.233,.238*k,.324*k,.124*k,frame,6)
    a.beam([.097*s,.365*h,.317],[.437*s,.762*h,.232],.057*k,shade)
  }
}

function frieze(m:Model,w:number,group=0){
  m.panel(0,0,0,w,3.14,stone)
  for(const s of sides)m.box(s*(w/2-.157),0,.085,.23,3.16,.306,frame)
  if(group){
    m.panel(0,.27,.078,w-.82,2.55,shadow)
    for(let i=-2;i<=2;i++)relief(m.at(i*.962,.31,.098),i+group+1,2.61-.129*Math.abs(i))
    for(const s of sides)m.box(0,1.54+1.316*s,.159,w-.62,.154,.28,frame)
  }else{
    m.arc(0,1.54,.068,.875,0,shade,20,0,TAU)
    m.arc(0,1.54,.136,.807,0,frame,20,0,TAU)
    m.arc(0,1.54,.166,.674,0,granite,20,0,TAU)
    m.arc(0,1.54,.192,.556,0,glazed(0x252b31),20,0,TAU)
    for(const s of sides){
      const a=m.at(s*(w/2-1.024),0,.067)
      a.panel(0,.216,0,1.18,2.71,shadow)
      relief(a.at(0,.26,.012),s>0?1:2,2.57)
      for(const t of sides)a.box(t*.579,.178,.08,.105,2.75,.181,frame)
    }
  }
}

function doors(m:Model,w:number,n:number){
  m.panel(0,0,.052,w+.38,3.55,granite)
  m.panel(0,.08,.096,w,3.28,wood)
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5)
    m.panel(x,.43,.134,w/n-.21,1.97,glazed(glass))
    m.panel(x,2.61,.144,w/n-.14,.54,glazed(0x293943))
    m.panel(x+(i%2?-.31:.31),.82,.169,.062,.61,brass)
    m.panel(x,.09,.157,w/n-.14,.18,brass)
  }
  m.box(0,3.48,.168,w+.57,.186,.48,frame)
  for(const s of sides)m.box(s*(w/2+.198),0,.082,.211,3.55,.314,stone)
}

function lamp(m:Model){
  m.box(0,-.52,.184,.236,1.073,.382,iron)
  m.box(0,-.18,.49,.61,.112,.724,iron)
  for(const s of sides){
    m.cyl(.19*s,-.127,.678,.116,.702,lit(0xffdda3),6)
    m.cyl(.19*s,.566,.678,.149,.112,bronzeCap,6,.077)
  }
}

function sign(m:Model){
  const label='КОНЦЕРТНЫЙ ЗАЛ ИМЕНИ П.И. ЧАЙКОВСКОГО',w=49.9,h=.94,dx=w/label.length
  legend(m,label,w,h,chalk)
  // В наборе вокзальных вывесок нет Ч и точек между инициалами.
  for(let i=0;i<label.length;i++){
    const x=(i+.5)*dx-w/2
    if(label[i]==='.')m.panel(x,.02,.025,.173,.173,lit(chalk))
    if(label[i]!=='Ч')continue
    m.panel(x-.274,.436,.025,.127,.53,lit(chalk))
    m.panel(x,.41,.026,.598,.132,lit(chalk))
    m.panel(x+.274,0,.025,.127,.954,lit(chalk))
  }
}

const pitch=6.136

function portico(m:Model){
  const w=56.92
  // Подъём тротуара к метро. Отметки из игровой сетки у четырёхметровой
  // галереи от +0,3 до −1,4 м относительно центра здания.
  const ground=(x:number)=>-.59-.031*x
  for(let j=0;j<10;j++){
    const x=(j-4.5)*pitch
    const y=ground(x),a=m.at(x,0,2.34)
    a.box(0,-3,0,1.69,4.52+y,1.673,granite)
    a.box(0,1.48+y,0,1.557,10.05-y,1.542,stone)
    a.box(0,1.43+y,0,1.74,.184,1.768,shadow)
    for(let k=0;k<8;k++)a.box(0,10.88-k*.935,0,1.575,.045,1.564,shadow)
    a.box(0,11.21,0,1.704,.155,1.67,ash)
    a.taper(0,11.365,0,1.686,.32,1.676,2.013,1.992,frame)
    a.box(0,11.685,0,2.136,.206,2.06,stone)
    if(j===0||j===9){
      a.panel(0,1.74+y,.806,1.139,1.86,bronzeCap)
      a.panel(0,1.86+y,.827,.968,1.594,0xb79c79)
      a.arc(0,2.719+y,.838,.425,0,iron,14,0,TAU)
    }
    // Простенки и светильники за первым рядом опор.
    const b=m.at(x,0,0)
    b.box(0,-2,.033,1.17,13.87,.29,ash)
    lamp(b.at(0,4.76,.17))
    if(j===9)continue
    const u=x+pitch/2,f=m.at(u,0,0),level=ground(u)+.38
    doors(f.at(0,level,.029),3.49,4)
    f.box(0,level-.373,.85,4.665,.203,1.76,shadow,stone)
    f.box(0,level-.17,.59,4.47,.17,1.33,shadow,frame)
    sash(f,0,4.79,3.46,5.86,true,4,stone,.061,0x596567)
    for(let i=0;i<5;i++){
      const shift=(i-2)*.547
      stroke(f,-1.34,6.27+shift,.218,1.34,8.91+shift,.055,brass)
      stroke(f,1.34,6.27+shift,.221,-1.34,8.91+shift,.055,brass)
    }
    poster(f.at(0,3.59,3.093),j)
    f.beam([-1.405,11.61,3.022],[1.405,11.61,3.022],.083,iron)
    f.box(0,11.49,3.647,.778,.18,.521,slate)
    f.panel(0,11.53,3.923,.612,.107,lit(0xffedc4))
    for(const s of sides){
      const t=1.39*s
      // Кессоны на подшивке над входами.
      f.box(t,11.67,1.841,2.63,.24,2.94,ash)
      f.box(t,11.65,1.841,2.25,.04,2.53,shadow)
      f.box(t,11.599,1.841,.52,.057,.52,lit(0xffdaa1))
    }
  }
  m.box(0,11.88,2.061,w,1.386,4.152,ash)
  m.box(0,13.26,2.108,w+.287,.29,4.373,frame)
  m.box(0,13.55,2.243,w+.574,.23,4.66,stone)
  sign(m.at(0,12.038,4.195))
  for(let j=0;j<84;j++)m.box((j-41.5)*.666,13.17,4.234,.29,.238,.417,frame)
  m.box(0,13.77,2.014,w,3.23,4.11,stone,zinc)
  const band=m.at(0,13.794,4.093)
  for(let i=0;i<9;i++)frieze(band.at((i-4)*w/9,0,0),w/9,i%3===1?(i+2)/3:0)
  for(const s of sides)frieze(m.at(w/2*s,13.794,2.056,s*Math.PI/2),4.09)
  m.box(0,16.911,2.17,w+.453,.236,4.464,frame,zinc)
  for(let j=0;j<9;j++){
    if(j%3===1)continue
    const x=(j-4)*w/9+Math.sign(4-j)*.59
    m.box(x,17.146,3.733,.734,.26,.745,frame)
    m.oval(x,17.63,3.733,.285,.275,.285,chalk)
    m.taper(x,17.84,3.733,.377,1.22,.377,.089,.089,frame)
  }
}

function awning(m:Model,w:number){
  belt(m,w,11.81,.63,.227,frame)
  belt(m,w,12.12,.84,.27,stone)
  belt(m,w,12.54,1.56,.088,zinc)
  const n=Math.round(w/1.49)
  for(let i=0;i<n;i++){
    const x=(i+.5)*w/n-w/2
    m.beam([x,11.36,.121],[x,12.547,1.55],.061,slate)
    m.box(x,12.47,.76,.072,.089,1.57,iron)
  }
}

function exit(m:Model,right:boolean){
  m.box(0,0,.151,4.14,3.54,.399,slate)
  for(let i=0;i<4;i++){
    const x=i-1.5
    m.panel(x,.06,.372,.978,2.52,frame)
    m.panel(x,.17,.399,.869,2.29,glazed(0x293d49))
    m.panel(x,.96,.433,.867,.109,brass)
    m.panel(x,.26,.43,.704,.42,0x405463)
  }
  m.panel(0,2.587,.386,4.01,.837,0x383435)
  legend(m.at(0,3.045,.422),right?'СТАНЦИЯ':'МОСКОВСКИЙ',right?1.57:2.26,.179,frame)
  legend(m.at(0,2.739,.422),right?'МАЯКОВСКАЯ':'МЕТРОПОЛИТЕН',right?2.45:2.83,.186,frame)
  windowPane(m,0,3.69,3.58,2.19,4,iron)
  for(let i=-3;i<=3;i++){
    const y=4.75+.271*i
    stroke(m,-1.69,y-.198,.191,1.69,y+.207,.043,iron)
    stroke(m,1.69,y-.198,.194,-1.69,y+.207,.043,iron)
  }
}

function metro(m:Model){
  m.panel(0,.64,.029,19.7,15.92,stone)
  for(let j=-2;j<=2;j++){
    const a=m.at(j*4.74,0,0)
    a.box(0,.45,.019,.976,11.39,.548,ash)
    a.box(0,11.49,.145,1.261,.31,.726,frame)
  }
  for(const s of sides){
    m.box(s*2.39,-.07,.56,4.21,.915,1.342,slate)
    exit(m.at(s*2.39,.845,.083),s>0)
    for(let i=0;i<2;i++){
      const x=s*(2.37+i*4.74)
      for(const j of sides)windowPane(m,x+.934*j,8.05,1.4,2.3)
      windowPane(m,x,13.43,2.314,2.35,3,chalk)
    }
    for(const j of sides)windowPane(m,7.11*s+.934*j,4.54,1.4,2.26)
  }
  // Красная литера на кронштейне между двумя чёрными фризами.
  const a=m.at(0,4.81,.61)
  for(const s of sides){
    a.beam([s*.674,0,0],[s*.386,.947,0],.194,lit(red),.113)
    a.beam([s*.391,.938,0],[0,.106,0],.18,lit(red),.121)
    a.box(s*.658,0,0,.374,.104,.128,lit(red))
    a.box(s*.328,.073,-.24,.091,.077,.496,iron)
  }
  awning(m,19.72)
  belt(m,19.72,16.33,.291,.312,frame)
  for(let j=-1;j<=1;j++){
    const x=j*4.74
    m.arc(x,14.61,.137,.814,.671,chalk,19,0,TAU)
    for(let i=0;i<8;i++){
      const u=i*TAU/8
      m.arc(x+.392*Math.cos(u),14.61+.392*Math.sin(u),.176,.224,0,frame,7,0,TAU)
    }
  }
  m.panel(0,16.65,.048,10.96,9.61,frame)
  for(let i=0;i<6;i++){
    const center=i>0&&i<5,x=(i-2.5)*(center?2.567:3.296)
    const f=m.at(x,0,center?.057:0)
    for(const y of [17.21,20.54])windowPane(f,0,y,1.482,2.023,2,chalk)
    if(i!==2&&i!==3)windowPane(f,0,23.93,1.39,1.74,2,chalk)
    if(!center)continue
    f.panel(0,19.421,.096,2.103,.788,shadow)
    for(const s of sides){
      f.arc(s*.47,19.819,.135,.329,.181,frame,9,0,TAU)
      stroke(f,.192*s,19.474,.167,.703*s,20.126,.074,chalk)
    }
    f.arc(0,19.812,.17,.28,0,stone,9,0,TAU)
  }
  for(let j=-2;j<=2;j++){
    const x=j*2.567,h=Math.abs(j)===2?9.53:6.16
    m.box(x,16.712,.179,.241,h,.341,chalk)
    m.box(x,16.69,.184,.546,.253,.484,stone)
    if(Math.abs(j)<2)m.box(x,22.626,.271,.496,.254,.416,stone)
  }
  for(const s of sides){
    const x=s*1.2835
    m.arc(x,22.798,.179,1.326,1.181,stone,18)
    lyre(m,x,22.836,.863)
  }
  m.arc(0,23.22,.177,2.733,2.542,stone,27)
  m.arc(0,24.872,.249,.833,0,glass,22,0,TAU)
  m.arc(0,24.872,.289,.864,.663,chalk,22,0,TAU)
  m.panel(-8.14,3.855,.247,2.185,.626,0x324664)
  numberLine(m,-8.14,4.006,.277,'4',.312,chalk)
}

function endBay(m:Model){
  m.panel(0,.082,.043,10.892,16.518,stone)
  awning(m,10.86)
  for(let j=-2;j<=2;j++){
    const x=j*2.147
    if(j%2)m.arc(x,14.73,.091,.697,.572,frame,18,0,TAU)
    else m.panel(x,13.56,.089,1.65,2.38,ash)
    m.box(x-1.052,13.25,.096,.162,3,.19,frame)
    m.box(x-1.061,.088,.071,.132,11.69,.153,ash)
  }
  doors(m.at(0,-1.311,.121),2.73,2)
  m.arc(0,1.41,.349,1.965,1.784,frame,18)
  for(const s of sides)windowPane(m.at(0,0,.084),s*3.732,1.417,1.314,2.38)
}

function ticketWindows(m:Model,w:number,n:number){
  // Со стороны Тверской за узкими простенками чередуются афишные окна и кассы.
  for(let j=0;j<n;j++){
    const dx=w/n,x=(j+.5)*dx-w/2
    m.box(x-dx/2+.24,.17,.13,.555,11.53,.39,stone)
    if(j===0)doors(m.at(x,1.839,.025),2.46,2)
    else{
      m.box(x,1.51,.075,dx-.88,2.81,.344,bronzeCap)
      m.panel(x,1.716,.268,dx-1.14,2.39,glazed(glass))
      for(let k=0;k<4;k++){
        const u=(k-1.5)*(dx-1.29)/4
        m.panel(x+u,1.91,.307,(dx-1.69)*.25,1.936,(j+k)%3?frame:0xb0634e)
        m.panel(x+u,3.212,.339,(dx-2.14)*.25,.287,(j+k)%3?red:chalk)
        for(let l=0;l<3;l++)m.panel(x+u,2.17+.197*l,.354,(dx-2.31)/4,.077,shade)
      }
    }
    for(const y of [4.93,8.51])for(const s of sides)windowPane(m,x+s*dx*.193,y,dx*.262,2.07)
    windowPane(m,x,13.61,2.26,2.19,3)
    for(const y of [17.29,20.66,24.02])windowPane(m,x,y,1.66,1.951,2)
  }
  awning(m,w)
}

function serviceWall(m:Model,w:number,side:boolean){
  if(w<2.8)return
  const n=Math.max(1,Math.floor(w/(side?5.59:4.08)))
  for(let i=0;i<n;i++){
    const x=(i+.5)*w/n-w/2
    for(let j=side?2:0;j<6;j++){
      const y=5.48+j*3.59
      if(side){
        for(const s of sides)windowPane(m,x+s*1.04,y,1.34,1.86)
      }else{
        m.panel(x,y-.07,.05,1.717,2.13,stone)
        m.panel(x,y,.081,1.516,1.951,glazed(glass))
        m.panel(x,y,.109,.074,1.951,frame)
      }
    }
    if(i%3===0)m.box(x-w/n*.41,.24,.137,.152,25.9,.196,zinc)
    if(!side&&i%5===1)doors(m.at(x,1.531,0),2.24,2)
  }
}

function cover(m:Model){
  roof(m,wall,27.56,zinc)
  // Низкая фальцевая кровля над фермами зала и вентиляционные тумбы.
  m.taper(4.21,27.54,-1.96,64.7,1.29,31.72,54.3,13.07,0x899190,zinc)
  for(let i=-9;i<=9;i++){
    const x=4.21+i*2.844
    for(const s of sides)m.beam([x,27.589,-1.96+15.78*s],[x,28.87,-1.96+6.46*s],.074,zinc)
  }
  for(const x of [-35.29,38.94]){
    m.box(x,27.55,-4.91,5.37,1.653,13.64,ash)
    m.box(x,29.194,-4.91,5.72,.206,13.9,zinc)
    for(let j=-1;j<=1;j++){
      const a=m.at(x,0,-4.91+3.68*j,Math.sign(x)*Math.PI/2)
      a.panel(0,28.11,2.702,2.57,.82,slate)
      for(let k=0;k<4;k++)a.panel(0,28.198+.187*k,2.733,2.57,.05,shadow)
    }
  }
}

export function tchaikovskyHall(){
  const m=new Model()
  perimeter(m,wall,(a,w,_,i)=>{
    a.panel(0,-3,0,w,31.09,ash)
    a.panel(0,-3,.014,w,4.562,granite)
    a.panel(0,16.256,.014,w,10.03,clay)
    cornice(a,w)
    if(i===0){
      // Начало координат этой стены находится на 64 см левее оси габарита.
      masonry(a.at(10.27,0,0))
      metro(a.at(-33.92,0,0))
      portico(a.at(4.411,0,0))
      endBay(a.at(38.33,0,0))
      for(const s of sides)for(let k=0;k<11;k++)
        a.panel(s*(w/2-.397),16.33+k*.903,.061,.791,.453,frame)
    }else if(i===5||i===7||i===9){
      ticketWindows(a,w,i===5?4:i===7?3:2)
    }else serviceWall(a,w,i<3)
  })
  cover(m)
  return m.finish('Концертный зал имени П. И. Чайковского')
}
