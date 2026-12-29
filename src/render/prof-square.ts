import {TAU,randomSequence,type Ring} from '../math.ts'
import {ground} from '../world/relief.ts'
import {basin,bridge,inionFront,isInion} from '../world/prof-square.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,CURTAIN,FELT,GRAIN,LIT,OFFICE,PLAIN,SLABS,type P3} from './batch.ts'
import type {Address} from './plates.ts'

const marble=0xe6dfcf,light=0xf2ebdd,edge=0xb6aea0,stone=0x938c7f,steel=0x4e524e
const sill=6.24,glass=7.13,cap=12.21,roof=15.62

// В доме три читаемых с улицы яруса. Верхняя отметка даёт около
// 17 м над газоном у главного фасада, как в описании О. Казаковой.
function upper(front:Elevation,p:Ring,near:boolean){
  const b=front.b
  // У шести углов Г-образного плана известны стороны свеса. Сохраняем
  // несовпадение осей крыльев и замыкаем подшивку на внутреннем углу.
  const extend=(r:number)=>{
    const out:number[]=[]
    for(let i=0;i<12;i+=2){
      const [x,,z]=front.pt(i<4?r:-r,0,i===0||i===10?r:-r)
      out.push(p[i]+x-front.x,p[i+1]+z-front.z)
    }
    return out
  }
  const underside=(inner:Ring,outer:Ring,y:number)=>{
    for(let i=0,j=10;i<12;j=i,i+=2)b.quad(
      [inner[j],y,inner[j+1]],[inner[i],y,inner[i+1]],
      [outer[i],y,outer[i+1]],[outer[j],y,outer[j+1]],0x928a7b)
  }
  const ledge=extend(1.38),windows=extend(1.12),eaves=extend(2.04)
  underside(p,ledge,sill)
  b.walls(ledge,sill,glass-sill,edge,GRAIN,5,.24,marble)
  b.plane(ledge,glass,stone)
  eachWall(b,windows,(a,w)=>{
    a.glass(0,glass,0,w,cap-glass,Math.round(w/2.06),1,0x829397,CURTAIN)
    if(near)for(const y of [7.62,9.43,10.96])a.panel(0,y,.034,w,.058,steel)
  })
  underside(windows,eaves,cap)
  b.walls(eaves,cap,roof-cap,0xcac1ae,GRAIN,5,.72,marble)
  b.plane(eaves,roof,0x797871,FELT,11)
  if(near){
    b.walls(eaves,roof,.13,0x797873)
    eachWall(b,eaves,(a,w)=>{
      for(const y of [13.31,14.44])a.panel(0,y,.021,w,.035,edge)
      for(let x=2.3;x<w;x+=2.3)a.panel(x-w/2,cap,.023,.024,roof-cap,edge)
    })
  }
  // Простенок с литерами сдвинут к углу, правее него витраж продолжается.
  front.ledge(76.4,sill-.045,1.55,22.4,cap-sill+.045,.98,marble)
}

// 264 круглых фонаря по описанию Броновицкой и Малинина. Раскладка
// оценочная. На каждый колпак один веер со сглаженными нормалями.
function skylights(a:Elevation){
  const b=a.b
  const circle=Array.from({length:8},(_,i)=>[Math.cos(i*TAU/8),-Math.sin(i*TAU/8)])
  function dome(u:number,d:number){
    const [x,,z]=a.pt(u,0,d),first=b.size
    b.put([x,roof+.54,z],light,0,1,0,PLAIN,0,0)
    for(const [dx,dz] of circle)b.put([x+dx*1.36,roof,z+dz*1.36],0xabb3af,
      dx*.8,.6,dz*.8,PLAIN,0,0)
    for(let k=0;k<8;k++)b.index.push(first,first+1+k,first+1+(k+1)%8)
  }
  for(let i=0;i<18;i++)for(let j=0;j<12;j++)dome(4+i*5.56,-3.3-j*4.74)
  for(let i=0;i<6;i++)for(let j=0;j<8;j++)dome(72+i*5.42,-63.7-j*6.66)
}

function lettering(a:Elevation,plates:Address[]){
  const lines=['АКАДЕМИЯ НАУК','И Н С Т И Т У Т','Н А У Ч Н О Й','ИНФОРМАЦИИ','П О','ОБЩЕСТВЕННЫМ','Н А У К А М']
  for(const [i,text] of lines.entries()){
    const y=[14.02,12.57,11.67,10.85,10.3,9.48,8.6][i]
    a.sign(plates,70.34,y,2.1,6.09,i===1?1.27:i===4?.54:.95,text,'','#262622','bold 34px Arial')
  }
}

