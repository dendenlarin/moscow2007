import {gateLines as lines,gateRows as rows} from '../../world/site-bases.ts'
import {Model, TAU, glazed, lit, type Point} from './geometry.ts'
import {inscription} from './gorky-letters.ts'

const pi=Math.PI, sides=[-1,1]
const stone=0xd4c9b8, milk=0xece2cf, trim=0xe1d6c3, ochre=0xc4b49f, shade=0x9a8b7b
const granite=0x906f62, bronze=0x39342e, iron=0x302f2c, gild=0xb88d51, roof=0x726e66
const glass=0x435762, lamp=lit(0xffe6ac)

// Оси отсчитываются от середины прохода. По Z идут четыре ряда колонн,
// далее в сторону Крымского Вала выступают дуги касс и уличная ограда.
export const gateSamples:number[][]=[]
function mark(x:number,z:number){
  return {x,z,i:gateSamples.push([x,z])-1}
}
const origin=mark(0,0)
const columns=lines.flatMap(x=>rows.map(z=>mark(x,z)))
const flanks=sides.map(s=>{
  const u=s<0?-57:51,v=s<0?53.4:54.5
  return {s,u,v,pier:mark(s*25.2,0),light:mark(s*9.5,20),
    office:mark(u,0),arc:mark(u+s*18.7,v-18.7),corner:mark(u+s*32.4,v),end:mark(s*115.5,v)}
})

function shaft(m:Model,y:number,front:boolean){
  m.box(0,y-.48,0,1.79,.72,1.79,shade,trim)
  m.lathe(0,0,[[y+.23,.87],[y+.39,.87],[y+.48,.735],[y+.59,.704],
    [6.8,.676],[12.52,.62],[12.61,.705],[12.75,.71],[13.07,.938],[13.14,.938]],
    12,(_,j)=>[ochre,trim,stone,stone,stone,shade,trim,ochre,milk][j],pi/12,false)
  m.box(0,13.12,0,2.04,.26,2.04,trim)
  if(!front)return
  // Бра на уличном ряду. По низу стволов виден шов гранитной облицовки.
  m.cyl(0,y+2.35,0,.71,.043,shade,12)
  m.box(0,7.53,.687,.47,.86,.21,bronze)
  m.taper(0,7.6,.849,.29,.71,.136,.42,.236,lamp)
  m.box(0,8.28,.833,.57,.11,.39,iron)
}

function coat(f:Model){
  // Плита, гирлянды, рельеф знамён и венок над датой постройки.
  f.panel(0,5.18,.024,6.18,7.52,ochre)
  f.panel(0,5.36,.052,5.91,7.24,stone)
  f.box(0,5.22,.13,6.38,.22,.52,milk)
  f.box(0,5.43,.17,5.66,.25,.49,ochre)
  for(const s of sides){
    for(let i=0;i<3;i++){
      const x=s*(2.58-i*.34)
      f.face(i%2?stone:trim,[x-.19,6.1,.19],[x+.19,6.1,.19],
        [x+.19+s*.35,12.41-i*.16,.28],[x-.19+s*.35,12.41-i*.16,.28])
      f.arc(s*(2.02-i*.39),6.82,.26+i*.014,1.04,.86,milk,7,pi,pi)
    }
    f.beam([s*.65,7.5,.22],[s*2.9,12.44,.22],.11,milk)
  }
  f.arc(0,10.06,.27,2.21,0,shade,24,0,TAU)
  f.arc(0,10.08,.29,2.13,0,trim,24,0,TAU)
  f.arc(0,10.08,.32,1.65,0,stone,22,0,TAU)
  for(let i=0;i<22;i++){
    const a=TAU*i/22,x=1.92*Math.cos(a),y=10.08+1.92*Math.sin(a)
    f.face(i%2?milk:ochre,[x-.21,y,.36],[x,y-.235,.47],[x+.21,y,.36],[x,y+.235,.47])
  }
  f.star(0,12.33,.36,.38,milk)
  f.arc(0,10.17,.42,.9,.664,milk,14,pi*.95,pi*1.23)
  f.beam([-.85,9.21,.42],[.43,10.91,.42],.166,trim)
  f.beam([-.41,10.51,.49],[.66,9.63,.49],.19,milk)
  f.beam([-.64,10.31,.48],[-.13,10.91,.48],.3,milk)
  f.box(0,6.96,.29,3.86,1.03,.39,milk)
  f.box(0,7.95,.32,4.05,.14,.53,ochre)
  inscription(f.at(0,7.19,.503),'1955',2.52,.56,shade)
}

