import {area} from '../math.ts'
import {PATH,type Feature} from './tiles.ts'

// Большая Черёмушкинская, 2. Слой 2 ячейки -1_3. После номера стены
// и отступа в дм указана точка выхода к проезду, если дорожки ещё нет.
type Door=[wall:number,dm:number] | [wall:number,dm:number,x:number,z:number]
type Block={index:number;seed:number;no:string;x:number;z:number;old:number[];doors:Door[]}
const blocks:Block[]=[
  // 30385903. Адресную табличку ставим напротив поворота проезда.
  {index:250,seed:42735,no:'2 к4',x:-1353.25,z:6526.35,old:[4,136],
    doors:[[1,227,-1369.8,6526.9],[1,106,-1375.6,6516.4],[2,143,-1368.5,6529.2]]},
  // 30385711. Сохраняем три подхода, в том числе средний с пешеходом.
  {index:237,seed:42543,no:'2 к5',x:-1405.05,z:6438.65,old:[0,139,0,417,0,695],
    doors:[[0,139],[0,277,-1425.9,6434.2],[0,417],[0,695]]},
  // 30385712. За уступом фасада аптека, оба крыльца южнее витрины.
  {index:238,seed:42544,no:'2 к6',x:-1495.65,z:6351.85,old:[31,104,31,313],
    doors:[[31,104],[31,313],[1,201,-1494.5,6374],[1,310,-1488.3,6383]]}
]

const matches=(f:Feature,b:Block)=>f.seed===b.seed&&f.house?.no===b.no&&
  f.house.street==='Большая Черёмушкинская улица'&&Math.abs(f.x-b.x)<.1&&Math.abs(f.z-b.z)<.1

export function cheryomushkiStairs(f:Feature){
  const d=f.estimatedDoors
  return !!d&&blocks.some(b=>matches(f,b)&&d.length===2*b.doors.length&&
    b.doors.every(([wall,dm],k)=>d[2*k]===wall&&d[2*k+1]===dm))
}

/** Уточняем только прежнюю оценку. Новые метки карты всегда приоритетны.
 * У адресной утилиты нет слоя двора, но те же расчётные входы. */
export function cheryomushkiYards(houses:(Feature|undefined)[],grounds?:(Feature|undefined)[]){
  for(const block of blocks){
    const f=houses[block.index]
    if(!f||!matches(f,block)||f.entrances||f.estimatedDoors?.join()!==block.old.join())continue
    f.estimatedDoors=block.doors.flatMap(([wall,dm])=>[wall,dm])
    if(!grounds)continue
    // У к4 прежняя расчётная дорожка вела к внешней стене.
    if(block.no==='2 к4'){
      const old=grounds.find(o=>o?.kind===PATH&&o.style===4&&o.seed===f.seed&&
        Math.abs(o.p[0]+1351.2)<.1&&Math.abs(o.p[1]-6551.8)<.1)
      if(old)old.kind=-1
    }
    const side=Math.sign(area(f.p))
    for(const door of block.doors){
      if(door.length===2)continue
      const [wall,dm,x,z]=door,p=f.p,j=wall*2,i=(j+p.length-2)%p.length
      const dx=p[j]-p[i],dz=p[j+1]-p[i+1],w=Math.hypot(dx,dz)
      // Начало на отмостке в 1,35 м от стены, как в current_yards.py.
      const u=p[i]+(dx*dm*.1+side*dz*1.35)/w,v=p[i+1]+(dz*dm*.1-side*dx*1.35)/w
      grounds.push({kind:PATH,style:4,seed:f.seed,height:0,p:new Float32Array([u,v,x,z]),
        x:(u+x)/2,z:(v+z)/2,minX:Math.min(u,x),maxX:Math.max(u,x),
        minZ:Math.min(v,z),maxZ:Math.max(v,z)})
    }
  }
}
