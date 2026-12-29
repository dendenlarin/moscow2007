import {clamp,TAU} from '../math.ts'
import {ground} from '../world/relief.ts'
import {Elevation} from './architecture.ts'
import {LIT,PLAIN,type Batch} from './batch.ts'
import type {Address} from './plates.ts'

// Икарус у «Петровско-Разумовской», 15 мая 2008. Отсчёт от середины машины.
const white=0xecece3,green=0x33964b,band=0x50ac62,frame=0x22282b,steel=0x859194
const glass=0x263a49,sky=0x668396,rubber=0x242528,amber=0xf59a30
const axles=[-5.64,.72,6.23],doors=[-7.82,-3.02,2.51,7.72]
const rear=-1.96,cab=-1.02
const sections=[[-8.77,rear],[cab,8.77]]

// У табличек своя геометрия вне Batch, туда передаём уже абсолютную высоту.
function floor(a:Elevation,x:number,d:number){
  const [u,,v]=a.pt(x,0,d)
  return a.b.level!+a.b.profile!(u,v)
}

function wheel(a:Elevation,x:number,near:boolean){
  const d=near?1.12:1.25
  const [u,,v]=a.pt(x,0,d)
  const y=.51+ground(u,v)-floor(a,x,d)
  const rim=(i:number,z:number)=>a.pt(x+.51*Math.cos(i*TAU/16),y+.51*Math.sin(i*TAU/16),z)
  if(!near){
    for(let i=2;i<14;i+=4)a.b.quad(rim(0,d),rim(i,d),rim(i+2,d),rim(i+4,d),rubber)
    return
  }
  for(let i=0;i<16;i++)
    a.b.quad(rim(i,.98),rim(i+1,.98),rim(i+1,1.22),rim(i,1.22),0x1d1e20)
  a.disk(x,y,1.22,.51,rubber,.51,16)
  a.disk(x,y,1.226,.315,0x535b60,.315,12)
  a.disk(x,y,1.231,.278,0xb6b9b6,.278,12)
  a.disk(x,y,1.237,.144,0x495056,.144,10)
  a.disk(x,y,1.242,.094,steel,.094,8)
  for(let i=0;i<8;i++)a.panel(x+.207*Math.cos(i*TAU/8),y-.023+.207*Math.sin(i*TAU/8),1.24,.05,.046,frame)
}

function distant(a:Elevation){
  a.box((rear+cab)/2,.4,0,cab-rear,2.56,2.34,0x515354)
  for(const [l,r] of [[-8.93,rear],[cab,8.93]]){
    const mid=(l+r)/2,w=r-l
    a.box(mid,.28,0,w,2.76,2.46,white,0xd4d7d0)
    for(const s of [-1,1]){
      const side=s>0?a:a.at(0,0,Math.PI)
      side.panel(s*mid,.28,1.235,w,.54,green)
      side.panel(s*mid,1.43,1.235,w,.095,band)
      side.panel(s*mid,2.816,1.235,w,.085,band)
      side.panel(s*mid,1.59,1.235,w-.22,1.1,0x374b56)
      const n=l===cab?6:4
      for(let i=1;i<n;i++)side.panel(s*(l+w*i/n),1.59,1.241,.105,1.1,white)
    }
  }
  for(const x of doors){
    a.panel(x,.29,1.247,1.15,2.41,frame)
    a.panel(x,.29,1.25,.079,2.41,white)
  }
  for(const s of [-1,1]){
    const end=a.at(0,0,s*Math.PI/2),side=s>0?a:a.at(0,0,Math.PI)
    end.panel(0,.28,8.95,2.46,.54,green)
    end.panel(0,1.36,8.94,2.27,1.58,glass)
    for(const x of axles)wheel(side,s*x,false)
  }
  const front=a.at(0,0,Math.PI/2)
  front.panel(0,2.73,8.95,.78,.2,white)
  for(const s of [-1,1])front.panel(.91*s,.85,8.95,.27,.15,0xffefbf,LIT)
}

// Отдельные скаты ткани и выступающие обручи дают читаемые складки даже сверху.
function joint(a:Elevation){
  const step=(cab-rear)/20
  for(let i=0;i<20;i++){
    const l=rear+i*step,r=l+step
    const p=i%2?1.218:1.136,q=i%2?1.136:1.218,c=i%2?0x464649:0x69696a
    a.b.quad(a.pt(l,.39,p),a.pt(r,.39,q),a.pt(r,1.77+q,q),a.pt(l,1.77+p,p),c)
    a.b.quad(a.pt(r,.39,-q),a.pt(l,.39,-p),a.pt(l,1.77+p,-p),a.pt(r,1.77+q,-q),c)
    a.b.quad(a.pt(l,1.77+p,p),a.pt(r,1.77+q,q),a.pt(r,1.77+q,-q),a.pt(l,1.77+p,-p),c)
  }
  for(const x of [rear,(rear+cab)/2,cab])a.box(x,.37,0,.076,2.63,2.46,0x56595a,steel)
}