function pylon(m:Model,y:number){
  m.box(0,y-.77,0,9.76,1.03,13.31,shade)
  m.box(0,y+.24,0,9.7,17.47-y,13.22,stone)
  m.box(0,13.35,0,9.92,.17,13.46,trim)
  m.box(0,14.4,0,10.32,.42,13.83,ochre)
  m.box(0,14.82,0,10.63,.26,14.14,milk)
  m.box(0,15.08,0,10.96,.53,16.06,trim,roof)
  m.box(0,17.7,0,10.04,.31,13.66,trim)
  m.box(0,18,0,10.51,.3,14.15,milk,roof)
  for(let i=0;i<3;i++){
    const w=5.84-.96*i,d=7.92-1.32*i,h=18.3+1.1*i
    m.box(0,h,0,w,1.02,d,stone)
    m.box(0,h+1.02,0,w+.12,.08,d+.12,trim,roof)
  }
  m.walls(9.7,13.22,(a,w,i)=>{
    for(let j=1;j<=9;j++)a.panel(0,j*1.352,.011,w,.027,0xb7aa98)
    for(const s of sides)a.box(s*(w/2-.424),y+.21,.043,.76,13.14-y,.139,trim)
    a.panel(0,15.93,.028,w*.68,1.46,ochre)
    for(let j=-1;j<=1;j++){
      const r=w*.103
      a.arc(j*r*2,17.25,.071,r,r-.18,trim,9,pi,pi)
      a.arc(j*r*2-r,17.17,.093,.173,0,milk,8,0,TAU)
    }
    if(i%2){
      a.archPanel(0,y+.44,.051,5.28,11.86-y,shade,15)
      a.archPanel(0,y+.62,.078,4.87,11.43-y,glazed(glass),15)
      for(let j=-3;j<=3;j++)a.panel(.66*j,y+.64,.118,.098,10.93-y-j*j*.111,trim)
      for(const h of [3.05,4.91,7.13,9.54])a.panel(0,h,.138,4.96,.163,trim)
      for(const s of sides)a.panel(s*1.08,y+.54,.171,2.07,2.51-y,bronze)
    }else{
      coat(a)
      a.box(0,.42,.109,2.94,4.43,.258,ochre)
      a.panel(0,.66,.26,2.44,4.01,trim)
      a.box(0,4.83,.21,3.44,.27,.54,trim)
      for(let n=0;n<3;n++)a.panel(0,.71+n*1.29,.29,2.22,1.23,stone)
    }
  })
}

function cartouche(m:Model){
  // Потемневшая медь на фоне неба. В 2009-м на крыше ещё нет
  // стеклянных ограждений и павильона смотровой площадки.
  const dark=0x282b29,patina=0x3c453d,rim=0x555345
  m.box(0,0,0,11.7,.34,1.26,dark)
  m.box(0,.33,0,10.6,.32,.96,bronze)
  m.around(2,.38,f=>{
    for(const s of sides)for(let i=0;i<5;i++){
      const x=s*(4.17-i*.63),t=1.48+i*.34,z=.06*i
      const low:Point=[x*.68,.55,z],edge:Point=[x+s*.91,t+.29,z]
      const high:Point=[x-s*.11,t-.09,z+.43],foot:Point=[x*.77+s*.88,.55,z+.12]
      if(s>0)f.face(patina,low,foot,edge,high)
      else f.face(patina,foot,low,high,edge)
      f.beam(low,edge,.134,rim)
      f.arc(x*.67,1.18,.376+i*.011,.975,.705,dark,7,pi,pi)
    }
    f.arc(0,1.72,.54,1.44,0,dark,24,0,TAU)
    f.arc(0,1.72,.57,1.29,1.13,rim,24,0,TAU)
    f.arc(0,1.72,.59,1.04,0,patina,24,0,TAU)
    f.star(0,1.79,.64,.86,bronze,.27)
    f.star(0,3.015,.64,.278,rim)
  })
}

