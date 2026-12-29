import {excavation} from '../../world/railways.ts'
import {Model,TAU} from './geometry.ts'
import {belt} from './courts.ts'
import {shell,legend,sash,pillar,clock,stone,light,smoke,ink,glass,steel,gold,wood,sites} from './rail-detail.ts'

const mint=0x9dcfc0,turquoise=0x76ad9e,ice=0xedf2e4,iron=0x293838,
  roof=0x5c6166,lead=0x898988,putty=0xc8d7ce

function turret(m:Model){
  m.box(0,-2.61,0,5.47,18.42,5.78,mint)
  for(const [w,y,h] of [[5.83,.56,.45],[5.98,7.4,.33],[5.8,11.8,.22],[6.02,14.61,.38],[6.34,15.46,.57]])
    m.box(0,y,0,w,h,w+.28,ice)
  m.box(0,16.02,0,4.52,3.54,4.51,ice)
  m.box(0,19.36,0,5.07,.34,5.09,light)
  m.walls(5.47,5.78,(a,w,i)=>{
    for(let k=-1;k<=1;k++)a.archPanel(k*1.25,16.44,-.48,.65,2.4,ink)
    if(i===2)return
    for(const j of [-1,1])a.box(j*(w*.5-.34),1,.09,.43,13.61,.27,putty)
    sash(a,0,3.91,.96,2.97,false,1,ice,.13)
    sash(a,0,9.52,.68,1.96,false,1,putty,.11)
    for(let k=-2;k<=2;k++)a.box(k*1.02,14.91,.19,.33,.41,.53,light)
  })
  m.taper(0,19.69,0,4.84,2.39,4.81,2.16,2.1,roof)
  m.box(0,22.07,0,2.34,1.97,2.4,ice)
  m.walls(2.34,2.4,a=>a.archPanel(0,22.17,.029,1.16,1.71,ink))
  m.taper(0,24.01,0,2.73,1.33,2.71,.21,.23,lead)
  m.cyl(0,25.32,0,.066,2.88,steel,6,.034)
}

function entrance(m:Model,time:boolean){
  m.box(0,-2,-3.95,21.64,11.27,8.52,mint)
  m.panel(0,0,.51,14.4,9.97,mint)
  m.arc(0,9.83,.38,8.31,0,ice,19)
  m.arc(0,9.83,.48,7.79,0,mint,19)
  m.arc(0,9.83,.61,6.32,0,light,19)
  sash(m,0,-.8,11.6,16.57,true,12,putty,.71,ink)
  for(let i=0;i<5;i++)m.panel(0,5.34+i*1.03,.86,11.62,.121,smoke)
  for(let i=0;i<5;i++){
    const x=(i-2)*2.12
    m.panel(x,.01,.89,2.03,4.59,wood)
    m.panel(x,.43,.92,1.72,3.65,glass)
  }
  for(const s of [-1,1]){
    turret(m.at(s*8.46,0,-1.34))
    m.box(s*5.64,.18,2.11,.47,9.63,3.59,ice)
    m.beam([s*4.77,6.04,5.59],[s*4.77,10.38,.98],.099,iron)
  }
  if(time)clock(m.at(0,10.16,1.02),1.68,light,ink,gold)
  else m.star(0,11.24,1,1.46,0xbda270)
  m.box(0,5.06,3.01,12.92,.45,6.07,iron,steel)
  for(let j=0;j<14;j++)m.box((j-6.5)*.873,4.87,3.39,.11,.21,5.76,steel)
  m.box(0,15.91,.41,2.42,3.26,1.57,ice)
  m.oval(0,19.13,.37,1.22,1.31,1.21,lead)
  m.arc(0,17.14,1.29,.987,0,0xa23934,13,0,TAU)
  m.star(0,17.14,1.32,.81,gold)
}

function wing(m:Model,right:boolean){
  for(const sign of [-1,1]){
    const f=m.at(sign*23.58,0,-3.43)
    f.box(0,-2.06,-2.56,24.69,14.56,5.09,mint)
    for(const y of [.29,6.22,10.45,12.16])belt(f,24.82,y,.27,.39,ice)
    for(let i=0;i<6;i++){
      const x=(i-2.5)*3.95
      sash(f,x,1.15,2.11,4.42,true,2,putty,.11)
      sash(f,x,7.02,2.46,2.75,false,2,ice,.16)
      pillar(f,x-1.95,.15,6.76,3.59,.23,ice)
    }
    const p=f.at(sign*3.82,0,0)
    p.box(0,.35,.33,3.59,13.39,2.69,mint)
    p.box(0,12.43,.34,4.01,.56,3.42,ice)
    p.box(0,13.66,.35,4.26,.32,3.52,light)
    p.taper(0,13.98,.33,4.34,2.15,3.63,.18,.13,lead)
  }
  m.taper(0,12.07,-13.7,72.52,4.26,20.44,62.93,6.71,roof)
  m.taper(0,14.67,-12.16,19,4.07,21.01,8.06,7.36,lead)
  entrance(m,right)
}

