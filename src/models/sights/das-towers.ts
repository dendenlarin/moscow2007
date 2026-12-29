import {randomSequence} from '../../math.ts'
import {Model,glazed,lit} from './geometry.ts'
import {belt,roof} from './courts.ts'

// Две разные обводки, в одинаковом порядке от прямого крыла к косому.
// Точки 6–10 образуют западание лоджий с наружной стороны сгиба.
const blocks=[
  [[-62.53,48.53],[-48.01,48.82],[-46.34,-7.59],[-47.20,-13.19],
   [-67.72,-65.58],[-81.81,-60.83],[-61.95,-5.55],[-59.19,-6.76],
   [-57.08,-1.41],[-57.94,3.78],[-60.54,3.65]],
  [[63.28,-49.18],[48.72,-49.34],[46.73,4.14],[46.52,9.79],
   [68.32,65.46],[81.72,60.31],[62.80,12.19],[59.77,13.33],
   [57.56,7.57],[58.46,2.47],[61.79,2.66]]
]

const chalk=0xe6e1d6,plaster=0xd9d6cf,concrete=0xbcbab1,shade=0x938f86,
  iron=0x414244,seal=0x504f4d,zinc=0x737e83,tar=0x686966,basement=0x878b84,
  oxide=0x995446,smoke=0x34444b
const tints=[0x455b67,0x535f64,0x667882,0x607583,0x42545b,0x65727a,0x746e64,0x718081]
const panels=[plaster,0xe3dfd8,0xe1ded6,0xdfdcd4,0xdedbd5]
const floor=3.12,rise=2.8,top=floor+16*rise+1.91

// Ребро обходится слева направо, если смотреть снаружи.
function side(m:Model,[x,z]:number[],[u,v]:number[]){
  return {f:m.at((x+u)/2,0,(z+v)/2,Math.atan2(z-v,u-x)),w:Math.hypot(u-x,v-z)}
}

function ribbon(f:Model,w:number,seed:number,fromEnd:boolean,stair:boolean){
  const rng=randomSequence(seed),end=fromEnd?1:-1
  const margin=3.62,lobby=stair?5.85:0
  const width=w-margin-lobby,x=end*(margin-lobby)/2
  const n=Math.round(width/6.4)*2,dx=width/n
  const bank=f.at(x,0,0),core=f.at(end*(w-lobby)/2,0,0)
  // Глубокий шов остаётся виден в промежутках между панелями. На тылу
  // уклон открывает цокольный этаж, у Шверника он уходит под землю.
  f.panel(0,-3.6,0,w,3.6+top,concrete)
  f.panel(0,-3.6,.02,w,6.43,basement)
  f.panel(0,2.82,.032,w,.28,seal)
  bank.panel(0,1.14,.051,width,1.22,smoke)
  for(let i=0;i<n;i++){
    const u=(i+.5-n/2)*dx
    bank.panel(u,1.23,.073,dx-.21,1.05,0x50696e)
    if(!(i%2))bank.box(u-dx*.5+.09,-3.5,.1,.36,6.41,.4,concrete)
  }
  const endWall=f.at(-end*(w-margin)*.5,0,0)
  for(let k=0;k<16;k++){
    const y=floor+k*rise
    endWall.panel(0,y-.18,.065,margin,rise-.048,chalk)
    bank.panel(0,y+.61,.031,width,1.6,seal)
    // У окон отливы и теневой откос, на стыках простенков виден
    // вертикальный шов через каждые две комнаты.
    for(let i=0;i<n;i+=2){
      bank.panel((i+1-n/2)*dx,y-.59,.115,dx*2-.046,1.25,panels[Math.floor(rng()*panels.length)])
    }
    belt(bank,width,y+.63,.17,.052,zinc,concrete)
    bank.face(shade,[-width/2,y+2.21,.028],[width/2,y+2.21,.028],
      [width/2,y+2.21,.12],[-width/2,y+2.21,.12])
    for(let i=0;i<n;i++){
      const u=(i+.5-n/2)*dx,tone=tints[Math.floor(rng()*tints.length)]
      const open=rng()<.06,bright=rng()<.43
      const glass=bright?glazed(tone):tone
      bank.panel(u-dx*.156,y+.71,.056,dx*.66,1.43,glass)
      bank.panel(u+dx*.344,y+.71,.058,dx*.279,1.43,open?0x293135:glass)
      if(open){
        bank.face(zinc,[u+.21*dx,y+.71,.083],[u+.44*dx,y+.71,.39],
          [u+.44*dx,y+2.14,.39],[u+.21*dx,y+2.14,.083])
      }else if(rng()<.19){
        bank.panel(u-dx*.364,y+.74,.081,dx*.228,1.37,rng()<.55?0x9c9485:0x858f92)
      }
    }
    if(stair){
      core.panel(0,y-.56,.038,lobby,rise-.054,shade)
      core.panel(0,y+.18,.068,lobby-.12,2.05,iron)
      for(let j=-1;j<=1;j++)core.panel(j*1.89,y+.29,.095,1.78,1.83,glazed(0x465b63))
      core.panel(0,y-.47,.112,lobby,.38,plaster)
      core.panel(0,y+.05,.14,lobby,.09,seal)
    }
  }
  f.panel(0,top-3.1,.12,w,3.1,plaster)
  belt(f,w,top-1.94,.18,.17,zinc)
  f.panel(0,top-2.23,.15,w,.088,iron)
  for(let i=1;i<Math.ceil(w/6.4);i++)f.panel(i*6.4-w/2,top-1.7,.15,.036,1.63,shade)
  belt(f,w,top-.12,.17,.12,zinc)
  f.box(0,top+.65,-.13,w,.051,.056,iron)
  for(let i=0;i<=n;i++)f.panel((i/n-.5)*w,top,-.11,.046,.68,iron)
}

