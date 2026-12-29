import {Model,TAU,glazed,lit,type Point} from './geometry.ts'
import {belt} from './courts.ts'
import {legend} from './taganka-detail.ts'

const wall=0xded7c6,milk=0xf5eddc,joint=0xbcb2a3,shadow=0x9c9385,base=0x393436,
  wood=0x855123,oak=0x523124,iron=0x37302c,bronze=0x866435,blue=0x325985,
  stone=0xaca08d,slate=0x757671
const step=5.46,r=1.89,spring=6.14

// Деревянные полотна с двумя рядами стёкол стоят за наружной аркадой.
function doors(m:Model,n:number,exit=false){
  const w=n*1.087
  m.panel(0,.134,.061,w+.238,2.693,oak)
  for(let i=0;i<n;i++){
    const f=m.at((i-(n-1)/2)*1.087,.16,.086)
    f.panel(0,0,0,.901,2.508,wood)
    f.panel(0,.159,.024,.626,.679,oak)
    f.panel(0,.204,.043,.554,.582,wood)
    for(let k=0;k<2;k++){
      f.panel(0,.924+k*.766,.032,.712,.651,stone)
      f.panel(0,.989+k*.766,.056,.589,.532,glazed(k?0x69543e:0x45474a))
    }
    f.panel(0,.018,.036,.889,.115,slate)
    f.box(-.357,.96,.064,.053,.346,.083,bronze)
    if(exit){
      f.panel(0,1.12,.074,.267,.239,0xab282c)
      f.panel(0,1.22,.092,.17,.047,milk)
    }
  }
  for(let i=0;i<=n;i++){
    const x=(i-n/2)*1.087
    m.box(x,.146,.119,.149,2.51,.207,oak)
    m.taper(x,2.593,.145,.154,.156,.149,.267,.314,bronze)
  }
  m.box(0,2.79,.084,w+.213,.466,.162,milk)
  m.panel(0,3.124,.201,w*.84,.059,lit(0xffefd7))
  const label=exit?'ВЫХОД':'ВХОД'
  legend(m.at(0,2.876,.195),label,label.length*.227,.175,bronze)
}

function fanlight(f:Model,width:number,lower:number,high:number){
  const a=width*.5
  f.archPanel(0,lower,.047,width,high-lower+a,glazed(0x465059),16)
  f.arc(0,high,.095,a+.102,a,iron,16)
  for(let i=-3;i<=3;i++){
    const x=i*a/3,h=high-lower+Math.sqrt(Math.max(0,a*a-x*x))
    f.panel(x,lower,.119,Math.abs(i)===3?.102:.078,h,iron)
  }
  for(const y of [lower,lower+(high-lower)*.52,high])f.panel(0,y,.126,width,.098,iron)
  f.panel(0,high+a*.47,.128,width*.884,.076,iron)
  f.panel(0,high-.279,.147,width+.28,.238,wall)
  f.panel(0,high-.292,.167,width+.347,.059,joint)
}

// Швы плит на простенках и на длинных фасадах совпадают по высоте.
function masonry(m:Model,w:number){
  m.panel(0,-2,.024,w,2.817,base)
  for(let i=0;i<15;i++){
    const y=.809+i*.567
    m.panel(0,y,.032,w,.02,joint)
    const dx=Math.min(w,1.71)
    for(let x=-w/2+dx*(i%2?.5:1);x<w/2-.078;x+=dx)m.panel(x,y,.031,.018,.567,joint)
  }
}

function archivolt(m:Model,depth:number,outer:boolean){
  m.vault(spring,r,9.33,depth,wall,outer?0xc0b29d:0x8b8c85,18)
  if(!outer)return
  const f=m.at(0,0,depth/2)
  f.arc(0,spring,.056,r+.124,r-.017,milk,24)
  f.arc(0,spring,.033,r+.549,r+.13,joint,20)
  // Веерная раскладка клиньев у наружной кромки арки.
  for(let i=0;i<15;i++){
    f.arc(0,spring,.05,r+.542,r+.127,i%3===0?0xe7dfce:wall,2,i*Math.PI/15+.006,Math.PI/15-.012)
  }
  f.panel(0,8.746,.038,r*2,.021,joint)
}

