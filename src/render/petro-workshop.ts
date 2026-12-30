import {CURRENT} from '../world/houses.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,shell,type Elevation} from './architecture.ts'
import {DRAIN,GRAIN,LIT,METAL,type Batch} from './batch.ts'
import {path} from './petro-courts.ts'
import type {Address} from './plates.ts'

const blue=0x256384,steel=0x323d43,bone=0xe0d9c4,red=0x9b483b
function height(a:Elevation,x:number){
  const [u,,v]=a.pt(x,0,.24)
  return ground(u,v)-a.b.level!
}

// Водосборник на асфальте перед воротами. Сам проезд в petro-paths.
function drain(a:Elevation){
  const b=a.b,level=b.level
  b.level=null
  const [x,,z]=a.pt(14.03,0,1.52),[u,,v]=a.pt(17.59,0,1.52)
  b.strip(x,z,u,v,.021,.021,.26,0xc0b9a2,DRAIN,1,13.7)
  b.level=level
}

function bay(a:Elevation,x:number,wash:boolean,plates?:Address[]){
  const y=height(a,x),paint=wash?blue:0x546969
  a.panel(x,y-.13,.059,3.98,3.62,steel)
  if(!plates)return
  // Створки закрыты по линии исходной коллизии. Вылет только у отлива.
  for(const s of [-1,1]){
    const u=x+s*.942
    a.panel(u,y+.031,.078,1.856,3.29,paint,METAL,.42,.68)
    a.panel(u,y+1.84,.092,1.56,.69,steel)
    a.glass(u,y+1.89,.113,1.46,.57,2,1,0x35444a)
    a.panel(u,y+.44,.119,1.87,.15,bone)
    a.box(x+s*.18,y+.95,.139,.057,.342,.085,steel)
    for(const dy of [.59,2.91])a.panel(x+s*1.86,y+dy,.128,.31,.076,steel)
    a.box(x+s*2.038,y-.16,.062,.157,3.74,.243,steel)
  }
  a.ledge(x,y+3.46,.26,4.47,.16,.71,steel)
  a.panel(x,y+3.35,.174,.82,.078,0xffe6a3,LIT)
  a.panel(x,3.71,.105,5.45,.76,paint)
  a.sign(plates,x,3.775,.132,5.26,.62,wash?'АВТОМОЙКА':'АВТОСЕРВИС',wash?'#256384':'#455a59','#fff5dc')
}

// В 2009-м контур 27620086 подписан «автосервис», внутри узел мойки
// 500008007. Номер дома и два этажа уточнены в более поздних материалах.
export function workshop(b:Batch,f:Feature,plates?:Address[]){
  const h=f.house
  if(!h||h.flags&CURRENT||h.street!=='улица Комдива Орлова'||h.no!=='3'||h.levels!==2||
     f.seed!==29430||f.p.length!==8||f.entrances||f.estimatedDoors||
     Math.abs(f.x+2546.55)>.2||Math.abs(f.z+9568.85)>.2)return false
  shell(b,f,0xc1baaa,blue,0x73787b,GRAIN)
  eachWall(b,f.p,(a,w,i)=>{
    const yard=i===4
    a.panel(0,3.56,.022,w,.16,red)
    if(w>12){
      a.glass(0,4.65,.029,w-2.22,1.39,26,1,0x3e5059)
      if(yard){
        bay(a,15.81,true,plates)
        bay(a,-14.1,false,plates)
      }
    }
    if(!plates)return
    a.ledge(0,6.45,.07,w+.22,.19,.32,blue)
    if(w<12){
      a.glass(0,4.46,.046,w-.87,1.51,5,1,0x475258)
      if(i===6){
        // С юга вывеска видна с Комдива Орлова. Стрелка к боковому въезду.
        a.panel(0,2.05,.074,7.86,1.16,blue)
        a.sign(plates,-.73,2.16,.101,6.12,.93,'АВТОМОЙКА','#256384','#fff5dc')
        a.panel(2.84,2.54,.103,.75,.19,bone)
        b.triangle(a.pt(3.12,2.23,.119),a.pt(3.73,2.63,.119),a.pt(3.12,3.04,.119),bone)
      }
      return
    }
    for(let k=-5;k<=5;k++)a.panel(k*3.68,4.53,.082,.143,1.63,bone)
    if(yard){
      drain(a)
      a.glass(0,1.51,.052,12.12,1.37,7,1,0x475355)
      return
    }
    // Приёмка со стороны тротуара, ни одного выезда на основную полосу.
    const y=height(a,0)
    path(a.at(0,1.36,Math.PI/2),0,-w/2,w/2,2.67,-.032)
    for(const s of [-1,1]){
      a.glass(s*11.74,1.19,.041,16.22,1.44,9,1,0x354550)
      a.ledge(s*11.74,1.04,.095,16.54,.14,.33,bone)
    }
    a.panel(0,y-.06,.064,4.61,2.68,blue)
    a.glass(0,y+.32,.1,4.32,2.18,4,1,0x283942)
    a.panel(0,y+.15,.125,1.54,2.33,steel)
    a.glass(0,y+.37,.143,1.33,2.02)
    a.box(.48,y+.96,.181,.045,.58,.082,bone)
    a.ledge(0,y+2.67,.59,5.03,.22,1.36,blue)
    a.sign(plates,0,y+2.96,.122,3.9,.45,'ПРИЁМКА','#24577b','#fff5dc')
    a.tag(plates,3.92,y+2.86,.102,'улица Комдива Орлова|3',2.93,.44)
    a.panel(0,3.79,.084,12.4,.74,red)
    a.sign(plates,0,3.81,.107,12.18,.7,'АВТОСЕРВИС    •    МОЙКА','#98382c','#fff0d4')
  })
  return true
}