// Сквозной торец с восемью ячейками. Площадка лестницы находится
// за тонкими рёбрами, с улицы просматриваются тёмные наклонные марши.
function gallery(f:Model,w:number,escape:boolean){
  const d=3.42,bay=(w-.21)/8
  f.panel(0,-3.6,-d,w,top+3.6,0x77746b)
  f.box(0,-3.6,-d*.5,w-.04,floor+3.44,d,basement)
  f.panel(0,1.5,.018,w-.42,1.34,smoke)
  for(let i=-4;i<=4;i++){
    const x=i*bay,depth=escape&&Math.abs(i)<2 ? .31 : d
    f.box(x,floor-.2,-depth*.5,Math.abs(i)===4 ? .22 : .155,top-floor+.2,depth,plaster)
    f.box(x,-3.55,-.21,.24,floor+3.35,.4,concrete)
  }
  for(let k=0;k<16;k++){
    const y=floor+rise*k
    if(escape&&k>0){
      // Проём 3,04 × 1,00 м над маршем. Впереди остаётся полоса
      // настила с ограждением, за лестницей — обход вдоль окон.
      f.box(0,y-.21,-.23,w,.21,.68,chalk,shade)
      f.box(0,y-.21,-2.52,w,.21,1.9,chalk,shade)
      for(const s of [-1,1])f.box(s*(w/4+.76),y-.21,-1.07,w/2-1.52,.21,1,chalk,shade)
    }else f.box(0,y-.21,-d*.5+.03,w,.21,d+.16,chalk,shade)
    f.panel(0,y+.3,-d+.03,w-.45,1.94,smoke)
    for(let j=0;j<8;j++){
      const x=(j-3.5)*bay
      f.panel(x,y+.43,-d+.062,bay-.34,1.69,j%3?glazed(0x40525b):0x68706e)
      for(let i=-1;i<=1;i++)f.panel(x+i*.44,y,-.066,.041,.96,iron)
    }
    f.box(0,y+.94,-.052,w-.24,.063,.078,iron)
    f.panel(0,y+.1,-.05,w-.22,.055,iron)
    if(escape){
      const x=-1.46,flight=f.at(0,y,-1.46)
      flight.beam([x,0,.32],[x+2.98,rise,.32],.15,iron,.77)
      flight.beam([x,.83,.71],[x+2.98,rise+.83,.71],.056,iron)
      for(let j=0;j<3;j++)flight.panel(x+1.49*j,rise*j/2,.72,.041,.86,iron)
      for(let i=0;i<11;i++){
        const l=x+i*.27,t=(i+1)*rise/11
        flight.panel(l+.136,t-.068,.724,.28,.068,iron)
        flight.face(zinc,[l,t,.74],[l+.28,t,.74],[l+.28,t,.01],[l,t,.01])
      }
    }
  }
  f.box(0,top-2.1,-d*.5,w,.24,d+.23,chalk)
  f.panel(0,top-1.86,.014,w,1.86,plaster)
  f.panel(0,top-.09,.06,w,.09,zinc)
  f.box(0,top+.66,-.16,w,.05,.06,iron)
  for(let j=-4;j<=4;j++)f.box(j*bay,top,-.16,.045,.67,.045,iron)
}

// Синяя номерная табличка на уличном простенке.
function address(f:Model){
  const enamel=0x284466,white=0xf5f2e7
  f.box(0,0,.18,1.03,.73,.11,enamel)
  f.panel(0,.039,.249,.95,.65,white)
  f.panel(0,.061,.266,.91,.606,enamel)
  f.panel(-.178,.154,.285,.051,.411,white)
  f.face(white,[-.297,.433,.285],[-.263,.396,.285],[-.154,.516,.285],[-.197,.56,.285])
  f.panel(.131,.308,.285,.252,.255,white)
  f.panel(.131,.36,.299,.147,.152,enamel)
  f.panel(.233,.154,.285,.049,.17,white)
  f.panel(.139,.154,.285,.172,.051,white)
}

