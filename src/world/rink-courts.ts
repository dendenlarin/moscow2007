import {area,inside,segmentDistance2} from '../math.ts'
import {HOUSE,PARK,PATH,PITCH,YARD,decodeFeature,type Feature} from './tiles.ts'

// Слой 2 ячейки -2_3. Стена, дециметры от её начала, точка на
// существующей дорожке и её ключ. Отдельно от лестниц идут входы
// в нежилые помещения, их не включаем в счётчик подъездов.
type Link=[wall:number,dm:number,x:number,z:number,seed:number]
type Home={
  index:number;way:number;street:string;no:string;x:number;z:number
  levels:number;vertices:number;first:[number,number];old:number[];extra?:Link[];service?:Link
}
const novo='Новочерёмушкинская улица',big='Большая Черёмушкинская улица'
const homes:Home[]=[
  // Предполагаем сквозные вестибюли у двух лестниц. У западного выхода
  // тропинка огибает ствол 26918 и выходит в разрыв палисадника.
  {index:496,way:35036767,street:novo,no:'23 к4',x:-2467.4,z:7737.35,levels:16,vertices:12,
    first:[-2486.1,7718.9],old:[11,128,11,385],extra:[[7,36,-2446.7,7722.7,39979],[3,35,-2463.4,7713.2,39979]]},
  {index:482,way:35036219,street:novo,no:'23 к3',x:-2402.75,z:7690.3,levels:14,vertices:4,
    first:[-2432.5,7696.9],old:[2,148,2,443]},
  {index:483,way:35036220,street:novo,no:'23 к2',x:-2365.6,z:7649.9,levels:17,vertices:10,
    first:[-2361.7,7678.5],old:[6,76],extra:[[7,166,-2383.7,7659,39979]]},
  {index:484,way:35036223,street:novo,no:'23 к1',x:-2417.5,z:7604.6,levels:14,vertices:4,
    first:[-2446,7596.1],old:[3,144,3,433]},
  // 11868377922 и 11868377923 уже записаны в entrances.
  // Узел 11868377924 стоит на стыке двух звеньев стены.
  {index:490,way:35036442,street:big,no:'32 к2',x:-2390.65,z:7768.65,levels:5,vertices:9,
    first:[-2414.7,7761],old:[4,8,5,51],service:[5,0,-2383.6,7764.6,9244]},
  // 11883433627 — вход с внешнего тротуара, не подъезд.
  {index:491,way:35036443,street:big,no:'32 к1',x:-2348.7,z:7829.3,levels:5,vertices:7,
    first:[-2382,7812.4],old:[2,158],extra:[[6,197,-2342,7852.8,9530]],service:[6,0,-2324.9,7842.9,9530]},
  {index:477,way:35028159,street:big,no:'30 к2',x:-2325.2,z:7727.9,levels:5,vertices:6,
    first:[-2358.4,7725.8],old:[2,126,2,379],extra:[[1,158,-2347.3,7713.7,9530]]},
  {index:473,way:34935550,street:big,no:'30 к1',x:-2285.9,z:7790.05,levels:5,vertices:6,
    first:[-2300.1,7765.3],old:[2,121,2,364],extra:[[5,284,-2290.3,7792.5,9244]]}
]
const bySeed=new Map(homes.map(h=>[h.way&65535,h]))

export function rinkHome(f:Feature){
  const h=bySeed.get(f.seed)
  if(!h||f.kind!==HOUSE||f.house?.street!==h.street||f.house.no!==h.no||f.house.levels!==h.levels||
     Math.abs(f.x-h.x)>=.1||Math.abs(f.z-h.z)>=.1||f.p.length!==h.vertices*2||
     Math.hypot(f.p[0]-h.first[0],f.p[1]-h.first[1])>=.1||f.arcade||f.holes||f.volumes)return
  // Смена начала контура или появление новых меток отменяет ручную
  // раскладку, в том числе места лавочек и нежилых входов.
  const d=f.entrances??f.estimatedDoors
  if(!d||Boolean(f.entrances)!==(h.way===35036442)||!h.old.every((v,i)=>d[i]===v))return
  const k=h.old.length
  if(d.length===k||h.extra&&d.length===k+2*h.extra.length&&
     h.extra.every(([wall,dm],i)=>d[k+2*i]===wall&&d[k+2*i+1]===dm))return h
}

