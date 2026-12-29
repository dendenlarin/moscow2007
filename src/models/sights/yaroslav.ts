import {Model,TAU,type Point} from './geometry.ts'
import {belt} from './courts.ts'
import {shell,legend,sash,stone,light,smoke,ink,glass,sky,steel,gold,wood} from './rail-detail.ts'

const russet=0xb48161,base=0xa58368,pale=0xeedbb3,cream=0xfcedcd,
  tiles=0x197874,deep=0x0f514f,teal=0x61907c,slate=0x3e4148,edging=0x574339

function majolica(f:Model,w:number){
  f.panel(0,12.4,.046,w,2.38,deep)
  const n=Math.max(2,Math.round(w/1.53)),a=w/n
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*a
    f.panel(x,12.49,.072,a-.04,2.13,i%3?tiles:0x326963)
    f.arc(x,13.43,.094,a*.44,a*.27,i%2?teal:0x86a088,5,i%2?Math.PI:0)
    f.arc(x,13.67,.121,a*.2,0,i%3?0x84b893:0xc9a374,4,0,TAU)
  }
  belt(f,w,14.74,.44,.28,edging)
}

function hat(m:Model){
  // Две расходящиеся кривые у основания шатра. Деревянный подзор
  // загибается к центру наверху над входной аркой.
  const path=[[19.6,14.4,8.48],[20.41,12.12,8.02],[23.36,10.43,7.86],[33.97,5.84,5.62]]
  const point=(k:number,t:number,front:boolean):Point=>{
    const [y,w,d]=path[k],rel=1-Math.abs(t)
    return [t*w,y+(front?[3.62,3.54,1.58,0][k]*Math.sin(rel*Math.PI*.5)**4:0),
      (front?1:-1)*d-5.31]
  }
  for(const front of [true,false]){
    for(let i=-16;i<16;i++){
      const lo=i/16,hi=(i+1)/16
      for(let j=0;j<3;j++){
        const a=point(j,lo,front),b=point(j,hi,front),c=point(j+1,hi,front),d=point(j+1,lo,front)
        if(front)m.face(i%2?slate:0x45454a,a,b,c,d)
        else m.face(slate,b,a,d,c)
      }
      m.beam(point(0,lo,front),point(0,hi,front),.42,edging)
      if(front){
        const [x0,y0,z0]=point(0,lo,true),[x1,y1,z1]=point(0,hi,true)
        m.face(cream,[x0,17.92,z0-.24],[x1,17.92,z1-.24],[x1,y1,z1-.24],[x0,y0,z0-.24])
        m.face(wood,[x0,y0,z0-.24],[x1,y1,z1-.24],[x1,y1,z1],[x0,y0,z0])
      }
    }
  }
  for(const i of [-1,1])for(let j=0;j<3;j++){
    m.face(slate,point(j,i,i>0),point(j,i,i<0),point(j+1,i,i<0),point(j+1,i,i>0))
  }
  m.box(0,33.88,-5.31,11.67,.34,11.25,steel)
  for(const i of [-1,1]){
    const f=m.at(2.84*i,25.11,1.63)
    f.taper(0,0,0,3.13,2.62,2.26,.12,1,steel,edging,edging)
    f.archPanel(0,.17,1.172,1.41,1.86,pale)
    f.archPanel(0,.26,1.19,.87,1.44,ink)
  }
  const cr=m.at(0,34.13,-5.31)
  cr.lathe(0,0,[[0,5.43],[.17,5.56]],20,steel,0,false,.887)
  cr.lathe(0,0,[[2.71,6.53],[2.93,6.63]],20,steel,0,false,.887)
  cr.around(20,5.42,f=>{
    for(const i of [-1,1])f.beam([0,.1,0],[i*1.04,2.76,.94],.123,steel)
  })
  cr.star(0,1.61,6.17,1.63,gold)
  cr.arc(0,1.6,6.17,1.88,1.67,gold,18,0,TAU)
}

