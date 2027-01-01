import {eachWall} from './architecture.ts'
import {profQuarterBuilding} from './prof-quarter.ts'
import {serviceCentre} from './novocheryomushkinskaya-23k5.ts'
import {kanatchikovoStoreHouse} from './kanatchikovo-store.ts'
import {profSquare} from './prof-square.ts'
import {temple} from './hram-troitsy.ts'
import {metroPavilion} from './metro-pavilions.ts'
import {gagarinBuilding} from './gagarin-houses.ts'
import {manor} from './usadba-cheryomushki.ts'
import {kanatchikovoBox} from './kanatchikovo-box.ts'
import {kanatchikovoOffice} from './kanatchikovo-office.ts'
import {novyeHomes} from './profsoyuznaya-58.ts'
import {kanatchikovoStation} from './kanatchikovo-station.ts'
import {loopHouse} from './cheryomushki-loop.ts'
import {leninskyQuarter} from './leninsky-quarter.ts'
import {terrace} from './shvernika-11.ts'
import {schoolLaneHall} from './school-lane.ts'
import {hospital} from './kanatchikova.ts'
import {vectorHouse} from './babushkina-10.ts'
import {cheryomushkiBuilding} from './cheryomushki-houses.ts'
import {southBuilding} from './cheryomushki-south.ts'
import {brickOffice} from './novocheryomushkinskaya-brick.ts'
import {kanatchikovoHome} from './kanatchikovo-homes.ts'
import {kotlovkaEastBuilding} from './kotlovka-east.ts'
import {ulyanova10} from './ulyanova-10.ts'
import {courtyardPassages} from './courtyard-passages.ts'
import {vavilova48} from './vavilova-48.ts'
import {frontage,storefronts} from './storefronts.ts'
import {institute} from './vavilova-32.ts'
import {dubrovkaThree} from './dubrovka-three.ts'
import {tower26} from './cheryomushkinskaya-26k3.ts'
import {babushkinaHouse} from './babushkina.ts'
import {academyGarage} from './vavilova-21.ts'
import {dietBlock} from './cheryomushkinskaya-11.ts'
import {kedrovaHouse} from './kedrova-six.ts'
import {northBuilding} from './petro-north.ts'
import {petroBuilding} from './petro.ts'
import {kiosk} from './kiosks.ts'
import {kosyginaHouse} from './kosygina-6.ts'
import {kapitoly} from './kapitoly.ts'
import {moskvaStore} from './moskva-store.ts'
import {academicOffice} from './academic-offices.ts'
import {heroesMuseum} from './heroes-museum.ts'
import {redOffice} from './red-office.ts'
import {sevastopolets} from './sevastopolets.ts'
import {zelinsky} from './leninsky-47.ts'
import {morozko} from './morozko.ts'
import {kosygina8} from './kosygina-8.ts'
import {slab} from './shvernika-15.ts'
import {novator} from './novator.ts'
import {rioMall} from './rio.ts'
import {workshop} from './academic-workshop.ts'
import {vavilovaHip} from './vavilova-hips.ts'
import {oceanInstitute} from './okeanologii.ts'
import {isFillingStation} from '../world/academic-fuel.ts'
import {gasStation} from './academic-fuel.ts'
import {gubkinHall} from './gubkin-65.ts'
import {academicBuilding} from './academic.ts'
import {garageRows} from './garage-rows.ts'
import {steklovInstitute} from './gubkina-8.ts'
import {school} from './schools.ts'
import {ferro} from './ferro.ts'
import {novoBuilding} from './cheryomushki-south-03.ts'
import {ground} from '../world/relief.ts'
import {portico,gnezdnik,savvin,georgiev} from '../world/portico.ts'
import {apartments,mappedDoors,wallTone} from './residential.ts'
import {tverskaya} from './tverskaya.ts'
import {cemi} from './cemi.ts'
import {inFeature,RESIDENTIAL,STUDY,OUTLINE_2010,TOWER,CURRENT,GARAGE,EDUCATION,NURSERY,COLLEGE,RETAIL,SKYBRIDGE} from '../world/houses.ts'
import { area, clamp, inside, randomSequence, type Ring } from '../math.ts'
import {drivable,type Roads} from '../world/roads.ts'
import type {Address} from './plates.ts'
import type { Feature,CityData } from '../world/tiles.ts'
import { Batch, EMPIRE, STALIN, BRICK, PANEL, WINDOWS, BRICK_WINDOWS, METAL, GLASS, SHOPS, GRAIN, FELT, BANNER, rgb, tint, white, type P3 } from './batch.ts'

