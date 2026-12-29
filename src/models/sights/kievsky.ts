import {Model,TAU,type Point} from './geometry.ts'
import {belt} from './courts.ts'
import {shell,legend,sash,pillar,clock,stone,light,smoke,ink,glass,steel,iron,gold,wood} from './rail-detail.ts'

const cream=0xefe1c9,sand=0xcfbfa4,shadow=0x857663,statue=0x585244,slate=0x606465

function shukhov(m:Model){
  // Свод вдоль четырёх тупиковых путей. В крайних рамах ферма
  // открытая, промежуточные облегчены. При взгляде снизу читается
  // и внутренняя сторона пролёта.
  const p=(k:number,d:number,r=24):Point=>{
    const a=k*Math.PI/20
    return [-Math.cos(a)*r,6+Math.sin(a)*r,d]
  }
  for(const s of [-1,1]){
    m.box(s*24,4.92,0,.68,1.66,230,steel)
    m.box(s*24,5.97,0,1.24,.39,230,smoke)
    for(let i=0;i<17;i++)m.box(s*24,-5.62,i*14.375-115,.72,11.38,.79,steel)
  }
  for(let i=0;i<20;i++){
    const a=p(i,115),b=p(i+1,115),c=p(i+1,-115),d=p(i,-115)
    m.face(i%3===0?0x9caead:0x9fb7bf,a,b,c,d)
    m.face(i%2?0x54737c:0x5c7e89,d,c,b,a)
    m.beam(p(i,-115,24.07),p(i,115,24.07),.19,light)
    m.beam(p(i,-115,23.93),p(i,115,23.93),.16,steel)
    for(let j=0;j<=16;j++){
      const d=j*14.375-115
      m.beam(p(i,d,24.09),p(i+1,d,24.09),.32,stone)
      m.beam(p(i,d,22.58),p(i+1,d,22.58),.31,steel)
      m.beam(p(i,d,22.56),p(i+1,d,23.99),.136,steel)
      if(!j||j===16)m.beam(p(i+1,d,22.56),p(i,d,23.99),.168,iron)
    }
  }
}

function statuePair(m:Model,s:number){
  m.oval(0,.27,0,1.87,.32,.6,statue)
  m.sweep([[s*1.41,.56,0,.23],[s*.55,1.07,0,.37],[0,.58,0,.46],[-s*.52,1.47,0,.43]],statue,6)
  m.oval(-s*.61,2.01,0,.38,.48,.37,statue)
  m.beam([-s*.46,1.28,0],[s*.95,.87,.07],.27,statue)
}

function portal(f:Model,drop:number){
  f.box(0,-5,-8.13,23.12,26.86,16.26,sand)
  f.box(0,-4.75,.046,23.22,10.36,.41,smoke)
  sash(f,0,-1.23,11.7,18.78,true,8,stone,.42)
  f.arc(0,11.7,.76,6.31,5.87,light,21)
  for(let j=0;j<4;j++)f.panel(0,5.23+1.6*j,.572,11.41,.13,steel)
  f.box(0,-1.91,.54,12.41,7.44,.45,wood)
  for(let j=-2;j<=2;j++){
    f.panel(2.31*j,.42,.86,1.99,4.14,ink)
    f.panel(2.31*j,.67,.91,.12,3.8,shadow)
  }
  for(const i of [-1,1]){
    const a=f.at(i*8.96,0,0)
    a.box(0,4,.27,5.14,15.37,.56,sand)
    a.archPanel(0,7.69,.67,2.45,7.92,shadow)
    a.oval(0,13.43,.72,.69,.79,.64,cream)
    a.lathe(0,.69,[[7.67,.88],[8.93,1.01],[10.23,.65],[12.32,.81],[13,.32]],7,stone)
    for(const j of [-1,1])pillar(a,j*2.08,.93,5.36,13.52,.46)
    a.box(0,5.02,.58,5.38,.61,1.46,stone)
    a.box(0,18.92,.47,5.76,.7,1.68,cream)
    statuePair(a.at(-i*.58,19.71,.56),i)
  }
  f.box(0,19.16,-7.7,23.94,.76,15.87,stone)
  f.box(0,19.96,-7.97,14.62,3.69,16.37,sand)
  f.box(0,23.63,-7.8,15.3,.62,16.77,light)
  f.panel(0,20.33,.342,2.67,2.81,shadow)
  f.arc(0,21.78,.41,1.03,0,0xac4838,14,0,TAU)
  f.star(0,21.79,.44,.74,gold)
  f.cyl(0,23.95,-7.28,7.31,1.2,cream,20)
  f.lathe(0,-7.28,[[25.14,7.63],[26.12,6.78],[27.49,4.03],[27.79,.28]],20,slate)
  f.box(0,-4.58,1.14,13.34,4.85,2.52,smoke,stone)
  const n=Math.max(2,Math.ceil((drop+.42)/.168))
  for(let i=0;i<n;i++)f.box(0,-4.46,2.57+i*.38,13.36+i*.12,4.71-(i+1)*(drop+.4)/n,.398,smoke,stone)
}

