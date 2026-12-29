import {Model,TAU} from './geometry.ts'
import {belt} from './courts.ts'
import {shell,legend,sash,clock,light,stone,smoke,ink,steel,wood} from './rail-detail.ts'

const peach=0xc89b87,milk=0xefdcc5,granite=0x65595a,lead=0x5b575a,pewter=0x7d7776

function cornice(m:Model,w:number,y:number){
  belt(m,w,y,.33,.2,light)
  const n=Math.floor(w/.94)
  for(let i=0;i<n;i++)m.box((i-(n-1)/2)*w/n,y+.21,.293,.38,.38,.47,milk)
  belt(m,w+.17,y+.56,.69,.34,light,smoke)
}

/** Мансарда из трёх поясов. Ломаный профиль огибает все четыре стороны. */
function attic(m:Model,w:number,d:number,date:boolean){
  m.taper(0,0,0,w,3.55,d,w-2.67,d-2.67,lead)
  m.taper(0,3.55,0,w-2.67,2.1,d-2.67,w-6.1,d-6.1,lead)
  m.taper(0,5.65,0,w-6.1,1.31,d-6.1,w-9.78,d-9.78,pewter)
  m.box(0,6.91,0,w-9.27,1.52,d-9.12,steel)
  m.box(0,8.42,0,w-8.76,.51,d-8.63,pewter)
  if(date){
    const c=m.at(0,0,d*.5)
    c.box(0,0,-1.62,5.13,4.36,3.64,milk)
    c.face(milk,[-2.66,4.31,.24],[2.66,4.31,.24],[0,5.72,.24])
    for(const s of [-1,1])c.beam([s*2.85,4.29,.29],[0,5.81,.29],.28,stone,.42)
    clock(c.at(0,2.26,.27),1.86,light,ink,pewter)
  }
}

function portal(m:Model,main:boolean,w:number){
  const h=main?21.34:15.36,step=main?12.17:5.09,depth=main?34:20
  m.box(0,9.43,-depth/2,w,h-9.43,depth,peach)
  for(let k=-1;k<=1;k++){
    const x=k*step,r=main?4.22:1.75,y=main?13.99:6.25
    sash(m,x,-1.11,r*2,y+1.11+r,true,main?9:4,milk,.24,0x263344)
    m.arc(x,y,.397,r+.82,r+.44,light,18)
    m.arc(x,y,.43,r+.34,r+.191,stone,18)
    m.panel(x,.01,.399,r*1.93,3.04,wood)
    for(const t of [-1,0,1])m.panel(x+t*r*.61,.48,.427,r*.52,2.23,0x476278)
    if(main){
      for(const ty of [5.66,8.44,11.31])m.panel(x,ty,.399,r*2,.141,steel)
    }else{
      for(const s of [-1,1])sash(m,x+s*.84,10.15,1.28,2.9,true,2,light,.17)
    }
  }
  for(const s of [-1,1]){
    const f=m.at(s*step*.5,0,.13)
    const d=main?3.62:1.17,h1=main?12.15:9.04
    f.box(0,-1.03,.22,d,h1+1.03,1.17,milk)
    f.box(0,-1.12,.23,d+.13,2.36,1.32,granite)
    f.box(0,h1,.41,d+.83,.59,1.39,light)
    for(let i=0;i<h1-1;i++)f.panel(0,1.37+i,.831,d,.055,smoke)
    if(main){
      sash(f,0,2.34,1.6,6.67,true,2,light,.865)
      for(const t of [-1,1])sash(f,t*.691,14.4,1.01,2.73,true,1,milk,.03)
    }
    const edge=s*(w/2-.63)
    m.box(edge,0,.35,1.34,h,.69,milk)
    for(let j=0;j<h-1;j++)m.panel(edge,.67+j,.702,1.34,.068,smoke)
  }
  if(!main)belt(m,w,9.09,.92,.44,stone)
  belt(m,w,h-2.17,.54,.35,light)
  cornice(m,w,h-.87)
  attic(m.at(0,h+.01,-depth/2),w+.87,depth+.56,!main)
  if(main){
    m.box(0,h+7.13,-3.93,26,2.32,.461,lead)
    legend(m.at(0,h+7.58,-3.46),'ПАВЕЛЕЦКИЙ ВОКЗАЛ',25.73,1.84,light)
  }
}

function arcade(m:Model,w:number,count:number){
  cornice(m,w,9.65)
  belt(m,w,8.91,.37,.31,milk)
  m.taper(0,10.53,-10.88,w+.39,5.59,22.54,w-2.94,15.87,lead)
  for(let i=0;i<count;i++){
    const x=w*((i+.5)/count-.5)
    sash(m,x,.39,3.54,7.53,true,3,light,.16)
    m.arc(x,5.91,.39,2.31,2.08,milk,12)
    m.box(x-w*.5/count,.58,.21,.53,8.66,.47,stone)
    m.arc(x,12.76,-.309,.91,0,light,13,0,TAU)
    m.arc(x,12.76,-.281,.74,0,ink,13,0,TAU)
    m.panel(x-.038,12.05,-.25,.086,1.43,steel)
  }
}

function pediment(m:Model,w:number){
  m.box(0,.1,-.19,w,10.29,.53,milk)
  cornice(m,w,9.91)
  m.face(milk,[-w/2,10.62,.351],[w/2,10.62,.351],[0,12.42,.351])
  for(const s of [-1,1]){
    m.beam([0,12.49,.47],[s*w*.52,10.71,.47],.28,light,.55)
    sash(m,s*.759,6.57,1.16,2.22,true,1,light,.14)
  }
  sash(m,0,-.61,2.46,5.34,false,2,light,.19,wood)
}

export function paveletsky(){
  const m=new Model()
  shell(m,'pavelRail',10.42,peach,lead,2,(_,z)=>z>20)
  portal(m.at(.95,0,27.98),true,38.72)
  for(const [x,z,w] of [[-66.89,26.24,15.48],[67.56,26.55,16.62]])portal(m.at(x,0,z),false,w)
  for(const [x,z,w,count] of [[-118.59,21.63,21.71,4],[-89.1,22.68,29.03,5],
    [-45.16,22.63,28.22,5],[-24.69,25.05,12.66,2],[26.15,24.91,11.63,2],
    [45.62,22.61,27.25,5],[89.32,22.55,26.81,5],[117.66,22.57,21.12,4]])
    arcade(m.at(x,0,z),w,count)
  for(const [x,z,w] of [[-131,24.22,3.29],[-105.62,24.02,4.31],[104.91,25.91,4.36],[129.97,25.32,3.81]])
    pediment(m.at(x,0,z),w)
  return m.finish('Павелецкий вокзал')
}
