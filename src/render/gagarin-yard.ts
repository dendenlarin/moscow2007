import {gagarinHome} from '../world/gagarin-block.ts'
import {PITCH,type CityData,type Feature} from '../world/tiles.ts'
import type {Elevation} from './architecture.ts'
import type {houseCourt,PlayPlan} from './cheremushki-courts.ts'

// Промежутки между лестницами шириной 17 м. У десятого дома
// проезд ближе к стене, поэтому его палисадники уже и мельче.
export function gagarinGarden(f:Feature):ReturnType<typeof houseCourt>{
  const h=gagarinHome(f)
  if(!h)return
  if(h.no==='8')return {x:f.x,z:f.z,seed:f.seed,beds:[],benchDepth:{0:0}}
  return {
    x:f.x,z:f.z,seed:f.seed,benchDepth:{2:1.26},
    beds:h.no==='10'
      ?[[3,-8.5,5.6,4.35],[3,8.5,5.8,4.4]]
      :[[3,-8.6,7.2,5.35],[3,8.5,6.6,5.2]]
  }
}

// Дублирующая полоса landing не нужна поверх 536297243 и шести
// подходов к пятиэтажкам. При смене данных сохраняем обычный поиск.
export function gagarinLanding(a:Elevation,x:number,world:CityData){
  const [u,,v]=a.pt(x,0,1.65)
  return world.onPath(u,v)
}

// На плане 2012 года обозначена площадка 193363718. Заменяем только
// раскладку типового инвентаря в её пределах. Обе дорожки идут снаружи.
export function gagarinPlay(f:Feature):PlayPlan|undefined{
  if(f.kind!==PITCH||f.style!==1||f.seed!==32518||f.p.length!==8||
     Math.hypot(f.x+2238.3,f.z-4929.85)>.1||Math.hypot(f.p[0]+2232.6,f.p[1]-4916.1)>.1)return
  return {slide:[-7,-1.3],swing:[7.6,-1.4],box:[0,1.9],shade:true,
    seats:[[-7.8,3.55],[7.5,3.55]],bin:[5.1,3.55]}
}
