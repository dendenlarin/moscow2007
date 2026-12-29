import {Elevation} from '../render/architecture.ts'
import {LIT,PLAIN,type Batch} from '../render/batch.ts'

// 71-619А на Кржижановского. Продольная ось X, дверной борт +Z, ноль на рельсах.
const enamel=0xefe3c1,ivory=0xfff4d8,belt=0xe0c16d,roof=0xd4cbb4,steel=0x99978a
const rubber=0x202323,shadow=0x191b1a,iron=0x474945,yellow=0xeab323
// У всех стёкол LIT синий канал сильнее красного. У фар и табло наоборот.
const glass=0x1d2b32,sky=0x506775,led=0xff922c
const cab=5.98,tail=7.17,taper=.085,bogies=[-3.675,3.675],arch=1.42
type Leaf={start:number,end:number,x:number,sign:number}
const doors=[[-7.09,1],[-2.16,2],[.76,2],[5.2,1]]
const halfWidth=(y:number)=>y===3.16?1.01:y===3.066?1.177:1.225

function digits(a:Elevation,n:number,x:number,y:number,d:number,h:number,rake=0){
  const route=n===26,ink=route?led:rubber,w=route?.58:.43,t=route?.14:.093
  const text=String(n)
  for(let i=0;i<text.length;i++){
    const u=x+h*((i-(text.length-1)/2)*(w+.14)-w/2)
    const p=(s:number,v:number)=>a.pt(u+s*h,y+v*h,d-v*h*rake)
    const bar=(l:number,b:number,r:number,k:number)=>
      a.b.quad(p(l,b),p(r,b),p(r,k),p(l,k),ink,route?LIT:PLAIN)
    const digit=Number(text[i])
    if(digit===1){
      bar(.2,0,.2+t,1)
      a.b.quad(p(.033,.757),p(.2,.87),p(.2,1),p(.033,.873),ink)
      continue
    }
    const mask=['','bc','abdeg','','bcfg','acdfg','acdefg'][digit]
    for(const [j,key] of ['d','g','a'].entries()){
      const v=j*(1-t)/2
      if(mask.includes(key))bar(0,v,w,v+t)
    }
    for(const [j,key] of ['e','c','f','b'].entries()){
      const l=j%2?w-t:0,v=j<2?0:.5
      if(mask.includes(key))bar(l,v,l+t,v+.5)
    }
  }
}

function bogie(a:Elevation,x:number,detail:boolean){
  if(detail){
    // Тёмная отбортовка уходит внутрь до рамы тележки.
    const edge=[[-arch,.3],[-1.4,.63],[-1.34,.75],[-1.23,.8],[1.23,.8],[1.34,.75],[1.4,.63],[arch,.3]]
    for(let i=1;i<edge.length;i++){
      const [l,h]=edge[i-1],[r,k]=edge[i]
      const p=a.pt(x+l,h,1.225),q=a.pt(x+r,k,1.225)
      a.b.quad(p,q,a.pt(x+r,.82,1.225),a.pt(x+l,.82,1.225),0xcabea0,PLAIN,1,1,0,0,enamel)
      a.b.quad(p,a.pt(x+l,h,.67),a.pt(x+r,k,.67),q,shadow,PLAIN,1,1,0,0,iron)
    }
    a.panel(x,.17,.68,2.65,.6,shadow)
    a.box(x,.325,.813,2.48,.152,.08,iron,0x64645b)
    a.panel(x,.075,.94,1.14,.176,0x343632,PLAIN,1,1,0,0,0x69695e)
    for(let j=-2;j<=2;j++)a.panel(x+j*.167,.145,.948,.074,.035,shadow)
    for(const k of [-1,1]){
      a.box(x+k*.44,.251,.882,.086,.121,.116,iron)
      a.box(x+k*.44,.47,.756,.179,.295,.154,iron)
      for(const y of [.5,.55,.6])a.panel(x+k*.44,y,.841,.196,.03,0x7d7b6f)
    }
  }
  for(const u of [x-.97,x+.97]){
    const p=(i:number,z:number)=>a.pt(u+.358*Math.cos(i*Math.PI/6),.358+.358*Math.sin(i*Math.PI/6),z)
    if(!detail){
      a.b.quad(p(1,.82),p(3,.82),p(5,.82),p(7,.82),iron)
      a.b.quad(p(7,.82),p(9,.82),p(11,.82),p(1,.82),iron)
      continue
    }
    for(let i=0;i<12;i++)a.b.quad(p(i,.82),p(i,.7),p(i+1,.7),p(i+1,.82),0x6a6960)
    a.disk(u,.358,.82,.358,0xaaa799,.358,12)
    a.disk(u,.358,.825,.303,0x393b38,.303,12)
    a.disk(u,.358,.863,.128,0x818076,.128,8)
    a.panel(u,.31,.869,.12,.098,iron)
  }
}

