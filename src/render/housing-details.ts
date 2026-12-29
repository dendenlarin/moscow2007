import {ground} from '../world/relief.ts'
import type {Elevation} from './architecture.ts'
import {LIT,LOGGIA,PARAPET,tint,type Paint} from './batch.ts'

// Вся мелочь на ближнем фасаде попадает в один буфер квартала.
// Оформление разнится от квартиры к квартире, общий цвет цоколя — от дома к дому.
const leaves=[0x3c5754,0x354347,0x654332,0x725542,0x435f5f,0x543d35]
const guards=[0xbbbdb3,0xe1dac7,0x95afb6,0xc0ad90,0xa7b89e,0xb7b2a1]
const concrete=0x9d9586

/** Ступени, железная дверь, блик на ручке, козырёк, домофон и доска объявлений. */
export function porch(a:Elevation,x:number,y:number,w:number,id:number,paint?:number){
  const tone=leaves[id%leaves.length],stone=paint||guards[(id>>2)%guards.length]
  const z=paint?.14:.29
  const lip=id%3===0?.12:.17
  const d=a.at(x,0)
  d.box(0,y-.12,.51,w,.28,1.08,0x797366,0xb4aea0)
  d.box(0,y+.16,.39,w-.19,.135,.84,0x938e84,0xc3bfb1)
  d.box(0,y+.295,.41*z,w-.24,2.18,1.1*z,tint(stone,.8))
  d.panel(0,y+.295,z,1.48,2.17,0x28251f)
  d.panel(0,y+.31,z+.016,1.32,2.07,tone)
  d.panel(.273,y+.31,z+.029,.025,2.06,0x2b2621)
  d.panel(-.195,y+.39,z+.023,.859,.16,tint(tone,.71))
  d.box(.184,y+1.092,z+.082,.04,.32,.073,0xc2b895)
  d.panel(.397,y+1.31,z+.028,.194,.287,0x20262b)
  d.panel(.397,y+1.478,z+.035,.151,.078,0x749d82)
  d.panel(.397,y+1.338,z+.035,.137,.094,0x94948b)
  // По обеим сторонам старого навеса видны косынки кронштейнов.
  for(const s of [-1,1]){
    const u=s*(w/2-.24)
    d.beam(u,y+2.03,z,u,y+2.486,1.01,.047,0x595b58)
  }
  d.ledge(0,y+2.48,.705,w+.14,lip,1.53,paint?0xede9d9:concrete)
  d.panel(0,y+2.48,1.48,w+.14,.042,0x64635d)
  d.panel(0,y+2.39,z+.025,.29,.097,0xffdb9c,LIT)
  if(w<2.31)return
  const board=d.at(-w*.5-.364,.156)
  board.panel(0,y+.895,0,.76,1.05,id%3===0?0x6a4830:0x294852)
  board.panel(0,y+.948,.01,.68,.908,0x817769)
  board.panel(-.137,y+1.38,.021,.292,.386,0xe6e1d6)
  board.panel(.16,y+1.5,.021,.19,.276,0xb5c6cf)
  board.panel(-.206,y+1.07,.021,.197,.238,0xd8b06a)
  board.panel(.061,y+1.005,.028,.282,.418,0xdbd6c6)
  board.panel(-.13,y+1.656,.03,.225,.048,0x944f45)
}

/** Небольшой вынос советской плиты. На верхних этажах обходимся
 * без частой решётки, но остаются просветы, боковины и плита снизу. */
