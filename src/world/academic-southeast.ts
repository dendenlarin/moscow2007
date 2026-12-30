import type {Feature} from './tiles.ts'
import type {AddressRow} from './addresses.ts'

// Академический, плитка -2_3. p в дециметрах, at в метрах из указателя,
// far — полные строки в distant-infill. Совпадения одного seed недостаточно.
const k='улица Кржижановского',b='Большая Черёмушкинская улица'
type Site={
  index:number;way:number;street:string;no:string;year:number;levels:number;flags:number
  dm:number;p:number[];at?:number[];far?:number[];height?:number
}
// Высота 5 этажей по модели scripts/housing.py с исходным стилем.
// OSM 04.05.2012, v8 всех трёх домов, срез 31.12.2012.
// https://www.openstreetmap.org/way/35036960/history/8
// https://www.openstreetmap.org/way/35559175/history/8
// https://www.openstreetmap.org/way/35559325/history/8
const sites:Site[]=[
  {index:501,way:35036960,street:k,no:'23 к2',year:1958,levels:6,flags:33414,dm:193,height:16.2,
    p:[-26016,79658,-25894,79733,-26258,80326,-26380,80251],
    at:[-2614,7999],far:[202,117,63,159,70,17,19,178]},
  {index:511,way:35559175,street:b,no:'40 к2',year:1953,levels:6,flags:35458,dm:221,height:18.5,
    p:[-24742,79770,-24687,79860,-24551,80087,-24490,80188,-24355,80107,-24608,79689],
    at:[-2455,7994],far:[105,118,58,159,50,18,22,81]},
  {index:520,way:35559325,street:b,no:'40 к3',year:1955,levels:6,flags:33414,dm:221,height:18.5,
    p:[-25273,79866,-25180,80023,-25098,79975,-24843,79824,-24757,79774,-24863,79599],
    at:[-2501,7981],far:[58,118,46,159,50,21,22,209]},
  // Первое строение на участке храма начали 01.12.2013.
  // https://lavravcheremushkah.ru/stroitelstvo
  // Латинские B и c из карты. Старые дома 22 с1 и 22 с2 стоят отдельно.
  {index:840,way:325937079,street:k,no:'22B c2',year:0,levels:2,flags:32770,dm:82,
    p:[-28496,80276,-28341,80360,-28398,80463,-28552,80380],
    at:[-2845,8037],far:[227,116,101,159,18,12,8,46]},
  {index:848,way:327329868,street:k,no:'22B c1',year:0,levels:2,flags:32770,dm:69,
    p:[-27996,80328,-27900,80384,-27997,80552,-28175,80449,-28128,80369,
      -28093,80390,-28057,80411,-28064,80424,-28054,80430],
    at:[-2803,8044],far:[12,117,106,159,20,19,7,45]},
  {index:895,way:403484032,street:'',no:'',year:0,levels:1,flags:163842,dm:39,
    p:[-28243,80377,-28296,80479,-28244,80506,-28190,80404]},
  {index:896,way:403484034,street:k,no:'22 c3',year:0,levels:1,flags:1081346,dm:39,
    p:[-28316,80269,-28222,80325,-28129,80170,-28224,80114],at:[-2822,8022]},
  {index:968,way:1411919519,street:'',no:'',year:0,levels:0,flags:32778,dm:60,
    p:[-28014,80208,-28039,80253,-27994,80278,-27969,80233]},
  // Сад во вл. 36–38, АИП 10.09.2013, строительство в 2013–2015 гг.
  // https://base.garant.ru/57635768/53f89421bbdaf741eb2d1ecc4ddb4c33/
  // https://www.openstreetmap.org/way/35409804/history/4 — парк 11.05.2012.
  {index:917,way:561684308,street:b,no:'36А',year:0,levels:3,flags:163842,dm:97,
    p:[-24790,78515,-24722,78474,-24753,78422,-24677,78376,-24696,78345,-24637,78310,
      -24664,78265,-24530,78186,-24384,78430,-24678,78605,-24722,78532,-24765,78557],
    at:[-2458,7841],far:[98,118,161,158,37,28,10,219]}
]

