import {segmentDistance2} from '../math.ts'
import {PATH,decodeFeature,type Feature} from './tiles.ts'

/** Большая Черёмушкинская, 26 к4, дом 35035463. У двери 13008331782
 * нет выхода к проезду 35042251. На краю стоянки нужен тот же PATH,
 * что и у двух соседних дверей, чтобы там не создавались машины. */
export function parkingWalk(f:Feature|undefined,grounds?:(Feature|undefined)[]){
  if(!grounds||!f||f.seed!==39239||f.house?.street!=='Большая Черёмушкинская улица'||
    f.house.no!=='26 к4'||Math.abs(f.x+2255.65)>.1||Math.abs(f.z-7633.95)>.1||
    f.entrances?.[0]!==5||f.entrances[1]!==8)return
  const x=-2282.6,z=7640.1,u=-2287.5,v=7631.3
  let lane=false
  for(const o of grounds){
    if(o?.kind!==PATH||o.minX>x+2||o.maxX<u-2||o.minZ>z+2||o.maxZ<v-2)continue
    const p=o.p
    for(let i=2;i<p.length;i+=2){
      if(segmentDistance2(x,z,p[i-2],p[i-1],p[i],p[i+1])<1.6**2)return
      if(o.style===2&&o.seed===46027&&segmentDistance2(u,v,p[i-2],p[i-1],p[i],p[i+1])<.1**2)lane=true
    }
  }
  if(lane)grounds.push(decodeFeature([PATH,4,0,f.seed,0,0,Math.round((u-x)*10),Math.round((v-z)*10)],x,z))
}