function door(a:Elevation,l:number,n:number,detail:boolean,leaves:Leaf[]){
  const w=n*.7,x=l+w/2
  if(!detail){
    a.panel(x,.37,1.241,w,2.44,rubber)
    a.panel(x,.44,1.25,w-.123,.71,enamel)
    return
  }
  // Площадка ниже пола салона. Ступени и поручни видны, когда
  // створки разворачиваются у остановки. За стеклом остаётся тамбур.
  a.panel(x,.37,.45,w,2.44,0x262724,PLAIN,1,1,0,0,0xa9a48c)
  a.panel(x,1.46,.46,w-.16,1.11,glass,LIT,1,1,0,0,sky)
  a.panel(x,2.656,.47,w-.19,.06,0xffedc3,LIT)
  a.b.quad(a.pt(l,2.81,.45),a.pt(l+w,2.81,.45),a.pt(l+w,2.81,1.225),a.pt(l,2.81,1.225),iron)
  for(const k of [-1,1]){
    const u=x+k*w/2,p=(v:number,z:number)=>a.pt(u,v,.8375+k*z)
    a.b.quad(p(.37,-.3875),p(.37,.3875),p(2.81,.3875),p(2.81,-.3875),0x726953,PLAIN,1,1,0,0,0xd1bb93)
    a.panel(u-k*.027,.35,1.205,.054,2.46,rubber)
    a.panel(u-k*.093,.92,.72,.035,1.65,yellow)
  }
  if(n===2)a.panel(x,.85,.67,.044,1.91,yellow)
  a.box(x,.305,1.18,w,.065,.14,iron,steel)
  for(let i=0;i<3;i++){
    const y=.37+.235*i,d=1.145-.228*i
    if(i>0)a.panel(x,y-.235,d,w,.235,iron)
    a.b.quad(a.pt(l,y,d),a.pt(l+w,y,d),a.pt(l+w,y,d-.24),a.pt(l,y,d-.24),0x817c6e)
    a.panel(x,y-.036,d+.002,w,.036,yellow)
  }
  for(let i=0;i<n;i++){
    const u=l+.35+i*.7,start=a.b.size
    a.box(u,.37,1.144,.698,2.44,.05,rubber)
    const inner=a.at(0,0,Math.PI)
    inner.panel(-u,.41,-1.114,.62,2.35,0xc0ad89)
    inner.panel(-u,1.14,-1.111,.54,1.57,glass,LIT,1,1,0,0,sky)
    a.panel(u,.416,1.175,.626,2.34,enamel)
    a.panel(u,.86,1.181,.626,.25,belt)
    a.panel(u,1.13,1.183,.565,1.576,rubber)
    a.panel(u,1.182,1.19,.483,1.475,glass,LIT,1,1,0,0,sky)
    a.panel(u,.437,1.184,.562,.034,steel)
    const sign=i===1||n===1&&l>0?-1:1
    a.panel(u+sign*.179,1.324,1.197,.084,.129,0xdedbc9)
    leaves.push({start,end:a.b.size,x:u,sign})
  }
}