// Вырез в юбке проходит по дуге, центр колеса может смещаться на неровностях.
function skirt(a:Elevation,l:number,r:number,wheels:number[]){
  const section=(left:number,right:number)=>{
    const mid=(left+right)/2,w=right-left
    a.panel(mid,.28,1.225,w,.545,green)
    a.panel(mid,.792,1.231,w,.033,0x4b5757)
    a.panel(mid,.825,1.225,w,.395,white)
  }
  let left=l
  for(const x of wheels){
    section(left,x-.6)
    a.panel(x,.28,.96,1.25,.95,0x15181b)
    const arch=(i:number,d=1.225)=>a.pt(x+.6*Math.cos(i*Math.PI/12),.525+.6*Math.sin(i*Math.PI/12),d)
    for(let i=0;i<12;i+=2)
      a.b.quad(arch(i),arch(i+2),arch(i+2,.96),arch(i,.96),frame)
    for(let i=2;i<10;i++){
      const p=arch(i),q=arch(i+1)
      a.b.quad(q,p,[p[0],1.22,p[2]],[q[0],1.22,q[2]],white)
    }
    for(const s of [-1,1]){
      const gap=.6-.3*Math.sqrt(3)
      a.panel(x+s*(.6-gap/2),.825,1.225,gap,.395,white)
      const p=a.pt(x+s*.6,.825,1.225)
      if(s>0)a.b.triangle(arch(0),p,arch(2),green)
      else a.b.triangle(arch(12),arch(10),p,green)
      const u=x+s*.6,d=s>0?.96:1.225,v=s>0?1.225:.96
      a.b.quad(a.pt(u,.28,d),a.pt(u,.28,v),a.pt(u,.525,v),a.pt(u,.525,d),frame)
      a.panel(x+s*.60,.28,1.238,.048,.245,0x656868)
    }
    a.arc(x,.525,1.238,.576,.051,0x656868,.576,0,Math.PI,12)
    wheel(a,x,true)
    left=x+.6
  }
  section(left,r)
}

// Срезы углов резинового уплотнителя и стекла. Светлая полоса отражает небо.
function pane(a:Elevation,x:number,y:number,d:number,w:number,h:number){
  for(const inset of [0,.038]){
    const l=x-w/2+inset,r=x+w/2-inset,b=y+inset,t=y+h-inset,k=.079-inset
    const p=(u:number,v:number)=>a.pt(u,v,d+inset*.2)
    a.b.quad(p(l+k,b),p(r-k,b),p(r,b+k),p(l,b+k),inset?glass:frame)
    a.b.quad(p(l,b+k),p(r,b+k),p(r,t-k),p(l,t-k),inset?glass:frame,PLAIN,1,1,0,0,inset?sky:frame)
    a.b.quad(p(l,t-k),p(r,t-k),p(r-k,t),p(l+k,t),inset?sky:frame)
  }
  if(w>.65){
    const p=(u:number,v:number)=>a.pt(x+w*u,y+h*v,d+.01)
    const u=-.237+.147*Math.sin(x*1.72),k=.066+.032*Math.cos(x*2)
    a.b.quad(p(u,.072),p(u+k,.072),p(u+.322+k,.924),p(u+.322,.924),0x314757,PLAIN,1,1,0,0,0x708b9d)
  }
}

function windows(a:Elevation,l:number,r:number,n:number){
  const w=(r-l)/n
  for(let i=0;i<n;i++){
    const x=l+(i+.5)*w
    pane(a,x,1.579,1.23,w-.054,1.12)
    if(w<.65)continue
    a.panel(x,2.37,1.244,w-.118,.041,frame)
    a.panel(x,2.4,1.248,w-.13,.014,steel)
    a.panel(x,2.414,1.245,.036,.247,frame)
    a.panel(x,1.634,1.245,w-.16,.015,steel)
  }
}

function door(a:Elevation,x:number){
  a.panel(x,.272,1.233,1.31,2.453,frame)
  for(const s of [-1,1]){
    const u=x+s*.317
    a.panel(u,.322,1.238,.584,2.349,white)
    a.panel(u,.322,1.242,.584,.481,green)
    a.panel(u,.872,1.242,.514,1.746,frame)
    a.panel(u,.921,1.246,.428,1.645,glass,PLAIN,1,1,0,0,sky)
    a.panel(u,1.533,1.249,.43,.042,frame)
    a.panel(u,.385,1.246,.49,.032,0x205d39)
  }
  a.panel(x,.268,1.25,1.32,.047,steel)
  a.panel(x-.707,1.36,1.248,.064,.092,amber)
}

