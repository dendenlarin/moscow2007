import {Model,TAU,glazed,lit} from './geometry.ts'
import {belt,perimeter,roof} from './courts.ts'
import {legend,sash} from './rail-detail.ts'
import {chalk,frame,glass,iron,numberLine,shade,stroke,windowPane,zinc} from './mayakovka-detail.ts'

// Внешняя стена -2142863. От западного торца по Садовой к башне,
// далее вдоль 2-й Брестской и обратно по двору. Крылья не ортогональны.
const p=[
  [-53.45,45.24],[21.83,44.63],[45.7,45.24],[47.05,15.62],[45.07,15.51],
  [50.81,-37.51],[53.01,-37.44],[53.62,-43.35],[33.69,-45.25],[28.41,14.74],
  [23.25,14.44],[22.46,30.74],[10.4,30.84],[10.32,25.84],[-53.62,26.4]
]
const ochre=0xe1bf8c,plaster=0xe9ce9d,pale=0xf0dbb9,base=0xb9a58b,
  granite=0x745e53,brass=0xc9a05f,gold=0xf1bd51,bronze=0x514539,
  patina=0x426369,blue=0x587282,umber=0x47372c
const sides=[-1,1]

// Стойки с шейкой и широкими концами. Открытые промежутки читаются
// поверх силуэта парапета. На длинных участках стойки плоские.
function rail(m:Model,w:number,h:number,n:number){
  m.box(0,0,0,w,.14,.38,frame)
  m.box(0,h-.16,0,w+.08,.16,.41,chalk)
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5),r=Math.min(.14,.28*w/n)
    if(i===0||i===n-1||i%8===0){
      m.box(x,.14,0,.32,h-.3,.33,frame)
      continue
    }
    for(const s of sides){
      const a=m.at(x,0,s*.105,s<0?Math.PI:0)
      a.face(frame,[-r,.14,0],[r,.14,0],[.57*r,h*.51,0],[-.57*r,h*.51,0])
      a.face(frame,[-.57*r,h*.51,0],[.57*r,h*.51,0],[r,h-.16,0],[-r,h-.16,0])
    }
  }
}

function conditioner(m:Model,x:number,y:number){
  m.box(x,y,.27,.87,.58,.52,0xcac6b9)
  m.panel(x-.24,y+.095,.55,.23,.39,shade)
  m.arc(x+.137,y+.29,.565,.224,0,0x555752,9,0,TAU)
  for(let i=-1;i<=1;i++)m.panel(x+.13,y+.27+i*.105,.58,.4,.037,frame)
}

function masonry(m:Model,w:number){
  m.panel(0,-3,.019,w,13.55,base)
  m.panel(0,-3,.041,w,4.14,granite)
  for(let i=0;i<16;i++){
    const y=1.14+i*.575
    m.panel(0,y,.048,w,.039,shade)
    m.panel(0,y+.045,.048,w,.028,pale)
  }
  belt(m,w,6.52,.23,.15,frame)
  belt(m,w,9.82,.33,.31,frame)
  belt(m,w,10.12,.54,.42,chalk,zinc)
}

function portal(m:Model,w:number,y:number){
  m.panel(0,y,.095,w,6.42-y,bronze)
  for(const s of sides){
    m.box(s*(w/2+.18),y,.205,.28,6.32-y,.49,base)
    m.panel(s*w*.235,y+.14,.12,w*.434,3.15,glazed(glass))
    m.panel(s*.13,y+1.12,.165,.075,.94,brass)
  }
  m.panel(0,y+3.51,.155,w-.37,2.52-y,glazed(blue))
  for(let i=-1;i<=1;i++)m.panel(w*i*.235,y+3.51,.18,.08,2.52-y,bronze)
  m.box(0,-1,.35,w+.31,y+1,.89,granite)
}