function windowPane(a:Elevation,x:number,w:number,detail:boolean,number:number){
  if(detail)a.panel(x,1.415,1.23,w,1.342,rubber)
  const top=Math.sin(x*3)>0?sky:0x455c68
  a.panel(x,1.47,detail?1.235:1.25,w-.075,1.236,glass,LIT,1,1,0,0,top)
  if(!detail)return
  const p=(u:number,y:number)=>a.pt(x+w*u,y,1.239)
  const t=.14*Math.sin(x*2)
  a.b.quad(p(t-.25,1.48),p(t-.14,1.48),p(t+.27,2.7),p(t+.16,2.7),0x283941,LIT,1,1,0,0,0x607583)
  a.panel(x,2.372,1.244,w-.043,.052,0xb6b29d)
  a.panel(x,2.365,1.247,w-.043,.019,iron)
  a.panel(x-.11*w,2.423,1.244,.041,.294,steel)
  // Тёмные силуэты на разной высоте за тонированным стеклом.
  const seat=Math.sin(x*3.1+number*.8)
  if(seat>-.56){
    const u=x-.16*w+seat*.16,y=seat>.72?2.39:1.948+seat*.12
    a.b.quad(p((u-x-.205)/w,1.471),p((u-x+.17)/w,1.471),
      p((u-x+.131)/w,y-.134),p((u-x-.131)/w,y-.11),0x18272c,PLAIN,1,1,0,0,0x354347)
    a.disk(u,y,1.24,.105,0x485153,.137,8)
    a.panel(u-.012,y+.048,1.241,.203,.062,0x1e2d32)
  }
  a.panel(x-.31*w,1.47,1.242,.265,.128,0x253035)
  a.panel(x+.28*w,1.47,1.242,.028,.894,0x737569)
}

function side(a:Elevation,right:boolean,number:number,detail:boolean,leaves:Leaf[]){
  const l=right?-tail:-cab,r=right?cab:tail,mid=(l+r)/2
  const skirt=(u:number,v:number)=>{
    a.panel((u+v)/2,.3,1.225,v-u,.52,0xcac0a6,PLAIN,1,1,0,0,enamel)
    if(detail)a.panel((u+v)/2,.3,1.23,v-u,.038,iron)
  }
  const span=(u:number,v:number)=>{
    a.panel((u+v)/2,.82,1.225,v-u,1.99,enamel)
    a.panel((u+v)/2,.86,1.23,v-u,.25,belt)
    for(const x of bogies)if(x>u&&x<v){
      skirt(u,x-arch)
      u=x+arch
    }
    skirt(u,v)
  }
  const bay=(u:number,v:number)=>{
    if(detail)span(u,v)
    const n=Math.round((v-u)/1.5)
    for(let i=0;i<n;i++)windowPane(a,u+(i+.5)*(v-u)/n,(v-u)/n-.056,detail,number)
  }
  if(!detail)span(l,r)
  let start=l
  if(right)for(const [x,n] of doors){
    bay(start,x)
    door(a,x,n,detail,leaves)
    start=x+n*.7
  }
  bay(start,r)
  for(const x of bogies)bogie(a,x,detail)
  a.panel(mid,2.81,1.225,r-l,.13,enamel)
  const p=(x:number,y:number)=>a.pt(x,y,halfWidth(y))
  let y=2.94
  for(const t of detail?[3.066,3.16]:[3.16]){
    a.b.quad(p(l,y),p(r,y),p(r,t),p(l,t),enamel,PLAIN,1,1,0,0,ivory)
    y=t
  }
  if(!detail)return
  a.panel(mid,2.814,1.239,r-l,.04,steel)
  a.box(mid,2.859,1.232,r-l,.051,.036,ivory)
  digits(a,number,right?4.21:-4.21,1.165,1.24,.19)
  const u=right?4.04:-3.8
  a.panel(u,1.485,1.245,.424,.255,rubber)
  digits(a,26,u,1.518,1.25,.182)
  for(const x of [-5.62,...bogies])a.panel(x,Math.abs(x)<4?.824:.719,1.241,.106,.066,0xb95321)
  if(right)for(const x of [-6.25,-2.3,-.62,2.3]){
    a.disk(x,1.276,1.237,.093,0xb63026,.093,8)
    a.panel(x,1.258,1.244,.133,.036,ivory)
  }
}

