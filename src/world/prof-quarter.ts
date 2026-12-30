import {along} from '../math.ts'
import {decodeFeature,HOUSE,PATH,type Feature} from './tiles.ts'

// Профсоюзная, чётная сторона. Контуры OSM 2009, адрес и серии из
// housing/-2_4. Четыре отступа в дм на стене 2, от вершины 1 к 2.
const homes=[
  {index:24,way:29093439,no:'36 к1',design:'1-515-4/М',x:-3834.15,z:8217.55,
    ring:[-3868.7,8205.5,-3860.7,8192.4,-3799.6,8229.5,-3807.6,8242.7],doors:[129,256,470,616]},
  {index:23,way:29093438,no:'38 к1',design:'1-515-4/М',x:-3861.15,z:8266.55,
    ring:[-3895.7,8254.5,-3887.7,8241.4,-3826.6,8278.5,-3834.6,8291.7],doors:[85,217,420,588]},
  {index:22,way:29093437,no:'40 к1',design:'1-511-4/М',x:-3900.15,z:8316.75,
    ring:[-3934.7,8304.7,-3926.7,8291.6,-3865.6,8328.8,-3873.6,8341.9],doors:[161,313,487,644]}
] as const

const same=(p:Float32Array,q:readonly number[])=>p.length===q.length&&q.every((v,i)=>Math.abs(p[i]-v)<.05)

export function profQuarterHome(f:Feature){
  const h=f.house,d=f.entrances
  if(h?.street!=='Профсоюзная улица'||f.kind!==HOUSE||h.levels!==5||h.year!==1960||
    f.height!==16.2||f.arcade||f.volumes||f.holes||f.estimatedDoors||d?.length!==8)return
  const site=homes.find(s=>s.no===h.no)
  if(site&&f.seed===(site.way&65535)&&h.design===site.design&&
    Math.hypot(f.x-site.x,f.z-site.z)<.06&&same(f.p,site.ring)&&
    site.doors.every((dm,i)=>d[2*i]===2&&d[2*i+1]===dm))return site
}

type Point=[number,number]
type Layer=(Feature|undefined)[]

// Оценочные проходы только на поверхности. На плане и в игре один слой
// PATH 4. Исходные записи входов, проезды и автомобильный граф сохраняются.
export function profQuarterWalks(layers:Layer[]){
  const walks:Feature[]=[]
  const lane=layers[3]?.[95]
  if(lane?.kind!==PATH||lane.style!==2||lane.seed!==38475||lane.height||
    !same(lane.p,[-3890.2,8232.7,-3817,8276.9,-3800.4,8265]))return walks
  const archive=layers[0]
  if(!homes.every(h=>{
    const f=archive?.[h.index]
    return f&&profQuarterHome(f)===h
  }))return walks

  const add=(seed:number,...points:Point[])=>{
    const row=[PATH,4,0,seed]
    let x=0,z=0
    for(const [u,v] of points){
      const a=Math.round(10*u),b=Math.round(10*v)
      row.push(a-x,b-z)
      x=a;z=b
    }
    walks.push(decodeFeature(row,0,0))
  }
  const [x,z,u,v,r,s]=lane.p
  for(const h of homes){
    const f=archive[h.index]!,p=f.p,dx=p[4]-p[2],dz=p[5]-p[3],w=Math.hypot(dx,dz)
    const at=(t:number,d:number):Point=>[p[2]+(dx*t+dz*d)/w,p[3]+(dz*t-dx*d)/w]
    const middle=h.no==='38 к1'
    // От крайних домов к 38475 — в обход обоих торцов. У 38-го
    // асфальт перед самими дверями. Проецируем их на первое звено.
    if(!middle)add(f.seed,[x,z],at(-7,7.6),at(w+(h.no==='36 к1'?7:13),7.6),
      h.no==='36 к1'?[r,s]:[u,v])
    const doors=f.entrances!
    for(let i=1;i<doors.length;i+=2){
      const t=doors[i]*.1,a=at(t,1.65)
      if(middle){
        const k=along(...a,x,z,u-x,v-z)
        add(f.seed,a,[x+k*(u-x),z+k*(v-z)])
      }else add(f.seed,a,at(t,7.6))
    }
  }
  // Выход к тротуару Профсоюзной между машинами у звена 267946.
  add(lane.seed,[r,s],[-3769.7,8276.6])
  return walks
}