const ivory=0xefe3c9
const walls=[EMPIRE,STALIN,BRICK,PANEL,BRICK,PANEL,GLASS,METAL]
const faces=[
  [0xffe6c6,0xfffcf5,0xe7eeed,0xe0fbfc,0xd5efdc,0xfad3c5,0xf4eeff],
  [0xfff5dc,0xfce7d7,0xf8f2ed,0xf2fbfe],
  [0xf8eadb,0xdead90,0xffe8c9,0xcac9b9],
  [0xfff3de,0xd0e6f4,0xe9e5d7,0xfffaff,0xebe0cb],
  [0xa39387,0xb9bec1,0xdaaa95],
  [0xd6e0e1,0xbac7aa,0xefddb0,0xdbc0aa],
  [0xfdf4e6,0xdce9fe,0xfff9f2],
  [0xc6cab9,0x909795,0xa7967a]
]
const roofs=[0x697b7a,0x52736d,0x79918c,0x73787c,0x858883,0x59666e,0x8c5142,0xa45942,0x537a68,0x5c7063]
const trim=[0xd9cbb4,0xd4c0a5,0xb5a79a,0xaaa79c,0x777879,0x827974,0x9ca8a9,0x626461]

function ordered(p: Ring) {
  if(area(p)>0) return p
  const out=[]
  for(let i=p.length-2;i>=0;i-=2) out.push(p[i],p[i+1])
  return out
}

function pitched(b: Batch,p: Ring,h: number,col: number) {
  if(p.length!==8) return false
  let j=0
  const len=(i:number)=>Math.hypot(p[i]-p[(i+2)%8],p[i+1]-p[(i+3)%8])
  if(len(2)>len(0)) j=2
  const w=len(j),d=len(j+2)
  if(d<3 || w<4 || Math.abs(d-len((j+6)%8))>d*.28 || Math.abs(w-len(j+4))>w*.24) return false
  const v=(i:number):P3=>[p[(j+2*i)%8],h,p[(j+2*i+1)%8]]
  const a=v(0), c=v(1),e=v(2),f=v(3)
  const k=Math.min(d*.34/w,.32)
  const dy=clamp(d*.18,1,3.8)
  const x=(a[0]+f[0])*.5,z=(a[2]+f[2])*.5,dx=(c[0]+e[0])*.5-x,dz=(c[2]+e[2])*.5-z
  const r:P3=[x+dx*k,h+dy,z+dz*k],s:P3=[x+dx*(1-k),h+dy,z+dz*(1-k)]
  b.quad(c,a,r,s,col,METAL,w/10,d/17)
  b.quad(f,e,s,r,col,METAL,w/10,d/17)
  b.triangle(e,c,s,col,METAL,d/10,d/17)
  b.triangle(a,f,r,col,METAL,d/10,d/17)
  b.strip(r[0],r[2],s[0],s[2],r[1]+.045,s[1]+.045,.18,0x969797)
  return true
}

