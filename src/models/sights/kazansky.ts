import {Model,TAU} from './geometry.ts'
import {belt} from './courts.ts'
import {shell,legend,sash,pillar,clock,stone,light,smoke,ink,glass,sky,steel,gold,wood} from './rail-detail.ts'

const white=0xf2e5cf,grey=0xb3a99e,earth=0xb14b38,umber=0x8c3328,roof=0x526170,
  slate=0x353c47,blue=0x798da2,lake=0x1d3d5a,frame=0x755643

function crest(f:Model,x:number,y:number,d:number,r:number){
  f.arc(x,y,d,r,0,stone,10,0,TAU)
  f.arc(x,y,d+.02,r*.71,0,grey,10,0,TAU)
  f.arc(x,y,d+.05,r*.44,0,light,8,0,TAU)
}

function outlined(f:Model,x:number,y:number,scale:number,arch=false){
  const u=f.at(x,y,0),w=1.86*scale,h=3.92*scale
  sash(u,0,0,w,h,arch,2,light,.12)
  u.box(0,-.28,.21,w+.86,.23,.49,stone)
  for(const s of [-1,1])u.box((w/2+.24)*s,0,.165,.29,h,.35,white)
  u.taper(0,h,.28,w+1.23,.99*scale,.52,.33,.31,grey,stone,white)
  u.taper(0,h,.44,w+.26,.61*scale,.37,.11,.08,grey)
}

function zilant(m:Model){
  m.sweep([[-1.64,.74,0,.09],[-1.02,.71,0,.21],[-.76,.29,0,.28],[-.39,0,0,.26],
    [.16,-.09,0,.43],[.93,-.33,0,.18],[1.48,-.01,0,.08],[1.77,.44,0,.02]],gold,6)
  for(const s of [-1,1]){
    m.beam([s*.28,-.04,0],[s*.52,-.72,0],.14,gold)
    m.face(gold,[0,0,0],[1.42,1.3,s*.56],[.2,1.14,s*.74],[-.19,.47,s*.54])
    m.face(gold,[0,0,0],[-.19,.47,s*.54],[.2,1.14,s*.74],[1.42,1.3,s*.56])
  }
}

function tower(m:Model){
  m.box(0,-.7,0,29.73,23.69,29.75,white)
  m.walls(29.73,29.75,(f,w,k)=>{
    f.panel(0,5.56,.044,w,15.1,blue)
    for(const i of [-1,1]){
      const x=13.93*i
      pillar(f,x,.31,0,20.78,.52)
      pillar(f,i*6.79,.49,.07,20.73,.54)
      for(const v of [8.6,11.98]){
        outlined(f,i*v,11.78,.973,true)
        f.archPanel(i*v,5.07,.06,1.43,2.38,stone)
        f.archPanel(i*v,5.34,.08,.51,1.76,glass)
      }
    }
    sash(f,0,-.71,11.24,18.75,true,6,white,.24,k?glass:ink)
    f.arc(0,12.41,.4,6.26,5.95,grey,13)
    for(let i=0;i<5;i++){
      f.panel(0,4.6+1.56*i,.382,11.47,.128,steel)
      f.panel((i-2)*2.21,.032,.44,2.15,3.98,wood)
      f.panel((i-2)*2.21,.62,.49,1.62,3,glass)
    }
    crest(f,0,19.5,.51,1.47)
    belt(f,w,1.1,.4,.61,grey)
    belt(f,w,20.62,.76,.58,stone)
    belt(f,w,21.32,.624,.28,umber)
    for(let j=-13;j<=13;j++){
      f.panel(j*1.03,21.5,.316,.58,1.23,earth)
      f.box(j*1.03,22.17,.54,.42,.49,.56,light)
    }
  })
  m.box(0,22.72,0,31.63,.69,31.42,light,roof)
  legend(m.at(0,23.69,15),'КАЗАНСКИЙ ВОКЗАЛ',25.3,1.67,0xeee7db)
  for(const [w,y,h,n] of [[20.58,23.32,7.36,5],[12.72,30.68,6.34,4]]){
    const t=m.at(0,y,0)
    t.box(0,0,0,w,h,w,earth)
    t.walls(w,w,(f,l)=>{
      for(let j=0;j<n;j++){
        const x=(j-(n-1)/2)*(w-2)/n
        f.archPanel(x,.81,.062,2.36,h-1.82,white,8)
        f.archPanel(x,1.04,.105,1.51,h-2.37,ink,7)
        f.box(x-1.18,.73,.11,.233,h-1.69,.36,light)
      }
      for(const i of [-1,1])f.box(i*(l*.5-.41),0,.085,.89,h,.59,white)
    })
    t.box(0,0,0,w+.39,.51,w+.39,light)
    t.box(0,h-.84,0,w+.91,.46,w+.91,stone)
    t.box(0,h-.42,0,w+1.61,.51,w+1.61,white,slate)
  }
  for(const [y,h,r] of [[37.08,6.61,5.46],[43.69,5.21,3.42]]){
    m.cyl(0,y,0,r,h,earth,8)
    m.around(8,r*Math.cos(Math.PI/8),f=>{
      f.archPanel(0,y+.54,.11,2.18,h-1.32,light)
      f.archPanel(0,y+.75,.147,1.46,h-1.81,ink)
      pillar(f,r*.36,.097,y+.24,h-.76,.252)
    })
    m.cyl(0,y+h-.62,0,r+.39,.73,white,8)
  }
  m.cyl(0,48.91,0,3.68,16.91,slate,8,.35)
  m.cyl(0,60.87,0,1.45,.25,white,8)
  m.cyl(0,65.72,0,.241,6.04,gold,8,.078)
  m.oval(0,66.47,0,.56,.63,.56,gold)
  zilant(m.at(0,71.69,0))
}

