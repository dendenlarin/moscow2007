import {balcony,vault} from './arcade.ts'
import {blocks} from './stalin.ts'
import {portico,gnezdnik} from '../world/portico.ts'
import {bakhrushin,eliseev,hotel} from './merchants.ts'
import {TAU} from '../math.ts'
import type {Feature} from '../world/tiles.ts'
import {STUDY} from '../world/houses.ts'
import {Batch,GRAIN,LIT,METAL,OFFICE,STALIN} from './batch.ts'
import {Elevation,eachWall,shell} from './architecture.ts'
import type {Address} from './plates.ts'

const porcelain=0xffefd4,stone=0xe6d4b8,gold=0xf5c357,bronze=0x6d4b28
const sides=[-1,1]

function flag(a:Elevation,x:number,y:number,d:number){
  a.box(x,y,d,.084,6,.084,0xd3c7ac)
  a.disk(x,y+6,d,.115,gold)
  const p=(u:number,v:number)=>a.pt(x-u,y+5.88-v-u*.06,d+Math.sin(u*2.35)*.27)
  for(const [i,c] of [0xffffff,0x1956ad,0xd22523].entries()){
    const top=i*.6,bottom=top+.6
    for(let n=0;n<10;n++){
      const u=n*.32
      a.b.quad(p(u+.32,bottom),p(u,bottom),p(u,top),p(u+.32,top),c)
      a.b.quad(p(u,bottom),p(u+.32,bottom),p(u+.32,top),p(u,top),c)
    }
  }
}