function entablature(m:Model){
  m.box(0,13.36,0,40.86,1.064,11.26,stone)
  m.box(0,14.4,0,40.83,.47,12.31,ochre)
  m.box(0,14.86,0,40.94,.28,13.14,milk)
  m.box(0,15.11,0,40.81,.5,14.14,trim,roof)
  m.box(0,15.6,0,40.86,2.13,11.24,stone)
  m.box(0,17.7,0,40.93,.32,11.75,trim)
  m.box(0,18,0,40.88,.304,12.16,milk,roof)
  m.around(2,0,f=>{
    // Зубцы и полоса надписи между накладными венками на аттике.
    for(let i=-66;i<=66;i++){
      const outer=Math.abs(i)>43
      f.box(.45*i,14.56,outer?7.34:6.37,.253,.313,.58,trim)
    }
    for(const x of lines){
      f.arc(x,16.62,5.657,.782,.57,shade,12,0,TAU)
      f.arc(x,16.66,5.686,.722,.53,trim,12,0,TAU)
      if(Math.abs(x)<4)continue
      const a=f.at(x,18.3,5.03)
      a.box(0,0,0,1.39,.84,.92,stone)
      a.archPanel(0,0,.481,1.38,1.66,trim,10)
      a.arc(0,.973,.531,.491,.354,ochre,9,0,TAU)
      a.lathe(0,0,[[.8,.69],[1.28,.62],[1.63,.25],[1.68,0]],8,stone,0,false,.7)
    }
    f.panel(0,15.94,5.71,16.13,1.44,ochre)
    f.panel(0,16.01,5.727,15.93,1.3,trim)
    inscription(f.at(0,16.78,5.755),'ЦЕНТРАЛЬНЫЙ ПАРК КУЛЬТУРЫ И ОТДЫХА',15.18,.41,shade)
    inscription(f.at(0,16.24,5.755),'ИМЕНИ М ГОРЬКОГО',7.4,.344,shade)
    cartouche(f.at(0,18.3,4.91))
  })
  for(const x of lines)m.box(x,13.15,0,1.38,.24,11.08,ochre)
  for(let i=-3;i<=3;i++)for(const z of [-3.26,0,3.26]){
    const a=m.at(i*5.96,0,z)
    a.box(0,13.287,0,4.19,.087,2.96,ochre)
    a.cyl(0,13.232,0,1.317,.069,trim,12)
    a.cyl(0,13.184,0,.892,.053,stone,12)
    a.cyl(0,13.061,0,.296,.147,lamp,8)
  }
}

function grille(m:Model,w:number,h:number){
  // Сквозная решётка. Рама объёмная, узкий прокат и круглые накладки
  // видны с обеих сторон даже у полностью распахнутой створки.
  for(const s of sides)m.box(s*(w/2-.056),0,0,.112,h,.126,iron)
  for(const y of [.23,h-.35])m.box(0,y,0,w,.114,.135,iron)
  m.around(2,.025,f=>{
    const n=Math.floor(w/.295)
    for(let i=1;i<n;i++){
      const x=w*(i/n-.5)
      f.panel(x,.07,0,.052,h-.086,iron)
      f.face(iron,[x-.085,h-.065,0],[x+.085,h-.065,0],[x,h+.19,0])
    }
    for(const y of [.57,h-.74])f.panel(0,y,.031,w,.078,bronze)
    f.arc(0,h*.49,.04,.62,.532,iron,14,0,TAU)
    f.arc(0,h*.49,.054,.394,.326,gild,12,0,TAU)
    for(const s of sides)for(const y of [.435,h-.498]){
      const u=s*.34*w
      f.face(iron,[u-.24,y,.05],[u,y-.16,.05],[u+.24,y,.05],[u,y+.16,.05])
    }
  })
}

