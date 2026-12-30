import {clamp} from '../math.ts'
import {shapes,type CarKind} from '../models/cars/spec.ts'

// В каждой паре слева младшие 4 бита, справа старшие. Первые две
// пары — торцы, следующие — борта у передних и задних дверей.
export function readDents(value:unknown){
  return typeof value==='number' && value===(value>>>0) ? value>>>0 : 0
}

function deepen(dents:number,shift:number,amount:number){
  const old=(dents>>>shift)&15
  return (dents+(Math.min(15-old,Math.round(amount))<<shift))>>>0
}

/** Скорость сближения в м/с. Точка от центра и нормаль к машине
 * в осях кузова (+X вправо, −Z вперёд). Вызывать один раз за удар. */
export function addDent(dents:number,kind:CarKind|'bike',speed:number,x:number,z:number,nx:number,nz:number){
  dents=readDents(dents)
  if(kind==='bike'||speed<=3||!Number.isFinite(speed+x+z+nx+nz))return dents
  const {body,length}=shapes[kind]
  const n=Math.abs(nx)+Math.abs(nz)
  if(!n&&!x&&!z)return dents
  const u=clamp(2*x/body,-1,1),v=clamp(2*z/length,-1,1)
  // При касании крыла сбоку часть удара достаётся углу бампера.
  // Если есть только нормаль, она определяет и сторону, и торец.
  const along=n ? Math.abs(nz)/n : Number(Math.abs(v)>=Math.abs(u))
  const weight=Math.max(along*(1-Math.abs(u)),clamp((Math.abs(v)-.46)*1.9+.6*along,0,1))
  const force=Math.min(15,1+Math.floor((speed-3)*.52))
  const end=Math.round(force*weight),side=force-end
  const bumper=(v||-nz)>0 ? 8 : 0
  const door=(u||-nx)>0 ? 20 : 16
  // В центре сминаются обе половины. На углу дальняя остаётся целой.
  dents=deepen(dents,bumper,end*clamp(1-u*1.55,0,1))
  dents=deepen(dents,bumper+4,end*clamp(1+u*1.55,0,1))
  dents=deepen(dents,door,side*clamp(1-v*3.1,0,1))
  return deepen(dents,door+8,side*clamp(1+v*3.1,0,1))
}

/** Один и тот же коэффициент для линзы, ореола и пятна на дороге. */
export function lampPower(dents:number,side:number,rear=false){
  const shift=(rear?8:0)+(side>0?4:0)
  return clamp((10-((dents>>>shift)&15))*.2,0,1)
}
