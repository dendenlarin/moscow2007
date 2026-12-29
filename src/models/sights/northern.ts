import {Model,TAU,lit} from './geometry.ts'
import {belt} from './courts.ts'
import {shell,legend,sash,pillar,clock,stone,light,ink,glass,steel,wood} from './rail-detail.ts'

const vermilion=0xdb866e,white=0xf5ebdd,slate=0x5d686c,wine=0xaf2535

/** Двухэтажная часть и остеклённая арка в окраске до ремонта 2010-х. */
export function savelovsky(){
  const m=new Model()
  shell(m,'savelRail',12.15,vermilion,slate,2,(_,z)=>z>10.7)
  const f=m.at(1.33,0,12.37)
  for(const s of [-1,1]){
    const w=s<0?24.55:21.89
    const a=f.at(s*(7.34+w/2),0,-1.27)
    for(const y of [1.01,5.01,5.63,10.36,11.02,12.06])belt(a,w,y,.33,y===12.06?.44:.235,white)
    for(let i=0;i<6;i++){
      const x=(i-2.5)*(w-2.28)/6
      for(const [y,h] of [[1.32,3.21],[6.22,3.71]]){
        sash(a,x,y,1.97,h,false,3,stone,.15,ink)
        a.box(x,y+h+.12,.26,2.52,.185,.36,white)
        a.box(x,y-.22,.21,2.53,.174,.35,white)
        a.panel(x,y+h*.54,.299,1.98,.095,steel)
      }
      a.panel(x,11.35,.147,2.47,.53,white)
    }
    const edge=s*(w/2-.67)
    a.box(edge,0,.19,1.28,12.15,.42,white)
    for(let k=0;k<23;k++)a.panel(edge,.37+k*.506,.421,1.32,.052,0xb7a798)
    a.box(0,12.46,-2.61,w,.26,5.92,white,slate)
    legend(a.at(0,13.09,.22),'САВЕЛОВСКИЙ ВОКЗАЛ',w-1.6,1.34,wine)
  }
  f.box(0,11.91,-11.02,14.67,4.59,21.98,vermilion)
  f.taper(0,16.43,-11.43,15.23,2.87,23.2,0,23.2,slate,slate,vermilion)
  f.face(vermilion,[-7.32,16.4,.15],[7.32,16.4,.15],[0,19.28,.15])
  sash(f,0,1.01,9.52,14.79,true,8,white,.28,ink)
  f.arc(0,11.04,.49,5.17,4.87,white,22)
  for(let i=0;i<6;i++)f.panel(0,1.83+i*1.7,.456,9.56,.11,steel)
  for(const s of [-1,1]){
    f.box(s*6.09,0,.35,1.97,12.98,.78,white)
    f.box(s*6.09,12.81,.42,2.26,.42,.99,stone)
    for(let j=0;j<20;j++)f.panel(6.09*s,.77+j*.59,.76,1.93,.058,0xbba79c)
    f.arc(5.71*s,14.91,.31,.76,.58,white,16,0,TAU)
    for(const y of [16.4,16.88])f.beam([s*7.58,y,.41],[0,y+2.56,.41],.305,white,.56)
    f.beam([s*5.48,4.91,4.86],[s*5.48,7.53,.41],.071,steel)
    f.cyl(s*5.44,-1,4.27,.125,6.12,steel,8)
  }
  for(let i=-2;i<=2;i++){
    f.panel(1.81*i,-.37,.54,1.74,4.61,wood)
    f.panel(1.81*i,.57,.57,1.49,3.12,glass)
  }
  clock(f.at(0,10.72,.49),1.68,0x597379,white,ink)
  f.box(0,4.19,2.633,12,.73,5.4,0x6d3840,slate)
  for(let j=-5;j<=5;j++)f.box(j*1.11,4.13,2.67,.092,.13,5.29,lit(0xffe6b6))
  legend(f.at(0,4.39,5.36),'ДОБРО ПОЖАЛОВАТЬ',10.92,.48,0xffdb94)
  return m.finish('Савёловский вокзал')
}

const blue=0x98c3ce,ice=0xe6f1ea,deep=0x6f9fae,metal=0x70858f,lead=0x445667

function pinnacle(m:Model){
  m.box(0,0,0,1.72,.52,1.72,ice)
  m.taper(0,.52,0,1.93,1.3,1.93,.84,.84,metal)
  m.cyl(0,1.81,0,.47,.71,ice,8)
  m.lathe(0,0,[[2.5,.36],[2.76,.57],[3.16,.52],[3.64,.081],[4.66,.038]],8,lead)
}

