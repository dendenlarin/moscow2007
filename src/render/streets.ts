import {nakhimovsky} from './nakhimovsky.ts'
import {driveway,laneRepair} from './driveways.ts'
import {support} from './rail-support.ts'
import {railCut} from '../world/railway.ts'
import {sharedDeck} from '../world/river-crossings.ts'
import {fairway} from '../world/shipping.ts'
import {onPlaza} from './plazas.ts'
import {tube} from './tunnel.ts'
import {joint,lip} from '../world/portals.ts'
import {ground} from '../world/relief.ts'
import {curbOverlaps} from '../world/curbs.ts'
import {dubrovkaPassage} from '../world/dubrovka-streets.ts'
import {drape,projected,type Point} from './surface.ts'
import {inPassage} from '../world/portico.ts'
import { clamp, randomSequence, type Vec } from '../math.ts'
import {parkingKey} from '../net/protocol.ts'
import { BRIDGE, dubrovskayaStop, laneCount, LINK, ONE, PAVED, QUIET, roadClass, Roads, TRAM, TUNNEL } from '../world/roads.ts'
import { paints, type CarKind } from '../models/cars/spec.ts'
import type { PropKind } from '../models/street.ts'
import { ringEdge } from '../world/places.ts'
import { CityData } from '../world/tiles.ts'
import { ADVERT, ASPHALT, Batch, DRAIN, GRAIN, KERB, MARKING, ROAD, SLABS, white, type P3 } from './batch.ts'

export type Prop = Vec & {kind: PropKind; heading: number; y: number; stopName?:string;wires?:P3[]
  /** Свой фонарь уже собран в ячейке, от предмета нужен только свет. */
  bulb?:{y:number;reach:number}}
export type Parked = Vec & {key: string; kind: CarKind; color: number; heading: number; y: number; dents?:number; damage?:number}
export type WalkerLine = {a: Vec; b: Vec; style: number; phase: number; y?:number; kind?:'walk'|'pair'|'game'|'wait'}
export type Plant = Vec & {r:number;seed:number;type?:number;bed?:number;pavingAngle?:number}
export type Block = Vec & {w: number;d: number;heading: number}
export interface Decor {
  props: Prop[]
  cars: Parked[]
  walks: WalkerLine[]
  plants: Plant[]
  obstacles: Block[]
}
export const groundY=.085
export { paints }
const parkedModels:CarKind[]=['classic','hatch','sedan','classic','suv','hatch','van','sedan','wagon','compact','trail','classic','bike','wagon','compact','hatch']
const chalk=0xe6e1d4
const cableStreets=new Set(['Тверская улица','1-я Тверская-Ямская улица','Моховая улица',
  'улица Охотный Ряд','Театральный проезд','проспект Мира','Ленинградский проспект','Ленинский проспект',
  'Кутузовский проспект','улица Новый Арбат','улица Большая Полянка','Садовая-Кудринская улица',
  'Ленинградское шоссе','Варшавское шоссе','Ленинградский мост','Зубовский бульвар','Смоленский бульвар',
  'Профсоюзная улица','проспект 60-летия Октября','улица Дмитрия Ульянова'])

// Схема А. Светлова, март 2007. Вдоль трёх улиц у Академической
// нет троллейбуса. Берём середины звеньев до Большой Черёмушкинской,
// включая пересечения с рельсами Вавилова и проводами у площади Тито.
function noAcademicTrolley(name:string,x:number,z:number){
  if(name==='Профсоюзная улица')return z>=6770&&z<8060
  if(name==='проспект 60-летия Октября')return x+z>=2804&&z<6782
  return name==='улица Дмитрия Ульянова'&&x+z>=2804&&x+.6*z<2602
}

/** Из центра кольца по часовой стрелке идёт внутренняя проезжая часть.
 * Первые шесть строк атласа отведены под вымышленные городские плакаты. */