function vault(m:Model){
  // Крестовые своды между настоящими сквозными арками. Низ каждого
  // сектора следует дуге проёма, наверху четыре ребра сходятся в розетку.
  const n=18
  const p=(i:number,j:number):Point=>{
    // Граница повторяет 18 сегментов интрадоса. У рёбер нет
    // пересечения с массивом стены даже при взгляде из-под свода.
    const u=i*Math.PI/n,v=j*Math.PI/n,a=Math.sin(u),b=Math.sin(v)
    return [-r*Math.cos(u),spring+r*Math.max(a,b)+1.12*a*b,-r*Math.cos(v)]
  }
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)
    m.face(i<j?blue:0x3c638f,p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1))
  for(const k of [0,1])for(let i=0;i<n;i++){
    const a=p(i,k?n-i:i),b=p(i+1,k?n-i-1:i+1)
    m.beam(a,b,.12,milk,.139)
  }
  m.lathe(0,0,[[8.77,.17],[8.982,.45],[9.118,.49]],12,milk)
  m.cyl(0,8.61,0,.092,.237,bronze,8)
  m.oval(0,8.547,0,.224,.165,.224,lit(0xffe6be),10)
}

function portico(m:Model){
  m.box(0,-1.7,16.198,18.38,1.854,6.972,stone,0xb7af9f)
  for(let i=0;i<4;i++){
    const side=i===0||i===3,x=[-8.27,-2.73,2.73,8.27][i],w=side?1.84:1.68
    for(const [z,d] of [[18.75,1.84],[13.385,1.33]]){
      const a=m.at(x,0,z)
      a.box(0,-2,0,w,11.33,d,wall)
      a.walls(w,d,(f,b)=>masonry(f,b))
      a.box(0,spring-.114,0,w+.135,.114,d+.131,joint)
      a.box(0,spring,0,w+.237,.116,d+.218,milk)
      a.box(0,spring+.115,0,w+.166,.077,d+.148,joint)
    }
    const turn=x<0?-Math.PI/2:Math.PI/2
    archivolt(m.at(x,0,15.94,turn),w,side)
    const f=m.at(x,0,19.67)
    f.box(0,5.691,.081,.235,.096,.234,bronze)
    f.panel(0,5.731,.203,.19,.053,lit(0xfff1d8))
  }
  for(const x of [-step,0,step]){
    archivolt(m.at(x,0,18.75),1.84,true)
    archivolt(m.at(x,0,13.385),1.33,false)
    const f=m.at(x,0,12.729)
    vault(f.at(0,0,3.211))
    f.panel(0,.154,.018,3.78,8.133,0xd1c4ad)
    doors(f,2)
    fanlight(f,3.187,3.305,6.45)
  }
}

function sideWall(f:Model,exit:boolean){
  masonry(f,32.39)
  for(const x of [-12.511,-3.29,11.296]){
    const a=f.at(x*(exit?1:-1),0,.032)
    a.arc(0,spring,.103,2.041,1.764,shadow,16)
    fanlight(a,3.53,3.32,spring)
    if(exit&&x!==-12.511)doors(a,3,true)
    else{
      a.panel(0,.836,.066,3.63,2.637,iron)
      for(let j=-1;j<2;j++)a.panel(j*1.17,.958,.098,1.098,2.429,glazed(0x515762))
      a.box(0,.772,.1,3.855,.177,.287,milk)
    }
    a.box(0,spring-.077,.197,4.27,.166,.247,wall)
    for(const s of [-1,1])a.box(s*1.866,.754,.124,.189,5.328,.22,wall)
  }
  for(const x of [-8.071,1.274,4.25,7.23]){
    const a=f.at(x*(exit?1:-1),0,.097)
    for(let i=0;i<2;i++){
      const y=1.38+3.41*i
      a.panel(0,y-.12,0,1.839,2.839,joint)
      a.panel(0,y,.031,1.604,2.568,glazed(0x465059))
      a.panel(0,y,.062,.078,2.568,iron)
      a.panel(0,y+1.778,.075,1.604,.09,iron)
      a.box(0,y-.134,.038,1.939,.155,.249,wall)
    }
  }
}

// Гирлянды фриза между розетками. Два ряда каменных листьев отлиты
// как непрерывная лента с заглублённой нижней кромкой.
function frieze(f:Model,w:number){
  belt(f,w,9.246,.077,.102,milk)
  belt(f,w,9.347,.045,.926,joint)
  const n=Math.round(w/1.49),d=w/n
  for(let i=0;i<n;i++){
    const a=f.at(-w/2+i*d,0,.069)
    const p=(j:number,t:number):Point=>[d*j/8,9.976-.417*Math.sin(j*Math.PI/8)+t,.035]
    for(let j=0;j<8;j++){
      a.face(shadow,p(j,-.093),p(j+1,-.093),p(j+1,.091),p(j,.091))
      const [x,y]=p(j+.5,0)
      a.face(j%2?wall:milk,[x-.123,y,.058],[x,y-.056,.059],
        [x+.135,y+.038,.058],[x,y+.136,.083])
    }
    a.arc(d/2,9.98,.034,.139,0,shadow,9,0,TAU)
    a.arc(d/2,9.98,.061,.092,0,milk,8,0,TAU)
    a.panel(.067,9.823,.074,.103,.31,milk)
  }
  belt(f,w,10.263,.137,.174,milk)
  belt(f,w,10.436,.216,.204,shadow)
  for(let i=0;i<n*2;i++)f.box((i+.5)*d/2-w/2,10.421,.28,.287,.276,.34,milk)
}

