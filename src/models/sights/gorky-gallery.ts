import {Model, glazed, lit} from './geometry.ts'
import {perimeter, roof} from './courts.ts'
import {inscription} from './gorky-letters.ts'

const pi=Math.PI,sides=[-1,1]
const marble=0xe6e1d6,cream=0xf0ebdc,cement=0xbcb7ab,shade=0x938f86,granite=0x817b73
const metal=0x536069,ink=0x333c42,light=0xb0b8b8,glass=0x45616e,slate=0x707578
const burgundy=0x8e3231,red=0xb32726,lamp=lit(0xffedc5)
const slabs=[0xe1ddd3,0xe6e2d9,0xe5e1d8,0xe9e5db,0xe6e3d8,0xe2dfd5,0xe5e1d4]

// Длинная ось X направлена к Садовому. Центр основного объёма сдвинут
// к набережной относительно габарита с козырьком Третьяковской галереи.
const half=127.72,river=53.92,park=-40.74,middle=(river+park)/2
const inset=6.9,sill=7.94,crown=13.29,parapet=25.96
const elevations=[
  {x:0,z:river,r:0,w:2*half,n:30},
  {x:half,z:middle,r:pi/2,w:river-park,n:11},
  {x:0,z:park,r:pi,w:2*half,n:30},
  {x:-half,z:middle,r:-pi/2,w:river-park,n:11}
]
// На торцах у воды перепад рельефа достигает двух метров. Снимаем
// отметки под каждой опорой, верхние плиты имеют общую горизонталь.
export const gallerySamples=elevations.flatMap(({x,z,r,w,n})=>
  Array.from({length:n},(_,i)=>{
    const u=(i/n-.5)*(w-1.6)
    return [x+u*Math.cos(r)-.8*Math.sin(r),z-u*Math.sin(r)-.8*Math.cos(r)]
  }))

function column(m:Model,x:number,y:number){
  m.lathe(x,-.8,[[y-.669,.591],[y+.169,.591],[y+.216,.535],[6.26,.535]],10,
    (_,j)=>j?marble:granite,pi/10,false)
  m.lathe(x,-.8,[[sill-.04,.505],[crown+.04,.505]],10,cream,pi/10,false)
}

function fins(m:Model,x:number,w:number,k:number,colored:boolean){
  const y=9.976,h=crown-y
  const blinds=[0x6d8294,0xa44a45,0xc3a343,0x577696]
  m.panel(x,sill,-.84,w,2.1,colored?blinds[k%4]:glazed(k%3?0x87a0a9:0x9ca9a5))
  m.panel(x,y,-.866,w,h,k%4===0?glazed(glass):0x586875)
  for(let i=1;i<4;i++)m.panel(x-w/2+i*w/4,sill,-.714,.123,2.07,cement)
  for(let i=0;i<10;i++){
    const a=x+w*(i/10-.45)
    // У каждой солнцезащитной ламели видны кромка и две боковины.
    m.face(shade,[a-.132,y,-.186],[a+.08,y,-.825],[a+.08,crown,-.825],[a-.132,crown,-.186])
    m.face(cement,[a+.009,y,-.829],[a-.259,y,-.186],[a-.259,crown,-.186],[a+.009,crown,-.829])
    m.panel(a-.196,y,-.185,.128,h,marble)
  }
}

function cladding(m:Model,x:number,w:number,k:number,corner:boolean,strip:boolean){
  if(corner){
    m.panel(x,crown,-.223,w,parapet-crown,glazed(0x56727e))
    for(let i=-2;i<=2;i++)m.panel(x+i*w*.183,crown,-.097,.154,12.61,light)
    for(let j=0;j<4;j++)m.panel(x,crown+j*3.06,-.071,w,j===0?.34:.53,metal)
    return
  }
  const bottom=strip?16.83:crown
  if(strip){
    m.panel(x,crown,-.19,w,3.55,glazed(0x4d626b))
    for(let j=-2;j<=2;j++)m.panel(x+j*w/5,crown,-.053,.23,3.55,cement)
    m.box(x,crown,-.111,w,.563,.26,marble)
    m.box(x,16.33,-.105,w,.51,.26,marble)
  }
  const dy=(parapet-bottom)/3
  m.panel(x,bottom,-.074,w,parapet-bottom,cement)
  for(let j=0;j<3;j++)for(let i=0;i<4;i++){
    const tone=slabs[(3*i+j+k*(j+1))%slabs.length]
    m.panel(x+w*(i-1.5)/4,bottom+dy*j,0,w/4-.045,dy-.052,tone)
  }
}