export function overheadSign(g:Roads,i:number){
  if(roadClass(g.attr[i])>1)return i%6
  if(!ringEdge(g,i))return -1
  const a=g.a[i],b=g.b[i]
  return g.x[a]*g.z[b]-g.z[a]*g.x[b]>0?6:7
}

function junction(g: Roads,n: number) {
  if(g.degree(n)<3) return 0
  let w=0
  for(let k=g.offsets[n]; k<g.offsets[n+1]; k++) {
    const id=g.edges[k]
    if(roadClass(g.attr[id])<8) w=Math.max(w,g.width[id]*.5)
  }
  return w + .55
}

export function clearOfRoads(g: Roads,x:number,z:number,r:number,skip=-1) {
  let clear=true
  g.nearby(x,z,24,i=>{
    if(!clear || i===skip || g.attr[i]&TUNNEL) return
    const a=g.a[i],b=g.b[i],dx=g.x[b]-g.x[a],dz=g.z[b]-g.z[a]
    const tx=x-g.x[a],tz=z-g.z[a]
    const u=clamp((tx*dx+tz*dz)/(dx*dx+dz*dz||1),0,1)
    if((tx-u*dx)**2 + (tz-u*dz)**2 < (g.width[i]/2+r)**2) clear=false
  })
  return clear
}

/** Ширина тротуара или обочины по классу улицы. */
export const sidewalk=(kind:number)=>kind<2?1.65:kind<=3?5.8:kind<7?3.1:1.04

