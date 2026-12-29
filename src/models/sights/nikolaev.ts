import {Model,TAU} from './geometry.ts'
import {belt} from './courts.ts'
import {shell,legend,sash,pillar,clock,stone,light,smoke,ink,glass,sky,steel,copper,gold,wood} from './rail-detail.ts'

const sand=0xe6bf8c, butter=0xf2d6a5,shade=0xbd925d,pale=0xf8e8d1

function paired(f:Model,w:number,n:number,main:boolean){
  f.panel(0,1.05,0,w,18.75,sand)
  for(const [y,h,depth,c] of [[1.05,.47,.3,stone],[10.75,.3,.45,stone],[11.03,.59,.35,light],
      [11.62,.22,.52,pale],[17.31,.59,.3,butter],[18.06,.53,.74,light],[19.61,.22,.35,light]])belt(f,w,y,depth,h,c)
  const step=(w-2)/n
  for(let i=0;i<n;i++){
    const a=f.at((i-(n-1)/2)*step,0,.043)
    const door=main&&i>2&&i<6
    a.panel(0,18.63,.011,step-.41,.76,shade)
    a.panel(0,18.7,.039,step-.69,.62,butter)
    for(const side of [-1,1]){
      const x=side*1.08
      sash(a,x,door?.46:1.88,1.79,door?8.86:7.44,true,2,pale,.063)
      a.arc(x,8.43,.123,1.18,1.04,light,10)
      if(door){
        a.panel(x,.41,.19,1.89,3.54,wood)
        for(const t of [-1,1])a.panel(x+t*.43,.97,.21,.69,2.7,ink)
        a.panel(x,3.89,.23,1.96,.21,0xc02529)
      }else a.box(x,1.76,.18,2.11,.16,.41,stone)
      sash(a,x,12.41,1.58,3.67,false,2,light,.17,main?glass:0xb4936e)
      a.box(x,16.28,.21,2.12,.24,.46,light)
    }
    a.arc(0,9.78,.11,.44,0,light,10,0,TAU)
    a.arc(0,9.78,.14,.27,0,shade,8,0,TAU)
    a.panel(0,4,.162,.179,4.87,pale)
  }
  for(let i=0;i<=n;i++){
    const x=(i-n/2)*step
    pillar(f,x,.128,1.44,9.26,.352,pale)
    pillar(f,x,.144,11.86,5.48,.295,pale)
    f.box(x,18.52,.11,.59,1.24,.42,light)
    if(i===0||i===n){
      const u=x+(i?.64:-.64)
      pillar(f,u,.14,1.46,9.26,.333)
      pillar(f,u,.15,11.86,5.48,.28)
    }
  }
}

function timeTower(m:Model){
  m.box(0,18.4,0,6.4,15.78,6.6,sand)
  for(const [y,w,h] of [[19.36,7.16,.63],[25.31,7.17,.71],[26.09,6.73,.26],[31.68,6.87,.39],[32.54,7.48,.6]])
    m.box(0,y,0,w,h,w+.2,light)
  m.walls(6.4,6.6,(f,w,i)=>{
    for(const s of [-1,1]){
      const x=s*(w/2-.34)
      pillar(f,x,.06,20.18,5.11,.218)
      pillar(f,x,.06,26.35,5.38,.228)
      f.box(x,33.13,.027,.79,1.52,.8,pale)
    }
    sash(f,0,20.56,1.75,3.13,false,2,light,.12)
    f.taper(0,23.91,.25,2.84,.77,.44,0,.44,stone,light,light)
    clock(f.at(0,28.94,.13),2.01,light,ink,shade)
    for(let k=-2;k<=2;k++)f.archPanel(k,33.23,.093,.65,.82,ink)
    if(!i){
      f.box(0,19.86,.52,5.6,.24,1.27,stone)
      for(let j=0;j<=16;j++)f.panel((j-8)*.33,20.07,1.13,.081,.92,steel)
      f.box(0,20.97,1.14,5.51,.13,.111,steel)
    }
  })
  m.box(0,34.09,0,7.23,.36,7.34,pale)
  m.lathe(0,0,[[34.4,4.8],[34.86,4.19],[35.97,3.47],[36.47,2.36],[36.8,1.08]],4,copper,Math.PI/4)
  m.cyl(0,36.69,0,.89,.41,0x927945,8,.63)
  m.oval(0,37.28,0,.4,.46,.4,gold)
  m.cyl(0,37.69,0,.12,3.95,gold,6,.019)
}