function bevel(b: Batch,p: Ring,h: number, rise: number,col:number) {
  const ring:number[]=[]
  for(let i=0;i<p.length;i+=2) {
    const j=(i+2)%p.length, k=(i+p.length-2)%p.length
    const a=p[i],z=p[i+1],dx=p[j]-a,dz=p[j+1]-z,ex=a-p[k],ez=z-p[k+1]
    const d=Math.hypot(dx,dz)||1,e=Math.hypot(ex,ez)||1
    const shift=Math.min(1.9,d*.28,e*.28)
    ring.push(a-(dz/d+ez/e)*shift,z+(dx/d+ex/e)*shift)
  }
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2) {
    const w=Math.hypot(p[i]-p[j],p[i+1]-p[j+1])
    b.quad([p[i],h,p[i+1]],[p[j],h,p[j+1]],[ring[j],h+rise,ring[j+1]],[ring[i],h+rise,ring[i+1]],col,METAL,w/10,.33)
  }
  b.plane(ring,h+rise,col,METAL,10)
  b.plane(p,h-.02,col,METAL,10)
}

function serviceRoof(b:Batch,p: Ring,house: Feature,h:number,angle:number,amount:number,rnd:()=>number) {
  const cs=Math.cos(angle),sn=Math.sin(angle)
  for(let i=0;i<amount;i++) {
    const x=house.minX+2+rnd()*(house.maxX-house.minX-4),z=house.minZ+2+rnd()*(house.maxZ-house.minZ-4)
    if(!inFeature(house,x,z) || !inside(x-2,z-2,p) || !inside(x+2,z+2,p))continue
    const s=rnd()
    if(s<.23) {
      b.box(x,h,z,3.3,1.52,2.4,0xb8aa98,angle,0x55595a)
      b.box(x,h+1.52,z,3.53,.14,2.61,0x8f8e84,angle,0x6a7377)
      b.box(x-1.6*cs,h+1.6,z-1.6*sn,.09,3.2,.09,0x595953)
      b.box(x-1.6*cs,h+4.35,z-1.6*sn,1.25,.04,.05,0xa6a7a4,angle)
    } else if(s<.61) {
      b.box(x,h,z,2.8,.22,1.52,0x3b4141,angle)
      b.box(x,h+.22,z,2.57,.79,1.3,0xadb1a9,angle,0xd6d2c8)
      for(let j=-1;j<=1;j+=2){
        b.disk(x+.66*j*cs,h+1.02,z+.66*j*sn,.47,0x383c3d,undefined,12,10)
        b.disk(x+.66*j*cs,h+1.03,z+.66*j*sn,.13,0x797d7d,undefined,12,6)
      }
    } else {
      b.box(x,h,z,1.7,1.25,.81,house.style<3?0xa36954:0xa8a496,angle)
      b.box(x,h+1.25,z,1.84,.12,.92,0x545258,angle,0xb5b0a7)
      b.box(x,h+1.37,z,1.51,.05,.54,0x404040,angle)
    }
  }
}

function paint(f:Feature) {
  const color=faces[f.style][f.seed%faces[f.style].length]
  return wallTone(f,color)
}
function roofPaint(f:Feature){
  const color=roofs[f.seed%roofs.length]
  return f.house?.cover?rgb(color).clone().lerp(rgb(f.house.cover),.74).getHex():color
}

/** Здание стоит горизонтально. По низу идёт цоколь до грунта
 * с нижней стороны улицы. Обе половины дома с аркой — на одной плите. */
function foundation(b:Batch,f:Feature){
  const h=f.house
  let origin:{x:number;z:number}=f
  if(h&&h.flags&STUDY){
    if(h.street==='Тверская улица'){
      if(h.no==='15')origin=portico
      if(h.no==='4')origin=georgiev
      if(h.no==='6 с1')origin=savvin
    }
    if(h.street==='Тверская улица'&&h.no==='17'||h.street==='Тверской бульвар'&&h.no==='28')origin=gnezdnik
  }
  const base=ground(origin.x,origin.z)
  let bottom=base
  for(let i=0;i<f.p.length;i+=2)bottom=Math.min(bottom,ground(f.p[i],f.p[i+1]))
  b.level=base
  const depth=base-bottom+.37
  b.walls(f.p,-depth,depth-.075,0x867969,GRAIN,7,Math.max(depth/5,.16))
  if(f.holes)for(const ring of f.holes)b.walls(ring,-depth,depth-.075,0x867969,GRAIN,7,.25,undefined,true)
  return base
}
// Основной контур остаётся в физике. Геометрию фасада подменяем только для
// сверенного корпуса, у которого совпали номер, улица и ключ OSM.
const landmarks=new Map([
  [33058,'улица Академика Королёва 15 к1'],[25050,'проспект Мира 111'],
  [53765,'Красная площадь 3'],[146,'Красная площадь 1'],[57955,'Театральная площадь 1']
])
const custom=(f:Feature)=>!!(f.house&&((f.house.flags&TOWER)||f.house.flags&STUDY&&
  landmarks.get(f.seed)===f.house.street+' '+f.house.no))
