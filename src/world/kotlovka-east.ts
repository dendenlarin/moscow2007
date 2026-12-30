import type {AddressInfo} from './addresses.ts'
import {AGES,AGES_YEAR,DISPUTED,RESIDENTIAL,SCHOOL,STUDY} from './houses.ts'
import {HOUSE,type Feature} from './tiles.ts'

// Квартал 18. Приложения к 313-ПП и 1161-ПП, 2001 год.
// Оставляем исходные адресные контуры, без расчётных дверей и дворов.
const street='улица Дмитрия Ульянова',avenue='Севастопольский проспект'
const homes=[
  {index:75,no:'45К1',way:32724369,year:1962,x:-1622.05,z:7640.45,
    ring:[-1610.2,7610,-1601.5,7616.4,-1634,7670.9,-1642.6,7664.9],
    far:[-1622,7641,64,13,28,170],design:'II-32'},
  {index:76,no:'47К1',way:32724374,year:1961,x:-1582.65,z:7663.85,
    ring:[-1570.8,7633.7,-1561.6,7639.1,-1594,7694,-1603.7,7687.6],
    far:[-1583,7664,63,14,36,171],design:'II-32'},
  {index:95,no:'49К1',way:32724357,year:1961,x:-1543.5,z:7686.75,
    ring:[-1532.5,7656.3,-1522.7,7662.8,-1556.2,7717.2,-1564.3,7711.8],
    far:[-1543,7687,64,13,28,170],design:'II-32'},
  {index:93,no:'47К2',way:32724277,year:1962,x:-1559.7,z:7581.15,flags:132,
    ring:[-1535.1,7555.6,-1573.5,7614.8,-1584.3,7608.4,-1546.5,7547.5],
    far:[-1560,7581,72,15,27,178],design:'1-515'},
  {index:94,no:'49К2',way:32724316,year:1962,x:-1520.55,z:7608.65,flags:644,
    ring:[-1507.6,7573.9,-1496.8,7580.9,-1533,7643.4,-1544.3,7635.9],
    far:[-1521,7608,73,16,27,170],design:'1-515',disputed:true},
  {index:96,street:avenue,no:'20',way:37125184,year:1962,x:-1476.65,z:7641.85,flags:132,
    ring:[-1486.2,7667.9,-1457.4,7621.9,-1467.1,7615.8,-1495.9,7661.9],
    far:[-1477,7642,55,13,36,178],design:'1-515'},
  {index:97,street:avenue,no:'22',way:32930091,year:1961,x:-1500.75,z:7703.9,
    ring:[-1493.2,7680.5,-1484,7686.4,-1508.9,7727.3,-1517.5,7722],
    far:[-1501,7704,49,13,28,170],design:'II-32',disputed:true}
]
// Ряд за школой № 522. Первые три позиции Винокурова в плане
// квартала 18. Номера сторон и точек уже есть в слоях игры.
const vin='улица Винокурова'
const behindSchool=[
  {layer:1,index:127,no:'24 к3',way:54237175,x:-1495.5,z:7407.05,design:'II-32',
    ring:[-1517,7431.3,-1483.9,7376.8,-1474,7382.8,-1507.1,7437.3]},
  {layer:2,index:51,no:'26 к2',way:32724271,x:-1455,z:7426.15,design:'1-515',
    ring:[-1430.2,7399.4,-1468.1,7460.2,-1479.8,7452.9,-1441.9,7392.1],doors:[3,62,3,245,3,444,3,608]},
  {layer:2,index:50,no:'28 к3',way:32724268,x:-1417.6,z:7449.45,design:'1-515',
    ring:[-1404.5,7415.1,-1393.5,7421.6,-1430.6,7483.8,-1441.7,7477.3],doors:[0,44,0,204,0,374,0,607]}
]
const height=16.2,lowHeight=8.5
const low=new WeakSet<Feature>()
export const kotlovkaEast51=(f:Feature)=>low.has(f)
function register51(a:{flags:number;levels:number;year:number}){
  a.year=1963
  a.levels=2
  a.flags|=STUDY|AGES|AGES_YEAR
}
const selected=new WeakMap<Feature,typeof homes[number]|typeof behindSchool[number]>()
export const kotlovkaEastHome=(f:Feature)=>selected.get(f)

