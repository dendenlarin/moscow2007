import type {CityData,Feature} from '../world/tiles.ts'
import type {Decor} from './streets.ts'

/** Расчётная полоса для пассажиров. Четвёртая пара после точки
 * остановки задавала предполагаемое место стойки, не архивный знак. */
export function tramPlatform(f:Feature){
  const [,,ax,az,bx,bz,cx,cz]=f.p
  const length=Math.hypot(bx-ax,bz-az),u=(bx-ax)/length,v=(bz-az)/length
  return {x:(ax+cx)*.5,z:(az+cz)*.5,u,v,half:length*.5,
    width:Math.hypot(cx-bx,cz-bz)}
}

export function boarding(d:Decor,f:Feature,world:CityData){
  const p=tramPlatform(f)
  const {width,u,v}=p
  const count=width<1.1?1:2+f.seed%2
  for(let j=0;j<count;j++){
    const seed=f.seed+107*j,along=[-.24,-2.14,1.71][j],offset=[.08,-.14,.32][j]
    const x=p.x+u*along+v*offset,z=p.z+v*along-u*offset
    if(world.onPath(x,z,.35,true))continue
    const glance=[.84,.12,.43][j]
    d.walks.push({a:{x,z},b:{x:x+v-u*glance,z:z-u-v*glance},style:1+seed%7,phase:(seed%97)/97,y:.039,kind:'wait'})
  }
  return p
}
