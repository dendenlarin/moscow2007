import {southSite} from '../world/cheryomushki-south.ts'
import {novoSite} from '../world/cheryomushki-south-03.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,shell} from './architecture.ts'
import {FELT,GRAIN,PANE,PANEL,SASH,type Batch} from './batch.ts'
import {garibaldi36} from './cheryomushki-south-05.ts'
import type {Address} from './plates.ts'

// После штатного фундамента. Ряды окон учреждения без генерируемого
// входа, указателей и площадки перед дверями в обоих планах.
export function novoBuilding(b:Batch,f:Feature,_plates?:Address[]){
  const s=novoSite(f)
  if(!s)return false
  if(s.no==='56 к2'||s.no==='52 к1'){
    // Сохраняем масштаб окон школьного фасада, без случайных лестничных
    // витражей и цветной отделки. У сада исходный контур с двумя выемками.
    const pane=s.no==='52 к1'?SASH:PANE,step=(f.height-.56)/s.levels
    b.walls(f.p,-.075,.635,0x85817c,GRAIN,5,.22)
    b.walls(f.p,.56,f.height-.56,0xb2ada1,GRAIN,5,s.levels,0xdad7ca)
    eachWall(b,f.p,(a,w)=>{
      const span=w-Math.min(w*.29,1.2)
      if(span<1.6)return
      for(let j=0;j<s.levels;j++)
        a.glass(0,.56+step*(j+.26),.035,span,step*.59,Math.round(span/1.65),1,0x98aab1,pane)
    })
    b.plane(f.p,f.height,0x767875,FELT)
  }else shell(b,f,0xd9d6cb,0xbcbab1,0x81827f,PANEL,s.levels*.25)
  return true
}

// К этим зданиям не добавляем процедурную отмостку, растения или мебель.
export function novoYard(f:Feature){
  return !!novoSite(f)||!!southSite(f)||garibaldi36(f)
}
