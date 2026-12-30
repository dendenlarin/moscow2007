import type {AddressRow} from './addresses.ts'
import {DISPUTED,NURSERY,SCHOOL,STUDY} from './houses.ts'
import {HOUSE,type Feature} from './tiles.ts'

const street='Новочерёмушкинская улица'
type Site={
  no:string;way:number;layer:number;index:number;dm:number;ring:number[]
  x:number;z:number;year:number;levels:number;height:number
}
// Только подтверждённые в период здания. Индекс 96 остаётся анонимным.
// Контур 58 и его адресное крыло имеют одну геометрию, без второй метки входа.
const sites:Site[]=[
  {no:'58',way:45739429,layer:0,index:94,dm:272,x:-3558,z:9091,year:0,levels:5,height:20.8,
    ring:[-3533.7,9048.8,-3517.5,9058.9,-3562.8,9133.6,-3599.2,9110.7,-3589.8,9093.8,-3567.5,9106]},
  {no:'56 к2',way:45739430,layer:0,index:95,dm:272,x:-3529,z:8979,year:1958,levels:5,height:18.9,
    ring:[-3550.5,8992.8,-3525.5,8954.4,-3508,8965.2,-3531,9003.6]},
  {no:'56 к3',way:82785034,layer:1,index:43,dm:361,x:-3668,z:8861,year:1960,levels:2,height:7.5,
    ring:[-3699.6,8868.6,-3678.9,8832.7,-3667.7,8839.2,-3676.8,8855.1,-3660.8,8864.3,
      -3648.5,8843,-3636.8,8849.7,-3660.9,8891.3,-3673.1,8884.3,-3664.2,8869,-3678.7,8860.6,-3687.4,8875.6]},
  {no:'52 к1',way:48414264,layer:1,index:56,dm:70,x:-3532,z:8822,year:1962,levels:2,height:7,
    ring:[-3530.9,8844.5,-3524.3,8832.9,-3535.7,8826.6,-3529.7,8815.8,
      -3516.9,8823,-3511.4,8813.1,-3532.7,8801.2,-3550.8,8833.4]}
]
const selected=new WeakMap<Feature,Site>()
export const novoSite=(f:Feature)=>selected.get(f)

// Байты дальней карты не содержат адреса. Сверяем центр, оба размера,
// старую высоту и поворот, сохраняя исходные данные соседей.
export function novoHeight(x:number,z:number,w:number,d:number,h:number,attr:number){
  if(x===-3557&&z===9085&&w===74&&d===37&&h===27&&attr===179)return sites[0].height
  if(x===-3529&&z===8979&&w===47&&d===23&&h===27&&attr===179)return sites[1].height
  if(x===-3669&&z===8860&&w===42&&d===40&&h===36&&attr===171)return sites[2].height
  return h
}

function flags(no:string){
  if(no==='58')return STUDY|DISPUTED
  if(no==='56 к2')return STUDY|SCHOOL
  return no==='52 к1'?STUDY|NURSERY:STUDY
}
function original(s:Site,year:number,levels:number){
  return s.no==='56 к2'?year===0&&levels===0:
    s.no==='56 к3'?year===1960&&levels===0:s.no==='52 к1'&&year===1962&&levels===2
}

export function novoRows(name:string,rows:AddressRow[]){
  if(name!==street||!rows.some(r=>r[0]==='56 к2'&&r[1]===-3529&&r[2]===8979))return rows
  const out=rows.slice()
  for(const s of sites){
    const i=out.findIndex(r=>r[0]===s.no),row=out[i]
    if(row){
      if(row[1]===s.x&&row[2]===s.z&&original(s,row[3],row[4])){
        const copy:AddressRow=[...row]
        copy[3]=s.year;copy[4]=s.levels;copy[5]|=flags(s.no);copy[6]=Math.round(10*s.height)
        out[i]=copy
      }
    }else if(s.no==='58'){
      for(const no of ['58','58 к1'])if(!out.some(r=>r[0]===no))
        out.push([no,s.x,s.z,s.year,s.levels,flags(s.no),Math.round(10*s.height)])
    }
  }
  return out
}

export function novoQuarter(layers:(Feature|undefined)[][]){
  for(const s of sites){
    const f=layers[s.layer]?.[s.index],h=f?.house
    if(!f||f.kind!==HOUSE||f.seed!==(s.way&65535)||Math.round(f.height*10)!==s.dm||
      f.entrances||f.estimatedDoors||f.holes||f.arcade||f.volumes||h?.design||h?.entranceCount||
      f.p.length!==s.ring.length||!s.ring.every((v,k)=>Math.abs(v-f.p[k])<.05)||
      Math.hypot(f.x-(f.minX+f.maxX)/2,f.z-(f.minZ+f.maxZ)/2)>.05)continue
    if(s.no==='58'){
      if(h)continue
    }else if(!h||h.street!==street||h.no!==s.no||!original(s,h.year,h.levels))continue
    f.house={street,no:s.no,year:s.year,levels:s.levels,flags:(h?.flags??0)|flags(s.no),
      material:h?.material??0,roof:h?.roof??0,walls:h?.walls??0,cover:h?.cover??0}
    f.height=s.height
    selected.set(f,s)
  }
}