function lobby(m:Model){
  portal(m,4.29,.49)
  m.box(0,.12,1.08,5.25,.17,2.35,granite)
  m.box(0,.29,.8,4.96,.21,1.81,base)
  m.box(0,3.88,1.61,6.54,.27,3.46,bronze,zinc)
  m.box(0,4.04,3.28,6.62,.31,.23,brass)
  for(const s of sides)m.beam([s*2.88,4.11,3.15],[s*2.88,5.96,.13],.076,iron)
  for(let i=-3;i<=3;i++)m.box(i*.83,3.79,1.63,.515,.105,2.7,lit(0xffcb83))
  legend(m.at(0,4.41,3.37),'ПЕКИН',5.49,.86,0xffd485)
}

function bay(m:Model,ornate=false){
  const y=14.09,w=ornate?4.71:4.08,z=.93
  m.taper(0,y-.62,z*.54,w-.84,.66,.48,w,1.49,base)
  m.box(0,y,z*.54,w,7.44,1.49,pale)
  const f=m.at(0,0,1.25)
  for(const h of [14.57,18.22])windowPane(f,0,h,w-1.11,2.55,4,chalk,blue)
  for(const s of sides){
    f.box(s*(w/2-.24),y,.048,.29,7.44,.27,frame)
    m.at(w/2*s,0,.613,s*Math.PI/2).panel(0,14.41,.03,.69,6.48,shade)
  }
  f.box(0,17.42,.022,w-.94,.49,.25,frame)
  if(ornate){
    for(let i=-3;i<=3;i++)f.arc(i*.46,17.66,.19,.207,.129,shade,7,0,TAU)
    for(const s of sides)m.box(s*1.77,13.06,.63,.417,1.22,.91,frame)
  }
  m.box(0,21.32,.56,w+.39,.26,1.75,chalk,zinc)
  rail(m.at(0,21.58,1.29),w+.18,.79,11)
  for(const s of sides)rail(m.at(s*w*.5,21.58,.65,s*Math.PI/2),1.27,.79,3)
  windowPane(m,0,21.72,2.06,2.41,3)
  m.arc(0,23.28,.157,1.38,1.21,chalk,9,.53,Math.PI-1.06)
}

function wing(m:Model,w:number,south:boolean){
  const n=south?7:5,dx=w/(n+.5)
  masonry(m,w)
  belt(m,w,24.76,.23,.23,frame)
  belt(m,w,29.64,.32,.28,frame)
  belt(m,w,30.03,.47,.42,pale)
  belt(m,w,30.78,.76,.48,chalk,zinc)
  rail(m.at(0,31.26,.08),w,1.24,Math.round(w/.435))
  for(let j=0;j<n;j++){
    const x=(j-(n-1)/2)*dx
    bay(m.at(x,0,0))
    for(const k of [-1,0,1]){
      const u=x+dx*k/3
      if(k===0&&south&&j===3)lobby(m.at(u,0,0))
      else if(k===0&&j===(south?1:4))portal(m.at(u,0,0),2.52,.34)
      else{
        const opening=m.at(u,0,.034)
        if(south){
          windowPane(opening,0,1.41,2.27,4.67,3,granite,glass)
          windowPane(opening,0,7.1,2.11,2.12,3,granite,glass)
        }else{
          windowPane(opening,0,1.35,2.42,7.86,3,bronze,glass)
          for(let l=0;l<3;l++)opening.panel(0,3.18+l*1.71,.172,2.43,.101,bronze)
        }
      }
      if(k===0){
        windowPane(m,u,11.27,2.19,2.24,3)
        for(const s of sides)m.box(u+s*1.42,10.51,.28,.32,.51,.51,bronze)
      }else{
        for(let l=0;l<4;l++){
          const y=11.29+l*3.59
          windowPane(m,u,y,1.35,2.05,2,pale,(l+j+k)%3?glass:blue)
          if(south&&(l+3*j-k)%4===0)conditioner(m,u+.53,y-.73)
        }
      }
    }
  }
  const spans=south?28:20
  for(let i=0;i<spans;i++){
    const x=w*((i+.5)/spans-.5)
    sash(m,x,25.38,1.46,3.74,true,2,frame,.056,blue)
    m.panel(x,25.34,.182,.087,3.05,chalk)
  }
  for(let i=0;i<Math.floor(w/1.26);i++)m.box(-w/2+.76+i*1.26,30.43,.41,.38,.35,.47,frame)
  for(const s of sides){
    m.box(s*(w/2-.57),10.53,.1,1.14,19.1,.38,pale)
    m.box(s*(w/2-.58),30.95,.016,1.31,1.69,.75,frame)
  }
}