// В плане попадаются одинаковые короткие ключи, поэтому сверяем и адрес.
const academicSites=new Map<number,[string,string,typeof novator]>([
  [54547,['улица Кедрова','5А',novator]],
  [4841,['улица Кедрова','8 к1',academicOffice]],
  [54101,['улица Кржижановского','14 к1',academicOffice]],
  [40213,['Большая Черёмушкинская улица','24 к3',heroesMuseum]],
  [9368,['Большая Черёмушкинская улица','38',sevastopolets]],
  [54514,['улица Кедрова','7А',morozko]],
  [15276,['проспект 60-летия Октября','15Б',workshop]]
])
// Назначение из плана имеет приоритет и над типовым фасадом, и над
// витринами. Одинаковая развилка для ближнего и дальнего планов.
function purpose(b:Batch,f:Feature,world?:CityData,plates?:Address[]){
  if(oceanInstitute(b,f,plates))return true
  // У трёх новых контуров есть план, а сведений о дверях и вывесках нет.
  if(kosygina8(b,f,plates))return true
  if(f.planOnly&&f.house&&(f.house.flags&OUTLINE_2010)){
    skyline(b,f)
    return true
  }
  if(tower26(b,f,plates))return true
  if(dubrovkaThree(b,f,plates))return true
  if(serviceCentre(b,f,plates))return true
  if(babushkinaHouse(b,f,plates))return true
  if(temple(b,f,plates))return true
  if(dietBlock(b,f,plates))return true
  if(manor(b,f,plates))return true
  if(kedrovaHouse(b,f,plates)||northBuilding(b,f,plates)||hospital(b,f,plates))return true
  if(novyeHomes(b,f,plates))return true
  if(metroPavilion(b,f,plates)||gagarinBuilding(b,f,plates)||profSquare(b,f,plates))return true
  if(terrace(b,f,plates))return true
  if(leninskyQuarter(b,f,plates))return true
  if(loopHouse(b,f,plates))return true
  if(moskvaStore(b,f,plates))return true
  if(vectorHouse(b,f,plates))return true
  if(redOffice(b,f,plates))return true
  if(brickOffice(b,f,plates))return true
  // Низкие корпуса известны только в плане. У них нет подтверждения балконов, вывесок и оборудования.
  const brick=f.house?.material===1
  if(kosyginaHouse(b,f,plates))return true
  if(f.planOnly&&f.style!==7&&!f.volumes&&!f.holes&&
    ((!f.house?.levels&&f.height<5)||(brick&&f.house?.levels===2))){
    const {p,height:h}=f,c=paint(f)
    b.walls(p,-.12,.54,0x897e70,GRAIN)
    eachWall(b,p,(a,w)=>a.panel(0,.42,0,w,h-.61,tint(c,.73),
      w<1.8?GRAIN:brick?BRICK_WINDOWS:WINDOWS,Math.max(1,Math.round(w/3.15)),f.house?.levels||1,0,0,c))
    b.walls(p,h-.19,.19,0xa69e90,METAL)
    b.plane(p,h,0x908e88,FELT)
    return true
  }
  if(vavilova48(b,f,plates))return true
  const flags=f.house?.flags??0
  if(cemi(b,f,plates))return true
  if(flags&CURRENT&&f.house){
    if(kiosk(b,f,plates))return true
    const site=academicSites.get(f.seed)
    if(site&&site[0]===f.house.street&&site[1]===f.house.no){
      site[2](b,f,plates)
      return true
    }
  }
  if(steklovInstitute(b,f,plates))return true
  if(slab(b,f,plates))return true
  if(ulyanova10(b,f,plates))return true
  if(schoolLaneHall(b,f,!!plates))return true
  if(institute(b,f,plates))return true
  if(novoBuilding(b,f,plates))return true
  if(ferro(b,f,plates))return true
  if(flags&GARAGE)garageRows(b,f,plates,world)
  else if(zelinsky(b,f,plates))return true
  else if(flags&EDUCATION){
    const label=flags&COLLEGE?(f.house?.street==='Профсоюзная улица'?'ИНСТИТУТ':'КОЛЛЕДЖ'):
      f.height<5||!f.house?.no&&f.height<10?'':undefined
    school(b,f,!!(flags&NURSERY),plates,label,world)
  }else return academyGarage(b,f,plates)
  return true
}