export function kotlovkaEastAddress(a:AddressInfo){
  if(a.height)return
  if(a.street===street&&a.no==='51'&&a.x===-1530&&a.z===7727&&!a.flags&&!a.levels&&!a.year&&!a.design)return register51(a)
  if(a.street===vin&&a.no==='24 к3'&&a.x===-1496&&a.z===7407&&a.levels===5&&a.year===1962&&a.flags===2689&&!a.design){
    a.design='II-32'
    a.flags|=STUDY
  }
  if(a.street!==street&&a.street!==avenue)return
  if(a.street===avenue&&a.no==='20А'&&a.x===-1440&&a.z===7546&&a.levels===5&&a.year===1965&&a.flags===2577)
    a.flags|=SCHOOL|STUDY
  if(a.levels)return
  const h=homes.find(o=>(o.street??street)===a.street&&o.no===a.no&&a.flags===(o.flags??0)&&
    a.year===(o.flags?o.year:0)&&Math.hypot(o.x-a.x,o.z-a.z)<1)
  if(h){a.levels=5;a.year=h.year;a.design=h.design;a.flags|=STUDY|RESIDENTIAL|(h.disputed?DISPUTED:0)}
}

export function kotlovkaEastHeight(x:number,z:number,w:number,d:number,h:number,attr:number){
  if(x===-1530&&z===7727&&w===26&&d===16&&h===36&&attr===43)return lowHeight
  for(const {far:p} of homes)if(x===p[0]&&z===p[1]&&w===p[2]&&d===p[3]&&h===p[4]&&attr===p[5])return height
  return h
}

type Layer=(Feature|undefined)[]
const same=(p:Float32Array,q:number[])=>p.length===q.length&&q.every((v,i)=>Math.abs(p[i]-v)<.04)

// Только адреса без ранее размеченной геометрии и без известных входов.
function match(f:Feature|undefined,way:number,name:string,no:string,ring:number[]){
  const a=f?.house
  if(f&&a&&f.kind===HOUSE&&f.seed===(way&65535)&&a.street===name&&a.no===no&&
    !f.volumes&&!f.holes&&!f.arcade&&!f.entrances&&!f.estimatedDoors&&
    !a.design&&!a.walls&&!a.material&&!a.cover&&same(f.p,ring))return f
}

export function kotlovkaEast(layers:Layer[]){
  for(const h of homes){
    const f=match(layers[0]?.[h.index],h.way,h.street??street,h.no,h.ring),a=f?.house
    if(!f||!a||a.flags!==(h.flags??0)||a.year!==(h.flags?h.year:0)||a.levels||a.roof||
      Math.hypot(f.x-h.x,f.z-h.z)>.04||Math.abs(f.height-(h.far[4]===27?27.2:h.far[4]+.1))>.01)continue
    a.year=h.year;a.levels=5;a.flags|=RESIDENTIAL|STUDY|(h.disputed?DISPUTED:0)
    a.design=h.design
    f.height=height
    selected.set(f,h)
  }

  for(const h of behindSchool){
    const f=layers[h.layer]?.[h.index],a=f?.house,d=f?.entrances
    if(!f||!a||f.kind!==HOUSE||f.seed!==(h.way&65535)||a.street!==vin||a.no!==h.no||
      a.year!==1962||a.levels!==5||f.height!==height||f.estimatedDoors||f.holes||f.arcade||f.volumes||
      a.walls||a.material||a.cover||Math.hypot(f.x-h.x,f.z-h.z)>.04||!same(f.p,h.ring))continue
    if(h.doors){
      if(a.flags!==646||a.design!=='1-515-4/М'||a.roof!==3||!d||d.length!==h.doors.length||
        !h.doors.every((v,i)=>v===d[i]))continue
    }else{
      if(a.flags!==2689||a.roof||a.design||d)continue
      a.design=h.design
      a.flags|=STUDY
    }
    selected.set(f,h)
  }

  // Ульянова 51. OSM 32887063, версия 8 от 19.07.2011, два этажа.
  // HOITH 3060372 даёт 1963 год. Метры расчётные, без HAS_HEIGHT.
  const c=match(layers[0]?.[77],32887063,street,'51',
    [-1537.5,7714.1,-1514.9,7727,-1522.4,7740,-1544.6,7727])
  if(c?.house&&!c.house.year&&!c.house.levels&&!c.house.flags&&!c.house.roof&&
    c.style===3&&Math.hypot(c.x+1529.75,c.z-7727.05)<.04&&Math.abs(c.height-36.1)<.01){
    register51(c.house)
    c.height=lowHeight
    low.add(c)
  }

  // Школа № 522 подтверждена в 2005 и 2012 годах. Положение входа,
  // вывеску, разделение на крылья и территорию по этому факту не выводим.
  const s=match(layers[1]?.[129],123099149,avenue,'20А',
    [-1449.9,7553.4,-1431,7521.9,-1416.1,7530.8,-1438.5,7568.2,-1474.2,7547.3,-1470.8,7541.4])
  if(s?.house&&s.house.flags===2577&&s.house.year===1965&&s.house.levels===5&&
    Math.hypot(s.x+1445.15,s.z-7545.05)<.04&&Math.abs(s.height-15.6)<.01){
    s.house.flags|=SCHOOL|STUDY
  }
}
