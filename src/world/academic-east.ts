import type {AddressRow} from './addresses.ts'
import {HOUSE,decodeFeature,type Feature} from './tiles.ts'
import {CURRENT,EDUCATION,NURSERY,RETAIL,SCHOOL,STUDY,inFeature} from './houses.ts'

// Источники и пределы точности — docs/places/academic-east.md.
const grimau='улица Гримау',vin='улица Винокурова'
const schools=[
  {slot:711,way:52879920,street:grimau,no:'6А',x:-2532,z:6490,levels:2,year:1957},
  {slot:622,way:35680167,street:vin,no:'4 к2',x:-2345,z:6839,levels:2,year:0},
  {slot:783,way:123089672,street:grimau,no:'11А с2',x:-2417,z:6997,levels:1,year:0}
]
function matches(s:typeof schools[number],h:{street:string;no:string;levels:number;year:number;flags:number},x:number,z:number){
  return s.street===h.street&&s.no===h.no&&s.x===x&&s.z===z&&h.levels===s.levels&&h.year===s.year&&
    (h.flags&EDUCATION)===(s.way===52879920?NURSERY:0)
}
const schoolFlags=(flags:number)=>(flags&~NURSERY)|SCHOOL|STUDY

export function academicEastRows(street:string,rows:AddressRow[]){
  if(street!==grimau&&street!==vin)return rows
  const out:AddressRow[]=[]
  for(const row of rows){
    const [no,x,z,year,levels,flags]=row
    if(street===grimau&&no==='11А с3'&&x===-2402&&z===6911&&year===0&&levels===4&&flags===(CURRENT|SCHOOL|2))continue
    if(schools.some(s=>matches(s,{street,no,year,levels,flags},x,z))){
      const copy:AddressRow=[...row]
      copy[5]=schoolFlags(flags)
      out.push(copy)
    }else out.push(row)
  }
  return out
}

// Гримау, 11А с3. Единственная запись с таким центром, размерами,
// высотой и углом в ячейке −5,13. Соседние дома и входной буфер сохраняем.
export function academicEastHorizon(rows:Uint8Array){
  const school=[144,118,4,155,75,65,16,46] // центр −2416 / 6916, 75 × 65 × 16 м
  let index=-1
  for(let i=0;i<rows.length;i+=8){
    if(!school.every((v,k)=>rows[i+k]===v))continue
    if(index!==-1)return rows
    index=i
  }
  if(index===-1)return rows
  const out=new Uint8Array(rows.length-8)
  out.set(rows.subarray(0,index))
  out.set(rows.subarray(index+8),index)
  return out
}

// Литерные номера 2009–2012 годов. Сохраняем одну карточку на корпус.
export function vinokurovaNumber(rows:AddressRow[],no:string){
  if(no==='4а'&&rows.some(r=>r[0]==='4 к2'&&r[1]===-2345&&r[2]===6839))return '4к2'
  if(no==='4б'&&rows.some(r=>r[0]==='4 к3'&&r[1]===-2385&&r[2]===6816))return '4к3'
  return no
}

type Layers=(Feature|undefined)[][]
function clear(layers:Layers,f:Feature){
  return !layers.some(layer=>layer.some(g=>g?.kind===HOUSE&&g.maxX>=f.minX&&g.minX<=f.maxX&&
    g.maxZ>=f.minZ&&g.minZ<=f.maxZ&&(inFeature(g,f.x,f.z)||inFeature(f,g.x,g.z))))
}
function restore(layers:Layers,layer:number,slot:number,way:number,ring:number[],dm:number){
  const f=layers[layer]?.[slot]
  if(!f||f.kind!==-1||f.house||f.seed!==(way&65535)||Math.round(f.height*10)!==dm||
    f.p.length!==ring.length||!ring.every((v,i)=>Math.abs(f.p[i]-v)<.05)||!clear(layers,f))return
  f.kind=HOUSE
  f.planOnly=true
  f.house=profile(layer)
  return f
}
// Высота нужна для модели. На плане нет ни обмера, ни числа этажей.
function profile(layer:number){
  return {levels:0,year:0,flags:STUDY|layer,material:0,roof:0,walls:0,cover:0,street:'',no:''}
}

export function academicEast(layers:Layers,x:number){
  if(x===-4096){
    // Новая школа вместо площадки 35559955. Разрешение выдано в октябре 2014 года.
    const late=layers[2]?.[903],info=late?.house
    if(late?.kind===HOUSE&&late.seed===(465901601&65535)&&info?.street===grimau&&info.no==='11А с3'&&
      info.levels===4&&info.year===0&&info.flags===(CURRENT|SCHOOL|2)&&late.p.length===40&&
      Math.hypot(late.x+2404.65,late.z-6915.5)<.05&&Math.hypot(late.p[0]+2419.3,late.p[1]-6868.4)<.05)
      late.kind=-1
    for(const s of schools){
      const f=layers[2]?.[s.slot],h=f?.house
      if(f&&h&&f.kind===HOUSE&&f.seed===(s.way&65535)&&matches(s,h,Math.round(f.x),Math.round(f.z)))
        h.flags=schoolFlags(h.flags)
    }
    return
  }
  if(x!==-2048)return
  // Остановка «Улица Шверника», точка магазина 1253893882 внутри старого пятна.
  const shop=restore(layers,0,85,34863507,[-1492.1,6767.3,-1479.9,6773.5,-1483.2,6779.9,
    -1488.9,6777,-1494,6787,-1500.5,6783.6],38)
  if(shop?.house)shop.house.flags|=RETAIL

  // Рынок 124793977. Два контура сохранились в infill, третьего в блоке нет.
  const west=restore(layers,1,134,124793963,[-1289.7,6554.2,-1282.5,6564.8,-1292.3,6571.4,-1299.4,6560.8],38)
  restore(layers,1,151,124793969,[-1218.7,6519.3,-1253.3,6477.3,-1247.4,6472.4,-1212.7,6514.5],36)
  if(!west)return
  // 124793975, план 31.12.2012. Те же вершины в 2016 году, параметры модели как у 124793969.
  const side=decodeFeature([HOUSE,3,36,124793975&65535,7569,4076,-91,64,-163,-230,91,-65],-2048,6144)
  if(clear(layers,side)){
    side.planOnly=true
    side.house=profile(1)
    layers[1].push(side)
  }
}