function fence(m:Model,from:number,to:number,y1:number,y2:number,count:number,street:boolean){
  const dx=(to-from)/count,dy=(y2-y1)/count
  for(let i=0;i<=count;i++){
    const x=from+i*dx,y=y1+i*dy
    if(street||i<count){
      const a=m.at(x,y,0)
      a.box(0,-.55,0,.83,4.44,.83,stone)
      a.box(0,-.51,0,1.05,1.15,1.05,shade)
      a.box(0,3.8,0,1.064,.257,1.064,trim)
      a.taper(0,4.04,0,.97,.45,.97,.59,.59,ochre)
      a.oval(0,4.61,0,.215,.305,.215,bronze,5)
    }
    if(i===count)continue
    const span=Math.abs(dx)
    if(street)m.box(x+dx/2,y-.5,0,span,.78,.49,shade,trim)
    grille(m.at(x+dx/2,y+dy/2+(street?.28:.124),0),span+.016,street?3.29:3.88)
  }
}

function torch(m:Model){
  m.box(0,-.68,0,2.38,1.17,2.38,granite)
  m.box(0,.48,0,1.94,.39,1.94,granite)
  m.taper(0,.87,0,1.81,.18,1.81,1.46,1.46,granite)
  m.lathe(0,0,[[1.04,.523],[1.27,.517],[1.41,.331],[1.72,.23],
    [3.28,.153],[3.56,.334],[3.82,.238],[4.51,.112]],8,iron)
  m.around(4,0,f=>{
    f.beam([0,3.46,.13],[0,3.69,.75],.096,iron)
    f.beam([0,3.69,.75],[0,3.91,.75],.094,iron)
    f.cyl(0,3.82,.75,.22,.13,bronze,7)
    f.oval(0,4.21,.75,.267,.369,.267,lamp,7)
  },pi/4)
  m.oval(0,4.95,0,.367,.486,.367,lamp,8)
  m.cyl(0,5.386,0,.102,.164,bronze,6,.035)
}

function bunting(m:Model){
  // Растяжки мелких вымпелов по фотографиям периода платного входа.
  const colors=[0xd15d49,0xeab540,0x469692,0x46709d,0xbc4d65]
  for(let i=-3;i<=3;i++){
    const point=(k:number):Point=>[i*5.79+(k-6)*.482,11.86-.48*Math.sin(k*pi/12),3.36]
    for(let k=0;k<12;k+=3)m.beam(point(k),point(k+3),.032,bronze)
    for(let k=0;k<12;k++){
      const a=point(k),b=point(k+1),c:Point=[a[0]+.21,a[1]-.554,3.435]
      const paint=colors[(k+i+5)%colors.length]
      m.face(paint,b,a,c)
      m.face(paint,a,b,c)
    }
  }
}

function poster(m:Model){
  // Полукруглый щит на створке. Оформление условное.
  m.box(0,1.72,0,2.28,2.25,.128,iron)
  m.panel(0,1.86,.079,2.04,1.98,milk)
  const paint=[0xd69537,0x356880,0x9e4646,0x528a81]
  for(let i=0;i<8;i++)m.arc(0,3.97,.086,1.17,0,paint[i%4],2,i*pi/8,pi/8)
  m.arc(0,3.97,.113,.481,0,ochre,10)
  m.panel(0,3.21,.104,1.89,.48,paint[2])
  inscription(m.at(0,3.315,.138),'АФИША',1.57,.267,trim)
  for(let i=0;i<3;i++)m.panel(0,2.15+.314*i,.117,1.64-.24*i,.15,paint[i])
}