function cityHall(b:Batch,f:Feature,plates:Address[],far:boolean){
  const red=0xdf674d,slate=0x50645e,cornice=0xf8e8ce
  shell(b,f,red,stone,slate,GRAIN,6)
  const a=new Elevation(b,-676.8,-1275,2.134)
  // За порталом — открытый двор. Высота старого карниза остаётся заметна
  // под надстроенным двухэтажным портиком.
  eachWall(b,f.p,(u,w)=>{
    if(w<2.1)return
    const front=Math.cos(u.turn-a.turn)>.97
    u.ledge(0,16.65,.025,w+.22,.77,.94,cornice)
    u.ledge(0,26.83,.07,w+.36,.66,1.05,cornice)
    u.masonry(0,-.08,.03,w,3.8,stone)
    if(front||far)return
    const n=Math.max(1,Math.floor(w/3.5))
    for(let i=0;i<n;i++){
      const x=w*((i+.5)/n-.5)
      for(const [y,h] of [[4,2.2],[8.65,3.76],[13.84,2.15],[18.54,3.28],[23.25,2.29]]){
        u.panel(x,y-.13,.055,1.73,h+.24,porcelain)
        u.glass(x,y,.08,1.5,h)
      }
    }
    u.box(0,3.52,.04,w,.27,.54,cornice)
    u.box(0,17.92,.025,w,.26,.57,cornice)
  })
  a.box(.12,3.54,1.28,27,23.3,.55,0xd8c6a9)
  a.box(.12,16.06,1.82,28.28,11.38,.95,red)
  a.ledge(.12,26.14,2.4,28.9,1.14,1.61,stone)
  a.pediment(.12,27.23,2.82,29.3,5.23,cornice,red)
  a.panel(.12,27.15,2.22,26,1.06,red)
  a.disk(.1,29.12,2.94,1.4,gold,1.64)
  if(far)return
  // Цоколь из крупных блоков и подвальные окна с решётками.
  for(const s of sides) {
    const x=s*19.81-.24
    a.masonry(x,-.1,-.17,14.74,3.94,porcelain)
    a.box(x,0,-.16,14.74,1.24,.27,0x8e8a82)
    a.ledge(x,3.57,-.03,14.75,.28,.59,cornice)
    a.masonry(s*7.84,.01,1.64,10.06,3.79,porcelain)
    a.box(s*7.84,.03,1.66,10.06,1.21,.33,0x938f86)
    a.ledge(s*7.84,3.54,1.83,10.51,.3,1.03,stone)
    for(let j=0;j<4;j++){
      const q=(14.63+j*3.59)*s-.27
      a.panel(q,1.3,-.08,1.27,.92,0x272728)
      for(let k=-2;k<=2;k++)a.panel(q+.2*k,1.32,-.06,.044,.85,0x7d7772)
    }
    for(let j=0;j<6;j++){
      const u=(7.48+j*3.6)*s-.11
      const d=j<2?1.59:-.11
      a.window(u,3.92,d,1.59,2.27,cornice)
      a.window(u,8.48,d,1.59,3.03,cornice,true)
      a.window(u,13.63,d,1.68,2.12,cornice)
      const upper=j<2?2.36:-.1
      a.window(u,18.38,upper,1.66,3.35,cornice)
      a.window(u,23.37,upper,1.55,2.22,cornice)
      a.ledge(u,21.82,upper+.03,2.28,.22,.52,cornice)
      if(j%2===0)a.pediment(u,22.07,upper+.15,2.18,.54,stone,0xa69179)
    }
    for(let j=0;j<3;j++){
      const u=s*(5.64+j*3.66)
      a.box(u,3.84,1.83,1.37,12.33,.68,porcelain)
      a.box(u,4.52,2.19,1.17,11.26,.08,0xebd8ba)
      a.ledge(u,4.14,1.86,1.62,.26,1,stone)
      a.ledge(u,15.57,1.86,1.81,.36,1.05,stone)
      a.ledge(u,15.93,1.88,2.03,.22,1.25,porcelain)
      for(const k of sides)a.disk(u+k*.61,15.45,2.4,.22,stone)
      a.column(u,17.43,2.63,.69,8.85,porcelain,12)
      a.panel(u,1.42,1.99,1.19,1.76,j===1?0x903d30:bronze)
      a.panel(u,1.58,2,1.03,1.42,j===1?0x702d26:0x402e25)
      a.disk(u,2.62,2.024,.28,gold)
      for(let k=0;k<4;k++)a.panel(u,2.1-k*.13,2.018,.71-.04*k,.04,stone)
    }
  }
  for(const y of [16.12,16.6,17.79,26.14,27.1]){
    a.ledge(0,y,2.12,29.02,y===16.6?.88:.26,2.53,cornice)
    for(const s of sides)a.ledge(s*20.52-.31,y,-.04,13.53,.24,.63,cornice)
  }
  for(let i=-19;i<=19;i++){
    a.box(.71*i,26.68,3.3,.29,.45,.43,cornice)
    a.box(.71*i,16.32,3.23,.29,.27,.41,porcelain)
  }
  for(let k=-1;k<=1;k++){
    const u=k*3.48
    a.window(u,18.39,2.34,1.7,3.4,stone)
    a.window(u,23.41,2.34,1.68,2.36,stone)
    a.ledge(u,22,2.39,2.44,.21,.56,stone)
  }
  // Ниша и высокий арочный проём, двойная дверь, балкон и позолоченный орнамент.
  a.panel(0,0,1.6,9.98,16.12,porcelain)
  a.disk(0,11.71,1.66,3.73,0x6b5243)
  a.panel(0,7.17,1.72,7.4,4.59,0x745a49)
  a.arc(0,11.68,1.88,3.66,.35,stone)
  a.arc(0,11.68,1.97,4.09,.22,cornice)
  a.window(0,8.57,1.95,1.93,4.06,porcelain,true)
  a.arc(0,12.47,2.1,1.44,.18,gold)
  for(const s of sides) {
    a.box(s*3.85,7.35,1.88,.34,4.4,.44,stone)
    a.box(s*2.25,.04,1.83,.48,6.83,.47,stone)
    a.box(s*1.67,.04,1.79,.16,6.13,.34,gold)
    for(let i=0;i<6;i++) {
      const t=i*.21
      a.disk(s*(1.9+Math.sin(t)*1.17),9.36+i*.65,2.15,.21,gold,.3)
      a.beam(1.05*s,9.55+i*.82,2.12,3.12*s,9.76+i*.51,2.12,.066,gold)
    }
  }
  a.disk(0,14.51,2.14,.47,gold)
  for(let j=0;j<16;j++)a.disk(.85*Math.cos(TAU*j/16),14.57+.74*Math.sin(TAU*j/16),2.16,.116,gold)
  a.box(0,0,1.8,2.98,5.88,.33,0x996028)
  for(const s of sides)for(let k=0;k<4;k++){
    const y=.32+1.34*k
    a.panel(s*.735,y,1.988,1.2,1.17,0xe3ad53)
    a.panel(s*.735,y+.14,2,1,.95,0x946432)
    a.glass(s*.735,y+.24,2.03,.75,.73,1,1,0x35271c)
  }
  a.ledge(0,6.26,2,4.92,.48,.96,stone)
  a.ledge(0,7.36,2.03,5.83,.3,1.93,cornice)
  a.rail(0,7.64,2.97,5.29,1,bronze,.14)
  for(const x of [-2.48,-1.15,1.15,2.48])a.box(x,7.62,2.92,.24,1.15,.23,porcelain)
  a.ledge(0,8.66,2.9,5.45,.14,.27,cornice)
  for(let i=0;i<3;i++)a.box(0,.15*i,2.27,5.14-i*.21,.15,2.57-i*.69,0xb5b0a5)
  a.disk(.1,29.12,2.962,1.19,0xad251f,1.48)
  a.arc(.1,29.14,2.97,1.49,.14,gold,1.7,0,TAU,32)
  a.disk(.1,29.15,2.98,.67,porcelain,.3)
  a.disk(-.48,29.45,3,.2,porcelain)
  a.disk(.06,29.8,3,.2,gold)
  a.beam(.06,29.14,3,.06,29.69,3,.28,porcelain)
  a.beam(-.79,28.32,3,.32,30.23,3,.075,gold)
  for(const s of sides)for(let j=0;j<8;j++){
    const angle=j*.325
    a.disk(.12+s*(1.49*Math.sin(angle)+.26),27.63+1.5*(1-Math.cos(angle)),3,.124,gold,.2)
  }
  a.box(0,27,-3,26.98,1.31,9.4,0x8d5b44,slate)
  flag(a,0,31.48,2.05)
  a.tag(plates,25.09,6.61,.07,'Тверская улица|13',2.24,.39)
}

