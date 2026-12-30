import type {AddressInfo,AddressRow} from './addresses.ts'
import type {Courtyards} from './access.ts'
import {CURRENT,RESIDENTIAL,SKYBRIDGE,STUDY} from './houses.ts'
import {decodeFeature,HOUSE,type Feature} from './tiles.ts'

// Академический, север. Версии планов, адресные основания и точность в docs/places/academic-north.md.
// Точки в дециметрах, после первой — приращения (как в public/map).
const avenue='проспект 60-летия Октября', shvernika='улица Шверника', vavilova='улица Вавилова'
const fiveStoreys=156 // дм. Модель для style=3. Метров в адресном источнике нет.
type Layer=(Feature|undefined)[]

function at(f:Feature|undefined,way:number,street:string,no:string,x:number,z:number){
  return f?.kind===HOUSE&&f.seed===(way&65535)&&f.house?.street===street&&f.house.no===no&&
    Math.hypot(f.x-x,f.z-z)<.06
}

function shvernikaPair(rows:Layer){
  const a=rows[807],b=rows[815]
  if(!a?.house||!b?.house||!at(a,194309634,shvernika,'6 к2',-2393.65,6291.05)||
     !at(b,215630312,shvernika,'6 с1',-2350.5,6320.2)||
     a.house.levels!==10||b.house.levels!==1||a.house.flags!==32898||b.house.flags!==32770||
     a.p.length!==20||b.p.length!==8||Math.round(a.p[0]*10)!==-23688||Math.round(b.p[0]*10)!==-23628||
     Math.round(a.height*10)!==304||Math.round(b.height*10)!==38||
     [a,b].some(f=>f.volumes||f.arcade||f.entrances||f.holes))return
  // Одна стена по общим узлам 2048382535 и 2048382519 от 05.04.2013.
  // Четыре угла пятиэтажки от 03.12.2012 смещены как целое на 1,2 м по обеим осям.
  // Старая разбивка стен и расчётные входы принадлежат новостройке.
  const home=decodeFeature([HOUSE,a.style,fiveStoreys,a.seed,-24096,62790,564,347,-58,94,-564,-347],0,0)
  const wing=decodeFeature([HOUSE,b.style,38,b.seed,-23590,63231,58,-94,135,83,-58,94],0,0)
  home.planOnly=wing.planOnly=true
  home.house={...a.house,year:1960,levels:5,flags:CURRENT|STUDY|RESIDENTIAL|1}
  wing.house={...b.house,flags:CURRENT|STUDY|1}
  rows[807]=home
  rows[815]=wing
}

// Низкие контуры. Ноль этажей в профиле означает, что на дату плана известен только след.
function small(way:number,p:number[],levels=0,street='',no=''){
  const f=decodeFeature([HOUSE,7,31,way&65535,...p],0,0)
  f.planOnly=true
  f.house={levels,street,no,year:0,flags:CURRENT|1|(no?STUDY:0),material:0,roof:0,walls:0,cover:0}
  return f
}

