import {area,clamp,type Vec} from '../math.ts'
import {ground} from './relief.ts'
import type {Feature} from './tiles.ts'

/** Главный вход Губкинского университета, Ленинский проспект, 65.
 * Стена 1 контура обращена к проспекту. Отрезок и размеры получены по
 * снимку 7 февраля 2008 года, разбор в docs/places/gubkin-65.md. */
const left:Vec={x:-4091.1,z:6407.3},right:Vec={x:-4118.1,z:6431.5}
const width=Math.hypot(right.x-left.x,right.z-left.z)
const ux=(right.x-left.x)/width,uz=(right.z-left.z)/width
export const gubkinFront={x:(left.x+right.x)/2,z:(left.z+right.z)/2,w:width,turn:Math.atan2(-uz,ux)}

/** Метры вдоль фасада, вправо от его середины, и от стены к проспекту. */
export const frontPoint=(u:number,d:number):Vec=>({x:gubkinFront.x+ux*u-uz*d,z:gubkinFront.z+uz*u+ux*d})
export function atGubkin(x:number,z:number){
  const dx=x-gubkinFront.x,dz=z-gubkinFront.z
  return {u:dx*ux+dz*uz,d:dz*ux-dx*uz}
}

// Терраса, марш между двумя тумбами и порог над асфальтом.
export const porch={half:19.5,edge:5.9,left:-8.5,right:9.3,cheek:.6,top:3.2,foot:6.5,rise:1.6,steps:10}
/** Нижняя ступень лежит на отметке асфальта у середины марша. */
export const porchFoot=()=>{
  const p=frontPoint((porch.left+porch.right)/2,porch.foot)
  return ground(p.x,p.z)
}

/** Превышение террасы и марша над грунтом для идущего пешком. */
export function gubkinPorch(x:number,z:number){
  if(Math.abs(x-gubkinFront.x)>24||Math.abs(z-gubkinFront.z)>24)return 0
  const {u,d}=atGubkin(x,z)
  if(d<-.5||d>porch.foot||Math.abs(u)>porch.half)return 0
  const flight=u>porch.left&&u<porch.right
  if(!flight&&d>porch.edge)return 0
  const down=flight?clamp((d-porch.top)/(porch.foot-porch.top),0,1):0
  return Math.max(0,porchFoot()+porch.rise*(1-down)-ground(x,z))
}

/** Борта террасы и тумбы у марша. Подняться можно только по ступеням. */
export const porchWalls=(()=>{
  const {half,edge,left:l,right:r,cheek,foot}=porch,t=.3
  const wall=(u0:number,u1:number,d0:number,d1:number)=>
    ({...frontPoint((u0+u1)/2,(d0+d1)/2),w:u1-u0,d:d1-d0,heading:-gubkinFront.turn})
  return [
    wall(-half,l-cheek,edge-t,edge),wall(r+cheek,half,edge-t,edge),
    wall(-half,-half+t,0,edge-t),wall(half-t,half,0,edge-t),
    wall(l-cheek,l,porch.top,foot+.2),wall(r,r+cheek,porch.top,foot+.2)
  ]
})()

export function isGubkin(f:Feature){
  const h=f.house,p=f.p
  return f.seed===65402&&h?.street==='Ленинский проспект'&&h.no==='65'&&p.length===48&&area(p)>0&&
    Math.hypot(p[0]-right.x,p[1]-right.z)<.3&&Math.hypot(p[2]-left.x,p[3]-left.z)<.3
}

/** Контур без зала перед главным корпусом. Обе вершины у проспекта
 * сдвинуты к корпусу, поэтому номера остальных стен не меняются. */
export function withoutHall(p:Feature['p']):Feature['p']{
  const q=p.slice()
  q[0]=p[46];q[1]=p[47]
  q[2]=p[4];q[3]=p[5]
  return q
}