const ashlar=0xe6d9c6,gravel=0x9b8270,metal=0x3e4240

function passage(b:Batch,f:Feature,plates:Address[],far:boolean){
  shell(b,f,0xfffcf4,stone,0x75837a,STALIN,1.75)
  const q=portico,a=new Elevation(b,q.x,q.z,q.turn)
  // Уличные крылья. Торцы у переулка закроет облицовка проездной арки.
  if(!far)eachWall(b,f.p,(u,w)=>{
    if(Math.cos(u.turn-q.turn)<.933||w<12)return
    const n=Math.max(2,Math.round(w/3.66))
    u.masonry(0,.01,.067,w,5.23,ashlar)
    u.ledge(0,5.21,.13,w,.24,.63,stone)
    u.ledge(0,26.99,.16,w,.49,.79,ashlar)
    u.ledge(0,27.7,.12,w,.42,1.37,porcelain)
    u.box(0,.02,.1,w,.68,.26,gravel)
    for(let j=0;j<n;j++){
      const x=w*((j+.5)/n-.5)
      const width=w/n-.41
      u.panel(x,.69,.08,width,3.8,gravel)
      u.display(x,.84,.12,width-.22,3.46,((u.x< -760?4:0)+j)%8)
      for(const s of sides)u.box(x+s*width*.151,.84,.11,.06,3.47,.16,metal)
      const [rx,,rz]=u.pt(x,0,0)
      if(Math.hypot(rx-q.x,rz-q.z)>17.89)
        for(const y of [8.14,15.87,23.88])if(j%3===1)balcony(u,x,y,.08,2.38)
    }
  })
  // Две части контура касаются разных ячеек. Свод принадлежит северной.
  if(f.z>q.z)return
  const {back,front,inner,skew,end,side,spring}=q
  const right=2*side-inner
  const depth=front-back
  vault(a,0,inner,spring,14,far?10:24)
  for(const s of sides){
    vault(a,(right+end)*.5*s,(end-right)*.5,2.66,14,far?6:14)
    for(const d of [front,back]){
      const face=a.at(d*skew,d,d===front?0:Math.PI)
      face.panel(s*side,0,.047,(side-inner)*2,14,ashlar,GRAIN,1,3)
      face.panel(s*side,.04,.05,(side-inner)*2,1.18,gravel)
    }
  }
  // Два дополнительных яруса с аркадой-лоджией на спаренных колоннах.
  const width=31.64
  a.box(-.5,14,-7.21,width,21.32,16.21,ashlar,0x73847e)
  a.box(-.4,27.72,-7.73,width+1.6,.47,17.74,porcelain)
  a.ledge(-.54,34.77,-7.29,width+1.9,.61,17.93,stone)
  a.ledge(-.54,35.42,-7.2,width+2.6,.31,18.3,porcelain)
  if(far)return
  for(const s of sides){
    const x=s*12.61
    a.box(x,.01,-.21,7.64,14.36,2.14,ashlar)
    a.masonry(x,.09,1,7.47,8.75,ashlar)
    a.ledge(s*10.48,8.76,.97,10.64,.25,.58,porcelain)
    a.box(x,.06,.96,7.67,1.06,.22,gravel)
    for(const y of [2.26,5.94,9.76])for(const i of [10.26,13.83])a.window(i*s,y,1.09,1.65,2.03,stone)
    for(const y of [5.9,9.77])a.window(s*7.42,y,.96,1.58,2.02,stone)
    a.box(s*15.53,1.2,1,.69,25.79,.44,stone)
    for(let j=0;j<39;j++)a.panel(s*15.53,j*.66+1.36,1.24,.75,.062,0xae9c84)
  }
  for(const [d,turn] of [[front+.19,0],[back-.28,Math.PI]]){
    const face=a.at(-.42,d,turn)
    face.panel(0,13.87,0,31.54,13.89,ashlar,GRAIN,5,4)
    for(let k=-4;k<=4;k++){
      const x=k*3.41
      for(let j=0;j<4;j++) {
        const y=14.32+j*3.37
        face.window(x,y,.04,1.67,2.1,porcelain)
        if((Math.abs(k)===3||!k)&&(j===1||j===3))balcony(face,x,y-.34,.06,2.91)
      }
    }
    face.panel(0,28.04,.02,30.88,6.52,0x96826b,GRAIN,4,1)
    for(let k=-3;k<=3;k++){
      const x=k*4.32
      face.window(x,28.38,.05,1.62,2.4,stone)
      face.window(x,31.72,.05,1.62,2.13,stone,true)
      face.arc(x,32.26,.66,1.79,.42,porcelain)
      face.rail(x,28.09,.75,3.8,1,0x6a5a45,.21)
    }
    for(let j=0;j<8;j++){
      const x=4.32*(j-3.5)
      for(const s of sides)face.column(x+.32*s,28.06,.65,.235,4.24,porcelain,6)
    }
    for(let j=-15;j<=15;j++)face.box(j,34.38,.51,.36,.48,.73,stone)
  }
  for(let i=1;i<4;i++){
    const d=front-depth*i/4,x=d*skew
    a.box(x,spring+inner-.19,d,1,.09,1.28,metal)
    a.panel(x,spring+inner-.26,d+.59,.94,.13,0xffdd94,LIT)
    b.quad(a.pt(x-.43,12.25,d-.59),a.pt(x+.43,12.25,d-.59),
      a.pt(x+.43,12.25,d+.59),a.pt(x-.43,12.25,d+.59),0xffcf82,LIT)
  }
  a.tag(plates,-7.38,4.65,1.29,'Тверская улица|15',2.08,.38)
  a.tag(plates,7.66,4.6,1.29,'Леонтьевский переулок',2.72,.4)
}