// У пилонов общий верх, низ уходит за рельеф. Служебная дверь занимает
// паузу в их ритме и стоит на метке входа с карты, отдельно от портала.
function stacks(a:Elevation,w:number,gap:number|undefined,halfGap:number,near:boolean){
  const cols=Math.round(w/1.53)
  // На дальнем плане начинаем точно над цоколем из foundation.
  if(!near)return a.glass(0,-.075,0,w,sill+.075,cols,2,0x867f70,OFFICE)
  a.panel(0,-2.14,.017,w,sill+2.14,0x625e56)
  a.glass(0,-.88,.036,w,2.83,cols,1,0x373f41,OFFICE)
  a.glass(0,3.55,.036,w,2.38,cols,1,0x41494b,OFFICE)
  a.panel(0,2,.042,w,1.49,0x958c7c,GRAIN,w/5,.36)
  for(let j=0;j<cols;j++){
    const x=w*((j+.5)/cols-.5)
    if(gap!==undefined&&Math.abs(x-gap)<halfGap)continue
    // У ребра видны только три грани, цоколь темнее у земли.
    a.panel(x,-2.02,.68,.31,sill+2.02,0xbfb5a4,PLAIN,1,1,0,0,j%9===1?0xd4cab8:marble)
    for(const s of [-1,1]){
      const u=x+s*.155,l=s>0?.68:.02,r=s>0?.02:.68
      a.b.quad(a.pt(u,-2.02,l),a.pt(u,-2.02,r),a.pt(u,sill,r),a.pt(u,sill,l),edge)
    }
  }
}

function level(a:Elevation,x:number,d:number){
  const [u,,v]=a.pt(x,0,d)
  return ground(u,v)-a.b.level!
}

function serviceDoor(a:Elevation,plates:Address[]){
  const y=level(a,0,1.56)+.18
  a.box(0,y-.48,.84,3.8,.48,1.72,stone,edge)
  a.box(0,y,.14,4.39,3.25,.36,edge)
  a.panel(0,y,.337,3.73,2.85,0x423e37)
  a.glass(0,y+.14,.36,3.55,2.56,4,1,0x505c5d,OFFICE)
  a.ledge(0,y+3.19,1.05,4.68,.22,2.38,0x9e9c90)
  a.box(0,y-.33,1.9,4.14,.23,.41,stone,0xbbb2a1)
  for(const s of [-1,1]){
    a.box(s*.94,y+.01,.39,.083,2.74,.08,steel)
    a.box(s*.16,y+.89,.48,.045,.58,.072,0xd1ad6e)
    for(const dy of [.92,1.44])a.box(s*.16,y+dy,.425,.046,.039,.12,0xb49360)
    a.panel(s*.46,y+.12,.409,.85,.39,steel)
    a.panel(s*1.35,y+.18,.409,.76,.78,steel)
  }
  a.panel(0,y+2.2,.439,3.7,.1,steel)
  a.box(0,y+.01,.381,.064,2.2,.058,steel)
  a.box(0,y+3.035,1.8,1.16,.155,.19,steel)
  a.panel(0,y+3.05,1.906,1.08,.1,0xffe6b1,LIT)
  // Объявления за боковым стеклом, без вымышленного графика работы.
  for(let i=0;i<2;i++){
    const x=1.19+i*.34,h=y+1.23+i*.18
    a.panel(x,h,.426,.29,.41,i?0xe1d6b4:0xf2eee3)
    for(let k=0;k<4;k++)a.panel(x,h+.14+k*.046,.435,.21,.012,steel)
  }
  a.sign(plates,0,y+2.8,.395,2.74,.36,'ИНИОН РАН','#403f37','#ffedc5')
  a.box(-3.95,y+2.02,.681,3.01,.56,.11,steel)
  a.tag(plates,-3.95,y+2.06,.78,'Нахимовский проспект|51/21',2.93,.48)
}

function paving(b:Batch,p:P3,q:P3,w:number,h:number){
  const len=Math.hypot(p[0]-q[0],p[2]-q[2])
  b.strip(p[0],p[2],q[0],q[2],h,h,w,0xcac0ad,SLABS,w/7,len/7)
}