function sidewall(a:Elevation,s:number,plates:Address[]){
  for(const [start,end] of sections){
    const l=s>0?start:-end,r=s>0?end:-start,w=r-l,x=(r+l)/2
    skirt(a,l,r,axles.filter(u=>u>start&&u<end).map(u=>s*u).sort((a,b)=>a-b))
    a.panel(x,1.22,1.225,w,1.73,white)
    a.panel(x,1.435,1.23,w,.093,band)
    a.panel(x,1.55,1.23,w,.022,steel)
    a.panel(x,2.711,1.23,w,.029,frame)
    a.panel(x,2.816,1.23,w,.085,band)
    a.b.quad(a.pt(l,2.95,1.225),a.pt(r,2.95,1.225),a.pt(r,3.045,1.11),a.pt(l,3.045,1.11),white)
    if(s<0)windows(a,l+.055,r-.055,start===cab?6:4)
  }
  if(s>0){
    windows(a,-7.16,-3.68,2)
    windows(a,-.98,1.85,2)
    windows(a,3.17,7.06,3)
    windows(a,8.38,8.75,1)
    for(const x of doors)door(a,x)
    a.sign(plates,3.825,floor(a,3.825,1.25)+1.678,1.25,1.104,.228,'672   М. ПЕТРОВСКО-РАЗУМОВСКАЯ','#edead5','#182c37')
  }else{
    a.panel(-7.09,.86,1.236,.024,1.84,steel)
    a.sign(plates,-6.33,floor(a,-6.33,1.25)+1.4,1.25,.46,.164,'11149','#eff0ea','#1d2938','bold 36px Arial')
    a.panel(-7.91,1.013,1.236,.283,.384,0x973044)
    a.disk(-7.91,1.21,1.242,.091,white,.126,4)
    a.disk(-7.91,1.21,1.248,.053,0x617b89,.082,4)
    for(const x of [-4.6,-2.62,3.23,7.52]){
      a.panel(x,.324,1.233,.023,.446,0x306346)
      a.panel(x+.12,.62,1.235,.108,.038,steel)
    }
    for(let i=0;i<7;i++)a.panel(8.13,.97+i*.054,1.237,.793,.026,frame)
  }
  for(const x of [-8.59,-.84,5.27,8.61])a.panel(s*x,.558,1.246,.119,.065,amber)
}

// Цифры остаются видны и при заполненном атласе уличных табличек.
function route(a:Elevation,x:number,y:number,d:number,h:number){
  a.panel(x,y,d,h*1.78,h,0xf5f2db)
  for(const [i,segments] of ['acdefg','abc','abdeg'].entries()){
    const u=x+(i-1)*h*.542
    for(const [j,key] of ['a','g','d'].entries())
      if(segments.includes(key))a.panel(u,y+h*(.822-.365*j),d+.005,h*.38,h*.094,frame)
    for(const [j,key] of ['f','b','e','c'].entries())
      if(segments.includes(key))a.panel(u+(j%2?1:-1)*h*.15,y+h*(j<2?.51:.144),d+.005,h*.087,h*.365,frame)
  }
}