const granite=0xcbc2b1,basalt=0x9a8f83,steel=0x463b32
function globe(u:Elevation){
  const y=10.16,d=.63
  u.disk(0,y,d,1.98,bronze)
  u.disk(0,y,d+.02,1.73,0x1d4348)
  const p=(a:number,t:number)=>u.pt(1.58*Math.sin(a)*Math.cos(t),y+1.58*Math.sin(t),
    d+.08+1.58*Math.cos(a)*Math.cos(t))
  for(let i=0;i<16;i++){
    const a=Math.PI*(i/16-.5),b=a+Math.PI/16
    for(let j=0;j<10;j++){
      const t=Math.PI*(j/10-.5),v=t+Math.PI/10
      const color=((i%4>0&&i!==1)&&(i+j)%9<2||Math.sin(i+j*2)>.4&&j>5)?0x699081:0x28828b
      u.b.quad(p(a,t),p(b,t),p(b,v),p(a,v),color)
      if(i%2===0)u.b.beam(p(a,t),p(a,v),.036,0xe4c882)
      if(j%2===1)u.b.beam(p(a,t),p(b,t),.036,0xaaa777)
    }
  }
  for(const s of sides){
    for(let j=0;j<12;j++){
      const k=j*.197
      const x=(Math.cos(k-1)*1.25+.8)*s
      const h=y-2.27+j*.35
      u.beam(x,h,.89,x+.23*s,h+.42,.93,.124,0xe6b443)
      u.disk(x,h,.94,.18,j%4?gold:0xb12925,.27)
    }
  }
  u.star(0,y+2.42,.72,.72,0xca2723)
  u.arc(-.21,7.99,1.06,.53,.21,gold,.53,2.85,6.85)
  u.beam(-.44,7.28,1.18,.59,8.48,1.18,.16,gold)
  u.beam(.18,8.68,1.19,.87,8.21,1.19,.28,gold)
}
function telegraph(b:Batch,f:Feature,plates:Address[],far:boolean){
  shell(b,f,granite,basalt,0x797265,GRAIN,4)
  // Две длинные стороны у Газетного переулка и короткая у Тверской.
  const tower=[-522.6,-982.9,-525.1,-986.4,-528.3,-988.6,-532.8,-990.4,
    -537.4,-990.5,-541.8,-989.6,-545.7,-987.8,-544.5,-971,-526,-965.5]
  b.walls(tower,30.36,8.83,basalt,GRAIN,5,2)
  b.plane(tower,39.19,metal,METAL)
  eachWall(b,f.p,(u,w)=>{
    const main=u.x> -548 && u.x< -522 && u.z< -984
    if(!main && w<4.4)return
    const corner=main && Math.abs(u.x+530.55)<1 && u.turn>2.65
    const eave=main?39.18:30.5
    const n=main?1:Math.max(1,Math.round(w/5.46))
    const dx=w/n
    const rib=main?.61:1.55
    const span=dx-rib
    const show=main || u.z< -970 || u.x> -536
    u.ledge(0,5.63,.18,w+.13,.23,.87,granite)
    u.ledge(0,eave-.29,.06,w+.31,.34,.92,basalt)
    if(main)u.box(0,eave+1.44,.05,w+.15,.14,.23,metal)
    if(far||!show){
      u.glass(0,6.4,.15,w,eave-7.35,n*3,main?7:5)
      for(let j=0;j<n;j++)u.panel(j*dx-w/2,6,.22,rib,eave-6,granite)
      return
    }
    u.masonry(0,.01,.095,w,5.63,basalt)
    for(let j=0;j<n;j++){
      const x=dx*(j+.5)-w*.5
      if(main){
        u.box(x,0,.14,span+.16,5.06,.42,0xbd884c)
        u.glass(x,.75,.374,span-.23,3.98,2,2,0x5c4235)
        for(let l=-1;l<=1;l++)u.box(x+l*span*.22,1.14,.37,.09,3.43,.17,0xcaa971)
        u.box(x,3.28,.32,span,.144,.23,0xcb9b59)
      }else{
        u.panel(x,.13,.137,span*.7,1.17,0x383531)
        for(let k=-4;k<=4;k++)u.panel(x+.24*k,.15,.15,.063,1.14,0x9a8463)
        u.glass(x,1.86,.19,span-.61,3.1,1,1,0x303744,OFFICE)
        u.ledge(x,1.67,.17,span-.35,.17,.43,granite)
        u.panel(x,5.04,.2,span-.12,.51,granite)
        u.box(x,4.96,.14,.41,.62,.32,stone)
      }
      const floor=(eave-6.64)/(main?7:5)
      u.panel(x,6,.12,span+.25,eave-6.22,steel)
      for(let i=0;i<(main?7:5);i++){
        const y=6.01+floor*i
        if(corner&&i<2){
          u.masonry(x,y,.19,span+.08,floor+.015,basalt)
          continue
        }
        const gap=i%2===0?.34:.88
        u.glass(x,y+gap,.18,span-.13,floor-gap-.08,1,1,0x4e3e3a,OFFICE)
        if(gap>.5)u.panel(x,y+.05,.19,span,.74,0x8e8073)
        u.panel(x,y+floor*.64,.21,span,.085,steel)
        for(let k=-1;k<=1;k++)u.panel(x+span*k/4,y+gap,.227,.09,floor-gap,steel)
        u.box(x,y+gap-.116,.21,span,.107,.18,0x584b3f)
      }
      u.box(x-dx/2,5.8,.15,rib,eave-5.8,.81,granite)
      u.panel(x-dx/2,6,.575,rib*.86,eave-6.4,0xb3a38f,GRAIN,1,6)
      u.box(x-dx/2,eave-.42,.17,rib+.22,.54,1,basalt)
      if(main){
        u.rail(x,eave+.09,.08,w,1.36,metal,.2)
        u.arc(x,eave+.73,.12,.58,.087,metal,.58,0,TAU,10)
        u.beam(x-.68,eave+.12,.14,x+.49,eave+1.39,.14,.093,metal)
        u.beam(x+.22,eave+1.47,.15,x+.84,eave+1.09,.15,.128,metal)
        u.box(x-w/2,eave,.05,.22,1.68,.24,steel)
      }else{
        u.box(x,eave+.49,.02,dx,.093,.11,metal)
        u.box(x-dx*.5,eave,.02,.133,1.15,.22,metal)
      }
    }
    if(!main)u.box(w*.5,5.84,.12,rib,eave-5.6,.81,granite)
    if(corner){
      globe(u)
      u.sign(plates,0,4.12,.51,4.36,1.11,'ТЕЛЕГРАФ','#253028','#fff0bb','bold 32px Arial')
      for(let j=0;j<4;j++)u.box(0,.16*j,.92,8.68-.24*j,.16,3.12-.46*j,basalt)
      for(const s of sides){
        const x=s*8.15
        u.box(x,0,-.96,1.08,.64,1.28,basalt)
        u.box(x,.61,-.94,.76,3.51,.79,granite)
        u.box(x,4.06,-.93,1.06,.19,1.14,steel)
        u.box(x,4.25,-.94,.23,1.23,.27,metal)
        for(const k of sides) {
          u.beam(x,4.24,-.93,x+k*.85,5.27,-.93,.115,metal)
          u.beam(x,5.4,-.92,x+k*1.04,5.39,-.93,.105,steel)
          u.box(x+k*.93,4.56,-.92,.36,.78,.39,steel)
          u.panel(x+k*.93,4.68,-.706,.28,.52,0xffd49b,LIT)
        }
      }
    }
    if(!main && u.x> -518 && w>30&&u.z< -944){
      u.tag(plates,-w*.5+4,4.97,.31,'Тверская улица|7',2.92,.48)
      u.sign(plates,0,4.95,.49,20.33,.72,'Ц Е Н Т Р А Л Ь Н Ы Й    Т Е Л Е Г Р А Ф','#453b31','#f0c67c','bold 28px Arial')
    }
  })
  if(far)return
  // Часы у Никитского переулка, на противоположном конце фасада.
  const clock=new Elevation(b,-497.14,-936.82,1.629)
  clock.box(0,.01,.13,5.33,30.7,.58,granite)
  clock.disk(0,23.65,.59,2.44,steel,2.44,40)
  clock.disk(0,23.65,.65,2.29,porcelain,2.29,40)
  clock.arc(0,23.65,.71,2.18,.05,basalt,2.18,0,TAU,40)
  for(let j=0;j<12;j++){
    const t=j*TAU/12
    clock.beam(1.75*Math.sin(t),23.65+1.75*Math.cos(t),.73,2.1*Math.sin(t),23.65+2.1*Math.cos(t),.73,.14,steel)
  }
  clock.beam(0,23.65,.8,-.25,21.94,.8,.104,metal)
  clock.beam(0,23.65,.86,.46,22.53,.86,.17,metal)
  clock.disk(0,23.65,.95,.145,bronze)
}

