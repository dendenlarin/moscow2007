import {clamp,type Vec} from '../math.ts'
import {acrossDoor,alongDoor} from '../game/metro-walk.ts'
import type {MetroDoor} from '../world/metro-doors.ts'

// Под переходом могут быть ещё две лестницы. Близости в плане недостаточно:
// с нижнего марша к платформе не виден выход за стеной соседнего коридора.
export function seesStreet(d:MetroDoor,p:Vec,y:number){
  const depth=alongDoor(d,p)-d.street
  if(depth<-.05)return false
  return Math.abs(acrossDoor(d,p))<=d.half+.5+depth*.75&&Math.abs(d.y-y)<7.5
}

// Вид сверху опускаем ещё на тротуаре. За первой ступенью потолок
// уже не позволяет смешивать высокую городскую камеру с подземной.
export function overheadBlend(d:MetroDoor,p:Vec){
  const a=alongDoor(d,p)-d.street
  const b=Math.max(0,Math.abs(acrossDoor(d,p))-d.half)
  const t=clamp(Math.hypot(a,b)/5,0,1)
  return t*t*(3-2*t)
}

// Смешиваем ракурсы только на самом пороге. Даже при повороте камеры
// уличный объектив не должен тянуть подземный через парапет или потолок.
export function streetBlend(d:MetroDoor,p:Vec,y:number,eye:Vec){
  const depth=alongDoor(d,p)-d.street
  if(depth<-.05)return 0
  const t=clamp(Math.max(depth/3.7,Math.abs(y-d.y)/1.8,
    (Math.abs(acrossDoor(d,p))-d.half)/.35,
    (Math.abs(acrossDoor(d,eye))-d.half+.55)/.55,
    (alongDoor(d,eye)+.65)/.7),0,1)
  return 1-t*t*(3-2*t)
}
