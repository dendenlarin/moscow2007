import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {ASPHALT,FELT,GRAIN,LIT,tint,type Batch,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import {station} from '../world/academic-fuel.ts'

const {origin,turn,ring,bays,pylon,left,right,front,rear,gasStationSite}=station
const blue=0x16478e,orange=0xf28a27,white=0xf5f3e8,steel=0xa9b2b4,black=0x242b33

// Наклонные буквы на фризе читаются и за пределами дальности табличек.
function mark(a:Elevation,x:number,y:number,d:number,h:number){
  const p=(u:number,v:number)=>a.pt(x+(u+.13*v-1.82)*h,y+v*h,d)
  const bar=(l:number,r:number,b=0,t=1,shift=0)=>
    a.b.quad(p(l,b),p(r,b),p(r+shift,t),p(l+shift,t),blue)
  bar(0,1.08,.75)
  bar(.39,.69,0,.75)
  bar(1.2,1.5)
  bar(1.5,1.93,.38,.63)
  bar(1.93,2.23)
  bar(2.42,2.72)
  bar(2.65,3,.43,1,.5)
  bar(3.19,3.55,0,.57,-.54)
}

function dispenser(a:Elevation,y:number,detail:boolean){
  if(!detail)return a.box(0,y-.1,0,1.08,2.19,.52,blue,white)
  a.box(0,y-.1,0,1.08,1.35,.52,blue)
  a.box(0,y+1.25,0,1.12,.84,.54,white)
  a.box(0,y+2.09,0,1.16,.11,.58,orange)
  for(const f of [a,a.at(0,0,Math.PI)]){
    f.panel(0,y+1.33,.28,.98,.62,black)
    f.panel(0,y+1.52,.29,.49,.21,0xc0daa6,LIT)
    f.panel(0,y+1.39,.29,.33,.06,steel)
    for(const k of [-1,1]){
      f.panel(k*.46,y+.65,.3,.04,1.24,black)
      f.arc(k*.35,y+.65,.3,.09,.04,black,.19,Math.PI,Math.PI*2,6)
      f.panel(k*.24,y+.65,.3,.04,.45,black)
      f.beam(k*.24,y+1.1,.31,k*.36,y+1.34,.31,.088,k>0?0x55aa66:orange)
    }
  }
}

function priceBoard(a:Elevation,y:number,plates?:Address[]){
  a.box(0,y-.26,0,1.53,5.13,.39,blue)
  a.box(0,y+4.87,0,1.56,1.02,.41,white)
  if(!plates)return
  a.box(0,y-.28,0,1.62,.63,.53,0x78797a)
  a.box(0,y+4.72,0,1.58,.15,.44,orange)
  for(const f of [a,a.at(0,0,Math.PI)]){
    mark(f,0,y+5.18,.22,.38)
    // С обеих сторон стрелка ведёт к развилке у въезда.
    const k=f===a?1:-1
    f.panel(-k*.12,y+1.52,.21,.76,.16,white)
    f.b.triangle(f.pt(k*.18,y+1.6-k*.29,.21),f.pt(k*.57,y+1.6,.21),
      f.pt(k*.18,y+1.6+k*.29,.21),white)
    // Условные цены для игрового табло.
    for(const [i,label] of ['92   19.90','95   21.60','ДТ   18.80'].entries()){
      const bottom=y+3.89-i*.74
      f.panel(0,bottom,.209,1.42,.61,black)
      f.panel(-.64,bottom+.04,.22,.08,.53,[orange,0x57b574,steel][i])
      f.sign(plates,.055,bottom+.09,.225,1.25,.43,label,'#222b35','#ffebac','bold 34px monospace')
    }
  }
}

function cashier(a:Elevation,y:number,h:number,f:Feature,plates?:Address[]){
  const w=right-left,d=front-rear
  a.box(0,y-.48,-d/2,w,h-y+.48,d,white)
  a.panel(0,y+.73,.015,w-.22,1.64,black)
  a.panel(0,y+2.51,.02,w,.6,blue)
  if(!plates)return
  a.box(0,y-.24,-d/2,w+.06,.74,d+.06,0x656c71)
  a.glass(-.55,y+.91,.04,2.03,1.37,2,1,0x334955)
  a.ledge(-.55,y+.85,.15,2.14,.09,.34,steel)
  a.box(1.08,y+.12,.057,1.07,2.25,.09,blue)
  a.glass(1.08,y+.36,.117,.88,1.91,1,1,0x36454d)
  a.box(.76,y+.92,.156,.047,.43,.09,white)
  a.sign(plates,0,y+2.57,.04,3.16,.46,'К А С С А','#16478e','#fffcee')
  const side=a.at(-w/2,-d/2,-Math.PI/2)
  side.window(0,y+.86,.026,2.37,1.41,steel)
  if(f.house?.street)side.tag(plates,0,y+2.58,.043,f.house.street+'|'+f.house.no,2.67,.42)
}

export function gasStation(b:Batch,f:Feature,plates?:Address[]){
  // Снаружи building() у табличек нет последующей поправки на фундамент.
  const level=b.level,base=level??0
  const a=new Elevation(b,origin.x,origin.z,turn)
  const floor=(p:{x:number;z:number})=>ground(p.x,p.z)-base
  b.level=null
  b.plane(gasStationSite,.024,tint(0xfff8ea,1.32),ASPHALT,10)
  if(plates)for(const {u} of bays){
    const island=ring([u-1.36,-.31],[u-1.1,-.56],[u+1.1,-.56],[u+1.36,-.31],
      [u+1.36,.19],[u+1.1,.46],[u-1.1,.46],[u-1.36,.19])
    b.walls(island,-.02,.17,0x787776)
    b.walls(island,.15,.055,0xeab54f)
    b.plane(island,.205,0xcac6b9,GRAIN,3)
  }
  b.level=base
  // Весь Г-образный контур относится к кровле. Под широкой частью
  // сквозной проезд, под узким хвостом только касса и подход к ней.
  const p=f.p
  let h=4.25+floor(f)
  for(let i=0;i<p.length;i+=2)h=Math.max(h,ground(p[i],p[i+1])-base+4.25)
  const corner=(i:number):P3=>[p[i],h,p[i+1]]
  b.quad(corner(0),corner(2),corner(8),corner(10),0xc7c8c0)
  b.quad(corner(2),corner(4),corner(6),corner(8),0xc7c8c0)
  b.walls(p,h,plates ? .21 : .3,blue)
  if(plates)b.walls(p,h+.21,.09,orange)
  b.walls(p,h+.3,.77,white)
  b.plane(p,h+1.07,0x969da0,FELT,9)
  mark(a,7.32,h+.415,.024,.54)
  if(plates)mark(a.at(14.63,0,Math.PI/2+.019),1.57,h+.415,.022,.54)
  for(const {post,front,back,pump} of bays){
    for(const pole of [front,back]){
      const y=floor(pole)
      b.box(pole.x,y-.21,pole.z,.37,h-y+.21,.37,steel,-turn)
      if(!plates)continue
      b.box(pole.x,y-.12,pole.z,.46,1.15,.46,blue,-turn)
      b.box(pole.x,y+1.03,pole.z,.42,.12,.42,orange,-turn)
    }
    if(plates){
      a.ledge(post,h-.17,-3.23,.42,.17,6.41,steel)
      for(const u of [post-.75,post+.75]){
        b.quad(a.pt(u-.13,h-.025,-4.13),a.pt(u+.13,h-.025,-4.13),
          a.pt(u+.13,h-.025,-2.32),a.pt(u-.13,h-.025,-2.32),0xfff7db,LIT)
      }
    }
    dispenser(new Elevation(b,pump.x,pump.z,turn),floor(pump),!!plates)
  }
  const booth=a.at((left+right)/2,front)
  cashier(booth,floor(booth),h,f,plates)
  priceBoard(new Elevation(b,pylon.x,pylon.z,turn+.58),floor(pylon),plates)
  b.level=level
}