function swag(f:Model,w:number){
  const p=(j:number,h:number):Point=>[(j/6-.5)*w,5.851+h-.32*Math.sin(pi*j/6),.036]
  for(let i=0;i<6;i++)f.face(i%2?trim:milk,p(i,.346),p(i+1,.346),p(i+1,.565),p(i,.565))
  f.arc(-w/2,6.18,.06,.192,0,milk,7,0,TAU)
}

function sideWindow(f:Model,x:number){
  f.archPanel(x,.61,.038,1.34,4.27,shade,7)
  f.archPanel(x,.77,.067,1.08,3.98,glazed(glass),7)
  f.panel(x,.75,.098,.082,3.94,trim)
  for(let j=0;j<3;j++)f.panel(x,1.47+j*1.36,.109,1.11,.079,ochre)
  f.panel(x,.55,.119,1.48,.154,milk)
}

function pavilion(m:Model,w:number,d:number){
  m.box(0,-1.81,0,w,9.21,d,stone,roof)
  m.box(0,-1.91,0,w+.124,2.18,d+.124,shade)
  m.box(0,5.624,0,w+.24,.202,d+.24,trim)
  m.box(0,6.81,0,w+.61,.26,d+.61,milk)
  m.box(0,7.32,0,w+.18,.115,d+.18,trim,roof)
  m.walls(w,d,(f,length,i)=>{
    const n=length>14?6:2
    for(let j=0;j<n;j++){
      const step=length/n,x=(j+.5)*step-length/2
      swag(f.at(x,0,0),step)
      if(i%2&&length>14||length<14&&j===0)sideWindow(f,length>14?x:0)
    }
  })
}

function cashiers(m:Model,w:number,k:number){
  m.panel(0,2.45,.032,w-.5,2.41,ochre)
  m.panel(0,2.56,.056,w-.69,2.18,trim)
  m.panel(0,2.24,.069,w-.27,.101,shade)
  for(let j=-1;j<=1;j++){
    const x=j*w*.296
    m.panel(x,.97,.061,.9,1.08,shade)
    m.panel(x,1.058,.09,.736,.914,k%3===0&&j!==0?roof:glazed(0x405052))
    for(const s of sides)m.panel(x+s*.155,1.086,.12,.044,.849,bronze)
    m.panel(x,1.589,.126,.747,.063,bronze)
    m.panel(x,1.101,.14,.31,.23,iron)
    m.box(x,.948,.14,.931,.082,.347,trim)
  }
  if(k%2===0){
    m.panel(0,3.13,.089,2.36,.81,0x85443a)
    inscription(m.at(0,3.346,.128),'КАССА',1.98,.411,lit(0xf7deaf))
  }
}

// Сечение одного звена крыла. Общие границы по радиусу исключают
// просветы между соседними пролётами и ступеньки на кромке карниза.
const half=pi/36,cs=Math.cos(half),sn=Math.sin(half)
function sector(m:Model,r:number,back:number,y:number,h:number,c:number,top=c){
  const u=r*sn,v=back*sn,a=-r*cs,b=-back*cs
  m.panel(0,y,a,2*u,h,c)
  m.face(c,[v,y,b],[-v,y,b],[-v,y+h,b],[v,y+h,b])
  m.face(top,[-u,y+h,a],[u,y+h,a],[v,y+h,b],[-v,y+h,b])
  m.face(c,[-v,y,b],[v,y,b],[u,y,a],[-u,y,a])
}