function timeTower(m:Model){
  m.box(0,-6,0,10.4,46.94,10.4,sand)
  m.box(0,6.11,0,10.8,.59,10.83,light)
  m.box(0,39.46,0,10.96,.29,10.96,cream)
  m.box(0,40.86,0,12.08,.59,12.08,light)
  m.box(0,41.41,0,12.74,.34,12.74,smoke,slate)
  m.box(0,41.74,0,6.65,7.46,6.65,cream)
  m.walls(10.4,10.4,f=>{
    for(const y of [16.4,23.94])f.panel(0,y,.034,.34,3.92,ink)
    f.panel(0,31.05,.047,6.64,6.62,smoke)
    clock(f.at(0,34.41,.142),3.29,cream,ink,shadow)
    for(let k=-6;k<=6;k++)f.box(k*.814,40.19,.079,.32,.67,.89,stone)
    const b=f.at(0,0,-1.84)
    b.archPanel(0,42.57,.013,3.67,5.53,ink)
    for(const s of [-1,1]){
      pillar(b,2.46*s,.07,42.18,6.42,.373)
      statuePair(f.at(3.53*s,41.72,-.44),s)
    }
    b.box(0,48.68,.02,7.47,.62,.85,stone)
    b.taper(0,49.29,.1,7.61,1.95,.66,.23,.81,cream)
  })
  m.cyl(0,49.04,0,4.18,1.35,smoke,12)
  m.lathe(0,0,[[50.33,4.18],[51.21,3.47],[52.49,1.31],[52.8,.36]],16,slate)
  m.oval(0,53.35,0,.58,.65,.58,gold)
}

export function kievsky(levels:number[]=[0,-1.23]){
  const base=Math.max(...levels)+.11
  const m=new Model().at(0,base,0)
  shell(m,'kievRail',17.12,sand,slate,3,(x,z)=>x< -102||z>32&&x<60)
  // Центральный фасад смотрит на площадь Европы, перрон уходит на запад.
  const main=m.at(-103.32,0,-12.06,-Math.PI/2)
  main.box(0,.06,-8,68,17.92,15.86,sand)
  main.box(0,0,.16,69,5.86,.47,smoke)
  for(const [y,h,d] of [[5.12,.41,.37],[6.06,.39,.61],[17.61,.91,.88]])belt(main,62,y,d,h,light)
  for(let i=-5;i<=5;i++){
    const x=i*4.09
    sash(main,x,7.46,2.96,8.82,true,3,cream,.18)
    pillar(main,x-2.03,.12,6.43,10.98,.33)
    sash(main,x,.31,1.76,3.95,false,2,stone,.42)
  }
  main.box(0,18.5,-8.21,69,.31,18.04,slate)
  main.taper(0,18.72,-12.74,32.14,3.22,21.17,25.32,13.86,slate)
  legend(main.at(0,19.29,.039),'КИЕВСКИЙ ВОКЗАЛ',40.75,2.22,cream)
  for(const s of [-1,1])portal(main.at(34.15*s,0,2.87),base-levels[s<0?0:1])
  timeTower(m.at(-91.78,0,34.64))
  const n=m.at(-56.86,0,41.41)
  n.box(0,-4,-1.53,52.4,18.12,3.08,sand)
  n.taper(0,14.12,-4.56,55.42,5.1,14.62,.08,14.62,slate,slate,stone)
  n.box(0,12.4,.51,55.56,1.85,4.27,cream)
  for(let i=0;i<12;i++){
    const x=(i-5.5)*4.52
    pillar(n,x,1.67,-1.5,13.94,.64)
    if(i>0)sash(n,x-2.26,-.1,2.83,8.15,true,3,light,.12)
  }
  legend(n.at(0,19.65,-2),'КИЕВСКИЙ ВОКЗАЛ',37.26,1.78,light)
  shukhov(m.at(49.09,0,-15.31,Math.PI/2))
  return m.finish('Киевский вокзал')
}