/** Угловой барабан сталинского дома со стороны Пушкинской площади.
 * Скульптуры над ротондой к 2009 году уже не было. */
function rotunda(b:Batch,far:boolean){
  const a=new Elevation(b,-902.74,-1592.19,3.0792)
  const slate=0x46525c,n=12
  const p=(i:number,y:number,r:number)=>{
    const t=(i-.5)*TAU/n
    return a.pt(Math.sin(t)*r,y,Math.cos(t)*r)
  }
  const course=(y:number,h:number,r:number,top:number,c:number)=>{
    for(let i=0;i<n;i++)b.quad(p(i,y,r),p(i+1,y,r),p(i+1,y+h,top),p(i,y+h,top),c,GRAIN,1,1)
  }
  course(28.67,1.42,5.91,5.91,stone)
  course(30.09,.49,5.91,6.42,porcelain)
  course(30.58,2.77,5.39,5.39,ashlar)
  course(33.34,.31,5.46,5.79,porcelain)
  course(33.65,.17,5.83,5.83,slate)
  course(33.82,1.11,5.83,4.27,0x6a726e)
  course(34.93,.36,4.4,4.53,porcelain)
  course(35.29,.21,4.52,4.4,slate)
  course(35.5,8,2.83,2.83,0x645953)
  course(43.45,.42,4.12,4.12,porcelain)
  course(43.87,.49,4.12,4.62,stone)
  course(44.36,.18,4.68,4.68,slate)
  course(44.54,.48,4.68,.74,0x596061)
  course(45.02,.16,.74,.01,slate)
  for(const [y,r,c] of [[30.58,6.42,slate],[33.34,5.7,0xab9d80],[35.5,4.53,slate],[43.48,4.12,0xb6a488]]){
    for(let i=0;i<n;i++){
      if(y>42)b.triangle(a.pt(0,y,0),p(i+1,y,r),p(i,y,r),c)
      else b.triangle(a.pt(0,y,0),p(i,y,r),p(i+1,y,r),c)
    }
  }
  for(let i=0;i<n;i++){
    const t=i*TAU/n
    const u=a.at(3.83*Math.sin(t),3.83*Math.cos(t),t)
    if(far)u.box(0,35.42,0,.49,8.07,.5,porcelain)
    else u.column(0,35.4,0,.239,8.1,porcelain,7)
    if(far)continue
    for(const s of sides){
      u.window(s*.59,30.77,1.4,.72,1.28,stone,true)
      u.box(s*.79,35.45,-.96,.21,7.99,.23,0xaa9576)
    }
    u.glass(.73,35.78,-1.03,1.23,6.79,1,4,0x1e1b19,OFFICE)
    u.rail(0,35.42,.11,2.1,1.08,metal,.18)
    u.ledge(0,43.23,.03,.87,.19,.82,limestone17)
    if(i%2===0)u.box(0,30.75,1.62,.21,2.8,.29,porcelain)
  }
}
const limestone17=0xe6d6c3