// Галереи на Вавилова опираются на соседние корпуса.
// Высота просвета оценочная. Замыкаем низ треугольниками от центра.
function skybridge(b:Batch,f:Feature){
  // Для 11 с1 высота дана до верха всего здания, два нижних уровня открыты.
  const levels=f.house?.levels||1,skip=f.minLevel??0
  const offset=f.height*skip/levels
  const p=ordered(f.p),h=f.height-offset
  b.level=ground(f.x,f.z)+(skip?offset:5.2)
  b.walls(p,0,.32,0x787777,GRAIN)
  b.walls(p,.32,h-.56,0x96a6a6,GLASS,8,(levels-skip)*.25)
  b.walls(p,h-.24,.24,0x86877f,METAL)
  b.plane(p,h,roofPaint(f),FELT)
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    b.triangle([f.x,0,f.z],[p[j],0,p[j+1]],[p[i],0,p[i+1]],0x787777,GRAIN)
  }
  b.level=null
}

export function farBuilding(b:Batch,f:Feature,world?:CityData) {
  if(custom(f)||kapitoly(b,f))return
  if((f.house?.flags??0)&SKYBRIDGE)return skybridge(b,f)
  if(kanatchikovoStoreHouse(b,f))return
  if(isFillingStation(f))return gasStation(b,f)
  if(kotlovkaEastBuilding(b,f))return
  if(cheryomushkiBuilding(b,f)||rioMall(b,f)||kanatchikovoStation(b,f)||kanatchikovoBox(b,f)||kanatchikovoOffice(b,f))return
  if(profQuarterBuilding(b,f))return
  if(southBuilding(b,f)||kanatchikovoHome(b,f))return
  const first=b.index.length
  foundation(b,f)
  f=gubkinHall(b,f)
  if(!purpose(b,f,world))skyline(b,f)
  if(f.arcade)courtyardPassages(b,first,f)
  b.level=null
}
function skyline(b:Batch,f:Feature){
  if(academicBuilding(b,f)||petroBuilding(b,f))return
  if(f.volumes)return sections(b,f,false)
  if(apartments(b,f))return
  if(tverskaya(b,f,[],true))return
  const {style,p,height:h}=f
  const c=paint(f)
  const floors=f.house?.levels||Math.max(1,Math.round(h/(style<2?3.7:3.05)))
  const hip=vavilovaHip(b,f)
  b.walls(p,-.16,h+(hip ? .16 : .3),tint(c,.6),walls[style],style===6?14.8:12.48,floors*.25,c)
  if(!hip)b.plane(p,h+.14,roofPaint(f),undefined,12,0,0,f.holes)
}

