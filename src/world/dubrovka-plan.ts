import {decodeFeature,HOUSE,type Feature} from './tiles.ts'

export type DubrovkaHome={
  way:number;street:string;no:string;year:number;levels:number;height:number
  x:number;z:number;outline:number[];doors:number[]
}

// Порядок вершин важен и для узлов кровли, и для отсчёта положения дверей.
export function sameDubrovkaHome(f:Feature,site:DubrovkaHome){
  const h=f.house,d=f.entrances
  return f.seed===(site.way&65535)&&f.kind===HOUSE&&h?.street===site.street&&h.no===site.no&&
    h.year===site.year&&h.levels===site.levels&&Math.abs(f.height-site.height)<.01&&
    Math.hypot(f.x-site.x,f.z-site.z)<.06&&!f.arcade&&!f.holes&&!f.volumes&&!f.estimatedDoors&&
    f.p.length===site.outline.length&&site.outline.every((v,i)=>Math.abs(f.p[i]-v)<.04)&&
    (d?.length??0)===site.doors.length&&site.doors.every((v,i)=>d?.[i]===v)
}

// Один дом вокруг двора. На снимках 19.09.2008 и 11.07.2009 два разных
// среза, а не два подъезда. У северного со стороны 1А вход в салон.
const three={
  way:27427025,street:'1-я Дубровская улица',no:'3',x:3146.05,z:2484.95,
  year:1927,levels:5,height:18.5,doors:[7,149,7,301,9,172,9,342],
  outline:[3135.7,2449.6,3119.4,2455.2,3113.1,2465.6,3130.3,2514.4,
    3140,2520.3,3179,2512.8,3176.6,2500.3,3143.4,2506.8,
    3140.4,2505.4,3128.1,2468.6,3129.8,2465.8,3140,2462.1]
}

export const isDubrovkaThree=(f:Feature)=>sameDubrovkaHome(f,three)

// На плане 2010 года отдельный малый контур к северу от дома.
// Номер «3 стр. 2» и назначение известны из более поздних документов.
// Сохраняем на карте форму без вывески и отдельного адреса эпохи.
const annexes=new WeakSet<Feature>()
export const dubrovkaAnnex=(f:Feature)=>annexes.has(f)

export function dubrovkaPlan(layers:(Feature|undefined)[][]){
  const home=layers[2]?.[9]
  if(!home||!isDubrovkaThree(home))return
  // Размеры по четырём углам 1346861105 в дециметрах, высота условная.
  const small=decodeFeature([HOUSE,7,31,1346861105&65535,31373,24360,65,-23,21,58,-65,23],0,0)
  for(const rows of layers)for(const f of rows){
    if(f?.kind===HOUSE&&f.minX<small.maxX&&f.maxX>small.minX&&
       f.minZ<small.maxZ&&f.maxZ>small.minZ)return
  }
  annexes.add(small)
  layers.push([small])
}