function gate(m:Model){
  m.box(0,14.29,-6.27,26.29,5.41,15.51,pale)
  const a=m.at(0,0,1.73)
  a.panel(0,-1,.16,17.85,19.86,base)
  a.panel(0,10.85,.22,16.98,5.86,ink)
  for(let i=-4;i<=4;i++)a.panel(i*1.79,11.12,.28,1.64,5.22,glass)
  a.panel(0,17.17,.23,17.68,1.62,stone)
  a.arc(0,15.34,.65,6.21,0,stone,18)
  a.arc(0,15.34,.74,5.9,5.53,pale,18)
  for(let i of [-1,0,1])a.arc(2.2*i,18.16-.58*Math.abs(i),.82,.97,0,i?0xbc9460:0xc25a35,7,0,TAU)
  for(let i of [-1,1]){
    const f=a.at(i*10.36,0,-.34)
    f.cyl(0,-2,0,2.6,13,russet,12)
    f.cyl(0,10,0,2.72,.67,cream,12)
    f.cyl(0,10.65,0,2.54,8.87,cream,12,2.17)
    f.archPanel(0,3.52,2.61,2.41,5.61,cream)
    f.archPanel(0,3.94,2.65,1.74,4.87,glass)
    f.arc(0,9.96,2.7,.26,0,gold,8,0,TAU)
    f.box(0,-3,.18,5.72,5.47,5.24,smoke)
    f.cyl(0,18.86,0,2.65,.63,pale)
    a.box(i*8.01,10.12,.56,.67,8.94,.76,cream)
    a.box(i*6.38,0,.53,.74,4.54,.8,light)
    a.box(i*6.37,4.46,.57,1.24,.42,1.08,pale)
  }
  sash(a,0,-.06,11.66,10.23,true,6,cream,.28,ink)
  a.arc(0,4.38,.48,6.77,6.37,cream,18)
  a.box(0,3.85,1.08,13.52,.41,2.9,edging,steel)
  for(let i=-2;i<=2;i++){
    a.box(i*2.15,.06,.33,1.99,3.51,.41,wood)
    a.panel(i*2.15,.69,.66,1.61,2.39,glass)
  }
  a.box(0,-2.36,1.7,13.87,2.47,3.11,smoke,stone)
  a.arc(0,7.83,.57,.97,0,gold,18,0,TAU)
  hat(m)
}

function turret(m:Model){
  m.box(0,0,0,8.43,14.17,8.44,russet)
  m.box(0,13.9,0,8.68,4.54,8.78,cream)
  m.walls(8.43,8.44,(f,w)=>{
    f.box(0,3.72,.029,w,.36,.33,stone)
    sash(f,0,8.16,2.71,5.39,true,2,light,.17)
    f.taper(0,13,.44,4.14,3.3,.49,.33,.32,pale)
    f.taper(0,13,.63,2.78,2.29,.43,.09,.26,edging)
    f.box(0,17.7,.35,w+.31,.95,.79,light)
  })
  m.cyl(0,18.58,0,4.21,4.06,light,8)
  m.around(8,3.911,f=>f.archPanel(0,19.17,.04,1.21,2.77,ink))
  m.cyl(0,22.58,0,4.67,13.47,slate,8,.144)
  m.cyl(0,35.88,0,.094,1.84,steel,6)
  m.oval(0,37.31,0,.43,.56,.43,gold)
  m.star(0,37.82,0,.45,gold)
}

export function yaroslav(){
  const m=new Model()
  shell(m,'yaroslavRail',14.63,0xe3c8a9,0x737572,3,(x,z)=>z>-3&&x>-52)
  m.box(-20,14.64,-44.3,59.79,1.1,50,0x838280)
  const wing=m.at(-31.32,0,-1.69)
  wing.panel(0,.2,0,34.73,14.5,base)
  majolica(wing,34.74)
  wing.taper(0,15,-9.41,35.28,3.44,20.23,31,1,slate)
  for(let j=0;j<7;j++){
    const x=4.64*(j-3)
    sash(wing,x,7.57,2.4,3.91,false,2,light,.12)
    wing.panel(x,7.45,.21,2.84,.22,pale)
    if(j%2===0)sash(wing,x,.44,3.68,5.34,true,3,cream,.095)
    else wing.archPanel(x,.7,.089,2,2.42,stone)
  }
  legend(wing.at(0,15.79,.018),'ЯРОСЛАВСКИЙ',25.04,2.51,0x318e82)
  const end=m.at(19.62,0,-7.72)
  end.box(0,1.1,0,12.33,18.86,12.21,cream)
  end.box(0,1,0,12.48,10.8,12.34,base)
  end.walls(12.49,12.35,(f,w)=>{
    sash(f,0,1.07,5.71,7.34,true,4,cream,.087)
    sash(f,0,9.76,3.54,6.32,true,3,cream,.17)
    f.box(0,16.8,.136,w+.24,.29,.45,pale)
    for(let j=-1;j<=1;j++)f.archPanel(j*1.91,17.56,.091,.65,1.1,glass)
  })
  end.taper(0,19.91,0,14.08,9.83,14.02,.16,.16,slate)
  turret(m.at(-52.3,0,-6.71))
  gate(m.at(-.84,0,0))
  return m.finish('Ярославский вокзал')
}