export function building(b: Batch,f: Feature,roads:Roads,plates:Address[],world?:CityData) {
  if(custom(f)||kapitoly(b,f,plates))return
  if((f.house?.flags??0)&SKYBRIDGE)return skybridge(b,f)
  if(kanatchikovoStoreHouse(b,f,true))return
  if(isFillingStation(f))return gasStation(b,f,plates)
  if(kotlovkaEastBuilding(b,f,plates))return
  if(cheryomushkiBuilding(b,f,plates)||rioMall(b,f,plates)||kanatchikovoStation(b,f,plates)||kanatchikovoBox(b,f,plates)||kanatchikovoOffice(b,f,plates))return
  if(profQuarterBuilding(b,f,plates))return
  if(southBuilding(b,f,plates)||kanatchikovoHome(b,f,plates))return
  const offset=plates.length,first=b.index.length
  const y=foundation(b,f)
  f=gubkinHall(b,f,plates)
  if(!purpose(b,f,world,plates)){
    const shops=frontage(f)
    details(b,f,roads,plates,!!shops)
    if(shops)storefronts(b,shops,plates)
    mappedDoors(b,f,plates)
  }
  if(f.arcade)courtyardPassages(b,first,f,plates,offset)
  for(let i=offset;i<plates.length;i++)plates[i].y+=y
  b.level=null
}
/** Пол первого этажа совпадает с тротуаром. На крутом склоне вход
 * оказался бы на высоком цоколе или под землёй. */
