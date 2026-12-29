import {randomSequence,TAU} from '../math.ts'
import {ground} from '../world/relief.ts'
import {Elevation} from './architecture.ts'
import {GRAIN,LIT,SLABS,tint,type Batch} from './batch.ts'
import type {Decor} from './streets.ts'

const hedge=0x45612a,steel=0x656963,iron=0x5f5045
const petals=[0xd85168,0x972c5c,0xa063ac,0xe29dce,0xffefd7]

/** Подвесное кашпо. Короткие цветные побеги распределены по внешней
 * поверхности, на дорожке видны и верх шапки, и ниспадающие края. */
function basket(a:Elevation,x:number,y:number,d:number,id:number){
  const rnd=randomSequence(id+342)
  a.box(x,y-.29,d,.41,.26,.41,iron)
  for(let i=0;i<8;i++){
    const t=TAU*i/8
    const l=a.at(x+.264*Math.sin(t),d+.264*Math.cos(t),t)
    const edge=y-.22-rnd()*.23
    l.panel(0,edge,0,.26,y+.08-edge,hedge)
    a.b.quad(l.pt(-.13,y+.08,0),l.pt(.13,y+.08,0),l.pt(.053,y+.19,-.25),l.pt(-.053,y+.19,-.25),0x6a8b3c)
    for(let k=0;k<7;k++){
      const u=(rnd()-.5)*.24,v=edge+rnd()*(y+.17-edge)
      l.disk(u,v,.02+k*.009,.042+rnd()*.026,petals[(id+(k<3?0:k))%5],.057,4)
    }
  }
}

function flowers(a:Elevation,d:Decor){
  a.box(0,-.17,0,1.14,.73,.92,iron,0x55422e)
  a.box(0,.52,0,1.21,.08,1.02,0x715741)
  a.box(0,.55,0,.105,2.13,.105,iron)
  for(const s of [-1,1]){
    a.arc(.52*s,2.54,.02,.48,.052,iron,.54,0,Math.PI,10)
    a.beam(0,2.62,0,s*.14,2.91,0,.073,iron)
    a.beam(s,2.57,0,s,1.99,0,.024,iron)
    basket(a,s,2.28,0,s+2)
    basket(a,s,1.91,0,s+3)
    const [x,,z]=a.pt(.38*s,0,.1)
    d.plants.push({x,z,r:.68,type:8,seed:883+s,bed:.394})
  }
}

function seat(a:Elevation){
  for(const s of [-.99,0,.99]){
    a.box(s,-.18,.03,.076,.67,.39,steel)
    a.beam(s,.39,-.18,s,.94,-.32,.069,steel)
  }
  for(let i=0;i<5;i++){
    a.box(0,.468,.206-i*.1,2.69,.048,.083,0xc0ad8e,0xd4c0a3)
    a.box(0,.549+i*.091,-.184-i*.023,2.69,.067,.042,0xd3c5ad)
  }
}

function lantern(a:Elevation){
  a.box(0,-.2,0,.105,4.52,.105,steel)
  a.box(0,4.28,0,.29,.45,.29,steel)
  for(let i=0;i<4;i++)a.at(0,0,i*Math.PI/2).panel(0,4.32,.151,.239,.36,0xf5ebca,LIT)
  a.box(0,4.73,0,.74,.046,.74,0x5d635f,0x868986)
  a.box(0,4.74,0,.18,.12,.18,steel)
}

export function squareGarden(b:Batch,f:Elevation,d:Decor){
  const place=(u:number,v:number,angle=0)=>{
    const a=f.at(u,v,angle)
    b.level=ground(a.x,a.z)
    return a
  }
  for(const s of [-1,1]){
    b.level=null
    // Две светлые боковые полосы оставляют ось от перехода к ступеням свободной.
    const strip=(u:number,v:number,t:number,w:number,y:number,c:number)=>{
      const [x,,z]=f.pt(s*u,0,v),[x1,,z1]=f.pt(s*u,0,t)
      b.strip(x,z,x1,z1,y,y,w,c,SLABS,w/6,(t-v)/6)
    }
    strip(14.86,-2,17,4.67,.015,0xe2dfd3)
    strip(12.37,-2,17,.29,.016,0x956c62)
    strip(10.73,7.88,19,.25,.017,0x997468)
    for(let j=0;j<20;j++){
      const [x,,z]=f.pt(s*16.49,0,j*.9-1)
      d.plants.push({x,z,r:.78+(j%3)*.07,type:8,seed:1938+j+47*s,bed:.083})
    }
    for(const v of [1.73,6.06,10.39,14.72]){
      const a=place(s*15.22,v,-s*Math.PI/2)
      seat(a)
      const [x,,z]=a.pt(1.99*s,0,0)
      d.props.push({x,z,y:.014,heading:-a.turn,kind:'bin'})
    }
    for(const v of [-1.57,8.35,16.9])lantern(place(s*15.92,v))
    flowers(place(s*9.54,10.45,s*.13),d)
    // Невысокие клумбы снаружи вдоль края лучей, вне подхода от метро.
    for(let i=0;i<4;i++){
      const u=19.3+i*1.41
      const a=place(s*u,6.18)
      a.box(0,-.24,0,1.39,.49,2.47,0x83786c,0x644934)
      for(const v of [-.63,.37]){
        const [x,,z]=a.pt(0,0,v)
        d.plants.push({x,z,type:8,r:.73,seed:357+i+s,bed:.258})
      }
    }
  }
  // Небольшие фонари вдоль размеченных на плане аллей сквера.
  for(const [x,z] of [[-2827,6886],[-2801,6912],[-2784,6922],[-2786,6885],[-2809,6927],[-2840,6847]]){
    b.level=ground(x,z)
    lantern(new Elevation(b,x,z,-.52))
  }
  b.level=null
}

export function terrace(b:Batch,f:Elevation){
  // Нижние широкие гранитные проступи входят в склон с высокой стороны.
  // Все ступени и плита сохраняют одну горизонталь с основанием монумента.
  for(let i=0;i<7;i++){
    const w=22.72-i*.89,depth=13.95-i*.86
    const y=.035+i*.145
    f.box(0,i?y-.149:-.74,.61,w,i?.149:y+.74,depth,0x956655,0xcc9d86)
    f.panel(0,y-.139,.61+depth/2+.011,w,.116,0x8c5847,GRAIN,w/4,.125)
    for(let x=1.84-w/2;x<w/2-.4;x+=1.84)f.panel(x,y-.14,.61+depth/2+.018,.017,.14,0x62463d)
  }
  f.box(0,.90,0,12.77,.35,4.4,0x51534d,0x756f64)
  f.box(0,1.23,0,12.88,.085,4.51,0x404039,tint(0xa19788,.83))
}