// Борта кабины сходятся к маске. Подоконник опускается к фарам.
function cabSide(a:Elevation,k:number,driver:boolean,detail:boolean){
  const f=a.at(k*1.225,cab,k*Math.atan2(1,taper))
  const pane=(b:number,t:number,m:number,d:number,c:number,upper=c,tile=PLAIN)=>{
    const p=(s:number,y:number)=>s===k?f.pt(-k*(.036+m),y+(y<2?.213:0),d)
      :f.pt(-k*(1.50-.15*(y-1.4)-m),y,d)
    f.b.quad(p(-1,b),p(1,b),p(1,t),p(-1,t),c,tile,1,1,0,0,upper)
  }
  if(detail)pane(1.34,2.808,0,.005,rubber)
  pane(1.462,2.751,.07,.011,glass,sky,LIT)
  if(!detail)return
  pane(2.365,2.409,.049,.016,0xbfbba7)
  f.panel(-k*.334,1.664,.019,.046,1.11,rubber)
  f.panel(-k*.156,1.441,.012,.124,.082,0xc35323)
  f.panel(-k*.61,.887,.011,.39,.353,ivory)
  f.disk(-k*.61,1.071,.016,.124,0x446299,.098,10)
  f.panel(-k*.61,1.069,.021,.206,.032,ivory)
  f.panel(-k*.61,1.004,.021,.038,.079,ivory)
  if(driver){
    f.panel(-k*.71,1.662,.017,.302,.315,0x263645)
    f.disk(-k*.746,2.047,.018,.099,k>0?0xb98d6a:0x756960,.139,8)
    f.panel(-k*.724,2.113,.023,.24,.082,rubber)
    f.panel(-k*.825,2.087,.024,.15,.035,0x36444b)
  }
  a.beam(k*1.047,2.884,7.187,k*1.21,2.884,6.884,.036,ivory)
  a.beam(k*1.21,2.884,6.884,k*1.21,2.38,6.884,.029,steel)
  a.box(k*1.204,2.063,6.884,.092,.394,.174,rubber)
  a.at(0,0,Math.PI).panel(-k*1.204,2.1,-6.793,.068,.313,sky)
}

function windscreen(a:Elevation,front:boolean,number:number,detail:boolean){
  const rake=front?.15:.045,depth=(y:number)=>7.65-rake*(y-1.4)
  const p=(x:number,y:number,d:number)=>a.pt(x,y,depth(y)+d)
  const pane=(lo:number,hi:number,w:number,r:number,d:number,c:number,top=c,tile=PLAIN)=>{
    const row=(l:number,h:number,b:number,t:number,col:number,upper=col)=>
      a.b.quad(p(-l,b,d),p(l,b,d),p(h,t,d),p(-h,t,d),col,tile,1,1,0,0,upper)
    row(w-r,w,lo,lo+r,c)
    row(w,w,lo+r,hi-r,c,top)
    row(w,w-r,hi-r,hi,top)
  }
  const panel=(x:number,y:number,w:number,h:number,d:number,c:number,upper=c,tile=PLAIN)=>{
    const l=x-w/2,r=x+w/2
    a.b.quad(p(l,y,d),p(r,y,d),p(r,y+h,d),p(l,y+h,d),c,tile,1,1,0,0,upper)
  }
  const sill=front?1.405:1.482
  if(detail){
    pane(sill,2.914,.966,.128,.006,rubber)
    pane(sill+.094,2.857,.899,.079,.011,glass,sky,LIT)
    panel(0,2.566,1.79,.047,.015,steel)
    panel(0,2.613,1.719,.229,.017,0x202c32)
    a.b.quad(p(-.86,1.69,.016),p(-.66,1.69,.016),p(-.086,2.558,.016),p(-.286,2.558,.016),0x344953,LIT,1,1,0,0,0x5f757e)
  }else panel(0,sill,1.893,2.911-sill,.019,glass,sky,LIT)
  if(front||detail)digits(a,26,front?-.543:0,2.633,depth(2.633)+.025,.191,rake)
  if(!front||!detail)return
  panel(.326,1.55,.465,.511,.019,0x243139)
  if(number===1146){
    a.b.quad(p(.032,1.662,.024),p(.603,1.662,.024),p(.49,1.981,.024),p(.155,1.981,.024),0x253546,PLAIN,1,1,0,0,0x4c6170)
    panel(.312,1.934,.11,.13,.027,0x9a705b)
    a.b.quad(p(.238,1.992,.029),p(.39,1.992,.029),p(.43,2.207,.029),p(.193,2.207,.029),0xac8166,PLAIN,1,1,0,0,0xd1a981)
    panel(.312,2.171,.247,.088,.034,rubber)
    panel(.296,2.144,.277,.034,.038,0x334153)
    for(const k of [-1,1])panel(.309+k*.046,2.084,.033,.016,.034,0x503f39)
    panel(.307,2.027,.058,.013,.034,0x865641)
    panel(.151,1.793,.25,.081,.031,0x956f55)
    panel(.37,1.772,.336,.12,.033,0x334556)
  }
  panel(0,1.51,1.63,.163,.036,0xbdb493,ivory)
  panel(.27,1.674,.716,.058,.038,iron)
  a.b.beam(p(-.113,1.358,.028),p(.122,2.183,.047),.026,rubber)
  a.b.beam(p(-.008,1.627,.045),p(.231,2.44,.049),.024,rubber)
}

