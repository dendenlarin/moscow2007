import type {Feature} from './tiles.ts'

/** Шверника, 11 к3. Панельный дом с крыльями в 17, 12 и 10 этажей. */
export const isTerrace=(f:Feature)=>f.seed===10936&&f.house?.street==='улица Шверника'&&f.house.no==='11 к3'

/** Торец северного крыла на снимках ровный и доходит до дворовой стены.
 * В контуре у этого угла вырез 2,3 × 3,6 м, выпрямляем его до физики. */
export function shvernikaGable(layers:(Feature|undefined)[][]){
  for(const layer of layers)for(const f of layer){
    if(!f||!isTerrace(f)||f.p.length!==52)continue
    const p=f.p,near=(i:number,x:number,z:number)=>Math.hypot(p[2*i]-x,p[2*i+1]-z)<.2
    if(!near(16,-2015.2,6318.9)||!near(17,-2013.2,6320.1)||!near(18,-2015.1,6323.2))continue
    f.p=new Float32Array([...p.slice(0,32),p[32]+p[36]-p[34],p[33]+p[37]-p[35],...p.slice(38)])
  }
}