export function academicNorth(file:string,layers:Layer[]){
  const rows=layers[2]
  if(!rows)return
  if(file==='-2_3')return shvernikaPair(rows)
  const extra:Feature[]=[]
  if(file==='-2_2'){
    if(at(rows[340],45743163,vavilova,'11',-2242.9,5118.9)&&
       at(rows[339],45743162,vavilova,'13А',-2302.3,5184.6)){
      // 07.09.2012. Для 739 взята исходная точка 1904931743, заменённая в 2015-м.
      extra.push(
        small(180058738,[-22522,51008,-90,90,-36,-36,89,-90],1),
        small(180058739,[-22737,51084,39,-38,47,49,-38,38],1),
        small(180058740,[-22635,51101,35,36,-63,61,-35,-36],1),
        small(180058742,[-22837,51285,-52,-53,113,-110,42,43,-19,19,10,10],1))
      const link=rows[342]
      if(link?.house&&link.house.levels===3&&at(link,90881939,vavilova,'11 с1',-2241.3,5099.05)&&
         at(rows[341],90881941,vavilova,'11 с2',-2230.3,5085.2)){
        link.house.flags|=SKYBRIDGE
        link.minLevel=2
      }
    }
    if(at(rows[191],100143708,avenue,'11Б с1',-2507.85,6006.6))
      extra.push(small(100612905,[-25062,59494,47,242,74,-13,44,-236,-50,-16],0,avenue,'11Б с5'))
    if(at(rows[351],99234522,'','',-2574.25,6076.6))
      extra.push(small(99234509,[-25613,60243,76,13,-26,163,-76,-12]))
    if(at(rows[228],194309640,vavilova,'13 с78',-2086.05,5400.4))
      extra.push(small(194309642,[-20975,53519,184,278,-186,122,-183,-277]))
  }
  if(file==='-1_2'&&at(rows[225],579556011,vavilova,'9А с20',-1963,5338.6))
    extra.push(small(194309632,[-20455,53850,145,-84,202,346,-146,84]))
  // Не сдвигаем индексы исходных слоёв. При повторном чтении не удваиваем объёмы.
  const added=extra.filter(q=>!layers.some(layer=>layer.some(f=>f?.kind===HOUSE&&
    Math.hypot(q.x-f.x,q.z-f.z)<(f.seed===q.seed?20:.5))))
  if(added.length)layers.push(added)
}

export function northRows(street:string,rows:AddressRow[]):AddressRow[]{
  if(street===avenue&&rows.some(r=>r[0]==='11Б с1'&&r[1]===-2508&&r[2]===6007)&&!rows.some(r=>r[0]==='11Б с5'))
    return [...rows,['11Б с5',-2498,5960,0,0,CURRENT|STUDY|1,0]]
  if(street===vavilova)return rows.map(r=>{
    if(r[0]!=='11 с1'||r[1]!==-2241||r[2]!==5099||r[4]!==3||r[5]!==33025)return r
    const copy:AddressRow=[...r]
    copy[5]|=SKYBRIDGE
    return copy
  })
  if(street!==shvernika)return rows
  const i=rows.findIndex(r=>r[0]==='6 к2'&&r[1]===-2395&&r[2]===6292&&r[4]===10&&r[5]===32898)
  const j=rows.findIndex(r=>r[0]==='6 с1'&&r[1]===-2350&&r[2]===6320&&r[4]===1&&r[5]===32770)
  if(i<0||j<0)return rows
  const out=rows.slice()
  out[i]=['6 к2',-2384,6301,1960,5,CURRENT|STUDY|RESIDENTIAL|1,0]
  out[j]=['6 с1',-2349,6323,0,1,CURRENT|STUDY|1,0]
  return out
}

// Для двух перенесённых меток сохраняем ключи существующих остановок.
// Для 11Б с5 используем ближайшую точку уже связанного с улицей проезда.
export function northStop(courts:Courtyards,info:AddressInfo){
  const {x,z,street,no}=info
  if(street===shvernika){
    if(no==='6 к2'&&x===-2384&&z===6301)return courts.address({x:-2395,z:6292})
    if(no==='6 с1'&&x===-2349&&z===6323)return courts.address({x:-2350,z:6320})
  }
  if(street===avenue&&no==='11Б с5'&&x===-2498&&z===5960){
    const p=courts.nearest(info,13)
    if(p)return {...p,byGate:false}
  }
  return courts.address(info)
}

// В слое distant-infill, квадрат -5_12, сверяем всю запись. Центр, размеры и поворот по scripts/panorama.ts.
export function northHorizon(rows:Uint8Array){
  const old=[165,118,147,152,67,18,30,51]
  let at=-1
  for(let i=0;i<rows.length;i+=8)if(old.every((v,k)=>rows[i+k]===v)){
    if(at!==-1)return rows
    at=i
  }
  if(at<0)return rows
  const out=new Uint8Array(rows)
  out.set([176,118,157,152,67,14,Math.round(fiveStoreys/10),51],at)
  return out
}