function atStreet(b:Batch,x:number,z:number,dx:number,dz:number){
  const level=b.level??ground(x,z)
  for(const side of [-1,0,1])if(Math.abs(level-ground(x+dx*side,z+dz*side))>1.5)return false
  return true
}
function details(b: Batch,f: Feature,roads:Roads,plates:Address[],retail:boolean) {
  if(academicBuilding(b,f,plates)||petroBuilding(b,f,plates))return
  if(f.volumes)return sections(b,f,true)
  if(apartments(b,f,plates))return
  if(tverskaya(b,f,plates))return
  const p=ordered(f.p), id=f.seed, style=f.style, h=f.height, rnd=randomSequence(id)
  const facade=walls[style], c=paint(f)
  const classic=style<=1, shed=style===7, low=style===5 || shed
  const hip=!f.holes && (f.house?.roof?f.house.roof!==1:classic || style===5 || (style===2 && h<18))
  const roof=roofPaint(f)
  const hasVavilovaHip=vavilovaHip(b,f)
  const topTrim=trim[style]
  const flags=f.house?.flags??0
  const permitRetail=!f.planOnly&&(flags&CURRENT?!!(flags&RETAIL):!(flags&RESIDENTIAL)||Math.hypot(f.x,f.z)<2800)
  const hasShop=!retail && permitRetail && !low && h>7 && style!==4 && f.house?.levels!==1 &&
    Math.hypot(f.x,f.z)<7400 && (id%4!==0 || classic)
  const base=hasShop?Math.min(h*.45,4.4):.46
  const floors=f.house?.levels?Math.max(1,f.house.levels-Number(hasShop)):
    Math.max(1,Math.round((h-base)/(classic?3.7:3.05)))
  const border=classic?.44:.25
  const dark=tint(c,.49)
  let longest=0, angle=0
  b.walls(p,-.12,.6,0x8e8477,GRAIN)
  if(f.holes)for(const ring of f.holes){
    b.walls(ring,-.1,h+.16,dark,facade,12.48,(floors+Number(hasShop))*.25,c,true)
    b.walls(ring,h-.26,.32,topTrim,undefined,10,1,undefined,true)
  }
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2) {
    const ax=p[i],az=p[i+1],bx=p[j],bz=p[j+1]
    const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
    if(len<.08) continue
    const nx=-dz/len,nz=dx/len, dir=Math.atan2(dz,dx)
    if(len>longest) {longest=len;angle=dir}
    const x=(ax+bx)/2,z=(az+bz)/2
    const main=hasShop&&len>8?roads.nearest({x,z},48,drivable):null
    const store=!!main && nx*(main.x-x)+nz*(main.z-z)>main.distance*.52 && (classic || rnd()<.75)
    const width=Math.max(1,Math.round(len/(style===6?3.7:3.12)))/4
    const tile=len<1.58?GRAIN:facade
    const y=store?base:.46
    const levelCount=store?floors:floors+(hasShop?1:0)
    b.quad([ax,y,az],[bx,y,bz],[bx,h,bz],[ax,h,az],store?tint(c,.84):dark,tile,
      shed?len/7:width,low?levelCount*.25:levelCount*.25,0,0,c)
    if(store) {
      const stores=Math.max(1,Math.round(len/15))
      const awnings=[0xa33027,0x20533d,0x263e65,0x9f4432]
      let row=Math.floor(4*rnd())
      b.box(x+nx*.15,y-.14,z+nz*.15,len+.05,.25,.58,ivory,dir)
      for(let s=0;s<stores;s++){
        if(s)row=(row+1+Math.floor(rnd()*3))%4
        const part=len/stores
        const u=ax+(s+.5)*dx/stores,v=az+(s+.5)*dz/stores
        const point=(k:number,rise:number,depth=0):P3=>[u+dx*k/len+nx*depth,rise,v+dz*k/len+nz*depth]
        const end=part*.5
        if(s>0)b.box(ax+dx*s/stores,.03,az+dz*s/stores,.38,y,.55,topTrim,dir)
        if(!atStreet(b,u+nx,v+nz,dx/len*end,dz/len*end)){
          b.quad(point(-end,.06),point(end,.06),point(end,y),point(-end,y),dark,facade,Math.max(1,Math.round(part/3.12))/4,.25,0,0,c)
          continue
        }
        b.quad(point(-end,.06),point(end,.06),point(end,y),point(-end,y),white,SHOPS,.995,.242,.002,.25*row+.004)
        if(part>10 && (row===0 || rnd()<.25)){
          const main=awnings[row],span=Math.min(10.2,part*.8)
          const right=span*.5,edge=y-1.42
          b.quad(point(-right,edge,1.33),point(right,edge,1.33),point(right,edge+.59,.01),point(-right,edge+.59,.01),main)
          b.box(u+nx*1.33,edge-.21,v+nz*1.33,span,.22,.07,main,dir)
          for(let l=-right+.24;l<right-.3;l+=.98) {
            b.quad(point(l,edge+.01,1.34),point(l+.32,edge+.01,1.34),point(l+.32,edge+.6,.02),point(l,edge+.6,.02),ivory)
            b.quad(point(l,edge-.2,1.369),point(l+.32,edge-.2,1.369),point(l+.32,edge,1.369),point(l,edge,1.369),ivory)
          }
        }
      }
    } else if(!f.planOnly && !retail && !f.entrances && !f.estimatedDoors && !shed && len>9 && len<89 && h>3.1 &&
      atStreet(b,x+dx*.16+nx,z+dz*.16+nz,dx/len,dz/len)) {
      const offset=dx*.16, side=dz*.16
      const u=x+offset+nx*.055,v=z+side+nz*.055
      const frame=classic?0x523e32:0x344c51
      b.box(u,.04,v,2.25,2.74,.22,topTrim,dir)
      b.box(u+nx*.11,.05,v+nz*.11,1.94,2.53,.17,frame,dir)
      for(const s of [-1,1]){
        const a=u+dx/len*.47*s,b0=v+dz/len*.47*s
        b.box(a+nx*.19,.68,b0+nz*.19,.795,1.68,.04,0x27323a,dir)
        b.box(a+nx*.22,1.67,b0+nz*.22,.78,.68,.014,0x465964,dir)
        b.box(a+nx*.25-dx/len*.3*s,.96,b0+nz*.25-dz/len*.3*s,.04,.45,.045,0xd7b879,dir)
      }
      b.box(u+nx*.67,2.66,v+nz*.67,2.56,.18,1.62,0x57534f,dir,0x6e7877)
      b.box(u+nx*.29,.02,v+nz*.29,2.59,.13,.86,0x89857d,dir,0xb7af9c)
    }
    if(!f.planOnly&&!low&&len>13&&h>6.1&&!hasVavilovaHip){
      const offset=3.1/len
      const mark={x:ax+dx*offset+nx*.38,z:az+dz*offset+nz*.38}
      const near=roads.nearest(mark,41,(id,flags)=>!!roads.title[id]&&drivable(id,flags))
      if(near&&nx*(near.x-mark.x)+nz*(near.z-mark.z)>near.distance*.69){
        const street=roads.name(near.id)
        const no=f.house?.street===street?f.house.no:''
        const name=no?street+'|'+no:street
        plates.push({...mark,name,y:store?y+.23:2.86,ux:dx/len,uz:dz/len})
      }
    }
    if(len>1.3) {
      b.box(x+nx*.05,h-.23,z+nz*.05,len+.12,.26,border,topTrim,dir)
      if(classic && h>9) {
        b.box(x+nx*.06,h-.62,z+nz*.06,len,.13,.32,ivory,dir)
        if(len>18) {
          const columns=Math.min(14,Math.round(len/7))
          for(let k=0;k<=columns;k++){
            const t=k/columns
            b.box(ax+dx*t+nx*.03,y,az+dz*t+nz*.03,.25,h-y,.22,0xe0d4bd,dir)
          }
        }
      }
      if(permitRetail && !retail && !low && len>16 && !store && !(flags&(RESIDENTIAL|STUDY)) && rnd()<.21){
        const w=Math.min(len-2,12), by=Math.min(h-2,4.05)
        const sign=(t:number,d:number):P3=>[x+dx*t/len+nx*.25,by+d,z+dz*t/len+nz*.25]
        b.quad(sign(-w*.5,0),sign(w*.5,0),sign(w*.5,1.36),sign(-w*.5,1.36),white,BANNER,1,.12,0,.125*(id%8)+.002)
      }
    }
  }

  if(hasVavilovaHip)return
  if(hip && pitched(b,p,h,roof)){
    // Печные трубы над коньком небольших домов.
    if(longest>14 && inside(f.x,f.z,p)) {
      b.box(f.x,h+.05,f.z,1.14,3.6,.79,0xa27660,angle)
      b.box(f.x,h+3.65,f.z,1.36,.15,1.03,0x514b49,angle,0x7d7972)
    }
  } else {
    const rise=hip?Math.min(1.55,h*.12):0
    if(hip) bevel(b,p,h,rise,roof)
    else b.plane(p,h+.04,f.house?.cover?roof:shed?0xb7bbb9:tint(white,.72+rnd()*.79),shed||f.house?.cover?METAL:FELT,shed?9:13,0,0,f.holes)
    if(!shed) {
      const amount=clamp(Math.round(Math.abs(area(p))/122),2,18)
      serviceRoof(b,p,f,h+rise+.04,angle,amount,rnd)
    }
  }
}