function endPavilion(m:Model,w:number){
  masonry(m,w)
  portal(m,2.24,.19)
  windowPane(m.at(0,0,.065),0,7.23,1.98,1.93,3,granite)
  for(const s of sides){
    m.box(s*(w/2-.374),10.53,.174,.746,19.86,.402,pale)
    m.box(s*(w/2-.374),29.56,.248,.944,.586,.49,frame)
  }
  for(let i=0;i<4;i++)windowPane(m,0,11.31+i*3.59,2.27,2.09,3)
  balcony(m,3.47,17.97)
  sash(m,0,25.15,2.3,4.35,true,3,frame,.089)
  belt(m,w,24.57,.196,.269,frame)
  belt(m,w,30.23,.37,.45,frame)
  rail(m.at(0,31.23,.019),w,1.27,14)
}

// Сохранившийся вход ресторана со стороны площади. Скульптурный
// десюдепорт собран из отдельных рельефов, под ним тёмный стеклянный тамбур.
function cornerDoor(m:Model){
  m.panel(0,.18,.103,8.73,10.36,patina)
  m.panel(0,.18,.152,6.69,9.97,bronze)
  m.panel(0,4,.193,6.07,5.86,glazed(0x244550))
  for(let i=-2;i<=2;i++)m.panel(i*1.21,4,.232,.124,5.89,brass)
  for(let i=0;i<5;i++)m.panel(0,4.52+1.16*i,.247,6.14,.085,brass)
  for(let i=-1;i<=1;i++)portal(m.at(i*1.93,0,.24),1.53,.61)
  m.box(0,.35,.98,7.19,.27,2.1,granite)
  m.box(0,5.96,.29,6.48,.49,.28,umber)
  legend(m.at(0,6.78,.44),'ПЕКИН',5.51,.84,0xffcb69)
  for(const s of sides){
    m.box(s*3.94,.39,.255,.83,9.89,.43,patina)
    m.box(s*3.94,1.34,.489,.59,3.55,.14,bronze)
    for(let i=0;i<5;i++)m.arc(s*3.94,1.78+i*.662,.57,.158,0,lit(gold),6,0,TAU)
  }
  m.box(0,9.86,.42,9.21,3.42,1.09,base)
  m.box(0,13.23,.56,9.72,.38,1.47,chalk,zinc)
  m.panel(0,10.08,.987,8.92,2.99,shade)
  for(let i=-2;i<=2;i++){
    const a=m.at(i*1.68,10.16,1.02)
    const lean=-.105*i
    a.oval(lean,2.26,.072,.263,.332,.217,frame,6)
    a.sweep([[-lean,.15,.025,.42],[.053,1.12,.021,.347],[lean,1.8,.064,.43]],pale,6)
    for(const s of sides){
      a.sweep([[.27*s,1.77,0,.158],[.55*s,1.61,.14,.132],
        [.81*s,1.68+.54*Math.cos(i+s),.14,.093]],frame,5)
      a.beam([s*.19,.28,.368],[lean+s*.26,1.43,.321],.074,frame)
    }
  }
}

function balcony(m:Model,w:number,y:number){
  m.box(0,y,.72,w,.33,1.68,chalk,zinc)
  for(const s of sides){
    m.box(s*(w/2-.49),y-1.11,.42,.49,1.19,.96,frame)
    m.beam([s*(w/2-.49),y-1.15,.22],[s*(w/2-.49),y,1.34],.37,pale)
    rail(m.at(s*(w/2-.15),y+.33,.7,s*Math.PI/2),1.48,.94,4)
  }
  rail(m.at(0,y+.33,1.41),w-.12,.94,13)
}