function front(f:Model,w:number,tall=false){
  f.box(0,-.92,-.42,w,18.71,.84,white)
  belt(f,w,1.02,.25,.69,grey)
  belt(f,w,10.06,.22,.39,stone)
  belt(f,w,16.95,.32,.71,light)
  const n=Math.floor(w/3.03)
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*w/n
    sash(f,x,11.31,1.73,4.52,true,2,stone,.075)
    if(i%2!==0&&i!==n-1)sash(f.at(0,0,.011),x,3.21,2.82,4.51,true,2,stone,.07)
  }
  if(tall)f.taper(0,17.74,-11,w+.56,4.61,22.86,w-14,.32,roof)
}

function clockHouse(m:Model){
  m.box(0,0,0,7.39,21.78,9.87,white)
  const a=m.at(0,0,5.05)
  for(const side of [-1,1]){
    a.box(side*3.67,1.01,0,.473,21.58,.44,stone)
    a.cyl(side*3.71,22.48,.04,.47,1.59,white,6,.06)
    a.oval(side*3.71,24.21,0,.22,.31,.22,gold)
    a.archPanel(side*1.16,9.84,.041,1.04,2.02,ink)
  }
  a.box(0,13.07,.22,7.78,.47,.64,light)
  a.taper(0,21.42,-.45,7.67,3.11,1.28,.17,1.26,light,stone,stone)
  crest(a,0,22.04,.23,1.07)
  clock(a.at(0,17.97,.353),3.12,lake,gold,stone)
  a.box(0,.37,.16,3.14,4.18,.39,wood)
  m.cyl(0,22,0,1.84,3.99,steel,8,.14)
  m.oval(0,25.99,0,.55,.72,.55,gold)
}

function tsar(b:Model){
  b.cyl(0,2,0,13.14,14.54,earth,8)
  b.cyl(0,15.53,0,13.46,1.18,white,8)
  b.cyl(0,16.67,0,11.6,23.31,roof,8,.376)
  b.oval(0,39.97,0,.44,.77,.44,gold)
  b.around(8,12.17,f=>{
    for(const i of [-1,1])outlined(f,i*2.39,9.6,.89,true)
    f.box(0,8.42,.34,9.92,.44,.84,stone)
    f.taper(0,16.12,.08,9.96,4.99,.89,.16,.63,white)
  })
}

