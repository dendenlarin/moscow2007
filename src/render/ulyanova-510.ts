import type {Ring} from '../math.ts'
import {RESIDENTIAL} from '../world/houses.ts'
import {HOUSE,type Feature} from '../world/tiles.ts'
import type {houseCourt} from './cheremushki-courts.ts'

type Section={
  no:string;way:number;design:string;shape:number;height:number;doors:number[];p:number[]
  corners:number[];face:number;trim:number;roof:number;base:number;tag:number;closed?:number
  beds:NonNullable<ReturnType<typeof houseCourt>>['beds']
}

// Углы от внешнего фасада к лестничному, по положительному обходу.
// Номера стен палисадников относятся к полному контуру с узлами подъездов.
const sections:Section[]=[
  {no:'13 к2',way:34234039,design:'1-510-3/М',shape:0,height:16.2,doors:[3,8,3,161,4,157],
    p:[-3099.4,6675.9,-3087.6,6682.9,-3092.6,6691.1,-3101.3,6705.6,-3109.8,6719.7,-3114.4,6727.4,-3126.1,6720.4],
    corners:[6,0,1,5],face:0xe5e2d7,trim:0x697975,roof:0x777e7a,base:0.82,
    tag:0,beds:[[3,.4,6.8,5.1],[4,-.8,5.2,4.7]]},
  {no:'8 к1',way:35575131,design:'1-510-2',shape:2,height:16.2,doors:[2,8,2,159],
    p:[-3427.4,6683.1,-3420,6687.6,-3405.8,6696.3,-3400.1,6699.7,-3394.7,6690.8,-3421.9,6674.2],
    corners:[5,4,3,0],face:0xe4ddca,trim:0x976548,roof:0x807672,base:0.95,
    tag:4,beds:[[2,-.8,6.2,5.6]]},
  {no:'9/11 к2',way:35604086,design:'1-510-3/М',shape:2,height:15.6,doors:[4,8,4,155,5,155],
    p:[-3306.3,6630.5,-3298.2,6635.4,-3296.8,6636.2,-3291.6,6627.6,-3283,6613.8,-3274.6,6599.9,-3268.9,6590.8,-3278.4,6585,-3302.3,6624],
    corners:[0,7,6,2],face:0xe2dfd4,trim:0x72795e,roof:0x71797b,base:0.78,
    tag:4,closed:0,beds:[[4,-.7,5.8,4.2],[5,1.3,4.1,5.8]]},
  {no:'9/11 к1',way:35604095,design:'1-510-3/Ю',shape:2,height:15.6,doors:[4,8,5,8,5,205],
    p:[-3304.5,6645.5,-3259.2,6673.4,-3253,6663.3,-3259.7,6659.1,-3275.9,6649.1,-3294,6638,-3296.8,6636.2,-3298.2,6635.4],
    corners:[1,0,7,2],face:0xe8dbc4,trim:0x925f51,roof:0x757c7c,base:0.81,
    tag:0,closed:4,beds:[[4,1.5,4.6,3.8],[5,.6,6.3,4.15]]},
  {no:'13 к1',way:36455496,design:'1-510-3/Ю',shape:3,height:15.6,doors:[3,8,3,187,4,183],
    p:[-3124.1,6755.7,-3117.8,6745.2,-3123.6,6741.7,-3140.3,6731.7,-3156.7,6722,-3163.4,6718,-3169.7,6728.5],
    corners:[0,6,5,1],face:0xebe4d4,trim:0x736353,roof:0x767f82,base:0.81,
    tag:4,beds:[[3,1,6.4,4.15],[4,-1.2,4.4,3.27]]},
  {no:'8 к2',way:40608356,design:'1-510-2',shape:2,height:15.6,doors:[4,8,4,145],
    p:[-3471.5,6642.9,-3441.8,6660.7,-3448.3,6671.5,-3456.2,6666.8,-3469.4,6659.1,-3478.5,6653.7],
    corners:[0,1,2,5],face:0xe8dbc3,trim:0x67796c,roof:0x776b62,base:1.34,
    tag:0,beds:[[4,0,6.7,4.2]]}
]

function matches(p:Ring,points:number[]){
  return p.length===points.length&&points.every((v,i)=>Math.abs(p[i]-v)<.05)
}

export function ulyanova510(f:Feature){
  const h=f.house
  if(h?.street!=='улица Дмитрия Ульянова'||f.kind!==HOUSE||!(h.flags&RESIDENTIAL)||
     h.levels!==5||h.year!==1959||!f.entrances||f.arcade||f.estimatedDoors||f.holes||f.volumes)return
  const site=sections.find(s=>s.no===h.no)
  if(site&&f.seed===(site.way&65535)&&h.design===site.design&&h.roof===site.shape&&
     Math.abs(f.height-site.height)<.05&&Math.hypot(f.x-(f.minX+f.maxX)/2,f.z-(f.minZ+f.maxZ)/2)<.05&&
     matches(f.p,site.p)&&matches(f.entrances,site.doors))return site
}
