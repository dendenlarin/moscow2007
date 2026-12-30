import type {Feature} from '../world/tiles.ts'
import {FELT,GLASS,GRAIN,type Batch} from './batch.ts'

// Гарибальди 31 с1. Витрины обоих этажей в материалах БТИ 2001–2003.
// Два ряда в масштабе штатного атласа. Размеры отдельных рам, вход и
// расположение технического этажа из описания БТИ восстановить нельзя.
export function garibaldiShowroom(b:Batch,f:Feature){
  const step=f.height/2
  for(let i=0;i<2;i++){
    const y=i*step,base=i?y:-.075
    b.walls(f.p,base,y+.4-base,0x9b9d98,GRAIN,6,.12)
    b.walls(f.p,y+.4,step-.8,0x87989d,GLASS,14.8,.25,0xb3c1c6)
    b.walls(f.p,y+step-.4,.4,0xcacbc6,GRAIN,6,.1)
  }
  b.plane(f.p,f.height,0x777b79,FELT)
}