// Две дорожки на рельефе. Одна уходит в сторону выхода 18073, другая
// примыкает к существующей дорожке 50132 за правым краем чаши.
function paths(front:Elevation,door:Elevation){
  const b=front.b,base=b.level
  b.level=null
  const fork=door.pt(0,0,15),turn=front.pt(141,0,-12)
  paving(b,door.pt(0,0,0),fork,4.4,.022)
  paving(b,fork,door.pt(-37.6,0,88.4),3.48,.018)
  paving(b,fork,turn,3.22,.014)
  paving(b,turn,front.pt(141,0,66.2),3.22,.019)
  for(const p of [fork,turn])b.disk(p[0],.026,p[2],p===fork?2.54:1.75,0xcac0ad,SLABS,7,10)
  paving(b,door.pt(-58,0,5),door.pt(32,0,5),2.85,.004)
  paving(b,front.pt(7,0,6),front.pt(bridge.x-bridge.w/2,0,6),3.1,.009)
  paving(b,front.pt(bridge.x+bridge.w/2,0,6),front.pt(108.3,0,6),3.1,.009)
  // Два ряда плит у подхода, ливневые решётки по низовой стороне.
  for(const s of [-1,1]){
    paving(b,door.pt(s*2.15,0,2.15),door.pt(s*2.15,0,14.4),.09,.043)
    const a=door.at(s*1.84,3.28)
    a.box(0,.026,0,.39,.019,.78,steel)
    for(let i=-3;i<=3;i++)a.box(0,.044,i*.1,.38,.012,.029,stone)
  }
  b.level=base
}

// У сухого бассейна нет слоя WATER. Пол, швы и ступенчатые бортики
// следуют той же сетке рельефа, что и пешеход.
function dryPool(front:Elevation){
  const b=front.b,base=b.level,a=front.at(basin.x,basin.d)
  const w=basin.w/2,d=basin.depth/2
  b.level=null
  b.quad(a.pt(-w,.002,d),a.pt(w,.002,d),a.pt(w,.002,-d),a.pt(-w,.002,-d),
    0x9b9586,SLABS,basin.w/8,basin.depth/8)
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      const z=side*(d-.46-j*.89),top=.58-.173*j
      for(let x=-w+4;x<w;x+=8){
        a.box(x,-.19,z,8,top+.19,.89,j===0?0x676661:stone,j===0?edge:0x9a9387)
        if(!j)for(let k=-3;k<=3;k+=2)a.box(x+k,top+.018,z,.96,0,.78,k===1?0xddd4c3:0x605e56)
      }
    }
    const span=(basin.depth-5.36)/4
    for(let i=0;i<4;i++)a.box(side*(w-.41),-.19,(i-1.5)*span,.82,.77,span,stone,edge)
  }
  const rnd=randomSequence(63799)
  for(let i=0;i<63;i++){
    const x=(rnd()-.5)*(basin.w-5),z=(rnd()-.5)*(basin.depth-6.5)
    const c=i%3?0x999051:0x80824e
    b.quad(a.pt(x-1,.024,z+.33),a.pt(x+1.2,.024,z+.16),a.pt(x+.56,.024,z-.34),
      a.pt(x-.84,.024,z-.16),c,GRAIN)
    for(let j=0;j<4;j++){
      const u=x+rnd()-.5,h=.12+rnd()*.36
      const l=a.pt(u-.13,.025,z),r=a.pt(u+.13,.025,z),t=a.pt(u+rnd()*.36-.18,h,z+.09)
      b.triangle(l,r,t,c)
      b.triangle(r,l,t,c)
    }
  }
  b.level=base
}

// Два марша и средний пролёт делят профиль с парапетами.
function flight(a:Elevation,start:number,end:number,high:number,low:number,n:number){
  const b=a.b,w=bridge.w/2,rise=(high-low)/n,run=(end-start)/n
  for(let i=0;i<n;i++){
    const z=start+i*run,y=high-i*rise,top=n===1?low:y
    b.quad(a.pt(-w,top,z+run),a.pt(w,top,z+run),a.pt(w,y,z),a.pt(-w,y,z),edge,SLABS,w/3,run/6)
    if(n>1)b.quad(a.pt(-w,y-rise,z+run),a.pt(w,y-rise,z+run),a.pt(w,y,z+run),a.pt(-w,y,z+run),stone)
  }
  for(const s of [-1,1]){
    const x=s*w
    const p=(u:number,t:number,y:number)=>a.pt(x-s*u,(t?low:high)+y,t?end:start)
    const i=s>0?1:0,j=1-i
    b.quad(p(0,i,-.39),p(0,j,-.39),p(0,j,1),p(0,i,1),0xb9b1a3,GRAIN,(end-start)/5,.3,0,0,marble)
    b.quad(p(.25,j,-.02),p(.25,i,-.02),p(.25,i,1),p(.25,j,1),edge)
    b.quad(p(0,i,1),p(0,j,1),p(.25,j,1),p(.25,i,1),light)
  }
  b.quad(a.pt(-w,high-.39,start),a.pt(w,high-.39,start),
    a.pt(w,low-.39,end),a.pt(-w,low-.39,end),steel)
}

