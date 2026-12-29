import {tretyakovFinish,tretyakovPlatform} from './metro-tretyakov.ts'
import {mix} from '../math.ts'
import {trackOffset,type Metro,type MetroRoom,type MetroSection,type MetroStation} from '../world/metro.ts'
import {pierInner,pierOuter,railHalf} from '../world/metro-north.ts'
import {Elevation} from './architecture.ts'
import {LIT,PLAIN,tint,type Batch,type P3,type Paint} from './batch.ts'

export const northFinish={
  ...tretyakovFinish,
  shabolovskaya:{marble:0xeeeae0,floor:0xad9b96,inlay:0x9b4838,wall:0xadb5bd,band:0x92867e,base:0x484449},
  oktyabrskaya:{marble:0xd9d8d0,floor:0x777677,inlay:0x865040,wall:0xf7edd3,band:0x966659,base:0x252326}
}
type Signs={put:(x:number,y:number,z:number,angle:number,w:number,h:number,text:string,bg?:string,ink?:string)=>void}
type Tracks=(b:Batch,a:MetroSection,d:MetroSection,covered:boolean)=>void
const sides=[-1,1] as const
const light=0xfff9d6,metal=0xa9aead,iron=0x343638,spring=3.3

function strip(b:Batch,x:number,u:number,y:number,z:number,v:number,c:Paint,tile=PLAIN){
  if((u-x)*(v-z)<0)[z,v]=[v,z]
  b.quad([x,y,z],[x,y,v],[u,y,v],[u,y,z],c,tile)
}

// Цилиндрические своды с подсветкой вдоль карниза. В обеих боковых
// трубах свод продолжается на всю длину острова, в том числе за витраж.
function vault(b:Batch,x:number,r:number,y:number,rise:number,a:number,d:number,c:number){
  const at=(i:number,z:number):P3=>[x-r*Math.cos(i*Math.PI/14),y+rise*Math.sin(i*Math.PI/14),z]
  const shade=(k:number)=>tint(c,.73+.38*Math.sin(k*Math.PI/14))
  for(let i=0;i<14;i++){
    b.quad(at(i,a),at(i,d),at(i+1,d),at(i+1,a),shade(i),PLAIN,1,1,0,0,shade(i+1))
  }
}

function piers(b:Batch,signs:Signs,s:MetroStation,side:number,marble:number,wide:boolean){
  const {y}=s,inner=side*pierInner,outer=side*pierOuter
  const row=s.blocks.filter(o=>o.kind==='column'&&o.x*side>0)
  const exit=(wide?1:-1)*side>0?'←  ВЫХОД В ГОРОД':'ВЫХОД В ГОРОД  →'
  for(const [i,p] of row.entries()){
    const {x,z,w,d}=p
    b.box(x,y,z,w,.19,d,0x514b47)
    b.box(x,y+.19,z,w,2.1,d,tint(marble,.94+.055*Math.cos(z*5)))
    b.box(x,y+2.29,z,w,spring-2.29,d,marble)
    if(i%3===1&&i<row.length-1)
      signs.put(outer+side*.019,y+1.49,z,side*Math.PI/2,3.11,.41,exit)
    // У радиальной «Октябрьской» свет спрятан в расширении пилона.
    if(!wide){
      for(const face of sides){
        const u=x+face*w/2,v=u+face*.16
        b.quad([u,y+2.34,z-d/2],[u,y+2.34,z+d/2],[v,y+3.1,z+d/2],[v,y+3.1,z-d/2],marble)
        for(const t of [z-d/2,z+d/2])b.triangle([u,y+2.34,t],[u,y+3.1,t],[v,y+3.1,t],marble)
        strip(b,u,v,y+3.11,z-d/2,z+d/2,light,LIT)
      }
    }
    if(!i)continue
    const prev=row[i-1],a=prev.z+prev.d/2,dst=z-d/2,mid=(a+dst)/2,r=(dst-a)/2
    // Проём — настоящий сквозной проход. Верх арки закрыт до пят сводов.
    const at=(k:number,u:number,h=0):P3=>[u,y+2.29+(.78+h)*Math.sin(k*Math.PI/8),mid-r*Math.cos(k*Math.PI/8)]
    for(let k=0;k<8;k++){
      b.quad(at(k,inner),at(k+1,inner),at(k+1,outer),at(k,outer),tint(marble,.81))
      for(const face of [inner,outer]){
        const p=at(k,face),q=at(k+1,face)
        b.quad(p,q,[face,y+spring,q[2]],[face,y+spring,p[2]],marble)
        if(wide){
          const x=face+(face===inner?-side:side)*.018
          b.quad(at(k,x),at(k+1,x),at(k+1,x,.19),at(k,x,.19),0xfff7e5)
        }
      }
    }
  }
}