function arcade(m:Model,w:number,n:number,i:number){
  const step=(w-2*inset)/n
  m.panel(0,-3.69,-inset,w-2*inset,10.03,ink)
  m.panel(0,-3.81,.06-inset,w-2*inset,4.05,granite)
  for(let k=0;k<n;k++){
    const x=(k+.5-n/2)*step
    const service=i===3&&(k===2||k===3||k===7)
    const solid=i===0&&k%7===2||i===2&&(k===8||k===16||k===23)||i===3&&k%4===1
    const f=m.at(x,0,-inset)
    if(service||solid){
      f.panel(0,.21,.122,step,6.1,solid?cement:slate)
      if(service){
        f.panel(0,.3,.155,step-.81,4.21,metal)
        for(let l=0;l<9;l++)f.panel(0,.548+.439*l,.19,step-.81,.08,shade)
      }else for(let j=-1;j<=1;j++)f.panel(j*step/3,.28,.151,.068,6,shade)
      continue
    }
    for(let j=0;j<4;j++){
      const tint=[0x3e515d,0x52636c,glass,0x39505d][(k+j*3)%4]
      const u=(j-1.5)*step/4
      f.panel(u,.314,.092,step/4-.157,5.83,(j+k+i)%3?glazed(tint):tint)
      f.panel(u,4.43,.101,step/4-.159,1.58,0x657981)
      f.panel(u-step/8,.276,.138,.093,5.94,light)
    }
    f.panel(0,2.795,.142,step,.155,metal)
    f.panel(0,4.35,.146,step,.137,metal)
    if(k%2===1){
      m.box(x,6.097,-3.53,2.31,.116,.398,lamp)
      m.box(x,6.201,-3.53,2.45,.103,.525,metal)
    }
  }
}

function facade(f:Model,w:number,n:number,i:number,levels:number[],start:number){
  const step=(w-1.6)/n
  const span=i%2?w-2*inset:w
  f.box(0,6.23,-inset/2,span,1.71,inset,marble,cement)
  f.box(0,13.156,-inset/2,span,.136,inset,shade)
  f.box(0,25.79,-.245,w,.218,.526,light,ink)
  f.panel(0,6.94,.04,w,.048,cement)
  f.box(0,9.89,-.507,w-.086,.125,.827,cement)
  for(let k=0;k<n;k++){
    const x=(k-n/2)*step
    const u=k===0?-w*.5:x,v=k===n-1?w*.5:x+step
    const y=levels[start+k]??0
    column(f,x,y)
    if(i===1||i===2&&k<8)f.panel(x,6.24,.052,.054,1.69,cement)
    fins(f,(u+v)/2,v-u,k,i===1&&k>=2&&k<=7)
    cladding(f,(u+v)/2,v-u,k,i===1&&k===0||i===0&&k===n-1,i===2&&k>=16&&k<23)
  }
  arcade(f,w,n,i)
}

function courts(m:Model){
  const rectangle=(l:number,r:number,b:number,t:number)=>[[l,b],[r,b],[r,t],[l,t]]
  const plan={p:rectangle(-half,half,park,river),holes:[
    rectangle(-28.93,53.27,-12.66,32.95),rectangle(-111.2,-74.03,-14.03,31.59)
  ]}
  roof(m,plan,25.82,slate)
  perimeter(m,plan,(f,w,inner)=>{
    if(!inner)return
    f.panel(0,.215,0,w,25.65,cement)
    f.box(0,25.64,0,w,.324,.61,marble)
    const num=Math.round(w/7.9),step=w/num
    for(let i=0;i<num;i++){
      const x=(i+.5-num/2)*step
      f.panel(x-step/2,.27,.12,.49,25.4,marble)
      for(const h of [1.01,8.34,15.92]){
        f.panel(x,h,.053,step-.78,4.21,glazed(glass))
        f.panel(x,h,.087,.134,4.21,light)
        f.panel(x,h+2.86,.11,step-.72,.172,light)
      }
    }
  })
  for(const [x,z,w,d] of [[12.17,10.145,82.2,45.61],[-92.615,8.78,37.17,45.62]]){
    m.box(x,-2,z,w,2.29,d,granite)
    for(let i=-1;i<=1;i++)m.box(x+i*w*.248,.29,z,w*.182,.17,16.48,cement,0x737d68)
  }
  // Невысокие фонари верхнего света оставляют дворы открытыми.
  for(const z of [-25.88,43.32])for(let i=0;i<12;i++){
    const x=(i-5.5)*19.38
    m.box(x,25.812,z,14.93,.424,5.83,cement)
    m.taper(x,26.23,z,14.81,.776,5.69,14.81,.12,0x8b9ca1,light,slate)
    for(let j=-2;j<=2;j++)m.taper(x+j*2.85,26.253,z,.183,.81,5.75,.183,.16,light)
  }
  for(const x of [-51,75,99]){
    m.box(x,25.81,4,10.32,1.44,25.32,cement,slate)
    for(let i=-1;i<=1;i++)m.cyl(x,27.214,4+i*8,2.12,.562,light,10,1.73)
  }
}