function closedBridge(front:Elevation,plates?:Address[]){
  const a=front.at(bridge.x,0),w=bridge.w,end=bridge.length
  const y=level(a,0,end)+.11,deck=y+1.67,landing=2.24
  a.box(0,landing-.39,1.3,w,.39,2.6,stone,edge)
  flight(a,2.6,11.42,landing,deck,plates?21:1)
  flight(a,11.42,52,deck,deck,1)
  flight(a,52,end,deck,y,plates?10:1)
  // Отдельная П-образная рама перед фасадом, с просветом над лестницей.
  for(const s of [-1,1])a.box(s*(w/2-.41),deck,13.85,.7,7.94,4.87,marble)
  a.ledge(0,deck+7.94,13.85,w,.84,4.87,light)
  if(!plates){
    for(const s of [-1,1]){
      const side=a.at(s*2.39,0,s*Math.PI/2)
      for(const d of [12.6,22.7,33.2,43.6])side.panel(-s*d,deck-2.2,0,.52,1.82,steel)
    }
    return
  }
  a.box(0,0,.14,6.51,6.18,.36,steel)
  a.panel(0,landing,.356,5.68,3.54,0x353330)
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=s*(.466+i*.94)
      a.glass(x,landing+.14,.376,.86,2.48,1,1,0x383c3e,OFFICE)
      a.panel(x,landing+2.73,.377,.86,.72,0x7d807b)
    }
    for(const z of [1.92,12.6,22.7,33.2,43.6,51.25]){
      const lo=level(a,s*2.39,z)-.23
      a.box(s*2.39,lo,z,.31,(z<2?landing:deck)-lo-.37,.52,steel)
    }
    for(let k=1;k<9;k++)a.panel(s*3.44,deck+.92*k,16.305,.68,.032,edge)
    a.box(s*(w/2-.125),y-.36,end,.25,1.36,.06,edge)
    // Решётка под лестницей обозначает закрытый торец дорожки.
    const side=a.at(s*(w/2-.06),0,s*Math.PI/2)
    for(let d=.15;d<20;d+=.32){
      const top=landing-.35+(deck-landing)*Math.max(0,Math.min(1,(d-2.6)/8.82))
      const low=level(a,s*w/2,d)-.15
      side.panel(-s*d,low,0,.083,top-low,steel)
    }
  }
  // Закрытый марш. Тип заграждения условный, проход к боковой двери
  // остаётся на уровне земли за торцом чаши.
  for(let j=-11;j<=11;j++)a.box(j*.31,y,end-.15,.039,1.84,.047,steel)
  for(const h of [.18,1.75])a.box(0,y+h,end-.14,w,.077,.084,steel)
  for(const s of [-1,1])a.beam(-2.16,y+.97+s*.68,end-.045,2.16,y+.97-s*.68,end-.045,.125,0x985e45)
}

/** Вызывается после foundation в обоих режимах, до проверки CURRENT.
 * У архивного контура нет этого флага. Таблички остаются в местных высотах. */
export function profSquare(b:Batch,f:Feature,plates?:Address[]):boolean{
  if(!isInion(f))return false
  const front=new Elevation(b,inionFront.x,inionFront.z,inionFront.rotation)
  upper(front,f.p,!!plates)
  eachWall(b,f.p,(a,w,i)=>{
    const door=i===2?(f.entrances?.[0]===1?f.entrances[1]*.1:51.8)-w/2:undefined
    stacks(a,w,i===0?bridge.x-w/2:door,i===0?bridge.w/2:2.57,!!plates)
    if(plates&&door!==undefined){
      const entry=a.at(door,0)
      serviceDoor(entry,plates)
      paths(front,entry)
    }
  })
  closedBridge(front,plates)
  if(plates){
    lettering(front,plates)
    skylights(front)
    dryPool(front)
  }
  return true
}