// Собственное панно по мотивам связи и телевидения. Сетка башни,
// концентрические волны и цветные стёкла входят в общий буфер зала.
function tower(b:Batch,y:number,z:number){
  const f=new Elevation(b,0,z+.025,0)
  f.panel(0,.15+y,0,6.42,3.98,0x242a34)
  const panes=[0x346080,0xa84b29,0x55999b,0x213957,0xd78e33,0x556b87]
  for(let i=-4;i<=4;i++)for(let j=0;j<5;j++){
    const x=i*.69,h=y+.26+j*.745,c=panes[(i+7*j+6)%panes.length]
    f.panel(x,h,.012,.657,.714,c,LIT)
  }
  for(const side of sides)for(const r of [.86,1.22,1.64,2.18,2.75]){
    const angle=side>0?0:Math.PI
    f.arc(0,y+2.22,.026,r,.047,0xeccf86,r*.68,angle-.85,angle+.85,14)
  }
  for(let j=0;j<5;j++){
    const h=y+.27+j*.68,r=.92*Math.pow(.69,j),v=r*.69
    for(const side of sides){
      f.beam(side*r,h,.055,-side*v,h+.68,.055,.05,light)
      f.beam(side*r,h,.055,side*v,h+.68,.055,.048,iron)
    }
    f.beam(-r,h,.055,r,h,.055,.055,light)
  }
  f.beam(0,y+3.61,.055,0,y+4.03,.055,.047,light)
}

// Ступени и крайние поручни строит общий room(). Две балюстрады
// отделяют три ленты. Коллизия northRail использует те же границы.
function escalator(b:Batch,r:MetroRoom,signs:Signs){
  const {half}=r
  // Концы поручней внутри марша, оставляем место перед гребёнкой.
  const pad=.41/Math.abs(r.a.z-r.b.z)
  const point=(k:number)=>({y:mix(r.a.y,r.b.y,k),z:mix(r.a.z,r.b.z,k)})
  const a=point(pad),d=point(1-pad)
  const h=(t:number)=>mix(a.y,d.y,t),z=(t:number)=>mix(a.z,d.z,t),dir=Math.sign(d.z-a.z)
  for(const side of sides){
    const x=side*half/3
    for(const face of sides){
      const u=x+face*railHalf
      b.quad([u,a.y-.09,a.z],[u,d.y-.09,d.z],[u,d.y+.81,d.z],[u,a.y+.81,a.z],0x736359,PLAIN,1,1,0,0,0xc0ad8e)
      b.beam([u,a.y+.88,a.z],[u,d.y+.88,d.z],.086,0x272525)
    }
    b.beam([x,a.y+.73,a.z],[x,d.y+.73,d.z],railHalf*2,metal)
    for(let i=0;i<=10;i++){
      const k=i/10,u=z(k),v=h(k)
      b.box(x,v+.8,u,.084,.36,.084,iron)
      b.box(x,v+1.16,u,.21,.34,.21,light)
      b.box(x,v+1.50,u,.23,.038,.23,metal)
    }
  }
  for(const p of [r.a,r.b]){
    const k=p===r.a?-dir:dir
    strip(b,-half,half,p.y+.014,p.z,p.z+k*.21,0xc2a459)
    const t=p===r.a?.018:.982
    for(const side of sides){
      const x=side*half*2/3
      b.box(x,h(t)+2.53,z(t),1.53,.39,.09,iron)
      b.box(x,h(t)+2.92,z(t),.047,.36,.047,metal)
      signs.put(x,h(t)+2.56,z(t)+k*.055,k>0?0:Math.PI,1.48,.33,side*dir<0?'ПОДЪЁМ':'СПУСК')
    }
  }
  for(const k of [.18,.52,.86]){
    b.box(0,h(k)+2.53,z(k),2.85,.44,.08,iron)
    for(const u of [-1.12,1.12])b.box(u,h(k)+2.97,z(k),.035,.33,.035,metal)
    for(const face of sides)signs.put(0,h(k)+2.57,z(k)+face*.049,face>0?0:Math.PI,2.8,.36,'СТОЙТЕ СПРАВА')
  }
}

function board(b:Batch,signs:Signs,x:number,y:number,z:number,width:number,h:number,text:string){
  b.box(x,y+2.56,z,width,.51,.1,iron)
  b.box(x,y+2.56,z,width,.055,.12,0xe87929)
  for(const side of sides){
    b.box(x+side*width*.4,y+3.07,z,.032,h-3.07,.032,metal)
    signs.put(x,y+2.64,z+side*.059,side>0?0:Math.PI,width-.04,.39,text,'#263039')
  }
}