function junction(m:Model){
  m.box(0,6.91,-8.32,12.7,7.04,16.67,mint)
  for(const y of [10.19,13.81])m.box(0,y,-8.34,13.31,.43,17.64,ice)
  m.taper(0,14.21,-7.83,13.61,7.27,16.48,4.28,5.31,roof)
  for(let j=-4;j<=4;j++)m.archPanel(j*1.23,11.13,.12,.66,1.85,ink)
  m.cyl(0,21.47,-7.8,2.19,1.63,ice,10)
  m.oval(0,23,-7.8,2.34,1.68,2.34,lead)
  m.cyl(0,24.58,-7.8,.081,1.36,steel,6)
  m.cyl(0,1.07,1.56,3,4.35,mint,12)
  m.cyl(0,5.36,1.56,3.44,.52,light,12)
  m.oval(0,5.79,1.56,3.38,3.17,3.38,lead,12)
  legend(m.at(0,14.62,.39),'ВОКЗАЛ',11.83,1.56,light)
  legend(m.at(0,16.53,.39),'БЕЛОРУССКИЙ',11.92,1.09,light)
}

export function belorussky(){
  const m=new Model()
  shell(m,'belRail',12.22,mint,roof,2)
  const [x,z,r]=sites.belRail
  // У вокзала два направления фасадов и третий поворот по оси углового зала.
  const world=m.at(0,0,0,-r)
  wing(world.at(-2387.34-x,0,-2954.55-z,2.025),false)
  wing(world.at(-2379.05-x,0,-3020.3-z,.793),true)
  junction(world.at(-2398.83-x,0,-2990.22-z,1.408))
  worksite(world.at(-x,-.51,-z))
  return m.finish('Белорусский вокзал')
}

/** Площадка до возвращения памятника и укладки трамвайных путей. */
function worksite(m:Model){
  const p=excavation.p,green=0x47756a,orange=0xe59627
  for(let i=0;i<8;i+=2){
    const j=(i+2)%8,x=p[i],z=p[i+1],u=p[j],v=p[j+1]
    const len=Math.hypot(u-x,v-z)
    const f=m.at((x+u)/2,0,(z+v)/2,Math.atan2(z-v,x-u)),n=Math.ceil(len/3.3)
    f.box(0,-.44,0,len,.81,.45,smoke)
    f.box(0,.27,0,len,2.14,.126,green)
    f.box(0,2.37,0,len,.11,.31,putty)
    for(let k=0;k<n;k++){
      const a=len*(k/n-.5)
      f.box(a,.06,0,.13,2.56,.227,steel)
      if(!(k%3))f.box(a+.61,1.64,-.089,.68,.44,.058,0xf1dfbc)
    }
    m.face(0x95816f,[excavation.x,.26,excavation.z],[u,.26,v],[x,.26,z])
  }
  const b=m.at(excavation.x,.26,excavation.z,-.565)
  b.box(0,.05,1,16.9,.095,31.05,0x51483e)
  for(const s of [-1,1])b.box(8.67*s,0,1,.48,.96,31.68,smoke)
  for(let i=0;i<6;i++)b.box(0,.63,-12.1+5*i,17.11,.31,.38,steel)
  for(let i=0;i<4;i++)b.box(-13,0,-12.3+i*5.44,4.27,2.41,4.81,i%2?0xa9a89a:0x9b835f,lead)
  const d=b.at(10.47,0,-12.76)
  d.box(0,.88,0,3.54,.98,2.61,orange)
  d.box(.83,1.81,0,1.52,1.77,2.16,steel)
  d.box(.83,2,0,1.57,1.19,2.23,glass)
  for(const s of [-1,1])d.box(0,.02,1.15*s,4.47,.91,.74,ink)
  d.beam([-.67,1.85,0],[-4.82,5.62,0],.53,orange)
  d.beam([-4.82,5.62,0],[-6.93,2.13,0],.44,orange)
  d.taper(-7.12,1.31,0,1.37,1.21,1.26,.66,1.12,steel)
}
