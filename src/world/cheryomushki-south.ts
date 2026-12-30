import type {AddressInfo} from './addresses.ts'
import {RETAIL} from './houses.ts'
import {HOUSE,type Feature} from './tiles.ts'

// Дома на Гарибальди в перечне квартала 22–23 от 2010 года.
// Точки входов и состояние дворов в тот период не установлены.
type Site={index:number;way:number;no:string;ring:number[]}
const street='улица Гарибальди'
const sites:Site[]=[
  {index:73,way:29093470,no:'29 к2',
    ring:[-3614.8,8955.9,-3622,8968.1,-3683.6,8931.7,-3676.3,8919.5]},
  {index:74,way:29093473,no:'29 к3',
    ring:[-3696.5,8947.4,-3684.3,8954.6,-3720.8,9016.1,-3733,9008.9]},
  {index:75,way:29093474,no:'31 к1',
    ring:[-3642.6,8979.4,-3630.3,8986.6,-3666.8,9048.1,-3679,9040.9]},
  {index:93,way:29093475,no:'31 к2',
    ring:[-3577.4,9021.3,-3565.2,9028.5,-3601.7,9090,-3613.9,9082.7]},
  {index:34,way:48416112,no:'29 к4',
    ring:[-3748.7,9018.8,-3741.2,9006.8,-3745.4,9004.2,-3737.4,8991.3,
      -3769.3,8971.5,-3777.3,8984.3,-3780.2,8982.4,-3787.7,8994.4]},
  {index:44,way:76830533,no:'31 с1',
    ring:[-3647.7,9040.4,-3612.3,9061.5,-3628.8,9089.9,-3664.4,9068.7]},
  {index:33,way:29093467,no:'27 к1',
    ring:[-3883.5,8836.9,-3871.3,8844.1,-3907.8,8905.5,-3920,8898.3]},
  {index:60,way:29093469,no:'27 к2',
    ring:[-3734,8883.3,-3741.2,8895.5,-3802.8,8859.1,-3795.5,8846.9]},
  {index:61,way:29093471,no:'27 к3',
    ring:[-3816.4,8877.1,-3804.2,8884.3,-3840.6,8945.8,-3852.8,8938.5]},
  {index:62,way:29093472,no:'29 к1',
    ring:[-3764.1,8907.7,-3751.9,8914.9,-3788.4,8976.3,-3800.6,8969.1]},
  {index:27,way:77034914,no:'27 к4',
    ring:[-3901.2,8908.4,-3862.6,8932,-3869.7,8943.5,-3908.3,8919.9]}
]

const selected=new WeakMap<Feature,Site>()
export const southSite=(f:Feature)=>selected.get(f)

const shops:Record<string,{x:number;z:number;year:number;dm:number}>={
  '27 к4':{x:-3886,z:8926,year:1963,dm:38},
  '29 к4':{x:-3761,z:8995,year:1963,dm:39},
  '31 с1':{x:-3638,z:9065,year:1969,dm:38}
}

// Только у 31 с1 есть поэтажные сведения БТИ за нужный период.
// 7,6 м — два исходных модуля высоты, без признака измеренной высоты.
function trade(no:string,h:{flags:number;levels:number},volume:{height:number}){
  h.flags|=RETAIL
  if(no==='31 с1'){
    h.levels=2
    volume.height=7.6
  }
}

export function southAddress(a:AddressInfo){
  if(a.street!==street)return
  const shop=shops[a.no]
  if(shop&&a.year===shop.year&&a.levels===1&&a.x===shop.x&&a.z===shop.z)trade(a.no,a,a)
}

export function cheryomushkiSouth(layers:(Feature|undefined)[][]){
  for(const s of sites){
    const shop=shops[s.no],f=layers[shop?1:0]?.[s.index],h=f?.house
    if(!f||!h||f.kind!==HOUSE||f.seed!==(s.way&65535)||h.street!==street||h.no!==s.no||
      h.year!==(shop?.year??1961)||h.levels!==(shop?1:5)||Math.round(f.height*10)!==(shop?.dm??162)||
      h.entranceCount||h.design&&h.design!=='1-515-4/М'||f.entrances||f.estimatedDoors||
      f.holes||f.arcade||f.volumes||f.p.length!==s.ring.length||
      Math.hypot(f.x-(f.minX+f.maxX)/2,f.z-(f.minZ+f.maxZ)/2)>.05||
      !s.ring.every((v,i)=>Math.abs(f.p[i]-v)<.05))continue
    if(shop)trade(s.no,h,f)
    selected.set(f,s)
  }
}