function line(kind:number,style:number,seed:number,x:number,z:number,u:number,v:number){
  const a=Math.round(10*x),b=Math.round(10*z)
  return decodeFeature([kind,style,0,seed,a,b,Math.round(10*u)-a,Math.round(10*v)-b],0,0)
}

function walk(f:Feature,[wall,dm,x,z]:Link){
  const p=f.p,j=2*wall,i=(j+p.length-2)%p.length
  const dx=p[j]-p[i],dz=p[j+1]-p[i+1],w=Math.hypot(dx,dz),d=Math.sign(area(p))*1.35
  return line(PATH,4,f.seed,p[i]+(.1*dm*dx+d*dz)/w,p[i+1]+(.1*dm*dz-d*dx)/w,x,z)
}

type Layer=(Feature|undefined)[]
/** Только разметка пешеходов. На большой карте часть строк слоя
 * пропущена. В адресной утилите слоя покрытий вообще нет. */
export function rinkYards(houses:Layer,grounds?:Layer){
  const nearby=grounds?.filter((o):o is Feature=>!!o&&(o.kind===PATH||o.kind===PARK||o.kind===PITCH||o.kind===YARD&&o.style===10)&&
    o.maxX>=-2500&&o.minX<=-2280&&o.maxZ>=7630&&o.minZ<=7860)
  const reaches=(seed:number,x:number,z:number)=>nearby?.some(o=>{
    if(o.kind!==PATH||o.seed!==seed||o.style!==2&&o.style!==4)return false
    const p=o.p
    for(let i=2;i<p.length;i+=2)
      if(segmentDistance2(x,z,p[i-2],p[i-1],p[i],p[i+1])<.12**2)return true
    return false
  })
  for(const h of homes){
    const f=houses[h.index]
    if(!f||rinkHome(f)!==h)continue
    if(h.extra&&f.estimatedDoors?.length===h.old.length&&
        (!grounds||h.extra.every(([,,x,z,seed])=>reaches(seed,x,z)))){
      f.estimatedDoors=[...h.old,...h.extra.flatMap(([i,dm])=>[i,dm])]
      if(!grounds)continue
      for(const link of h.extra){
        const path=walk(f,link)
        if(!reaches(f.seed,path.p[0],path.p[1]))grounds.push(path)
      }
      if(h.way===35036767){
        // Разрезаем только известную низкую секцию. Забор 111093381
        // между 23 к4 и 23 к5 остаётся целым.
        const rail=nearby?.find(o=>o.kind===YARD&&o.seed===32062&&o.p.length===4&&
          Math.hypot(o.p[0]+2477.9,o.p[1]-7708.6,o.p[2]+2455.7,o.p[3]-7721)<.1)
        if(rail){
          rail.kind=-1
          grounds.push(line(YARD,10,rail.seed,-2477.9,7708.6,-2468.1,7714.1),
            line(YARD,10,rail.seed,-2464.9,7715.9,-2455.7,7721))
        }
      }
    }
    if(grounds&&h.service){
      const [,,x,z,seed]=h.service
      if(reaches(seed,x,z)&&!reaches(f.seed,x,z))grounds.push(walk(f,h.service))
    }
  }
  // В сквере 116927221 площадка отмечена точкой 11868404946.
  // Расчётные границы параллельны проездам, проходы с двух торцов.
  const seed=11868404946&65535
  if(grounds&&nearby&&houses[477]&&rinkHome(houses[477])?.way===35028159&&
     reaches(1536,-2345.8,7765.6)&&reaches(9244,-2315.7,7748)&&
     !reaches(seed,-2345.8,7765.6)&&!nearby.some(o=>o.kind===PITCH&&Math.hypot(o.x+2330.6,o.z-7756.6)<12)){
    // В forMap остаются только дорожки. В полном слое проверяем
    // границы сквера перед добавлением расчётного контура.
    if(nearby.some(o=>o.kind!==PATH)){
      const park=nearby.find(o=>o.kind===PARK&&o.seed===(116927221&65535)&&Math.hypot(o.x+2338.25,o.z-7779.05)<.1)
      const play=decodeFeature([PITCH,1,0,seed,-23414,77555,152,-88,64,110,-152,88],0,0)
      if(!park||!play.p.every((x,i,p)=>i%2===1||inside(x,p[i+1],park.p)))return
      grounds.push(play)
    }
    grounds.push(line(PATH,4,seed,-2338.2,7761,-2345.8,7765.6),
      line(PATH,4,seed,-2323,7752.2,-2315.7,7748))
  }
}
