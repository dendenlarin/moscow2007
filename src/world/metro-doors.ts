import {clamp,dir} from '../math.ts'
import {metroPoint,type Metro,type MetroEntrance,type MetroPoint,type MetroStation} from './metro.ts'
import {deepDoor} from './metro-deep-doors.ts'
import {ground} from './relief.ts'

// Метры от верхней ступени или двери. Внутрь идём по u, поперёк по (uz,-ux).
export type MetroDoor=MetroPoint & {
  entry:MetroEntrance; ux:number; uz:number; half:number; street:number; hall:number
}
const radius=.31,margin=radius+.01

function threshold(s:MetroStation,entry:MetroEntrance):MetroDoor{
  if(s.plan)return deepDoor(s,entry)
  const {inside,outside}=entry
  const shared=inside.x===outside.x&&inside.z===outside.z
  const dx=inside.x-s.x,dz=inside.z-s.z
  const u=dx*s.tz-dz*s.tx,v=dx*s.tx+dz*s.tz
  // В старых маршах inside уже в 85 см от края. Узел карты может
  // стоять в стороне. Линия равной высоты пола всегда поперёк местной Z.
  const run=s.rooms.find(r=>r.zone==='stairs'&&r.a.y>s.y&&Math.hypot(r.a.x-u,r.a.z-v)<1)
  if(run){
    const {a,b}=run,sign=Math.sign(b.z-a.z),ux=sign*s.tx,uz=sign*s.tz
    const top=metroPoint(s,a.x,a.z),length=Math.hypot(b.x-a.x,b.z-a.z)
    const sin=Math.abs(b.x-a.x)/length,cos=Math.abs(b.z-a.z)/length
    // У поручня ось на 15 см от борта. На косом марше запас и край
    // выреза проецируем в систему порога, учитывая оба конца отрезка.
    let half=(run.half*cos-radius-.22)*cos
    if(s.id==='profsoyuznaya'){
      half=Math.min(half,2.16)
      // У 17147 со стороны проезжей части остаётся только 86 см.
      if(entry.seed===17147){top.x+=.65*uz;top.z-=.65*ux;half-=.65}
    }
    // Фундамент Академической выступает на 10,97/2 − 5,26 м.
    // У выреза свободны первые 15 см. Без верхней площадки оставляем
    // ещё 14 см до ступени, чтобы пройти перепад до доступного пола.
    const lip=s.id==='akademicheskaya'?-(.225+radius+.025):.12
    const street=Math.min(shared?0:s.line===9?-.32:-.14,(lip-half*sin)/cos)
    return {entry,...top,y:a.y,ux,uz,half,street,hall:shared?0:margin}
  }

  // Нормали граней infill и расстояния до стекла из pavilionPlan.
  // На Шаболовской свободная часть проёма смещена к оси зала.
  if(s.id==='oktyabrskaya'||s.id==='shabolovskaya'){
    const [nx,nz,gap,shift,half]=s.id==='oktyabrskaya'?[28.5,.2,1.086,0,1.75]:[-30,-7.2,2.622,.34,1.6]
    const length=Math.hypot(nx,nz),ux=nx/length,uz=nz/length
    const x=inside.x+gap*ux+shift*uz,z=inside.z+gap*uz-shift*ux
    return {entry,x,y:inside.y,z,ux,uz,half,street:-.46,hall:0}
  }

  // Поперечный вход. Для разнесённых поз берём ближайший торец зала
  // со стороны улицы. У общего порога уже есть площадка за спиной.
  const {x:ux,z:uz}=dir(inside.heading)
  if(s.id==='bibirevo'||s.id==='vladykino'){
    // В Бибиреве у двух южных павильонов ступени идут по местной X.
    // Во Владыкине на этом же уровне начинаются стеклянные ротонды.
    const y=s.id==='bibirevo'?ground(entry.x,entry.z):inside.y
    return {entry,x:entry.x,z:entry.z,y,ux,uz,half:1.9,street:-.32,hall:margin}
  }
  const room=s.rooms.find(r=>r.zone==='passage'&&Math.abs((r.a.z+r.b.z)/2-v)<.01&&Math.abs(r.a.x-u)<=r.half)
  const back=room&&!shared?room.half+Math.sign(ux*s.tz-uz*s.tx)*(u-room.a.x):0
  const x=inside.x-back*ux,z=inside.z-back*uz
  // В поперечном профиле зазор для ног уже вычтен из длины комнаты.
  const half=s.id==='leninsky'?1.84:room?Math.abs(room.b.z-room.a.z)/2-('profile' in room?0:radius)-.22:1
  // Вдоль фасада северного вестибюля рельеф меняется на 68 см.
  // Захватываем полметра до стекла под входную площадку.
  return {entry,x,y:inside.y,z,ux,uz,half,street:s.id==='leninsky'?-.55:0,hall:shared?0:margin}
}

export function metroDoors(stations:readonly MetroStation[]):MetroDoor[]{
  return stations.flatMap(s=>s.entrances.map(e=>threshold(s,e)))
}

/** Мировые XYZ ног до разрешения коллизий. Возвращает вторую границу
 * стыка. Закрытый участок нельзя обойти переносом в соседнюю точку. */
export function crossMetroDoor(doors:readonly MetroDoor[],from:MetroPoint,to:MetroPoint,inMetro:boolean,
  metro:Pick<Metro,'floor'>,blocked:(x:number,z:number,r:number)=>boolean){
  const dx=to.x-from.x,dz=to.z-from.z,sign=inMetro?-1:1,eps=1e-8
  if(!Number.isFinite(dx+dz+from.y+to.y))return
  for(const door of doors){
    const {x,y,z,ux,uz,half,street,hall}=door
    const step=dx*ux+dz*uz
    if(sign*step<=eps)continue
    const a=from.x-x,b=from.z-z,d=a*ux+b*uz-(inMetro?hall:street)
    if(sign*d>eps||sign*(d+step)<-eps)continue
    const t=clamp(-d/step,0,1),side=(a+t*dx)*uz-(b+t*dz)*ux
    if(Math.abs(side)>half+eps)continue
    const cx=x+side*uz,cz=z-side*ux
    const sx=cx+street*ux,sz=cz+street*uz,hx=cx+hall*ux,hz=cz+hall*uz
    const sy=ground(sx,sz),floor=metro.floor(hx,hz,y)
    if(!floor||floor.station!==door.entry.station||Math.abs(floor.y-sy)>.35)continue
    const level=from.y+t*(to.y-from.y)
    if(Math.abs(level-(inMetro?floor.y:sy))>.35||blocked(sx,sz,radius))continue
    return inMetro?{door,side,x:sx,y:sy,z:sz}:{door,side,x:hx,y:floor.y,z:hz}
  }
}