function coupling(a:Elevation,detail:boolean){
  if(!detail){
    a.box(0,.45,7.86,.235,.204,.68,iron)
    return
  }
  a.box(0,.295,7.215,1.566,.501,.16,shadow)
  a.b.quad(a.pt(-.71,.8,7.28),a.pt(.71,.8,7.28),a.pt(.71,.8,7.65),a.pt(-.71,.8,7.65),shadow)
  a.box(0,.453,7.656,.185,.164,.846,0x70644d,steel)
  a.box(0,.419,8.084,.323,.237,.212,0x988663,0xd3c298)
  a.panel(-.036,.47,8.2,.153,.127,shadow)
  a.beam(.061,.882,7.67,.24,.315,7.841,.047,iron)
  a.beam(.24,.315,7.841,.267,.46,7.456,.047,rubber)
}

function end(a:Elevation,front:boolean,number:number,detail:boolean){
  const start=front?cab:tail,rake=front?.15:.045
  // Сечения от сплошной боковины через скулу и лоб к противоположному борту.
  const row=(y:number)=>{
    const lip=Math.max(0,.8-y)
    const d=y===.86?7.7:7.65-Math.max(0,y-1.4)*rake-lip*lip-(y===3.16?.122:y===3.066?.024:0)
    const w=halfWidth(y),v=y===3.16?.89:y===3.066?.96:1,u=w-(d-.12-start)*(front?taper:.19)
    return [a.pt(-w,y,start),a.pt(-u,y,d-.12),a.pt(-v,y,d),a.pt(v,y,d),a.pt(u,y,d-.12),a.pt(w,y,start)]
  }
  let bottom=row(.3),y=.3
  for(const t of detail?[.424,.585,.8,.86,1.11,1.4,2.94,3.066,3.16]:[.86,1.11,2.94,3.16]){
    const top=row(t),color=y===.86?belt:y===.3?0xcabea3:enamel
    for(let i=0;i<5;i++){
      if(detail&&i===2&&y<.8){
        for(const k of [-1,1]){
          const p=(x:number,h:number)=>a.pt(x,h,7.65-(.8-h)**2)
          const l=k<0?-1:.71,r=k<0?-.71:1
          a.b.quad(p(l,y),p(r,y),p(r,t),p(l,t),color)
          const x=k*.71,b=a.pt(x,y,7.28),h=a.pt(x,t,7.28)
          if(k>0)a.b.quad(b,p(x,y),p(x,t),h,iron)
          else a.b.quad(p(x,y),b,h,p(x,t),iron)
        }
      }else a.b.quad(bottom[i],bottom[i+1],top[i+1],top[i],color,PLAIN,1,1,0,0,t===3.16?ivory:color)
    }
    bottom=top
    y=t
  }
  for(let i=1;i<5;i++)a.b.triangle(bottom[0],bottom[i],bottom[i+1],roof)
  if(front===(number===1146))coupling(a,detail)
  windscreen(a,front,number,detail)
  for(const k of [-1,1]){
    if(front)cabSide(a,k,number===1146,detail)
    if(detail){
      a.panel(k*.617,1.123,7.658,.546,.247,steel)
      a.panel(k*.617,1.148,7.665,.493,.193,rubber)
      a.panel(k*.787,1.164,7.68,.112,.156,0xe87b20)
      a.panel(k*.555,1.157,7.674,.317,.169,ivory)
    }
    a.panel(k*.555,1.172,7.689,.269,.132,front?0xffefc6:0xd92e22,front===(number===1146)?LIT:PLAIN)
  }
  if(!detail)return
  digits(a,number,front?-.58:0,.892,7.699,.2,.2)
  if(front){
    a.disk(0,1.187,7.666,.241,steel,.136,12)
    a.disk(0,1.187,7.67,.203,iron,.098,10)
    a.panel(0,1.187,7.684,.454,.037,ivory)
    a.panel(0,1.126,7.7,.07,.077,ivory)
    a.box(0,.098,6.85,1.732,.212,.251,iron)
  }
}