/** Отдельные высоты подъездов, пристроек и надстроек. Корпус сохраняет
 * единый цоколь на склоне. Полный контур используется в физике. */
function sections(b:Batch,f:Feature,detail:boolean) {
  const color=paint(f),roof=roofPaint(f),w=walls[f.style]
  const scale=[3.91,3.54,3.08,2.96,4.6,3.05,3.68,2.8][f.style]
  for(const {bottom,top,p,holes} of f.volumes!){
    const base=bottom||-.14
    const h=top-base,levels=Math.max(1,Math.round(h/scale))
    const repeat=f.style===6?14.8:12.48
    const wall=(loop:Float32Array,inside=false)=>{
      const foot=!bottom&&detail?.91:0,cap=h>1?.24:0
      b.walls(loop,base+foot,h-foot-cap,tint(color,inside?.53:bottom?.86:.67),w,repeat,levels/4,color,inside)
      if(foot)b.walls(loop,base,foot,0x897c70,GRAIN,6,.22,undefined,inside)
      if(cap)b.walls(loop,top-cap,cap,tint(color,.67),FELT,8,.1,undefined,inside)
    }
    wall(p)
    for(const ring of holes)wall(ring,true)
    b.plane(p,top+.02,roof,FELT,9,0,0,holes)
  }
}
