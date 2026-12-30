import type {Feature} from './tiles.ts'
import {cheryomushkiHouses} from './cheryomushki-houses.ts'
import {cheryomushkiYards} from './cheremushkinskaya.ts'
import {parkingWalk} from './cheremushki-walk.ts'
import {academicWest} from './academic-west.ts'
import {rinkYards} from './rink-courts.ts'
import {inside} from '../math.ts'

/** Два младших бита задают год контура, остальные — происхождение сведений.
 * У дома могут быть архивный контур, этажность из другого среза и отдельный
 * год из перечня 2014 г. Различаем неизвестный год (0) и годы со спорами. */
export const CITY_YEAR=4, HAS_HEIGHT=8, LATER=16, STUDY=32, DISPUTED=64, RESIDENTIAL=128, INDUSTRIAL=256
export const AGES=512,APPROX=1024,AGES_YEAR=2048,AGES_FLOORS=4096,TOWER=8192,WORKSITE=16384,CURRENT=32768
export const GARAGE=65536,SCHOOL=131072,NURSERY=262144,COLLEGE=524288,RETAIL=1048576,SKYBRIDGE=2097152
export const PLAN_2012=4194304,OUTLINE_2010=8388608
export const EDUCATION=SCHOOL|NURSERY|COLLEGE
export const outlineYear=(flags:number)=>flags&OUTLINE_2010?2010:[2009,2016,2026,2023][flags&3]
export type DesignInfo = { design?:string;designYear?:number;entranceCount?:number;entranceYear?:number }
export type House = DesignInfo & {
  levels:number;year:number;flags:number;material:number;roof:number
  walls:number;cover:number;street:string;no:string
}
type Header=[layer:number,index:number,seed:number]
type Change=Header|[...Header,decimeters:number,style:number,levels:number,year:number,
  flags:number,material:number,roof:number,walls:number,cover:number,street:string,no:string,holes?:number[][]]
export type Sections=[bottom:number,top:number,outline:number[],...holes:number[][]][]
export type Volume={bottom:number;top:number;p:Float32Array;holes:Float32Array[]}
type Profile=[...Header,designYear:number,design:string,entranceYear:number,doors:number[]]
type Tunnel=[x1:number,z1:number,x2:number,z2:number,radius:number]
export type Opening={x:number;z:number;half:number;length:number;c:number;s:number}
export type Arcade={walls:Float32Array[];openings:Opening[]}
export type Housing = [extra:number[][],changes:Change[],sections?:[...Header,Sections,number][],
  profiles?:Profile[],passages?:[...Header,number[][],Tunnel[]][],estimated?:[...Header,number[]][]]
export const volumes=(rows:Sections,x=0,z=0):Volume[]=>rows.map(([lo,hi,p,...holes])=>({
  bottom:lo*.1,top:hi*.1,p:loop(p,x,z),holes:holes.map(q=>loop(q,x,z))
}))

function loop(row:number[],left:number,top:number){
  let x=left*10,z=top*10
  const p=new Float32Array(row.length)
  for(let i=0;i<row.length;i+=2){
    x+=row[i];z+=row[i+1]
    p[i]=x*.1;p[i+1]=z*.1
  }
  return p
}

/** Применять строго до регистрации объектов в ячейках физики и рендера.
 * Проверяем тип и seed, чтобы старый кэш не сдвинул номера домов. */
export function patchHouses(data:Housing,layers:(Feature|undefined)[][],x:number,z:number){
  for(const entry of data[1]){
    const f=layers[entry[0]]?.[entry[1]]
    if(!f || f.kind!==0 || f.seed!==entry[2])throw Error('Разные версии блоков застройки')
    if(entry.length===3){
      f.kind=-1
      continue
    }
    const [,,,h,style,levels,year,flags,material,roof,walls,cover,street,no,holes]=entry
    f.height=h*.1
    f.style=style
    f.house={levels,year,flags,material,roof,walls,cover,street,no}
    if(holes) f.holes=holes.map(row=>loop(row,x,z))
  }
  if(data[2])for(const [layer,index,seed,parts] of data[2]){
    const f=layers[layer]?.[index]
    if(!f||f.kind!==0||f.seed!==seed)throw Error('Разные версии секций дома')
    f.volumes=volumes(parts,x,z)
  }
  if(data[3])for(const [layer,index,seed,designYear,design,entranceYear,doors] of data[3]){
    const f=layers[layer]?.[index]
    if(!f?.house||f.kind!==0||f.seed!==seed)throw Error('Разные версии подъездов')
    f.house.design=design
    f.house.designYear=designYear
    if(doors.length){
      f.entrances=doors
      f.house.entranceYear=entranceYear
      f.house.entranceCount=doors.length/2
    }
  }
  // Для геометрии двора. В справке и адресном указателе остаются только реальные метки.
  if(data[5])for(const [layer,index,seed,doors] of data[5]){
    const f=layers[layer]?.[index]
    if(!f?.house||f.kind!==0||f.seed!==seed||f.entrances)throw Error('Разные версии подъездов двора')
    f.estimatedDoors=doors
  }
  if(x===-2048&&z===6144&&layers[2])cheryomushkiYards(layers[2],layers[3])
  if(x===-4096&&z===6144)parkingWalk(layers[2]?.[478],layers[3])
  if(data[4])for(const [layer,index,seed,bases,axes] of data[4]){
    const f=layers[layer]?.[index]
    if(!f||f.kind!==0||f.seed!==seed)throw Error('Разные версии проездов')
    f.arcade={walls:bases.map(row=>loop(row,x,z)),openings:axes.map(([x0,z0,x1,z1,r])=>{
      const dx=x1-x0,dz=z1-z0,d=Math.hypot(dx,dz)
      return {x:(x0+x1)*.05,z:(z0+z1)*.05,half:r*.1,length:d*.1,c:dz/d,s:dx/d}
    })}
  }
  if(x===-4096&&z===6144&&layers[2]){
    rinkYards(layers[2],layers[3])
    academicWest(layers[2],layers[3])
  }
  if(x===-4096&&z===8192)cheryomushkiHouses(layers)
}

export function inFeature(f:Feature,x:number,z:number){
  if(f.arcade)return f.arcade.walls.some(p=>inside(x,z,p))
  if(!inside(x,z,f.p))return false
  if(f.holes)for(const ring of f.holes)if(inside(x,z,ring))return false
  return true
}