function highFacade(m:Model,w:number,front:boolean){
  masonry(m,w)
  const outer=w/2-3.23
  for(const s of sides){
    const x=s*outer
    // Угловые лопатки и вертикальные ленты окон над цоколем.
    for(const j of sides){
      m.box(x+j*2.39,10.52,.083,1.69,28.33,.46,ochre)
      m.box(x+j*1.56,10.58,.271,.17,28.19,.19,pale)
    }
    m.panel(x,10.63,.036,2.88,27.78,base)
    for(let j=0;j<8;j++){
      const y=11.2+j*3.59
      windowPane(m,x,y,1.93,2.34,3,chalk,j%3?glass:blue)
      if(j<7)m.panel(x,y+2.67,.121,1.94,.61,pale)
    }
    if(front)windowPane(m.at(0,0,.065),x,3.68,1.65,2.19,2,frame)
    else if(s<0){
      m.panel(x,.41,.13,2.43,6.02,0x793d33)
      m.panel(x,.41,.19,1.85,3.09,glazed(glass))
      m.box(x,3.32,.81,3.43,.57,1.92,0x7d3631)
      const sign=m.at(x,3.45,1.81)
      legend(sign,'КА Е',2.52,.36,0xf5c874)
      sign.arc(.315,.18,.01,.141,.09,lit(0xf5c874),12,0,TAU)
      sign.panel(.315,0,.012,.05,.36,lit(0xf5c874))
    }else{
      windowPane(m.at(0,0,.05),x,1.22,1.98,4.84,2,granite)
      for(let j=0;j<3;j++)conditioner(m,x+1.55,1.89+1.35*j)
    }
    windowPane(m.at(0,0,.04),x,7.11,1.87,2.04,3,granite)
    for(let j=0;j<4;j++)m.panel(x+(j-1.5)*.51,11.06,.192,.041,2.49,frame)
  }
  const dx=front?5.39:3.72
  for(const s of sides){
    if(!front)windowPane(m.at(0,0,.063),s*dx,1.05,1.87,4.95,2,granite)
    windowPane(m.at(0,0,.064),s*dx,7.18,1.86,2.08,2,frame)
    sash(m,s*dx,10.98,1.88,2.69,true,2,frame,.062)
    const count=front?2:1
    for(let i=0;i<count;i++){
      const x=s*(dx+(i-.5*(count-1))*2.04)
      for(let j=0;j<(front?5:7);j++){
        const y=14.85+3.59*j
        windowPane(m,x,y,1.28,1.98,2,pale)
        if((2*j+i+s)%5===0)conditioner(m,x+.27,y-.74)
      }
    }
    for(let j=0;j<2;j++)windowPane(m,s*.91,25.58+j*3.59,1.31,2.02,2,pale)
  }
  if(front)cornerDoor(m)
  else{
    windowPane(m.at(0,0,.07),0,1.18,2.39,4.74,2,granite)
    windowPane(m.at(0,0,.07),0,7.05,2.39,2.13,3,granite)
    windowPane(m,0,11.09,2.32,2.41,3,frame)
    balcony(m,8.23,9.78)
  }
  bay(m,true)
  for(let i=front?-1:0;i<=(front?1:0);i++){
    const x=dx*i
    m.archPanel(x,32.13,.052,3.05,5.57,pale)
    sash(m,x,32.51,2.25,4.99,true,2,chalk,.083,glass)
    m.panel(x,34.81,.223,2.31,.23,frame)
    m.panel(x,32.45,.223,.118,4.09,frame)
    if(!i)balcony(m,4.87,31.99)
    else{
      m.box(x,32.07,.26,3.28,.19,.64,chalk)
      for(const s of sides)m.arc(x+s*.62,31.97,.239,.55,.41,pale,8,Math.PI)
    }
  }
}