function recess(m:Model,p:number[][]){
  const {f,w}=side(m,p[6],p[10])
  const plan={p:p.slice(6,11).reverse()}
  for(let i=6;i<10;i++){
    const {f:a,w:length}=side(m,p[i],p[i+1])
    a.panel(0,-3.6,0,length,top+3.6,shade)
    if(i===6||i===9)continue
    for(let k=0;k<15;k++){
      const y=floor+k*rise
      a.panel(0,y,.034,length,2.5,seal)
      for(let j=-1;j<=1;j++)a.panel(j*length/3,y+.18,.058,length/3-.16,2.2,glazed(smoke))
    }
  }
  for(let k=0;k<15;k++){
    const y=floor+k*rise
    roof(m,plan,y,shade)
    for(let i=7;i<=9;i++)m.face(shade,
      [p[6][0],y-.19,p[6][1]],[p[i][0],y-.19,p[i][1]],[p[i+1][0],y-.19,p[i+1][1]])
    f.box(0,y-.19,-.12,w,.19,.33,concrete)
    f.box(0,y+.99,-.07,w,.06,.076,iron)
    f.panel(0,y+.12,-.054,w,.06,iron)
    for(let j=0;j<28;j++)f.panel(((j+.5)/28-.5)*w,y,-.06,.042,1,iron)
  }
  for(let i=-3;i<=3;i++)f.box(w*i/6,floor,-.11,.078,rise*15,.086,iron)
  f.panel(0,top-4.9,0,w,4.9,plaster)
  f.panel(0,top-2,.05,w,.51,oxide)
  f.box(0,top-.16,0,w,.16,.28,zinc)
  roof(m,plan,top,tar)
}

// Над изломом возвышается машинное помещение с выпуклой вытяжкой,
// ленточным остеклением и решётчатой площадкой обслуживания.
function crown(m:Model){
  const p=[[-4.8,8.9],[5.3,8.9],[5.34,0],[2.12,-10.65],[-7.6,-8.6],[-5.65,0]]
  for(let i=0;i<p.length;i++){
    const {f,w}=side(m,p[i],p[(i+1)%p.length])
    f.panel(0,-.08,0,w,5.91,plaster)
    f.panel(0,.27,.043,w,1.8,glazed(0x42575b))
    for(let j=0;j<w;j+=.55)f.panel(j-w/2,.27,.07,.047,1.8,zinc)
    for(const y of [2.26,3.44,4.62,5.79])belt(f,w,y,.11,.057,zinc)
    if(i===2){
      f.box(0,3.8,.22,5.16,1.47,.56,iron)
      for(let j=0;j<6;j++)f.panel(0,3.93+j*.216,.53,5.2,.073,zinc)
    }
  }
  roof(m,{p},5.83,tar)
  m.lathe(-1.4,6.47,[[0,2.24],[6.75,2.24],[6.86,2.41],[7.36,2.41]],
    16,(_,k)=>k?iron:concrete,0,true,2.34)
  m.cyl(.55,-.1,-1.75,.104,7.81,zinc,6)
  m.cyl(.55,7.71,-1.75,.135,.21,lit(0xe3542f),6)
  for(const x of [-2.4,1.45])m.box(x,4.86,-12.29,.135,.18,7.22,iron)
  for(let i=0;i<11;i++)m.box(-.46,5.05,-10.71-i*.51,4.08,.085,.12,zinc)
  m.cyl(-.62,0,-15.08,.102,5.1,iron,6)
  for(let i=0;i<15;i++)m.at(-.62,i*.33,-15.08,i*.48).box(.56,0,0,1.12,.1,.24,iron)
  const stack=m.at(-13,0,-29,.4)
  stack.box(0,0,0,3.31,4.12,4.38,oxide)
  stack.box(0,4.12,0,3.35,1.93,4.41,concrete)
  stack.box(0,6.05,0,3.6,.34,4.68,iron)
  for(const z of [19,28,37]){
    const a=m.at(-.93,0,z)
    a.box(0,-.03,0,5.9,1.34,2.48,concrete)
    a.box(0,1.31,0,6.11,.12,2.72,zinc)
    a.walls(5.9,2.48,(f,w)=>f.panel(0,.64,.04,w-.44,.47,seal))
  }
}

export function residences(m:Model){
  for(const [index,p] of blocks.entries()){
    roof(m,{p},top,tar)
    for(const i of [1,3,5,10]){
      const {f,w}=side(m,p[i],p[(i+1)%p.length])
      ribbon(f,w,1971+index*17+i,i===1||i===5,i===3)
      if(index===0&&i===1||index===1&&i===5)address(f.at(-w/2+1.81,5.56,0))
    }
    const {f,w}=side(m,p[2],p[3])
    f.panel(0,-3.6,0,w,top+3.6,plaster)
    for(let k=0;k<16;k++){
      const y=floor+k*rise
      f.panel(0,y+.61,.046,w,1.6,iron)
      for(let j=0;j<4;j++)f.panel((j-1.5)*w/4,y+.71,.078,w/4-.085,1.41,glazed(smoke))
    }
    belt(f,w,top-1.94,.18,.17,zinc)
    belt(f,w,top-.12,.17,.12,zinc)
    for(const i of [0,4]){
      const end=side(m,p[i],p[i+1])
      gallery(end.f,end.w,i===4)
    }
    recess(m,p)
    crown(index?m.at(52.36,top,6.81,Math.PI-.031):m.at(-52.41,top,-8.38,-.031))
  }
}