function doors(m:Model,count:number,y:number){
  const w=count*3.23
  m.box(0,y,-.066,w+.633,5.65,.492,metal)
  for(let i=0;i<count;i++){
    const x=(i+.5-count/2)*3.23
    const f=m.at(x,y,.23)
    f.panel(0,.15,0,3.051,5.31,glazed(0x375261))
    for(const s of sides){
      f.box(s*1.482,.032,.066,.132,3.82,.118,light)
      f.panel(s*.092,.11,.092,.146,3.23,light)
      f.box(s*.274,1.031,.127,.067,1.17,.155,lamp)
    }
    f.panel(0,.07,.131,3.06,.387,cement)
    f.panel(0,1.38,.134,3.01,.108,light)
    f.panel(0,3.314,.141,3.014,.263,light)
    f.panel(0,3.67,.132,2.77,.494,i%3?burgundy:metal)
    inscription(f.at(0,3.78,.149),i%3?'ВХОД':'ВЫХОД',1.72,.252,cream)
  }
}

function bills(m:Model,n:number){
  const paper=[0xd3c28a,0x537888,burgundy,0xdddfd3,0xba6a42,0x385475]
  m.box(0,.86,0,n*1.51+.14,2.64,.204,ink)
  for(let k=0;k<n;k++){
    const f=m.at((k+.5-n/2)*1.51,1.028,.138)
    f.panel(0,0,0,1.387,2.31,paper[k%6])
    f.panel(0,1.9,.016,1.21,.153,cream)
    f.panel(-.178,1.711,.022,.86,.066,cream)
    if(k%2===0)f.arc(.06,.918,.032,.549,0,paper[(k+3)%6],8,0,pi*2)
    if(k%3===0)f.face(paper[(k+2)%6],[-.65,.15,.051],[.612,.15,.051],[-.342,1.53,.051])
    else for(let j=0;j<3;j++)f.panel(-.41+j*.412,.11,.056,.29,.48+.44*((j+k)%3),paper[(k+j+1)%6])
  }
  m.box(0,3.48,.104,n*1.51+.2,.081,.423,light)
}

function stairs(f:Model,width:number,y:number){
  const top=.54,d=top-y,steps=Math.max(2,Math.ceil(d/.164)),run=3.98/steps
  f.box(0,-3.3,-5.514,width,3.84,2.823,granite,cement)
  for(let i=0;i<steps;i++){
    const h=top-d*(i+1)/(steps+1)
    f.box(0,-3.22,-4.107+(i+.5)*run,width,h+3.22,run+.009,granite,cement)
  }
  for(const x of [-width*.48,-width*.238,0,width*.238,width*.48]){
    f.beam([x,top+.92,-4.08],[x,y+.933,-.124],.092,metal)
    for(const t of [0,.5,1])f.box(x,top-d*t-.17,-4.08+t*3.954,.077,1.1,.08,metal)
  }
}

function rooftop(m:Model,word:string,w:number,h:number,c:number){
  // Отдельные коробчатые буквы опираются на открытую стальную ферму.
  const step=w/word.length
  for(const y of [.34,h*.556,h+.357])m.box(0,y,-.589,w,.136,.185,metal)
  for(let i=0;i<word.length;i++){
    const x=(i+.5)*step-w/2
    m.box(x,-.2,-.77,.19,h+.761,.252,metal)
    m.beam([x,h+.29,-.8],[x,-.116,-h*.764],.155,metal)
    m.box(x,-.14,-h*.41,.35,.224,h*.779,granite)
    if(i>0)m.beam([x-step,.421,-.718],[x,h+.32,-.718],.084,metal)
  }
  inscription(m.at(0,.971,0),word,w,h,lit(c),.676)
}