function court(m:Model,w:number){
  const n=Math.floor(w/3.24)
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5)
    m.panel(x,2,.079,1.4,3.74,glazed(glass))
    for(let j=0;j<7;j++){
      const y=7.31+j*3.56
      m.panel(x,y-.15,.063,1.82,2.38,pale)
      m.panel(x,y,.089,1.46,2.03,(i+2*j)%5?glazed(glass):blue)
      m.panel(x,y,.131,.089,2.04,frame)
    }
    if(i%5===1)m.box(x-1.24,.33,.09,.135,29.24,.175,zinc)
  }
}

function pinnacle(m:Model,y:number){
  m.box(0,y,0,.72,.24,.72,frame)
  m.taper(0,y+.24,0,.65,.82,.65,.32,.32,pale)
  m.cyl(0,y+1.06,0,.31,.16,chalk,8)
  m.oval(0,y+1.36,0,.182,.248,.18,frame,6)
}

// Нижний обходной ярус. На углах по три узких прямоугольных окна,
// в промежутках между павильонами идут аркады по пять и семь осей.
function gallery(m:Model){
  m.box(0,38.67,0,30.23,.45,24.38,pale)
  m.box(0,39.12,0,30.93,.62,25.12,chalk,zinc)
  m.box(0,39.73,0,28.3,4.29,22.64,ochre)
  m.box(0,44.01,0,28.85,.56,23.24,frame,zinc)
  m.walls(28.3,22.64,(a,w,i)=>{
    const n=i%2?5:7
    for(let j=0;j<n;j++){
      const x=2.28*(j-.5*(n-1))
      sash(a,x,39.99,1.5,3.25,true,2,chalk,.08,i===2&&j===3?pale:blue)
    }
    rail(a.at(0,39.75,.71),w-10.7,.76,Math.ceil((w-10.7)/.5))
  })
  for(const s of sides)for(const t of sides){
    const a=m.at(s*11.59,0,t*8.83)
    a.box(0,39.71,0,6.37,5.09,6.34,plaster)
    a.box(0,44.61,0,6.82,.38,6.82,chalk,zinc)
    a.box(0,45,0,6.51,.56,6.53,frame,zinc)
    a.walls(6.37,6.34,(b,_,i)=>{
      if(i!==(s>0?1:3)&&i!==(t>0?0:2))return
      for(let j=-1;j<=1;j++){
        windowPane(b,j*1.54,39.99,.91,4.16,2)
        b.box(j*1.54-.68,39.81,.151,.22,4.43,.31,frame)
      }
    })
    for(const [x,z] of [[s*2.79,t*2.79],[s*2.79,-t*2.79],[-s*2.79,t*2.79]])
      pinnacle(a.at(x,0,z),45.54)
  }
}

function dial(m:Model){
  m.box(0,0,-.18,6.35,6.53,.39,frame)
  m.panel(0,.18,.049,5.94,6.17,ochre)
  const a=m.at(0,3.265,.08)
  a.arc(0,0,0,3.09,0,chalk,48,0,TAU)
  a.arc(0,0,.033,2.88,0,shade,48,0,TAU)
  a.arc(0,0,.059,2.73,0,patina,48,0,TAU)
  a.arc(0,0,.084,2.57,2.53,base,40,0,TAU)
  for(let i=0;i<60;i++){
    const t=i*TAU/60,s=Math.sin(t),c=Math.cos(t)
    if(i%5)stroke(a,2.37*s,2.37*c,.114,2.45*s,2.45*c,.041,frame)
    else numberLine(a,2.07*s,2.07*c-.235,.133,String(i/5||12),.47,lit(pale))
  }
  a.beam([.174,-.11,.168],[-1.27,.68,.168],.127,bronze,.09)
  a.beam([-.18,-.21,.224],[1.51,1.52,.224],.102,iron,.076)
  a.arc(0,0,.306,.16,0,brass,12,0,TAU)
  numberLine(m,0,7.11,.68,'1949',.44,frame)
}