export function leningrad(){
  const m=new Model()
  shell(m,'leningradRail',15.74,0xcbb293,0x8c918d,3,(x,z)=>z>-10)
  const a=m.at(1,0,-.545)
  a.box(0,1.14,0,52.87,18.6,19.66,sand)
  a.walls(52.9,19.69,(f,w,i)=>{
    if(i===2){f.box(0,18.1,0,w,.4,.69,pale);return}
    paired(f,w,i===0?9:3,i===0)
  })
  a.taper(0,19.76,0,52.5,2.24,19.2,37.45,0,copper)
  for(const side of [-1,1])legend(a.at(side*14,20.12,8.57),side<0?'ЛЕНИНГРАДСКИЙ':'ВОКЗАЛ',side<0?18.48:11.91,1.39,0xbc4a46)
  timeTower(a.at(0,0,6.47))
  const hall=m.at(1.48,15.73,-68)
  hall.box(0,0,0,41,1.6,86,0x989893)
  for(let j=0;j<6;j++)hall.taper(0,1.55,j*13.88-35,40.45,1.86,11.7,39,.63,0x7d969f)
  return m.finish('Ленинградский вокзал')
}

export function komsomolskaya(){
  const m=new Model().at(.42,0,0)
  const tone=0xeed8b2,roof=0x638795
  m.box(0,-6,0,40.61,18.1,43.32,tone)
  m.box(0,11.2,0,41.28,.36,44.1,pale)
  m.box(0,12.04,0,41.63,.87,44.23,light)
  m.box(0,12.88,0,39.12,5.16,36.5,tone,roof)
  m.box(0,17.42,0,40.51,.76,37.34,light,roof)
  m.walls(40.61,43.32,(f,w,i)=>{
    f.box(0,-4,.04,w,5.07,.23,smoke)
    if(i%2){
      for(let k=-3;k<=3;k++)sash(f,k*5.41,1.39,2.16,6.41,true,3,light,.12)
      return
    }
    for(const side of [-1,1]){
      const x=side*15.61
      clock(f.at(x,7.5,.23),1.69,light,steel,stone)
      f.box(x,.63,.11,1.94,3.22,.31,0xb7a58d)
      f.panel(x,1.21,.32,1.57,2.35,glass)
      f.box(side*18.54,.8,.14,.86,10.26,.52,pale)
    }
    for(const x of [-6.4,0,6.4]){
      f.box(x,-.64,.25,4.1,4.71,.66,wood)
      for(let k=-1;k<=1;k++)f.panel(x+k*1.22,.19,.61,.97,3.4,glass)
    }
    f.arc(0,7.02,.04,1.62,0,gold,20,0,TAU)
    f.arc(0,7.02,.06,1.34,0,sky,20,0,TAU)
    for(let j=0;j<6;j++)pillar(f,(j-2.5)*4.112,9.09,-.03,11.3,.77,pale)
    f.box(0,11.26,4.96,22.94,1.83,10.86,light)
    f.box(0,12.87,5.26,23.83,.56,10.82,pale,stone)
    f.taper(0,13.43,4.91,22.6,2.18,10.23,18.14,8.89,tone,light)
    legend(f.at(0,11.74,10.46),'КОМСОМОЛЬСКАЯ',14.15,.84,0x9d6943)
    f.box(0,-3.23,5.32,23.1,3.32,11.83,smoke,stone)
  })
  m.cyl(0,18.13,0,12.2,1.24,tone,24)
  m.lathe(0,0,[[19.14,12.64],[21.33,12.47],[23.27,11.47],[25.83,9.14],
    [27.67,5.79],[29.21,3.84],[30.46,3.3]],32,i=>i%4?roof:0x537582)
  m.around(32,0,f=>f.sweep([[0,19.22,12.62,.079],[0,21.33,12.48,.078],[0,23.27,11.47,.08],
    [0,25.83,9.17,.071],[0,27.67,5.81,.071],[0,29.21,3.88,.085],[0,30.46,3.3,.085]],0x415967,5))
  m.cyl(0,30.03,0,3.67,.65,gold,16)
  m.cyl(0,30.66,0,2.35,3.58,tone,12)
  m.around(12,2.28,f=>f.archPanel(0,31.28,.038,.74,2.43,ink))
  m.cyl(0,34.23,0,2.77,.67,light,12)
  m.cyl(0,34.89,0,2.6,1.47,roof,12,.73)
  m.oval(0,36.41,0,.67,.67,.67,gold)
  m.cyl(0,36.65,0,.68,8.01,gold,10,.072)
  m.star(0,44.53,0,1.47,gold)
  return m.finish('Комсомольская')
}