/** Общий рендер продолжает рисовать комнаты, кассу, турникеты и поезда. */
export function northPlatform(b:Batch,tiles:Batch,signs:Signs,s:MetroStation,metro:Metro,tracks:Tracks){
  if(tretyakovPlatform(b,tiles,signs,s,metro,tracks))return true
  if(s.id!=='oktyabrskaya'&&s.id!=='shabolovskaya')return false
  const sh=s.id==='shabolovskaya',f=northFinish[s.id]
  const {y,halfLength:l,halfWidth:w}=s,offset=trackOffset(s),wall=offset+2.55
  const hall=s.rooms[0],a=hall.a.z,d=hall.b.z
  const section=(z:number):MetroSection=>({x:0,y,z,offset,tx:0,tz:1,distance:z})
  tracks(b,section(-l),section(l),false)
  vault(b,0,pierInner,y+spring,hall.height-spring,a,d,0xefe9d9)
  strip(b,-pierOuter,pierOuter,y,a,d,f.floor)
  if(!sh)for(let z=-80;z<=80;z+=4)strip(b,-pierInner,pierInner,y+.009,z-.061,z+.061,f.inlay)
  for(const side of sides){
    const edge=side*wall,x=side*w,center=side*(wall+pierOuter)/2
    piers(b,signs,s,side,f.marble,sh)
    vault(b,center,(wall-pierOuter)/2,y+spring,1.55,-l,l,sh?0xc1c7cb:0xf0ebdc)
    strip(b,side*pierOuter,x,y,-l,l,sh?f.floor:0xa7a4a0)
    strip(b,side*(sh?3.04:1.98),side*(sh?pierOuter:2.1),y+.008,a,d,f.inlay)
    strip(b,x-side*.77,x-side*.58,y+.01,-l,l,sh?0xf9eac0:0x2c2d30)
    strip(b,x-side*.26,x,y+.01,-l,l,0xe8ddc8)
    b.quad([x,y-1.35,-l],[x,y-1.35,l],[x,y,l],[x,y,-l],0x383537)
    b.quad([edge,y-1.35,-l],[edge,y-1.35,l],[edge,y+.39,l],[edge,y+.39,-l],f.base)
    tiles.quad([edge,y+.39,-l],[edge,y+.39,l],[edge,y+spring,l],[edge,y+spring,-l],
      tint(f.wall,.72),PLAIN,2*l/(sh?.21:.35),sh?1:8,0,0,f.wall)
    for(let z=-60;z<=60;z+=30)
      signs.put(edge-side*.025,y+1.26,z,-side*Math.PI/2,8.35,.61,s.name.toUpperCase(),'#e8e4d8','#292b2e')

    // Непрерывный карниз и раздельные световые полосы над посадкой.
    const cornice=side*(pierInner-.09)
    b.box(cornice,y+3.23,(a+d)/2,.18,.1,d-a,0xbfb8ab)
    strip(b,cornice-side*.087,cornice+side*.087,y+3.222,a,d,light,LIT)
    const lamp=side*6.92
    for(let z=-78;z<80;z+=4)strip(b,lamp-.17,lamp+.17,y+4.39,z-1.9,z+1.9,light,LIT)
    if(sh)for(let z=a+2;z<d;z+=4)strip(b,side*.44,side*.68,y+5.73,z-1.9,z+1.9,light,LIT)
    const train=metro.trains.find(t=>t.from===s&&t.side===side)
    if(train)for(const z of [-49,0,49])
      board(b,signs,side*(w+pierOuter)/2,y,z,2.54,4.62,train.to.name.toUpperCase())
    if(!metro.trains.some(t=>t.from===s&&t.side===-side)){
      const end=side*(l+45)
      tracks(b,section(side*l),section(end),true)
      b.quad([-wall,y-1.35,end],[wall,y-1.35,end],[wall,y+5,end],[-wall,y+5,end],0x090c11)
    }
    // У торцов боковых залов оставляем открытым только профиль тоннеля.
    for(const end of [-l,l]){
      b.quad([edge,y+3.38,end],[x,y+3.38,end],[x,y+4.85,end],[edge,y+4.85,end],0xbeb9ad)
      b.triangle([edge,y+.91,end],[edge,y+3.38,end],[side*(offset+1.18),y+3.38,end],0xbeb9ad)
      b.triangle([x,y+2.67,end],[x,y+3.38,end],[side*(offset-.74),y+3.38,end],0xbeb9ad)
    }
  }
  board(b,signs,0,y,sh?8:0,4.26,5.85,s.name.toUpperCase())
  const slope=s.rooms.find(r=>r.zone==='stairs')!,dir=sh?1:-1,z=slope.a.z
  escalator(b,slope,signs)
  b.quad([-slope.half,y+slope.height,z],[slope.half,y+slope.height,z],
    [slope.half,y+hall.height,z],[-slope.half,y+hall.height,z],0xcac5bb)
  signs.put(0,y+3.39,z-dir*.035,sh?Math.PI:0,5.46,.51,sh?'ВЫХОД  ·  ШАБОЛОВКА':'ВЫХОД  ·  Б. ЯКИМАНКА')
  if(sh)tower(b,y,a)
  else{
    // Пересадка на Кольцевую пока за границей игрового участка.
    b.box(0,y,d-.065,4.53,3.43,.12,0x515657)
    for(let i=-8;i<=8;i++)b.box(i*.26,y,d-.14,.052,2.72,.05,metal)
    signs.put(0,y+2.79,d-.138,Math.PI,4.46,.48,'КОЛЬЦЕВАЯ ЛИНИЯ','#6a402b')
    const door=s.walls.find(w=>w.glass)!
    signs.put(door.a.x+.025,door.a.y+2.47,(door.a.z+door.b.z)/2,Math.PI/2,3.98,.52,'ВЫХОД В ГОРОД')
  }
  return true
}