export function roadSegment(b: Batch, decor: Decor, g: Roads, city: CityData, i: number) {
  const a=g.a[i],c=g.b[i],flags=g.attr[i],kind=roadClass(flags)
  const len=g.len[i], w=g.width[i],half=w*.5,lanes=laneCount(flags)
  if (len<.08) return
  const below=g.below(i),one=!!(flags&ONE)
  const bridge=!below&&(!!(flags&BRIDGE)||g.raised(i)),tunnel=!!(flags&TUNNEL)||below
  // Вдоль набережных остаётся минимум 2,35 м до воды. Своё
  // мощение на участке у перил дорисовывает профиль берега.
  const name=g.name(i),quay=name.includes('набережная')
  const shoulder=quay?2.02:sidewalk(kind)
  const x=g.x[a],z=g.z[a],toX=g.x[c],toZ=g.z[c]
  const u=(toX-x)/len,v=(toZ-z)/len, h=Math.atan2(u,-v)
  const off=(t:number,d:number):Vec=>({x:x+u*t-v*d,z:z+v*t+u*d})
  const point=(t:number,d:number,y:number):P3=>[x+u*t-v*d,y,z+v*t+u*d]
  const rect=(t0:number,t1:number,d0:number,d1:number,y:number,col:number,tile=GRAIN,scale=6)=>{
    if(t1<=t0 || d1<=d0)return
    b.quad(point(t0,d0,y),point(t0,d1,y),point(t1,d1,y),point(t1,d0,y),col,tile,(d1-d0)/scale,(t1-t0)/scale)
  }
  const main=kind<5, freeway=kind<=1, alley=kind>=7
  const rnd=randomSequence(i*31+123)
  const aTrim=junction(g,a),cTrim=junction(g,c)
  // Продолжение разметки в узле, с плавным скосом на поворотах.
  const ta=joint(g,i,a),tc=joint(g,i,c)
  if(bridge||below){
    b.profile=(px,pz)=>{
      const along=(px-x)*u+(pz-z)*v,side=(pz-z)*u-(px-x)*v
      const t=clamp((along+side*ta)/Math.max(.1,len+side*(ta-tc)),0,1)
      return g.level(i,t,px,pz)
    }
  }
  const corner=(atEnd:boolean,d:number,y:number)=>{
    const t=atEnd?len:0
    const offset=-d*(atEnd?tc:ta)
    return [x+u*(t+offset)-v*d,y,z+v*(t+offset)+u*d] as P3
  }
  function band(left:number,right:number,y:number,co:number,tile:number,meters=12) {
    const p0=corner(false,left,y),p1=corner(false,right,y),p2=corner(true,right,y),p3=corner(true,left,y)
    projected(b,p0,p1,p2,p3,co,tile,meters)
  }
  // Узкие служебные дороги новых кварталов имеют нулевой код числа полос.
  const service=(flags&255)===8&&!bridge&&!tunnel
  const pavement=service?0x928775:freeway?0xaaa79c:0xfff9f0
  const walkLeft=half+(below?lip:bridge?1.7:one&&main?Math.min(shoulder,2.1):shoulder)
  const walkRight=half+(below?lip:bridge?1.7:shoulder)
  const roadTex=kind===11||flags&PAVED?SLABS:ASPHALT
  const surface=kind===10?0xb59b75:tunnel?0xc2cbd8:alley?0xeeeae3:0xffffff
  if(service){
    band(-half-.58,half+.58,.03,pavement,GRAIN,4.7)
    band(-half-.23,half+.23,.051,0x696761,GRAIN,3.8)
    laneRepair(b,i,x,z,toX,toZ,.067,w)
  }else{
    band(-walkLeft,walkRight,.034,pavement,SLABS,10.8)
    band(-half-.29,half+.29,.046,0xd4cfc2,GRAIN,4)
    band(-half-.07,half+.07,.056,0x4d4b44,GRAIN,4)
  }
  if(aTrim || g.degree(a)===1) {
    b.disk(x,.029,z,half+(service?.58:Math.min(shoulder,3.8)),pavement,service?GRAIN:SLABS,10.8)
    b.disk(x,.063,z,half+.04,surface,roadTex,14)
  }
  if(cTrim || g.degree(c)===1) {
    b.disk(toX,.029,toZ,half+(service?.58:Math.min(shoulder,3.8)),pavement,service?GRAIN:SLABS,10.8)
    b.disk(toX,.063,toZ,half+.04,surface,roadTex,14)
  }

  const paint=!bridge&&!tunnel?g.courts?.paint.get(i):undefined
  // Заплата над плиткой, под основным асфальтом. Стыки скрыты в полотне.
  if(paint?.fills)for(const p of paint.fills)b.disk(p.x,.061,p.z,p.r,surface,ASPHALT,14,10)
  const startCross=!paint&&!!g.pointFlags[a] && len>aTrim+7 && !freeway && !bridge && !tunnel
  const endCross=!paint&&!!g.pointFlags[c] && len>cTrim+7 && !freeway && !bridge && !tunnel && (g.degree(c)>2 || !one)
  const begin=paint?.start??(aTrim+(startCross?5:0)),decorEnd=len-(paint?.finish??(cTrim+(endCross?5:0)))
  // Сдвигаем разметку и сигнал, сохраняем маршруты пешеходов и ключи стоянки.
  const setback=endCross?dubrovskayaStop(g,i):0
  const end=setback?len-setback-.15:decorEnd
  // Вершины асфальта остаются общими с соседними звеньями. Для прямой
  // передаём номер полосы и расстояние между зонами пересечений.
  const stripe=paint?MARKING:GRAIN
  if(paint&&!paint.inset&&!paint.taper&&roadTex===ASPHALT&&lanes&&kind<7&&end-begin>10){
    const edge=(last:boolean,d:number):Point=>{
      const t=last?len-d*tc:-d*ta
      return [...corner(last,d,.067),lanes*(.5+d/(w-.32)),(t-begin)/(end-begin)]
    }
    drape(b,[edge(false,-half),edge(false,half),edge(true,half),edge(true,-half)],surface,ROAD)
  }else band(-half,half,.067,surface,roadTex,14)
  const gaps=g.courts?.curbs.get(i)
  // Для районов с заранее рассчитанной разметкой стыки уже выверены.
  const overlaps=paint||bridge||tunnel||kind>7?[]:curbOverlaps(g,i)
  const breaks=overlaps.length?[...gaps??[],...overlaps].sort((a,b)=>a.lo-b.lo):gaps
  // Каждая сторона обрывается только на своих въездах. У проезда
  // из соседнего тайла тоже есть вырез на этой кромке.
  function rim(side:number,draw:(from:number,to:number)=>void){
    // У пересекающихся петель срез может оставить посреди асфальта
    // короткий выступ бордюра. Целые звенья на самой дуге сохраняем.
    if(paint&&(flags&LINK)&&(begin>0||end<len)&&end-begin<1.6)return
    let from=begin
    const rest=overlaps.length?1:.1
    if(breaks)for(const gap of breaks)if(gap.side===side){
      if(gap.lo>from+rest)draw(from,Math.min(end,gap.lo))
      from=Math.max(from,gap.hi)
      if(from>=end)return
    }
    if(end>from+rest)draw(from,end)
  }
  function section(t:number,d:number,y:number){
    if(paint&&(paint.inset||paint.taper))d+=(paint.inset+paint.taper*t/len)*(.5-d/w)
    return t<=0?corner(false,d,y):t>=len?corner(true,d,y):point(t,d,y)
  }
  function line(d:number, width:number,col=chalk,lo=begin,hi=end){
    // У пересечений обрезаются оба конца. Не оставляем одиночный штрих
    // размером с капот. Сквозные швы соседних звеньев остаются общими.
    if(paint&&lo>0&&hi<len&&(hi-lo<.85||end-begin<3))return
    const l=d-width*.5,r=d+width*.5
    if(hi-lo<.08||hi-lo+(lo===0?ta*d:0)-(hi===len?tc*d:0)<.06)return
    b.quad(section(lo,l,.079),section(lo,r,.079),section(hi,r,.079),section(hi,l,.079),col,col===chalk?stripe:GRAIN,width*.5,(hi-lo)/6)
  }
  let cover=-10
  if(kind<8 && end>begin) {
    if(main)for(const side of [-1,1])rim(side,(lo,hi)=>{
      line(side*(half-.28),.13,chalk,lo,hi)
      if(side>0||!paint||!(paint.inset||paint.taper))line(side*(half-.07),.14,0x474440,lo,hi)
    })
    const dash=freeway?4.6:main?2.95:2
    const space=freeway?13.5:main?8.6:7
    const step=paint?space:len/Math.max(1,Math.round(len/space))
    const phase=paint?paint.phase%step:0
    for(let n=1;n<lanes;n++){
      const d=(n/lanes-.5)*(w-.32)
      if(!one && n*2===lanes && main) {
        if(lanes>=4) { line(d-.135,.124); line(d+.135,.124) }
        else if(paint?.crossing?.next)rim(1,(lo,hi)=>line(d,.14,chalk,lo,hi))
        else line(d,.14)
      } else if (main || kind===5 || kind===6 && lanes>=3){
        for(let t=step*.5-phase;t<end+dash*.5;t+=step)
          line(d,.148,chalk,Math.max(begin,t-dash*.5),Math.min(t+dash*.5,end))
      }
    }
    if (kind>=2 && main && len>20 && end-begin>1.3 && rnd()<.63) {
      const t=begin+.5+(end-begin-1)*rnd(),d=(rnd()<.5?1:-1)*(half-.83),m=off(t,d)
      cover=t
      b.disk(m.x,.072,m.z,.43,0x807d72,GRAIN,3,12)
      b.disk(m.x,.077,m.z,.353,0x393e3d,GRAIN,3,12)
      for(let f=-.2;f<.23;f+=.105)rect(t-.215,t+.215,d+f-.015,d+f+.015,.082,0x737371)
    }
    if(paint&&!paint.inset&&!paint.taper&&i%7===2&&lanes&&w/lanes>2.88&&end-begin>38&&!(flags&TRAM)){
      const d=(i%lanes+.5)*w/lanes-half
      const a=off(begin+10,d),c=off(end-10,d)
      laneRepair(b,i,a.x,a.z,c.x,c.z,.067,1)
    }
    if(main && !freeway && end-begin>10 && len>22) {
      const sign=(paint?paint.marks&8:cTrim>3)?1:(paint?paint.marks&4:aTrim>3)?-1:0
      if(sign && (!one || sign===1)){
        const mid=sign===1?end-7:begin+7
        for(let k=0;k<lanes;k++){
          const d=half-(1-(k+.5)/lanes)*(w-(paint?paint.inset+paint.taper*mid/len:0))
          if(!one && d*sign<0)continue
          rect(mid-1.6,mid+1.6,d-.105,d+.105,.082,chalk,stripe)
          const sh=mid+sign*.8
          b.triangle(point(sh,d-sign*.58,.082),point(sh,d+sign*.58,.082),point(mid+sign*2.35,d,.082),chalk,stripe)
        }
      }
    }
  }
  function zebra(t:number){
    const shift=paint?paint.inset+paint.taper*t/len:0
    const count=Math.floor((w-shift-.2)/.98)
    for(let j=0;j<count;j++){
      const d=(j+.5-count*.5)*.98+shift*.5
      rect(t-1.65,t+1.65,d-.255,d+.255,.081,0xeee9da,stripe)
    }
  }
  function stop(t:number,side:number,signal:boolean){
    if(one && side===1)return
    const shift=paint?paint.inset+paint.taper*t/len:0
    rect(t-.15,t+.15,one||side===1?-half+.3+shift:0,one||side===-1?half-.3:0,.081,chalk,stripe)
    if(!signal)return
    // У трамвайного полотна опора стоит за путями, на тротуаре.
    // Без готовой разметки сначала пробуем угол перекрёстка. Если там
    // соседняя дорога, отходим назад вдоль своей улицы.
    for(const rim of paint?[.64,1.35,3.8,6.35,9.25,11.3]:[.64,1.35,2.4,3.8,6.35]){
      for(const along of paint?[1.2,.25,-.75,-1.7,-2.8]:[4.5,3.4,2.3,1.2,.25,-.75,-1.7,-2.8]){
        const p=off(t-side*along,-side*(half+rim))
        if(city.blocked(p.x,p.z,.14)||city.onTrack(p.x,p.z,.25)||!clearOfRoads(g,p.x,p.z,.14,i))continue
        decor.props.push({...p,kind:'signal',heading:h+(side===1?Math.PI:0),y:.035})
        return
      }
    }
  }
  if(paint){
    if(paint.marks&1)zebra(0)
    if(paint.marks&2)zebra(len)
    if(paint.crossing)zebra(paint.crossing.at)
    if(paint.crossing?.next)zebra(paint.crossing.next)
    if(paint.marks&4)stop(begin-.17,1,true)
    if(paint.marks&8)stop(end+.17,-1,true)
  }else{
    if(startCross){zebra(aTrim+2.25);stop(aTrim+4.85,1,g.pointFlags[a]===1)}
    if(endCross){
      const line=len-(setback||cTrim+4.85)
      zebra(line+2.6)
      stop(line,-1,g.pointFlags[c]===1)
    }
  }

  const entries=!bridge&&!tunnel?g.courts?.entries.get(i):undefined
  if(entries)for(const e of entries)driveway(b,point,e,half,e.side===1?walkRight:walkLeft)
  if(!freeway&&!alley&&!bridge&&!tunnel&&end>begin){
    for(const side of [-1,1]){
      if(one&&side<0)continue
      const d=(half+.16)*side
      rim(side,(from,to)=>{
        if(to-from+(from===0?ta*d:0)-(to===len?tc*d:0)<.24)return
        const n=paint||gaps?Math.ceil((to-from)/6):1
        for(let k=0;k<n;k++){
          const a=from+(to-from)*k/n,c=from+(to-from)*(k+1)/n
          b.beam(section(a,d,.109),section(c,d,.109),.185,0xaaa79c,paint?KERB:undefined)
        }
        // Решётки только у целого бордюра, в стороне от разметки, съездов
        // и трамвайного полотна. Вершины следуют за уклоном дороги.
        if(paint&&!paint.inset&&!paint.taper&&!(flags&TRAM)&&to-from>12){
          const e=side*(half-.61)
          for(let t=from+5+(i*31+(side>0?13:37))%47;t<to-5;t+=47){
            if(Math.abs(t-cover)<1.9)continue
            const m=off(t,e)
            if(!city.onTrack(m.x,m.z,1.1)&&clearOfRoads(g,m.x,m.z,.65,i)){
              rect(t-.39,t+.39,e-.195,e+.195,.077,0xffffff,DRAIN,.39)
            }
          }
        }
        const lo=side*half-.19,hi=side*half+.19
        b.quad(section(from,lo,.072),section(from,hi,.072),section(to,hi,.072),section(to,lo,.072),0x6a6561,GRAIN)
      })
    }
  }

  const span=!tunnel&&!bridge&&main&&one&&!(flags&(LINK|TRAM))?nakhimovsky(b,g,i,name,(x+toX)/2):undefined
  const trolley=main&&cableStreets.has(name)&&!noAcademicTrolley(name,(x+toX)/2,(z+toZ)/2)
  if(!tunnel && (flags&TRAM&&!city.onTrack(x,z,2) || trolley)){
    const cable=0x454746
    for(const side of one?[1]:[-1,1]){
      const d=side*(half-Math.min(half*.56,2.1)),rim=side*(half+.87)
      const mid=len*.5
      for(const delta of flags&TRAM?[0]:[-.3,.3]){
        const middle=point(mid,d+delta,5.86)
        b.beam(corner(false,d+delta,5.96),middle,.032,cable)
        b.beam(middle,corner(true,d+delta,5.96),.032,cable)
      }
      if(len>17){
        const t=Math.max(aTrim+.7,len*.21/Math.max(1,Math.round(len/26)))
        if(t<len-cTrim-1.3){
          const x=point(t,rim,.04)
          const mount=point(t,rim,6.17)
          const cross=point(t,d-side*.68,6.11)
          b.beam(x,point(t,rim,6.85),.109,0x646869)
          b.beam(mount,cross,.057,0x484d50)
          b.beam(point(t,rim,6.75),point(t,d,6.12),.042,0x626264)
          for(const delta of [-.3,.3]){
            const p=point(t,d+delta,5.88)
            b.box(p[0],p[1],p[2],.067,.24,.086,cable)
          }
        }
      }
    }
  }
  if(freeway && one && !bridge && !tunnel && !(flags&LINK)){
    const d=-half-.42
    for(const y of [.53,.72])b.beam(corner(false,d,y),corner(true,d,y),.16,0x9ca4a3)
    const n=Math.ceil(len/5.6)
    for(let k=0;k<n;k++){
      const p=point((k+.5)*len/n,d-.08,0)
      b.box(p[0],p[1],p[2],.14,.82,.16,0x707676,h)
      if(k%2===0)b.box(p[0],p[1]+.82,p[2],.16,.11,.08,0xf5c1a6,h)
    }
  }
  if(main && !alley && !tunnel && !bridge && !(flags&LINK) && len>24 && lanes>=3 &&
      (freeway?i%17===2&&ringEdge(g,i):g.name(i)!=='' && i%11===3 && Math.hypot(x,z)<9700)){
    const where=len*.54
    const width=Math.min(half-.11,6.65),base=freeway?5.86:6.37,top=base+width*.21
    const over=freeway?top+.31:top+.12
    const row=7-overheadSign(g,i)
    const farSide=one?1:1.55
    const rim=half+farSide
    const beam=freeway?.22:.048
    b.beam(point(where,-rim,over),point(where,rim,over),beam,0x767b78)
    if(!freeway)b.beam(point(where,-rim,base),point(where,rim,base),.027,0x616465)
    for(const side of [-1,1]){
      b.beam(point(where,side*rim,0),point(where,side*rim,over+.12),freeway?.33:.153,0x7d817c)
      b.beam(point(where,side*width,base),point(where,side*width,over),.073,0xc0c0b9)
      const back=one&&side===-1&&freeway
      const strip=side===-1&&!freeway?7-((i+2)%6):row
      b.quad(point(where,-width*side,base),point(where,width*side,base),
        point(where,width*side,top),point(where,-width*side,top),back?0x686b6b:white,back?GRAIN:ADVERT,.996,.12,.002,strip*.125+.0025)
    }
  }
  if(below){
    tube(b,g,i,corner)
    b.profile=undefined
    return
  }
  // Несколько сантиметров в начале пандуса нужны для профиля,
  // но боковые перила тут пересекали примыкающую набережную.
  if(bridge&&(g.name(i)==='Крымский мост'||flags&BRIDGE&&sharedDeck(g.name(i),x,z)||
      !(flags&BRIDGE)&&Math.max(g.y[a],g.y[c])<.58)){
    b.profile=undefined
    return
  }
  if(bridge) {
    for(const sign of [-1,1]) {
      const d=sign*walkRight
      const a0=corner(false,d,.03),a1=corner(false,d,-1.34),c0=corner(true,d,.03),c1=corner(true,d,-1.34)
      if(sign===-1)b.quad(a0,c0,c1,a1,0x99978c,GRAIN)
      else b.quad(c0,a0,a1,c1,0x99978c,GRAIN)
      if(!one||sign===1) {
        for(const y of [.22,.88,1.12]){
          const top=point(0,d,y),bottom=point(len,d,y)
          b.beam(top,bottom,y>.3?.094:.36,0x727978)
        }
        for(let j=0;j<len;j+=3.1) {
          const p=off(j,d)
          b.box(p.x,.035,p.z,.19,1.09,.21,0x686f6c,h)
        }
      }
    }
    const middle=off(len*.5,0)
    const railway=railCut(middle.x,middle.z)||railCut(x,z)||railCut(toX,toZ)
    const floor=railway?-.73:-1.34
    const left=corner(false,-walkLeft,floor),right=corner(false,walkRight,floor)
    b.quad(left,corner(true,-walkLeft,floor),corner(true,walkRight,floor),right,0x635f59,GRAIN,1,len/9)
    if(railway){
      const count=Math.ceil((walkLeft+walkRight)/2.3)
      for(let k=0;k<count;k++){
        const d=(k+.5)*(walkLeft+walkRight)/count-walkLeft
        b.beam(corner(false,d,-1),corner(true,d,-1),.6,0x595a57)
      }
      for(const s of [-1,1]){
        const d=s*(walkRight+.035)
        b.beam(corner(false,d,-.19),corner(true,d,-.19),.17,0xcac6b9)
        b.beam(corner(false,d,-1.22),corner(true,d,-1.22),.13,0x565854)
      }
    }
    b.profile=undefined
    const deck=g.y[a]
    if(railway&&len>13&&!fairway(x,z)){
      for(const t of [.5,.64,.36]){
        const p=g.point(i,t)
        if(support(b,decor,g,city,p.x,p.z,h,w+2.7,p.y))break
      }
    }else if(deck>=4.5 && a%3===0 && !fairway(x,z) && !city.onTrack(x,z,w*.42) && !g.nearest({x,z},w*.38+4,id=>!g.raised(id)||g.below(id))){
      b.level=ground(x,z)
      b.box(x,-5.7,z,w*.35,deck+4.4,1.7,0x85857e,h)
      b.box(x,deck-2.24,z,w*.8,.97,2.4,0xa5a39a,h)
      b.level=null
    }
  }
  if(len<5 || bridge || tunnel || kind>7 || flags&LINK) return
  const outside=(t:number,d:number,r:number)=>{
    const p=off(t,d)
    return !onPlaza(p.x,p.z) && !inPassage(p.x,p.z,r+6.78) && !city.blocked(p.x,p.z,r) && !city.onPath(p.x,p.z,r,true) && !city.onTrack(p.x,p.z,r) && clearOfRoads(g,p.x,p.z,r,i) ? p:null
  }
  const lamp=(t:number,d:number,heading:number)=>{
    const p=outside(t,d,.41)
    if(!p)return
    const light:Prop={...p,kind:'lamp',heading,y:.034}
    if(span&&!gaps?.some(r=>r.side===1&&t>=r.lo&&t<=r.hi))light.wires=span(t/len)
    decor.props.push(light)
  }
  for(const s of [-1,1]) {
    if(s<0 && one && main) continue
    const inward=h+(s>0?Math.PI/2:-Math.PI/2)
    if(freeway) {
      if(len>21) lamp(len*.32,s*(half+.98),inward)
      rnd() // Сохраняем последовательность второй стороны после удаления случайного щита.
      continue
    }
    if(len>13 && (main||rnd()<.6)) {
      const n=Math.max(1,Math.round(len/(main?26:33)))
      for(let j=0;j<n;j++){
        const t=(j+.21)*len/n
        if(t<aTrim+1 || t>len-cTrim-1)continue
        lamp(t,s*(half+.87),inward)
      }
    }
    // Липы вдоль Тверской вернулись в 2016 году. Сохраняем скверы
    // и отдельные деревья, отмеченные непосредственно в архиве.
    if(len>12 && !alley && g.name(i)!=='Тверская улица') {
      for(let j=6+rnd()*3;j<len-2;j+=9+rnd()*4) {
        if(j<aTrim+2 || j>len-cTrim-2 || rnd()>.7)continue
        const offset=2.35+rnd()*2.2
        const p=outside(j,s*(half+offset),1.37)
        if(p && Math.hypot(p.x+533,p.z+988)>27){
          const pavingAngle=paint&&offset+.89<shoulder&&!city.onPath(p.x,p.z,.89)?h:undefined
          decor.plants.push({...p,r:2.5+rnd()*2.3,seed:(i*17+Math.floor(j*7))|0,pavingAngle})
        }else if(i===279127&&entries?.some(e=>e.side===s&&Math.abs(e.at-j)<e.half)){
          // Въезд на Ферсмана вытеснил дерево. Сохраняем посев и ключи стоянки дальше по улице.
          rnd()
        }
      }
    }
    if(len>18 && decorEnd-begin>13) {
      // Места уличных предметов задаёт архив. Пропускаем прежние выборы
      // положения, типа и щита, чтобы не менять ключи припаркованных машин.
      rnd()
      rnd()
      if(main)rnd()
      if(!alley && rnd()<.78) {
        const d=s*(half+1.1+rnd()*1.75)
        const p=outside(begin+1,d,.3),q=outside(decorEnd-1,d,.3)
        if(!paint && p && q && outside(len*.5,d,.3))decor.walks.push({a:p,b:q,style:1+Math.floor(rnd()*7),phase:rnd()})
      }
      if(rnd()<(kind>=4?.74:.33)&&!dubrovkaPassage(g,i)) {
        const shift=half+(main?1.15:.45)
        // Сохраняем ключи стоянки за переходом. Пропущенное место
        // тоже расходует свои случайные числа для второй стороны.
        const parking=paint?.crossing
        for(let j=(parking?.parkFrom??begin)+4.3;j<(parking?.parkTo??decorEnd)-3;j+=6.2) {
          if(rnd()<.4)continue
          const d=s*shift
          const p=outside(j,d,1.04)
          if(!p || !outside(j-2.2,d,.91) || !outside(j+2.2,d,.91))continue
          const kind=parkedModels[Math.floor(rnd()*parkedModels.length)]
          const color=paints[Math.floor(rnd()*paints.length)],heading=h+(s===-1?Math.PI:0)+rnd()*.045-.022
          if(parking&&(j<begin+4.3||j>=end-3))continue
          if([0,-2.09,2.09].some(t=>city.onPath(p.x+Math.sin(heading)*t,p.z-Math.cos(heading)*t,.51)))continue
          decor.cars.push({...p,kind,key:parkingKey(p.x,p.z),color,heading,y:groundY})
        }
      }
    }
  }
}
