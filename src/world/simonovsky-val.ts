import type {AddressInfo} from './addresses.ts'
import type {Feature} from './tiles.ts'

// Москва, 1032-ПП от 04.12.2007, редакция 23.09.2008, ЮАО, строки 137 и 122–124.
// https://businesspravo.ru/Docum/DocumShow_DocumID_144509_DocumIsPrint__Page_12.html
// Девять этажей по каждому адресу. В метрах только модель по scripts/housing.py:
// при 9 этажах, жилом назначении, годах 1963–65 и material=0 шаг 2,96 м.
// Не меняем стиль, не устанавливаем HAS_HEIGHT. Архив OSM на 30.12.2009.
const levels=9, modelHeight=27.5
const street='улица Симоновский Вал', flags=132 // CITY_YEAR | RESIDENTIAL, план 2009
// p в дм. В адресах и на горизонте собственные округлённые точки без seed.
// Для горизонта сохраняем всю исходную восьмибайтную запись квадрата 5_5.
const sites=[
  {no:'8',way:23372124,index:24,year:1963,style:2,dm:152,at:[2610,2647],
    x:2609.2,z:2647.4,p:[25685,26787,25782,26878,26499,26178,26386,26070],
    far:[49,138,88,138,101,16,15,194]},
  {no:'10',way:23371943,index:25,year:1964,style:2,dm:184,at:[2627,2733],
    x:2627.3,z:2732.95,p:[25960,27701,26683,27061,26602,26958,25863,27605],
    far:[68,138,173,138,97,17,18,202]},
  {no:'12',way:23371929,index:26,year:1964,style:2,dm:184,at:[2637,2819],
    x:2637.05,z:2818.55,p:[26069,28562,25977,28455,26672,27809,26764,27905],
    far:[77,138,2,139,96,17,18,194]},
  {no:'14',way:23372073,index:27,year:1965,style:3,dm:128,at:[2641,2924],
    x:2640.9,z:2924.3,p:[26037,29542,26118,29623,26781,28949,26684,28863],
    far:[80,138,108,139,95,14,13,195]}
] as const

export function simonovskyHouses(archive:(Feature|undefined)[]){
  for(const s of sites){
    const f=archive[s.index],h=f?.house
    if(!f||!h||f.kind!==0||f.seed!==(s.way&65535)||h.street!==street||h.no!==s.no||
      h.year!==s.year||h.flags!==flags||h.levels!==0||h.material!==0||f.style!==s.style||
      Math.abs(f.height*10-s.dm)>.01||Math.hypot(f.x-s.x,f.z-s.z)>.02||
      f.p.length!==s.p.length||!s.p.every((v,i)=>Math.round(f.p[i]*10)===v)||
      f.volumes||f.holes||f.arcade)continue
    h.levels=levels
    f.height=modelHeight
  }
}

// Указатель хранит только подтверждённые метры. Нуль остаётся нулём.
export function simonovskyAddress(a:AddressInfo){
  if(a.street!==street||a.flags!==flags||a.levels!==0||a.height!==0)return
  if(sites.some(s=>a.no===s.no&&a.year===s.year&&a.x===s.at[0]&&a.z===s.at[1]))a.levels=levels
}

export function simonovskyHorizon(records:Uint8Array){
  const copy=new Uint8Array(records)
  for(const {far} of sites){
    let pos=-1
    for(let i=0;i<records.length;i+=8){
      if(!far.every((v,j)=>records[i+j]===v))continue
      if(pos!==-1){pos=-1;break}
      pos=i
    }
    if(pos!==-1)copy[pos+6]=Math.round(modelHeight)
  }
  return copy
}
