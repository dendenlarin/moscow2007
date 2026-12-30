import layout from './platforms.json'
import {distance,mix,segmentDistance2,type Vec} from '../math.ts'
import {foundation} from './landmarks.ts'

export type Yard=keyof typeof layout
export type Carriage=Vec&{index:number;last:number;rotation:number;color:number;start:number}
export type Track={ref:number;source:number;width:number;start:number;count:number}
export type Terminal=Vec&{id:Yard;samples:Vec[];trains:Carriage[];tracks:Track[]}
export const carriageLength=20.56
// Временная граница работ внутри кольца площадки Тверской Заставы.
export const excavation={x:-2335,z:-2966,height:2.48,p:new Float32Array([
  -2361,-2977,-2342,-3002,-2298,-2974,-2335,-2919
])}

// Строительная площадка на Павелецкой. Линия OSM 43539430 в декабре 2009 г.
// Восточную вершину сдвигаем внутрь на 5,6 м для зазора до дороги.
export const pavelSite={x:1195,z:2104,height:2.53,p:new Float32Array([
  1057,2162.2,1056.3,2146.8,1060.7,2129.9,1062.9,2125.5,1092.8,2114.5,
  1149.8,2084.4,1192.6,2059.5,1244.5,2010.5,1254.7,2009,1259,2017.4,1324.3,2141.2
])}

// Нижняя площадка лестницы. Пролёт над дорогой свободен.
export const kurskSteps=foundation({x:2531.6,z:-822,rotation:-1.3089},0,0,10.66,6.54,8.1)
export const railBases:ReturnType<typeof foundation>[]=[]
// Места стоянки выбраны для сцены 2009 года. В архиве указаны только
// рельсы и перроны, расположение и окраска составов художественные.
const consists=new Map<number,number>([
  [143768986,0x337352],[143768982,0x315375],[146021984,0x8c3d3b],[143775460,0x326458],
  [100876968,0x325d42],[100877064,0x29614c],[100877211,0x376653],
  [133164649,0x3c7254],[133164663,0x305672],
  [286856621,0x436a4f],[286856666,0x3a5f8c],[286856662,0x723e46],
  [78549989,0x297055],[78549994,0x294969],[78532910,0x2d6753],[78532911,0x336656],
  [78549992,0x424e65],[78549975,0x277849],[4412180,0x903d39],[30795403,0x2c754a],
  [39550561,0x414fa1],[30795410,0x388569],[39545194,0x344c6e],[39550580,0x3c7757],
  [39550582,0x837862],[39545205,0x318570],[169913161,0x924238],[40847678,0x377547],
  [169436505,0x448457],[158520952,0x334a60]
])

function yard(id:Yard):Terminal{
  const tracks:Track[]=[],samples:Vec[]=[],trains:Carriage[]=[]
  let x=0,z=0
  for(const path of layout[id]){
    const {ref,width,source}=path
    const points=path.p.map(([x,z])=>({x,z}))
    const len:number[]=[0]
    for(let i=1;i<points.length;i++)len.push(len[i-1]+distance(points[i-1],points[i]))
    const length=len[len.length-1]
    function point(at:number){
      let j=1
      while(j<len.length-1&&len[j]<at)j++
      const t=(at-len[j-1])/(len[j]-len[j-1]||1),a=points[j-1],b=points[j]
      return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)}
    }
    const start=samples.length,n=Math.ceil(length/10.3)
    for(let i=0;i<=n;i++)samples.push(point(length*i/n))
    tracks.push({ref,source,width,start,count:n})
    const middle=point(length/2)
    x+=middle.x;z+=middle.z
    if(width){
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j],rotation=Math.atan2(a.z-b.z,b.x-a.x)
        railBases.push(foundation({x:(a.x+b.x)/2,z:(a.z+b.z)/2,rotation},0,0,distance(a,b),width,1.12))
      }
    }
    const color=consists.get(ref)
    if(!color)continue
    const begin=id==='kazanRail'?39:id==='belRail'?31:16
    const last=Math.min(8,Math.floor((length-begin-6)/carriageLength))-1
    for(let index=0;index<=last;index++){
      const d=begin+index*carriageLength
      const a=index?samples[samples.length-1]:point(d),b=point(d+carriageLength)
      const car={x:(a.x+b.x)/2,z:(a.z+b.z)/2,rotation:Math.atan2(a.z-b.z,b.x-a.x),
        color,index,last,start:samples.length}
      samples.push(a,b)
      trains.push(car)
      railBases.push(foundation(car,0,0,carriageLength,3.04,4.35))
    }
  }
  return {id,x:x/tracks.length,z:z/tracks.length,samples,tracks,trains}
}

export const stationsByRail=(Object.keys(layout) as Yard[]).map(yard)

// Пути у перронов нарисованы моделью вокзала, без платформ.
const yardLines=stationsByRail.map(({tracks,samples})=>{
  const rows=tracks.filter(t=>!t.width).map(t=>samples.slice(t.start,t.start+t.count+1)),all=rows.flat()
  return {rows,x0:Math.min(...all.map(p=>p.x)),x1:Math.max(...all.map(p=>p.x)),
    z0:Math.min(...all.map(p=>p.z)),z1:Math.max(...all.map(p=>p.z))}
})
/** Ближе r метров к пути, который принадлежит модели вокзала. */
export const nearYard=(x:number,z:number,r:number)=>yardLines.some(y=>
  x>y.x0-r&&x<y.x1+r&&z>y.z0-r&&z<y.z1+r&&y.rows.some(row=>
    row.some((p,i)=>i>0&&segmentDistance2(x,z,row[i-1].x,row[i-1].z,p.x,p.z)<r*r)))