function cartouche(m:Model){
  for(const s of sides){
    m.sweep([[s*3.86,.34,0,.16],[s*2.85,.54,.04,.235],[s*1.72,1.67,.02,.22],
      [s*1.14,1.99,0,.191],[s*.52,1.75,0,.14]],frame,6)
    for(let i=0;i<4;i++){
      const x=s*(1.09+.39*i)
      m.sweep([[x,.25,.031,.18],[x+s*.31,.58,.128,.213],
        [x+s*.24,1.59-.23*i,.097,.045]],pale,5)
    }
    m.arc(s*1.22,1.43,.22,.46,.29,chalk,10,0,TAU)
  }
  m.oval(0,1.07,0,1.19,1.1,.419,frame,12)
  m.arc(0,1.16,.437,.89,0,pale,14,0,TAU)
  m.arc(0,1.16,.464,.55,.42,shade,12,-2.62,3.85)
  stroke(m,-.48,.57,.476,.32,1.59,.102,shade)
  stroke(m,.032,1.75,.48,.55,1.37,.19,shade)
  m.star(0,2.34,.101,.424,frame)
}

function roofFigure(m:Model,s:number){
  m.box(0,0,0,1.44,.95,1.52,frame)
  m.box(0,.93,0,1.5,.15,1.55,chalk)
  m.lathe(0,0,[[1.08,.46],[1.46,.44],[2.12,.32],[2.67,.41],[2.98,.275],
    [3.36,.452],[3.58,.22]],7,frame,0,true,.72)
  m.oval(.023*s,3.814,.071,.213,.315,.249,pale,7)
  m.sweep([[.34*s,3.34,0,.173],[.531*s,2.81,.024,.124],[.364*s,2.57,.087,.095]],frame,6)
  m.sweep([[-.31*s,3.34,0,.173],[-.673*s,3.01,.058,.132],[-.636*s,2.52,.214,.097]],frame,6)
  m.oval(-.52*s,2.35,.174,.26,.34,.23,pale,6)
  for(let i=-1;i<=1;i++)m.beam([.21*i,2.18,.212],[.3*i,1.11,.259],.089,pale)
}

function clockTower(m:Model){
  // Секция 160090397. Окна зала идут на всю высоту ордера.
  m.box(0,44.52,0,18.98,10.83,14.22,plaster)
  m.box(0,47.51,0,19.84,.33,15.18,frame)
  m.box(0,54.64,0,19.92,.34,15.24,frame)
  m.box(0,54.98,0,20.05,.81,15.27,ochre)
  m.box(0,55.78,0,20.61,.39,15.81,chalk,zinc)
  m.walls(18.98,14.22,(a,w,i)=>{
    const spans=i===2?9:7,dx=(w-2.67)/spans
    for(let j=0;j<spans;j++){
      const x=(j-(spans-1)/2)*dx
      windowPane(a,x,45.21,1.01,1.35,2,pale)
      if(i===0&&Math.abs(j-3)<=1)continue
      a.panel(x,47.85,.061,dx-.21,6.72,glazed(j%2?glass:blue))
      a.panel(x,47.85,.12,.08,6.72,frame)
      for(let k=1;k<7;k++)a.panel(x,47.85+k*.951,.138,dx-.21,.098,frame)
    }
    for(let j=0;j<=spans;j++){
      const x=(j-spans/2)*dx
      if(i===0&&Math.abs(x)<dx)continue
      a.lathe(x,.285,[[47.84,.39],[48.08,.39],[48.21,.314],[53.83,.287],
        [54.04,.384],[54.48,.46]],8,frame,Math.PI/8)
      a.box(x,54.46,.29,1.03,.22,1.05,chalk)
      a.box(x,54.86,.483,.83,.98,.62,frame)
    }
    for(const s of sides)a.box(s*(w/2-.54),47.81,.26,1.066,8.04,.64,frame)
    if(i===0){
      dial(a.at(0,47.97,.39))
      cartouche(a.at(0,56.16,.54))
      for(const s of sides)rail(a.at(s*5.31,47.85,.555),4.33,.81,10)
    }else{
      rail(a.at(0,47.85,.569),w-2.15,.84,Math.round(w/.461))
      if(i%2)legend(a.at(0,57.22,.427),'ПЕКИН',10.2,1.38,0xecc58b)
    }
    rail(a.at(0,56.17,.48),w,1.08,Math.round(w/.448))
  })
  for(const s of sides)for(const t of sides)
    roofFigure(m.at(s*9.41,56.15,7.03*t,s*1.57-t*s*.73),s)
}

