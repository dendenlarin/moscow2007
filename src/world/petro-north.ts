import {HOUSE,PATH,type Feature} from './tiles.ts'

// Локомотивный проезд, архив -2_-5. way и старый центр опознают
// исходный контур. Вершины и отступы подъездов уточнены вместе по OSM.
// Длины от предыдущей вершины до двери хранятся в дециметрах.
type Plot={
  index:number;way:number;no:string;x:number;z:number
  outline:number[];entries:number[]
}
const plots:Plot[]=[
  {index:156,way:27743986,no:'7',x:-2683.15,z:-10010,
    outline:[-2666.66,-9992.03,-2682.37,-9985.67,-2686.47,-9995.74,-2683.9,-9996.78,
      -2700.54,-10037.7,-2703.11,-10036.65,-2707.38,-10047.14,-2691.67,-10053.51],
    entries:[4,39,4,218,4,397]},
  {index:131,way:27739017,no:'9',x:-2722.8,z:-10103.9,
    outline:[-2752.05,-10149.98,-2739.42,-10155.89,-2700.03,-10071.97,-2712.65,-10066.06],
    entries:[0,93,0,278,0,464,0,649,0,834]},
  {index:130,way:27739016,no:'9А',x:-2764.5,z:-10083.15,
    outline:[-2789.12,-10121.56,-2776.74,-10127.16,-2745.84,-10059.11,-2758.23,-10053.52],
    entries:[]},
  {index:132,way:27739323,no:'11/10',x:-2765.8,z:-10199.7,
    outline:[-2790.56,-10236.92,-2777.68,-10242.61,-2747.55,-10174.74,-2760.43,-10169.05],
    entries:[0,93,0,278,0,464,0,650]}
]

const selected=new WeakMap<Feature,Plot>()
export const northPlot=(f:Feature)=>selected.get(f)

function walk(seed:number,x:number,z:number,u:number,v:number):Feature{
  return {kind:PATH,style:4,height:0,seed,x:(x+u)/2,z:(z+v)/2,
    minX:Math.min(x,u),maxX:Math.max(x,u),minZ:Math.min(z,v),maxZ:Math.max(z,v),
    p:new Float32Array([x,z,u,v])}
}

// До регистрации ячеек заменяем одно и то же кольцо для физики, карты
// и обоих уровней детализации. Высота, индекс и ключ остаются прежними.
export function alignPetroNorth(layers:(Feature|undefined)[][]){
  const paths=layers[3]
  for(const s of plots){
    const f=layers[0]?.[s.index],h=f?.house
    if(!f||!h||f.kind!==HOUSE||f.seed!==(s.way&65535)||h.street!=='Локомотивный проезд'||
      h.no!==s.no||h.levels!==5||Math.hypot(f.x-s.x,f.z-s.z)>.08||f.p.length!==s.outline.length||
      f.holes||f.arcade||f.volumes||f.estimatedDoors||(f.entrances?.length??0)!==s.entries.length)continue
    const p=f.p=new Float32Array(s.outline)
    const xs=p.filter((_,i)=>i%2===0),zs=p.filter((_,i)=>i%2===1)
    f.minX=Math.min(...xs);f.maxX=Math.max(...xs)
    f.minZ=Math.min(...zs);f.maxZ=Math.max(...zs)
    f.x=(f.minX+f.maxX)/2;f.z=(f.minZ+f.maxZ)/2
    if(s.entries.length)f.entrances=s.entries.slice()
    selected.set(f,s)
    if(!paths)continue
    // Связи оценены по кромкам проездов. У 9А дорожка проходит с
    // запада от 9А с2. Боковые ветви начинаются у её восточного края.
    if(s.no==='9А')paths.push(
      walk(f.seed,-2735.6,-10042.31,-2778.41,-10136.6),
      walk(f.seed,-2754.39,-10086,-2737.24,-10093.79),
      walk(f.seed,-2762.12,-10103.03,-2744.82,-10110.88))
    if(s.no==='11/10')paths.push(walk(f.seed,-2782.62,-10241.93,-2787.94,-10253.97))
  }
}
