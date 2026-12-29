import {rinkHome} from '../world/rink-courts.ts'
import type {Feature} from '../world/tiles.ts'
import type {houseCourt,PlayPlan} from './cheremushki-courts.ts'

// Метры по фасаду и от него, как у frontGarden. В этих дворах уже
// есть деревья из grounds. Второй случайный ряд перед подъездами не нужен.
type Garden=Pick<NonNullable<ReturnType<typeof houseCourt>>,'beds'|'benchDepth'>
const gardens:Record<number,Garden>={
  35036767:{benchDepth:{2:1.26},beds:[
    [5,-3.6,6.2,4.3],[5,6.4,3.2,4.2],[9,2.4,3.6,4.2],
    [11,-20,4.8],[11,-6.1,6.2],[11,6.3,6.4],[11,19.5,4.8]
  ]},
  35036219:{beds:[
    [2,-22,5],[2,-9.8,4.1,4.3],[2,.8,5.6,4.5],[2,8.6,5.1],[2,19.8,3.9],
    [1,.85,4.8,3.9],[0,-8.4,6.4],[0,14.1,6.6]
  ]},
  35036220:{beds:[[7,-4,5.5],[7,9.1,3.6],[5,-5.7,6],[5,5.8,4.7]]},
  35036223:{beds:[[1,-6,5.6],[1,4.7,6.8],[1,24.3,5.6]]},
  35036442:{beds:[[1,9.1,6.2,4],[1,-10.7,4.2,3.5],[0,-7.2,5.6],[0,12,6.4]]},
  35036443:{beds:[[6,6.4,6,4.4],[0,-9,6.2],[0,10.6,6]]},
  35028159:{beds:[[1,-8.8,5,3.6]]},
  34935550:{beds:[[3,-9.2,6.4,4],[3,5.5,5.8,4]]}
}

export function rinkGarden(f:Feature){
  const h=rinkHome(f)
  if(h)return {seed:f.seed,x:f.x,z:f.z,...gardens[h.way]}
}

export function rinkPlay(f:Feature):PlayPlan|undefined{
  if(f.seed!==31954||Math.hypot(f.x+2330.6,f.z-7756.6)>.1)return
  // Между двумя дорожками оставляем середину площадки свободной.
  return {slide:[0,-2.55],houses:[[-5.44,-2.58,Math.PI/2]],box:[-5,2.6],shade:true,
    swing:[4.9,2.46],single:true,seats:[[-.9,4.57],[4.9,-4.55]],bin:[1.14,4.57]}
}