function cornerHouse(b:Batch,f:Feature,plates:Address[],far:boolean,corner:boolean){
  const q=gnezdnik
  const short=!corner&&f.x< -862
  shell(b,f,0xfffcf4,stone,0x788083,STALIN,corner?2:1.75)
  const h=f.height
  const paint=0xe1d1b9,granite=0x8e7965,cream=0xffeed9
  eachWall(b,f.p,(u,w)=>{
    const front=Math.cos(u.turn-q.turn)>.97
    const boulevard=corner&&Math.cos(u.turn+2.10)>.985
    const edge=corner&&Math.cos(u.turn-3.08)>.992
    if(!front&&!boulevard&&!edge||w<3.51)return
    const levels=corner?7:6,row=(h-5.67)/levels
    const count=Math.max(1,Math.round(w/(edge?5.8:3.64)))
    u.masonry(0,-.52,.087,w,h+.42,paint)
    u.ledge(0,4.66,.13,w+.22,.31,.76,stone)
    u.ledge(0,h-row*2-.42,.11,w+.15,.23,.55,stone)
    u.ledge(0,h-.68,.18,w+.26,.33,.79,cream)
    u.ledge(0,h-.34,.24,w+.51,.42,1.14,stone)
    if(far){
      u.glass(0,4.98,.14,w-.65,h-5.65,count,levels)
      u.glass(0,.39,.14,w-.43,3.42,count,1)
      return
    }
    if(edge||w>35){
      u.box(0,h+.16,-.32,w,.88,.36,paint)
      u.ledge(0,h+.88,-.28,w+.19,.19,.61,granite)
      for(let j=0;j<w-2;j+=3.6){
        u.box(j-w/2+1.6,h+.13,-.26,.37,1.08,.64,cream)
        u.ledge(j-w/2+1.6,h+1.14,-.26,.52,.15,.74,stone)
      }
    }
    u.panel(0,-.33,.102,w,.97,granite)
    u.panel(0,.64,.111,w,.1,limestone17)
    for(let j=0;j<count;j++){
      const x=w*((j+.5)/count-.5),width=w/count-.91
      const d=Math.min(j,count-1-j)
      const outside=!edge&&(w>40&&d===2||w>80&&d===7)
      if(outside){
        for(const s of sides){
          const l=x+s*(w/count*.5-.28)
          u.box(l,4.87,.28,.32,h-5.28,.45,granite)
          u.panel(l,5.11,.52,.25,h-5.82,cream)
          u.ledge(l,h-1.11,.47,.59,.41,.58,limestone17)
        }
      }
      for(let k=0;k<levels;k++){
        const y=5.39+k*row
        const hasBalcony=edge?k===4||k===6:count>6&&d>2&&d!==7&&
          (k===5&&d%2===1||k===3&&d%2===0||k===2&&(d===5||d===9))
        const size=edge?1.98:1.49
        u.window(x,hasBalcony?y-.41:y,.155,size,hasBalcony?2.54:2.06,limestone17)
        if(hasBalcony)balcony(u,x,y-.56,.14,edge?3.11:2.57)
        if(k===levels-1)u.ledge(x,y+2.19,.25,1.76,.17,.37,cream)
      }
      u.panel(x,.54,.145,width+.37,3.28,granite)
      u.display(x,.65,.182,width,3.05,edge?9:front?((j%3)+4):j%4)
      u.panel(x,3.19,.21,width,.06,metal)
      for(const s of sides)u.box(x+s*width*.19,.73,.218,.048,2.98,.066,metal)
    }
    if(corner){
      if(edge){
        u.sign(plates,0,3.82,.29,6.39,.79,'КОФЕЙНЯ','#563023','#ffda7e')
        u.tag(plates,1.37,5.12,.31,'Тверской бульвар|28',2.45,.43)
      } else if(front&&w>22)u.sign(plates,0,3.84,.23,13.2,.73,'К Н И Г И','#70452e','#fff3b1')
    }else if(!short&&w>35){
      u.sign(plates,w*.5-7.5,3.82,.31,9.43,.79,'БУКБЕРИ','#8c3423','#fff0c8','bold 34px Georgia')
      u.sign(plates,-16,3.83,.24,10.91,.73,'ОБУВЬ','#27242d','#fff3d4')
      u.tag(plates,w*.5-1.15,4.09,.33, 'Тверская улица|17',2.22,.42)
    }
  })
  if(corner){rotunda(b,far);return}
  if(short)return
  const a=new Elevation(b,q.x,q.z,q.turn)
  vault(a,0,q.inner,q.spring,11.74,far?10:21,q)
  // Арка пересекает дом наискось. Облицовка и венчающий объём
  // продолжаются до двора за аркой.
  const skew=q.back*q.skew
  const u=(s:number,back:boolean,y:number)=>a.pt((back?skew:0)+s*5.31,y,back?q.back:q.front)
  for(const s of sides){
    const l=a.at(s===1?0:skew,s===1?q.front:q.back,s===1?0:Math.PI)
    l.masonry(0,11.735,.015,10.68,h-11.73,paint)
    for(const side of sides){
      l.masonry(side*(q.inner+.62),-.13,.02,1.24,11.87,paint)
      l.panel(side*(q.inner+.68),0,.05,1.25,1.1,granite)
    }
    l.ledge(0,h-.65,.15,11.21,.56,.99,cream)
    l.ledge(0,11.68,.11,10.88,.18,.51,stone)
    for(const y of [12.87,16.56,20.23,23.92])
      for(const x of [-3.61,0,3.61])l.window(x,y,.111,1.56,2.13,stone)
    if(!far)for(const y of [13,20.37])balcony(l,0,y-.48,.16,2.69)
  }
  b.quad(u(-1,true,h),u(-1,false,h),u(1,false,h),u(1,true,h),0x6c736e)
  for(const s of sides)b.quad(u(s,true,11.72),u(s,true,h),u(s,false,h),u(s,false,11.72),paint)
  if(!far)a.tag(plates,6.08,4.56,.54,'Большой Гнездниковский переулок',3.1,.38)
}

export function tverskaya(b:Batch,f:Feature,plates:Address[],far=false){
  if(!f.house||!(f.house.flags&STUDY)||f.x < -1600)return false
  if(f.house.street==='Тверской бульвар'&&f.house.no==='28'){
    cornerHouse(b,f,plates,far,true)
    return true
  }
  if(f.house.street!=='Тверская улица')return false
  if(['4','6 с1','8 к1'].includes(f.house.no))blocks(b,f,plates,far)
  else if(f.house.no==='10 с1')hotel(b,f,plates,far)
  else if(f.house.no==='12 с1')bakhrushin(b,f,plates,far)
  else if(f.house.no==='17')cornerHouse(b,f,plates,far,false)
  else if(f.house.no==='14')eliseev(b,f,plates,far)
  else if(f.house.no==='13')cityHall(b,f,plates,far)
  else if(f.house.no==='7')telegraph(b,f,plates,far)
  else if(f.house.no==='15')passage(b,f,plates,far)
  else return false
  return true
}