function pantograph(b:Batch,up:boolean,detail:boolean){
  const top=up?5.75:3.85,x=up?4.56:5.09,y=up?4.65:3.563
  b.box(3.553,3.16,0,1.113,.17,.94,iron,steel)
  b.beam([3.35,3.33,0],[x,y,0],.112,yellow)
  b.beam([3.134,top-.026,-.85],[3.134,top-.026,.85],.052,iron)
  if(!detail){
    b.beam([x,y,0],[3.134,top-.048,0],.087,yellow)
    return
  }
  b.beam([3.35,3.363,-.41],[3.35,3.363,.41],.104,yellow)
  b.beam([3.847,3.322,.13],[x+.046,y-.024,.13],.038,0xc28b19)
  b.beam([x,y,-.235],[x,y,.235],.124,yellow)
  b.beam([3.134,top-.083,-.721],[3.134,top-.083,.721],.065,yellow)
  for(const k of [-1,1]){
    b.beam([x,y,k*.17],[3.134,top-.087,k*.516],.057,yellow)
    b.beam([x-.052,y-.04,k*.168],[3.134,top-.087,k*.245],.032,0xf5c437)
    b.beam([3.134,top-.04,k*.701],[3.134,top-.108,k*.96],.036,yellow)
    b.beam([3.134,top-.108,k*.96],[3.134,top-.29,k*1.023],.036,yellow)
  }
}

export function tramCar(b:Batch,number:1146|1145,detail:boolean){
  const a=new Elevation(b,0,0,0),leaves:Leaf[]=[]
  b.box(-.48,.256,0,13.52,.564,1.34,shadow)
  b.box((cab-tail)/2,3.16,0,cab+tail,0,2.02,roof)
  for(const k of [-1,1]){
    side(k>0?a:a.at(0,0,Math.PI),k>0,number,detail,leaves)
    end(a.at(0,0,k*Math.PI/2),k>0,number,detail)
  }
  if(detail){
    b.quad([-7.22,.304,-1.13],[7.24,.304,-1.13],[7.24,.304,1.13],[-7.22,.304,1.13],shadow)
    for(const z of [-.815,.815])b.strip(-6.98,z,6.37,z,3.169,3.169,.049,ivory)
    for(const x of [-5.296,-1.242]){
      b.box(x,3.164,0,.93,0,1.393,0xa39c89)
      b.box(x,3.16,0,.71,.123,1.043,iron)
      b.box(x,3.283,0,.827,.047,1.196,enamel,ivory)
      for(const k of [-1,1]){
        const f=k>0?a:a.at(0,0,Math.PI)
        f.panel(x*k,3.212,.526,.71,.025,steel)
      }
    }
  }
  pantograph(b,number===1146,detail)
  return leaves
}