// Акт ГИКЭ от 17.08.2021, с. 7, 9. В 2010 разобраны строения между
// кирпичным домом 26 и корпусом 3. Год самого дома спорен.
// https://www.mos.ru/upload/documents/files/770/aktGIKE_BolshayaCheremyshkinskaya.pdf#page=7
// https://www.openstreetmap.org/way/123587403/history/1 — два этажа 29.07.2011.
// Уточнённое отдельное пятно 01.01.2016. Оставляем его исходную оценку 6,8 м.
const flags26=1|32|64|32768 // план 2016, STUDY, DISPUTED, CURRENT
const plan26=[-20906,77543,-20999,77455,-20889,77339,-20795,77426]
const far26k3=[147,119,19,158,31,18,42,83]
const far26=[214,119,64,158,16,13,7,194]

function same(f:Feature,way:number,dm:number,p:number[]){
  return f.seed===(way&65535)&&Math.abs(f.height*10-dm)<.01&&!f.holes&&!f.volumes&&!f.arcade&&
    f.p.length===p.length&&p.every((v,i)=>Math.round(f.p[i]*10)===v)
}

export function southeastHouses(layers:(Feature|undefined)[][]){
  for(const s of sites){
    const f=layers[2]?.[s.index],h=f?.house
    if(!f||!h||f.kind!==0||h.street!==s.street||h.no!==s.no||h.year!==s.year||
      h.levels!==s.levels||h.flags!==s.flags||!same(f,s.way,s.dm,s.p))continue
    if(s.height===undefined)f.kind=-1
    else{
      h.levels=5
      f.height=s.height
    }
  }
  const f=layers[1]?.[284]
  if(f?.kind===-1&&!f.house&&f.style===2&&same(f,123587403,68,plan26)&&
    !layers[2]?.some(o=>o?.kind===0&&o.house?.street===b&&o.house.no==='26')){
    f.kind=0
    f.planOnly=true
    f.house={street:b,no:'26',year:0,levels:2,flags:flags26,material:1,roof:0,walls:0,cover:0}
  }
}

export function southeastRows(street:string,rows:AddressRow[]){
  if(street!==k&&street!==b)return rows
  const result:AddressRow[]=[]
  for(const row of rows){
    const [no,x,z,year,levels,flags,metres]=row
    const site=sites.find(s=>s.street===street&&s.no===no&&s.at?.[0]===x&&s.at[1]===z&&
      s.year===year&&s.levels===levels&&s.flags===flags&&metres===0)
    if(!site)result.push(row)
    else if(site.height!==undefined){
      const copy:AddressRow=[...row]
      copy[4]=5
      result.push(copy)
    }
  }
  if(street===b&&!rows.some(r=>r[0]==='26')&&rows.some(r=>r[0]==='26 к1'&&r[1]===-2195&&r[2]===7744))
    result.push(['26',-2090,7744,0,2,flags26,0])
  return result
}

// Только два квадрата второго файла. Исходный буфер может быть общим
// с другой панорамой. При повторном чтении обновлённого плана дом уже есть.
export function southeastHorizon(records:Uint8Array){
  const copy:number[]=[]
  let add26=false,has26=false
  for(let i=0;i<records.length;i+=8){
    const matches=(a:number[])=>a.every((v,j)=>records[i+j]===v)
    const site=sites.find(s=>s.far&&matches(s.far))
    if(matches(far26k3))add26=true
    if(site&&site.height===undefined)continue
    if(matches(far26))has26=true
    for(let j=0;j<8;j++)copy.push(j===6&&site?.height?Math.round(site.height):records[i+j])
  }
  if(add26&&!has26)copy.push(...far26)
  return Uint8Array.from(copy)
}