function sheds(m:Model){
  // Корпуса со стороны Новорязанской и Рязанского проезда обрамляют
  // свободный перрон. Фонари покрытия собираются без внутренних стен.
  m.box(81.93,14.59,-119.98,27.19,7.46,184.18,white,roof)
  m.box(-.38,14.66,-204.34,165.79,6.91,25.71,stone,roof)
  m.box(-66.91,6.12,-120.18,33.11,17.04,142.21,stone,roof)
  m.box(-67.4,6.12,-39.09,31.72,11.47,20.36,stone,roof)
  for(let i=0;i<19;i++)sash(m.at(-83.53,0,-55-i*7.26,-Math.PI/2),0,10.1,4.47,9.68,true,3,light,.16)
  m.box(8.81,22.64,-109.89,120,.58,162.43,steel)
  for(let i=0;i<9;i++){
    m.taper(9.02,23.19,-38.06-17.99*i,119.21,3.01,17.96,107.82,.24,sky)
    m.box(8.77,22.39,-29.31-17.99*i,121.65,.91,.94,light)
  }
  for(let j=0;j<9;j++){
    const z=-38.06-17.99*j
    for(let i=0;i<13;i++)for(const dz of [-9,9]){
      const x=-42.7+i*8.6
      m.beam([x,26.26,z],[x,23.21,z+dz],.26,stone,.27)
    }
  }
  for(const z of [-51,-85.64,-123.65,-153.66,-190.77]){
    m.box(-66.9,-4,z,32,10.15,1.04,smoke)
    m.box(-83.18,-4,z,1.18,26.99,1.81,white)
  }
}

export function kazansky(){
  const m=new Model()
  shell(m,'kazanRail',14.73,0xe4cfb3,0x94897c,2,(_,z)=>z>-3.37)
  sheds(m)
  const section=m.at(0,0,.97)
  section.box(-7.54,14.72,-15.27,151.89,2.97,29.5,white)
  front(section.at(-66.18,0,.025),34.72,true)
  front(section.at(-28.5,0,3.52),40.52,true)
  front(section.at(38.56,0,.075),59.69,true)
  const g=m.at(-34.73,0,4.61)
  g.taper(0,17.77,-16.83,29.26,10.16,34.49,.46,34.49,roof,roof,white)
  for(const i of [-1,0,1]){
    const f=g.at(i*9.41,0,0)
    sash(f,0,-.84,7.89,10.76,true,4,light,.36,ink)
    f.arc(0,5.99,.52,4.64,4.27,stone,13)
    outlined(f,0,11.4,1.38,true)
    f.archPanel(0,18.47,.53,1.31,2.07,glass)
    f.box(-4.39,-.82,.28,.8,11.13,.91,white)
  }
  for(const i of [-1,0,1])g.archPanel(i*2.73,22.87,.49,1.36,2.19,glass)
  clockHouse(m.at(-15.27,0,.4))
  const square=m.at(.39,0,-.38)
  square.box(0,0,0,17.19,23.86,17.14,white)
  square.box(0,23.64,0,17.96,.79,17.84,stone)
  square.taper(0,24.39,0,16.52,10.41,16.54,.21,.23,slate)
  const f=square.at(0,0,8.63)
  sash(f,0,-.51,8.42,10.41,true,4,stone,.14,ink)
  f.arc(0,5.7,.3,4.89,4.52,grey,13)
  for(let i=-1;i<=1;i++){
    outlined(f,i*3.52,11.93,1,true)
    f.panel(i*3.52,18.25,.25,1.38,2.73,glass)
  }
  for(let j=-3;j<=3;j++){
    f.taper(j*2.63,24.03,.04,2.64,1.49,.64,.14,.12,light)
    f.oval(j*2.63,25.55,.04,.14,.23,.14,gold,6)
  }
  tower(m.at(83.23,0,-12.81))
  const annex=m.at(109.48,0,-12.49)
  annex.taper(0,14.74,0,23.56,4.51,22.94,.39,.39,roof)
  annex.around(4,11.31,(f,i)=>{
    const a=f.at(0,0,i===0?-.41:.24)
    for(const j of [-1,0,1])sash(a,j*6.37,1.53,3.54,8.15,true,3,stone,.14)
    a.box(0,10.43,0,21.21,.416,.43,white)
    crest(a,0,12.42,.34,1.41)
  })
  tsar(m.at(117.43,0,-136.77))
  return m.finish('Казанский вокзал')
}