function artists(f:Model,y:number){
  stairs(f,39.46,y)
  doors(f.at(0,0,-inset),8,.51)
  for(const s of sides){
    bills(f.at(s*29.31,0,-inset+.289),8)
    f.box(s*18.6,-2.61,-4.94,1.56,8.73,3.93,cement)
    f.box(s*18.6,1.843,-2.91,1.16,1.54,.285,metal)
    inscription(f.at(s*18.6,2.31,-2.713),'10',.868,.602,cream)
  }
  // Кассетный козырёк, ряд красных указателей и витрина в углу со
  // стороны Крымского моста. В нижней ленте за стеклом цветные шторы.
  for(let i=-2;i<=2;i++){
    const a=f.at(i*7.54,0,0)
    a.box(0,5.44,-2.75,7.44,.647,5.829,cement,marble)
    a.box(0,5.285,-2.133,6.886,.188,3.99,shade)
    a.box(0,5.178,-2.021,5.094,.12,.319,lamp)
    a.box(0,5.122,.013,6.31,1.179,.408,burgundy)
    inscription(a.at(0,5.42,.253),'ВЫСТАВКИ',5.51,.64,lit(cream))
    for(const s of sides){
      a.beam([s*3.31,5.349,-2.42],[s*3.31,6.184,.18],.256,marble)
      a.box(s*3.31,6.145,-.366,.356,.66,1.08,marble)
    }
  }
  f.box(-42.58,13.18,-.415,9.32,1.06,1.32,marble)
  inscription(f.at(3.43,14.31,.09),'ЦЕНТРАЛЬНЫЙ ДОМ ХУДОЖНИКА',81.72,1.048,ink)
  // Афиша проходившей в мае 2009 выставки. Геометрическая композиция
  // условная, буквам и цветовым полям не нужны текстуры.
  const a=f.at(-4.37,16.58,.11)
  a.box(0,0,0,58.4,8.51,.128,0x254967)
  for(let i=0;i<4;i++){
    const x=-29.12+i*1.61
    a.face(i%2?0xc97144:0xe9b24c,[x,.04,.082],[x+1.49,.04,.082],
      [x+6.19,8.45,.082],[x+4.72,8.45,.082])
  }
  inscription(a.at(5.18,3.166,.109),'АРХ МОСКВА',42.93,4.028,cream)
  inscription(a.at(5.12,1.188,.109),'МЕЖДУНАРОДНАЯ ВЫСТАВКА 2009',40.56,.783,0xebca84)
  rooftop(f.at(2.31,25.909,-3.7),'РОСГОССТРАХ',71.73,5.64,red)
}

function gallery(f:Model,y:number){
  // Вход ГТГ находится на длинном юго-восточном фасаде, ось козырька
  // проходит в 13,64 м от середины корпуса в сторону Садового.
  const m=f.at(-13.64,0,0)
  stairs(m,27.28,y)
  doors(m.at(0,0,-inset),6,.51)
  for(const s of sides){
    bills(m.at(14.55*s,0,-inset+.218),4)
    for(const z of [1.71,10.87]){
      m.lathe(6.78*s,z,[[y-.739,.436],[y+.21,.436],[y+.25,.372],[6.861,.372]],10,marble)
    }
  }
  m.box(0,6.54,6.173,28.28,.815,13.694,cement)
  m.box(0,7.35,6.426,28.65,1.338,13.456,marble,slate)
  m.box(0,8.679,6.457,28.7,.148,13.49,light)
  for(let k=-3;k<=3;k++){
    m.box(k*3.88,6.471,6.41,3.58,.124,12.84,shade)
    for(const z of [3.7,9.1])m.box(k*3.88,6.411,z,1.69,.097,.342,lamp)
  }
  inscription(m.at(0,7.555,13.201),'ТРЕТЬЯКОВСКАЯ ГАЛЕРЕЯ',26.03,.86,lit(burgundy))
  const name=f.at(-79.5,14.77,.17)
  inscription(name.at(0,4.23,0),'ТРЕТЬЯКОВСКАЯ',44.3,3.09,metal)
  inscription(name.at(-7.94,.294,0),'ГАЛЕРЕЯ',28.39,3.07,metal)
  for(let i=0;i<3;i++)name.box(-25.5+1.44*i,i*1.34,.056,1.065,5.72,.427,burgundy)
}

export function artistsHouse(levels:number[]=[]){
  const m=new Model()
  let start=0
  elevations.forEach(({x,z,r,w,n},i)=>{
    const f=m.at(x,0,z,r)
    facade(f,w,n,i,levels,start)
    if(i===0)rooftop(f.at(-8.14,25.91,-4.72),'МЕГАФОН',84.76,9.15,0x344c92)
    if(i===1)artists(f,((levels[start+5]??0)+(levels[start+6]??0))/2)
    if(i===2)gallery(f,levels[start+13]??0)
    start+=n
  })
  courts(m)
  return m.finish('Центральный дом художника и Третьяковская галерея')
}
