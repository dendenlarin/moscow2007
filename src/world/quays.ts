import {along,gridKey} from '../math.ts'
import {relief} from './relief.ts'
import {CELL} from './roads.ts'

// Уровень воды и отрезки совпадают с сеткой рельефа.
// Коды материалов задаёт scripts/quays.py при обрезке суши.
export const EARTH=0,STONE=1,ROSE=2,IRON=3,RED=4,OPEN=5

/** Ближайшая точка кромки, в том числе по другую сторону шва 128 м.
 * Сухая сторона справа по направлению ребра. У стыка двух отрезков
 * нужен один контакт, иначе угол дал бы двойной толчок. */
export function parapet(x:number,z:number,r:number) {
  if(!relief)return
  const reach=r+.34
  let best=reach*reach,nx=0,nz=0
  for(let i=Math.floor((x-reach)/CELL);i<=Math.floor((x+reach)/CELL);i++){
    for(let j=Math.floor((z-reach)/CELL);j<=Math.floor((z+reach)/CELL);j++){
      const tile=relief.banks.get(gridKey(i,j)),styles=tile?.[5]
      if(!styles)continue
      const edges=tile[4],a=x-i*CELL,b=z-j*CELL
      for(let k=0;k<styles.length;k++) {
        if(styles[k]===EARTH||styles[k]===OPEN)continue
        const base=k*4,u=edges[base]*.1,v=edges[base+1]*.1
        const dx=edges[base+2]*.1-u,dz=edges[base+3]*.1-v
        const t=along(a,b,u,v,dx,dz),tx=a-u-t*dx,tz=b-v-t*dz
        const d2=tx*tx+tz*tz
        if(d2>=best)continue
        best=d2
        if(d2<1e-8){
          const l=Math.hypot(dx,dz)||1
          nx=dz/l;nz=-dx/l
        }else{
          const d=Math.sqrt(d2)
          nx=tx/d;nz=tz/d
        }
      }
    }
  }
  if(best<reach*reach)return {nx,nz,overlap:reach-Math.sqrt(best)}
}
