import {clamp,dir,dist2,mix,type Vec} from '../math.ts'
import {crossMetroDoor,metroDoors,type MetroDoor} from '../world/metro-doors.ts'
import {ground} from '../world/relief.ts'
import type {Metro,MetroEntrance,MetroFloor} from '../world/metro.ts'

type Crossing={door:MetroDoor;floor?:MetroFloor}
type Blocked=(x:number,z:number,r:number)=>boolean
const clear=()=>false

export function alongDoor(d:MetroDoor,p:Vec){
  return (p.x-d.x)*d.ux+(p.z-d.z)*d.uz
}
export function acrossDoor(d:MetroDoor,p:Vec){
  return (p.x-d.x)*d.uz-(p.z-d.z)*d.ux
}

/** Узкая полоса между радиусом уличной коллизии и проходимой частью
 * внутреннего пола. Сохраняет фактический шаг, в том числе при развороте. */
export class MetroWalk {
  readonly doors:MetroDoor[]
  private focus={x:Infinity,z:Infinity}
  private nearby:MetroDoor[]=[]
  private crossing?:MetroDoor

  constructor(private metro:Metro){
    this.doors=metroDoors(metro.stations)
  }

  reset(){this.crossing=undefined}

  private near(p:Vec){
    if(dist2(p,this.focus)>8**2){
      this.focus.x=p.x;this.focus.z=p.z
      this.nearby=this.doors.filter(d=>dist2(p,d)<56**2)
    }
    return this.nearby
  }

  closest(p:Vec,radius=46){
    let best:MetroDoor|undefined,d2=radius*radius
    for(const door of this.near(p)){
      const q=dist2(p,door)
      if(q<d2){best=door;d2=q}
    }
    return best
  }

  start(e:MetroEntrance){
    const d=this.doors.find(d=>d.entry===e)!
    const shift=Math.min(0,d.street-.55-alongDoor(d,e.outside))
    const x=e.outside.x+d.ux*shift,z=e.outside.z+d.uz*shift
    return {x,z,y:ground(x,z),heading:e.inside.heading}
  }

  // У северных наземных вестибюлей архивная метка на тротуаре
  // перед стеклом. Для короткого входа ставим игрока сразу за створками.
  inside(e:MetroEntrance){
    const d=this.doors.find(d=>d.entry===e)!
    if(alongDoor(d,e.inside)>=d.hall-.001)return e.inside
    const h=dir(e.inside.heading)
    const step=(d.hall+.24-alongDoor(d,e.inside))/(d.ux*h.x+d.uz*h.z)
    return {...e.inside,x:e.inside.x+h.x*step,z:e.inside.z+h.z*step}
  }

  // undefined — обычный шаг на текущем уровне, false — нельзя пройти.
  step(from:Vec,y:number,to:Vec,inside:boolean,blocked:Blocked=clear):Crossing|false|undefined{
    let door=this.crossing
    if(!door){
      const near=this.near(from)
      if(!near.length)return
      let busy=false
      const hit=crossMetroDoor(near,{x:from.x,z:from.z,y},{x:to.x,z:to.z,y},inside,this.metro,
        (x,z,r)=>busy=blocked(x,z,r))
      if(!hit)return busy?false:undefined
      door=hit.door
    }
    const {x,z,ux,uz,hall,street,entry}=door
    const d=alongDoor(door,to),side=acrossDoor(door,to)
    if(Math.abs(side)>door.half+1e-7)return false
    if(d<street||inside&&d<=street){
      if(blocked(to.x,to.z,.31))return false
      this.crossing=undefined
      return {door}
    }
    if(d>=hall){
      const floor=this.metro.floor(to.x,to.z,y)
      if(!floor||floor.station!==entry.station||Math.abs(floor.y-y)>.35)return false
      this.crossing=undefined
      return {door,floor}
    }
    const cx=x+side*uz,cz=z-side*ux
    const low=this.metro.floor(cx+hall*ux,cz+hall*uz,door.y)
    if(!low||low.station!==entry.station)return false
    const top=ground(cx+street*ux,cz+street*uz)+.09
    const level=mix(top,low.y,clamp((d-street)/(hall-street),0,1))
    this.crossing=door
    return {door,floor:{...low,y:level,ceiling:level+low.ceiling-low.y}}
  }
}