function wing(m:Model,s:number,v:number,armY:number,endY:number){
  // В центре кривизны Z = 0. Прямые крылья касс различаются по
  // длине и посадке, за ними вдоль площади идут девять пролётов.
  pavilion(m.at(0,0,-v+11.82),8.36,28.59)
  pavilion(m.at(s*32.58,0,.33),9.78,9.28)
  for(const j of [0,1]){
    const a=m.at(0,0,0,-s*pi/2*j).at(s*(j?1.93:-1.93),0,-28.3)
    a.box(0,-1.75,0,4.04,9.14,10.76,stone,roof)
    a.box(0,5.649,0,4.45,1.26,11.02,ochre)
    a.box(0,6.84,0,4.73,.226,11.35,trim)
  }
  for(let i=0;i<9;i++){
    const a=m.at(0,0,0,-s*half*(2*i+1))
    sector(a,26.67,32.23,-1.84,7.49,stone)
    sector(a,26.58,32.31,-1.88,2.18,shade)
    sector(a,22.94,32.39,5.63,.19,trim)
    sector(a,23.12,32.25,5.82,1.04,ochre)
    sector(a,22.77,32.56,6.86,.24,milk)
    sector(a,23.18,32.14,7.1,.3,stone,roof)
    const f=a.at(0,0,-26.67*cs)
    if(i===0||i===8){
      f.panel(0,-.52,.033,2.48,3.39,shade)
      f.panel(0,-.37,.06,2.12,3.12,0x53392a)
      for(const j of sides)f.panel(j*.515,1.086,.09,.848,1.49,glazed(glass))
      f.arc(0,4.14,.051,.77,0,trim,12,0,TAU)
      f.arc(0,4.14,.07,.63,0,glazed(glass),12,0,TAU)
    }else cashiers(f,2*26.67*sn,i)
    swag(a.at(0,0,-23.12*cs),2*23.12*sn)
    sideWindow(a.at(0,0,-32.23*cs,pi),0)
    a.box(0,5.55,-24.78,3.41,.11,2.88,ochre)
    a.cyl(0,5.494,-24.78,.41,.097,lamp,7)
  }
  for(let i=0;i<=9;i++){
    const a=m.at(0,0,0,-s*half*i*2)
    const y=(i<5?armY*(1-i/5):endY*(i-5)/4)
    a.lathe(0,-23.47,[[y-.75,.432],[y+.21,.432],[y+.34,.343],[5.265,.28],
      [5.5,.457],[5.64,.457]],8,trim,pi/8,false)
    a.box(0,5.49,-23.47,.96,.16,.96,milk)
    a.lathe(0,-23.71,[[7.38,.36],[7.54,.352],[7.76,.266],[8.03,0]],6,trim,0,false)
  }
}

// Середина общего габарита ограды и крыльев смещена к Садовому.
export const gateOffset=25.8725
export function parkGate(levels:number[]=[]){
  const base=levels[origin.i]??0
  const grade=(p:typeof origin)=>(levels[p.i]??base)-base
  const root=new Model(),m=root.at(0,base,-gateOffset)
  for(const p of columns)shaft(m.at(p.x,0,p.z),grade(p),p.z===4.6)
  for(const {s,u,v,pier,light,office,arc,corner,end} of flanks){
    const y=grade(pier),a=grade(arc)
    pylon(m.at(pier.x,0,0),y)
    for(const z of rows){
      m.box(s*20.17,y-.45,z,1.071,13.58-y,1.58,trim)
      m.box(s*20.2,13.1,z,1.54,.27,2.03,milk)
    }
    torch(m.at(light.x,grade(light),light.z))
    // Устои у крайних пролётов соединены решёткой. Все пять пролётов
    // между рядами круглых колонн сквозные от площади до парка.
    grille(m.at(s*17.71,y+.137,0),5.24,4.621)
    poster(m.at(s<0?-17.71:9.03,y,.137))
    // У боковых калиток промежуток до первого каменного столба свободен.
    grille(m.at(s*30.29,y+.15,0,pi/2),2.88,3.93)
    fence(m,s*33.8,u-s*4.12,y,grade(office),s<0?4:3,false)
    wing(m.at(u,a,v),s,v,grade(office)-a,grade(corner)-a)
    fence(m.at(0,0,v),u+s*37.52,end.x,grade(corner),grade(end),s<0?5:6,true)
  }
  for(let i=0;i<lines.length;i++){
    const y=(grade(columns[i*4+1])+grade(columns[i*4+2]))/2
    grille(m.at(lines[i],y+.136,0,pi/2),3.29,4.621)
  }
  entablature(m)
  bunting(m)
  return root.finish('Главный вход в Парк Горького')
}