function balustrade(f:Model,w:number,front:boolean){
  const y=11.827
  f.box(0,11.154,-.148,w,.682,.495,wall)
  f.box(0,11.755,-.144,w+.046,.124,.56,milk)
  f.box(0,12.631,-.149,w+.048,.124,.561,milk,stone)
  const count=front?2:5,post=front?6.934:1.04
  const width=(w-2.37-post*(count-1))/count
  for(const s of [-1,1])f.box(s*(w/2-.59),y,-.141,1.197,.842,.49,wall)
  for(let i=0;i<count;i++){
    const x=-w/2+1.184+i*(width+post),n=Math.round(width/.331)
    if(i>0)f.box(x-post*.5,y,-.149,post,.811,.519,wall)
    for(let j=0;j<n;j++)
      f.lathe(x+(j+.5)*width/n,-.144,[[y,.126],[11.971,.078],[12.143,.122],
        [12.236,.115],[12.495,.056],[12.662,.123]],front?6:5,(k,j)=>k%3||j===3?wall:milk,0,false)
  }
}

function sign(f:Model){
  f.box(0,11.254,-.162,6.972,1.479,.616,wall)
  legend(f.at(0,11.794,.182),'ТАГАНСКАЯ',3.26,.292,0x524032)
  legend(f.at(0,12.188,.182),'СТАНЦИЯ',1.343,.146,bronze)
  legend(f.at(0,12.429,.182),'МЕТРОПОЛИТЕН ИМЕНИ В.И.ЛЕНИНА',4.263,.132,bronze)
  f.box(0,12.719,-.139,1.328,.094,.418,stone)
  const a=f.at(0,12.902,-.084)
  for(const s of [-1,1]){
    a.box(s*.374,-.137,0,.043,.272,.052,iron)
    a.beam([s*.377,0,0],[s*.224,.556,0],.123,lit(0xe22623),.086)
    a.beam([s*.224,.56,0],[0,.105,0],.127,lit(0xe22623),.087)
    a.box(s*.377,-.037,0,.236,.087,.104,lit(0xe22623))
  }
}

export function ringLobby(){
  const root=new Model(),m=root.at(0,0,0,Math.PI/2)
  // Короткий фасад смотрит на восток-юго-восток, вход в углублении.
  m.box(0,-2,-3.475,18.38,11.33,32.39,wall)
  portico(m)
  for(const s of [-1,1])sideWall(m.at(s*9.19,0,-3.475,s*Math.PI/2),s<0)
  const back=m.at(0,0,-19.67,Math.PI)
  masonry(back,18.38)
  for(const x of [-6.72,-3.36,0,3.36,6.72]){
    for(const y of [1.32,4.261,7.19]){
      back.panel(x,y,.045,1.644,1.784,joint)
      back.panel(x,y+.119,.068,1.413,1.59,glazed(0x536063))
      back.panel(x,y+.119,.089,.073,1.59,iron)
    }
  }
  m.box(0,9.33,0,18.38,1.39,39.34,wall)
  m.box(0,10.691,0,19.32,.194,40.28,wall)
  m.box(0,10.884,0,19.61,.122,40.57,milk)
  m.box(0,11.003,0,19.66,.099,40.62,stone,slate)
  m.box(0,11.099,0,18.64,.212,39.611,wall)
  m.walls(18.38,39.34,(f,w,i)=>{
    frieze(f,w)
    if(i===2)f.box(0,11.147,-.129,w,1.607,.538,wall)
    else balustrade(f,w,i===0)
    if(!i)sign(f)
  })
  m.taper(0,11.283,-.464,16.928,1.873,37.24,0,19.22,slate)
  for(const x of [-4,3.65]){
    m.box(x,11.901,-7.711,2.1,1.383,2.514,stone)
    m.box(x,13.269,-7.711,2.325,.157,2.731,slate)
  }
  return root.finish('Таганская · Кольцевая линия')
}