export function oldBalcony(a:Elevation,x:number,y:number,w:number,step:number,id:number,top:boolean,lower:boolean){
  const depth=.84,face=guards[id%guards.length],bar=id%3?0x4d5150:0x7d6853
  const glass=id%11<4,rails=!glass&&lower&&id%4===0
  const d=a.at(x,0),r=w*.5,h=glass?step:1.18
  const half=depth*.5
  // Общая нижняя плита и три экрана. По грани на сторону, даже
  // для частой металлической решётки, без скрытых внутренних стенок.
  d.b.quad(d.pt(-r,y,0),d.pt(r,y,0),d.pt(r,y,depth),d.pt(-r,y,depth),0x928e84)
  const screen=(edge:Elevation,span:number,side=false)=>{
    const color=rails?bar:face
    if(glass)edge.panel(0,y,0,span,h,side?tint(face,.84):face,LOGGIA,1,1,id%77,0)
    else edge.panel(0,y,0,span,h,side?tint(color,.73):color,PARAPET,Math.round(span/.177),1,0,rails?1:0)
  }
  screen(d.at(0,depth),w)
  for(const s of [-1,1])screen(d.at(s*r,half,s*Math.PI/2),depth,true)
  if(glass){
    if(top)d.b.quad(d.pt(-r,y+h,depth),d.pt(r,y+h,depth),d.pt(r,y+h,0),d.pt(-r,y+h,0),0x8c928e)
  }else{
    d.b.quad(d.pt(-r,y+.127,depth),d.pt(r,y+.127,depth),d.pt(r,y+.127,0),d.pt(-r,y+.127,0),0xaaa79c)
    if(!lower)return
    // Дверь до настила, под окном остаётся подоконная стенка.
    const u=id%2?-.46:.46
    d.panel(u,y+.135,.032,.745,step*.73,0xdad7c8)
    d.panel(u,y+step*.33,.047,.609,step*.427,0x485258)
    if(id%9===1)d.box(.08,y+.95,depth+.07,w*.51,.184,.174,0x90614b,0x677c46)
  }
}

function rainPipe(a:Elevation,x:number,h:number){
  const [u,,v]=a.pt(x,0,.24),y=ground(u,v)-a.b.level!
  a.panel(x-.055,y+.23,.034,.195,h-y-.38,0x74716a)
  a.box(x,y+.58,.19,.133,h-y-.76,.151,0x92928a)
  a.panel(x-.024,y+.58,.274,.047,h-y-.77,0xc6c2b9)
  a.beam(x,y+.614,.19,x,y+.298,.416,.14,0x8e918c)
  for(let k=1.37;k<h-.8;k+=3.07)a.panel(x,k,.279,.159,.053,0x595c5c)
}

/** Цоколь и коммуникации идут вдоль стен. Трубы огибают входы.
 * С улицы у магазинов не перекрываем витрины декором жилой секции. */
export function services(a:Elevation,width:number,h:number,cols:number,dy:number,id:number,
                         doors:number[],gas:boolean,trim:Paint){
  const dx=width/cols
  if(cols<2||dx<1.6)return
  const side=id%2?1:-1
  const pos=(col:number)=>(col-cols*.5)*dx
  const free=(x:number)=>doors.every(u=>Math.abs(u-x)>2.17)
  const pipeX=side*(width*.5-.38)
  if(free(pipeX))rainPipe(a,pipeX,h)
  if(width>38&&free(-pipeX))rainPipe(a,-pipeX,h)
  a.panel(0,.732,.068,width,.084,trim)
  for(let col=1+id%2;col<cols;col+=3){
    const x=pos(col)-.15
    const [u,,v]=a.pt(x,0,0)
    if(!free(x)||ground(u,v)-a.b.level!>.169)continue
    a.panel(x,.287,.067,.709,.305,0x4c4943)
    a.panel(x,.33,.079,.623,.181,0x242928)
    a.panel(x,.4,.084,.625,.034,0x716b63)
  }
  if(width>15&&id%4!==1){
    const x=pos(1+id%(cols-1)),y=dy*(id%3+1)+.72
    if(free(x)&&y<h-2.2){
      a.box(x,y,.213,.826,.571,.44,0xb3aea2,0xdad8cb)
      a.panel(x,y+.057,.448,.721,.457,0xe0ded2)
      a.disk(x-.114,y+.283,.467,.2,0x626765,.2,8)
      a.disk(x-.114,y+.283,.472,.083,0x9a9c92,.083,6)
    }
  }
  if(!gas||!doors.length)return
  const color=0xcc892e
  const y=1.11
  let start=-width*.5
  const end=width*.5
  const run=(l:number,r:number,h:number)=>{
    if(r-l>.012)a.beam(l,h,.103,r,h,.103,.08,color)
  }
  for(const x of doors.sort((a,b)=>a-b)){
    const [u,,v]=a.pt(x,0,.7),top=ground(u,v)-a.b.level!+2.766
    const l=x-1.355,r=x+1.355
    if(r<=start||l>=end||top<=y+.1)continue
    run(start,l,y)
    for(const p of [l,r])if(p>=start&&p<=end)a.box(p,y-.039,.103,.084,top-y+.084,.084,color)
    run(Math.max(start,l),Math.min(end,r),top)
    start=r
  }
  run(start,end,y)
}