function nose(a:Elevation,plates:Address[]){
  a.panel(0,1.334,8.904,2.22,1.616,frame)
  a.panel(0,2.672,8.911,2.132,.239,0x344653)
  route(a,-.214,2.688,8.919,.212)
  for(const [i,text] of ['М. П.-РАЗУМ.','КОРОВИНО'].entries())
    a.sign(plates,.193,floor(a,.193,8.927)+2.688+i*.106,8.927,.461,.106,text,'#f5f2db','#202c36','bold 34px Arial')
  route(a,-.776,1.389,8.929,.211)
  a.arc(.76,1.556,8.926,.226,.018,0x25343e,.075,0,Math.PI,8)
  a.panel(.76,1.39,8.924,.043,.207,0x25343e)
  for(const s of [-1,1]){
    pane(a,s*.551,1.327,8.912,1.087,1.332)
    a.b.triangle(a.pt(s*.793,1.218,8.907),a.pt(s*.793+.136,1.341,8.907),a.pt(s*.793-.136,1.341,8.907),frame)
    a.beam(s*.789,1.267,8.93,s*.065,1.824,8.93,.032,frame)
    a.beam(s*.53,1.448,8.936,s*.035,1.854,8.936,.024,0x171a20)
    a.panel(s*.893,.832,8.91,.43,.191,frame)
    a.panel(s*.804,.858,8.92,.201,.133,0xd7e2dc)
    a.panel(s*1.009,.854,8.92,.169,.145,amber)
    a.panel(s*.81,.416,8.941,.226,.139,frame)
    a.panel(s*.81,.435,8.947,.171,.102,0xffe6a3,LIT)
    a.box(s*1.16,1.94,8.842,.18,.385,.142,frame)
    a.panel(s*1.16,1.971,8.92,.133,.323,0x424749)
    a.beam(s*1.162,2.31,8.848,s*1.082,2.518,8.911,.024,frame)
  }
  for(let i=0;i<3;i++){
    a.panel(0,1.127+.047*i,8.912,.62,.028,frame)
    a.box((i-1)*.177,3.045,8.59,.073,.047,.094,amber)
  }
  a.disk(0,1.157,8.921,.078,steel,.078,8)
  a.b.triangle(a.pt(-.06,1.127,8.927),a.pt(.06,1.127,8.927),a.pt(0,1.293,8.927),frame)
  a.panel(.307,.913,8.915,.553,.043,steel)
  a.sign(plates,-.774,floor(a,-.774,8.926)+1.074,8.926,.424,.141,'11149','#eff0ea','#1d2938','bold 36px Arial')
}

function body(a:Elevation,plates:Address[]){
  for(const [l,r] of sections){
    a.box((l+r)/2,3.045,0,r-l,0,2.22,0xd8dbd4)
    a.box((l+r)/2,.338,0,r-l,.244,1.95,0x25282b)
  }
  for(const x of [-5.15,1.38,6.02]){
    a.box(x,3.045,0,1.05,.049,1.16,steel)
    a.box(x,3.094,0,.982,.033,1.09,white)
  }
  joint(a)
  for(const s of [-1,1]){
    sidewall(s>0?a:a.at(0,0,Math.PI),s,plates)
    const end=a.at(0,0,s*Math.PI/2)
    for(const k of [-1,1]){
      const corner=(y:number,h:number,c:number)=>{
        const p=(sign:number,t:number)=>end.pt(k*(sign===k?1.225:1.11),t,sign===k?8.77:8.895)
        a.b.quad(p(-1,y),p(1,y),p(1,y+h),p(-1,y+h),c)
      }
      corner(.28,.545,green)
      corner(.825,2.125,white)
      const side=end.pt(k*1.225,2.95,8.77),edge=end.pt(k*1.11,2.95,8.895)
      a.b.triangle(k>0?edge:side,k>0?side:edge,end.pt(k*1.11,3.045,8.77),white)
    }
    end.b.quad(end.pt(-1.11,2.95,8.895),end.pt(1.11,2.95,8.895),end.pt(1.11,3.045,8.77),end.pt(-1.11,3.045,8.77),white)
    end.panel(0,.28,8.895,2.22,.545,green)
    end.panel(0,.825,8.895,2.22,2.125,white)
    end.box(0,.292,8.87,2.267,.482,.14,0x318647,green)
    end.panel(0,.292,8.95,2.26,.044,0x25663d)
    end.panel(0,.606,8.945,2.24,.022,0x25663d)
    end.panel(0,.414,8.944,.552,.147,0xedb52e)
    end.sign(plates,0,floor(end,0,8.95)+.417,8.95,.543,.141,'АС 281 77','#e8af31','#26271c','bold 33px Arial')
    if(s>0)nose(end,plates)
    else{
      pane(end,0,1.585,8.905,2.177,1.122)
      route(end,.772,1.632,8.923,.227)
      end.panel(0,1.435,8.904,2.22,.093,band)
      for(const k of [-1,1]){
        end.panel(k*.968,.856,8.908,.175,.479,frame)
        for(const [i,c] of [0xe3e1cb,0xbd302b,amber].entries())end.panel(k*.968,.879+i*.15,8.918,.141,.129,c)
      }
    }
  }
}

export function terminusBus(b:Batch,x:number,z:number,turn:number,plates?:Address[]){
  const a=new Elevation(b,x,z,turn),previous=b.profile
  const u=Math.cos(turn),v=Math.sin(turn)
  // Общий продольный уклон кузова. Шины опираются на землю каждая в своей точке.
  const pitch=clamp((ground(x+6*u,z-6*v)-ground(x-6*u,z+6*v))/12,-.08,.08)
  b.level=ground(x,z)
  b.profile=(px,pz)=>pitch*((px-x)*u-(pz-z)*v)
  try{
    if(plates)body(a,plates)
    else distant(a)
  }finally{
    b.profile=previous
    b.level=null
  }
}