// Три терема вдоль площади. Высокое завершение с часами есть только у одного.
function rizalit(m:Model,width:number,main:boolean,side:boolean){
  const h=side?13.46:16.68,half=width*.5
  m.box(0,7.79,-12.03,width,h-7.79,24.03,blue)
  for(const y of [1.16,6.31,7.22,h-2.53,h-1.87,h-.62,h-.13])
    belt(m,width+.13,y,.44,y===h-.62?.46:.223,ice)
  for(const s of [-1,1]){
    const x=(half-.81)*s
    m.box(x,0,.12,1.48,h,.63,deep)
    for(const y of [1.21,4.69,6.53,7.23,h-3.08,h-2.44,h-1.66,h-.42])
      m.box(x,y,.23,1.79,.31,.83,ice)
    pinnacle(m.at(x,h,-.48))
  }
  const span=(width-3.86)/3
  for(let j=-1;j<=1;j++){
    const a=m.at(j*span,0,0)
    const w=Math.min(span*.67,4.31)
    sash(a,0,-.8,w,6.46,true,4,ice,.13,j===0&&main?deep:wood)
    a.arc(0,5.66-w/2,.346,w/2+.63,w/2+.35,ice,13)
    for(const s of [-1,1]){
      const x=s*span*.443
      pillar(a,x,.284,1.27,5.01,.22,ice)
      pillar(a,x,.287,7.53,h-10.14,.286,ice)
      sash(a,s*w*.252,7.87,w*.446,h-11.78,true,2,ice,.18,0x333e4b)
    }
    a.arc(0,h-4.39,.33,span*.412,span*.391,ice,15)
    for(let k=-2;k<=2;k++)a.archPanel(k*span*.146,h-1.53,.15,span*.097,.67,ice)
  }
  if(!main){
    m.taper(0,h,-12,width+.78,2.94,24.93,width-6,9,metal)
    return
  }
  m.taper(0,h,-12,21.18,7.79,24.91,9.34,12.91,metal)
  m.taper(0,h+7.78,-12,9.55,.47,13.15,9.33,12.99,lead)
  const a=m.at(0,h,0)
  a.box(0,0,-3.16,8.48,2.1,7.26,blue)
  a.arc(0,2.02,.52,4.36,0,ice,25)
  a.arc(0,2.02,.57,3.96,0,deep,25)
  for(const s of [-1,1]){
    a.beam([0,6.75,.65],[s*5.45,1.31,.65],.49,ice,.77)
    a.box(s*4.74,.44,.49,1.46,.63,1.28,ice)
  }
  clock(a.at(0,2.74,.77),2.14,ice,lead,metal)
  a.cyl(0,6.51,.21,.057,2.33,steel,5)
  m.box(0,6.14,1.03,10.68,1.02,2.78,ice)
  for(let k=-6;k<=6;k++)m.archPanel(.76*k,6.19,2.43,.57,.84,blue)
  m.box(0,7.11,1.02,11,.27,2.99,ice)
  for(const s of [-1,1]){
    m.cyl(s*4.59,-.76,1.83,.56,7.16,ice,8)
    const sign=m.at(s*18.73,12.17,-2.31)
    for(const k of [-5,0,5])sign.box(k,-3.63,-.173,.117,5.08,.133,steel)
    legend(sign,'РИЖСКИЙ',10.85,1.58,0x238b86)
    legend(sign.at(0,-1.52,0),'ВОКЗАЛ',10.85,1.23,0x238b86)
  }
}

export function rizhsky(){
  const m=new Model()
  shell(m,'rigaRail',8.55,blue,metal,1,(_,z)=>z>8.5)
  for(const [x,z,w,n] of [[-76.71,11.43,10.78,3],[-57.82,9.61,27,6],[-7.31,9.34,29.61,7],[66.78,11.76,63.58,15]]){
    const f=m.at(x,0,z)
    f.box(0,0,-.42,w,8.79,.91,blue)
    for(const y of [1.03,6.35,7.48,8.64])belt(f,w,y,.41,.26,ice)
    f.taper(0,8.87,-10.51,w+.21,2.56,22.17,w-1.38,4,metal)
    for(let i=0;i<n;i++){
      const u=w*((i+.5)/n-.5)
      sash(f,u,1.35,2.19,4.62,true,2,ice,.17)
      f.panel(u,6.91,.166,2.27,.44,deep)
      pillar(f,u-w/n*.46,.2,1.23,5.34,.212,ice)
    }
  }
  rizalit(m.at(-90.42,0,13.94),16.33,false,true)
  rizalit(m.at(-33.24,0,13.48),22.25,false,false)
  rizalit(m.at(21.22,0,13.93),27.49,true,false)
  return m.finish('Рижский вокзал')
}