function lantern(m:Model){
  // Восьмигранное завершение 160090410 с узкими срезами четырёх углов.
  const octagon={p:[[-3.34,4.52],[3.34,4.52],[5.01,2.71],[5.01,-2.71],
    [3.34,-4.52],[-3.34,-4.52],[-5.01,-2.71],[-5.01,2.71]]}
  perimeter(m,octagon,(a,w,_,i)=>{
    a.panel(0,56.12,0,w,6.37,ochre)
    if(i%2){
      for(let j=-1;j<=1;j++)sash(a,j*1.55,57.17,1.18,3.89,true,2,chalk,.06,blue)
      for(const s of sides)a.box(s*(w/2-.165),56.43,.089,.37,5.5,.23,frame)
      rail(a.at(0,62.48,.134),w,1.02,Math.round(w/.42))
    }else{
      a.panel(0,56.27,.058,w-.18,5.6,frame)
      a.box(0,62.49,0,w,1.18,.64,pale)
      pinnacle(a.at(0,63.41,0),0)
    }
    belt(a,w,61.42,.235,.38,frame)
    belt(a,w,62.04,.39,.45,chalk,zinc)
  })
  roof(m,octagon,62.48,zinc)
  m.lathe(0,0,[[62.46,1.2],[62.94,1.2],[63.42,.904],[72.12,.128],[72.61,.084]],10,
    i=>i%2?gold:brass)
  m.oval(0,72.7,0,.209,.242,.209,brass)
  for(let i=0;i<2;i++){
    const f=m.at(0,73.24,0,i*Math.PI/2)
    for(const s of sides){
      f.beam([0,-.406,0],[.75*s,.067,0],.125,brass)
      f.beam([.75*s,.067,0],[.29*s,.323,0],.115,gold)
    }
    f.star(0,.303,0,.457,gold)
  }
}

export function pekinHotel(){
  const m=new Model()
  perimeter(m,{p},(a,w,_,i)=>{
    a.panel(0,-3,0,w,34.19,i===2||i===3?ochre:plaster)
    if(i===1||i===5)wing(a,w,i===1)
    else if(i===2||i===3)highFacade(a,w,i===3)
    else{
      a.panel(0,-3,.039,w,4.14,granite)
      belt(a,w,30.69,.27,.54,frame,zinc)
      if(i===7)endPavilion(a,w)
      else if(w>3.34)court(a,w)
    }
  })
  roof(m,{p},31.18,zinc)
  const tower={p:[p[1],p[2],p[3],p[4],p[9],p[10],p[11]]}
  perimeter(m,tower,(a,w,_,i)=>{
    a.panel(0,31.19,0,w,7.59,ochre)
    if(i===1||i===2||w<3.51)return
    for(let j=0,n=Math.floor(w/3.39);j<n;j++){
      const x=w*((j+.5)/n-.5)
      for(const y of [32.08,35.67])windowPane(a,x,y,1.52,2.13)
    }
  })
  for(const [x,z,r,w,d] of [[-15.73,35.52,.0082,74.77,17.92],[40.15,-14.5,1.47,59.38,15.57]]){
    const a=m.at(x,31.15,z,r)
    a.taper(0,0,0,w,1.51,d,w-10.12,2.46,0x939998,zinc)
    for(let i=0;i<5;i++){
      const u=(i-2)*w*.17
      a.box(u,.72,-3.28,1.94,1.13,1.51,base)
      a.box(u,1.85,-3.28,2.17,.13,1.72,zinc)
    }
  }
  const a=m.at(34.41,0,29.88,1.52539)
  gallery(a)
  clockTower(a)
  lantern(a.at(-.31,0,-.38))
  return m.finish('Гостиница «Пекин»')
}
