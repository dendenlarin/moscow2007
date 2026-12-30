import {southSite} from '../world/cheryomushki-south.ts'
import {ground} from '../world/relief.ts'
import {PITCH,type Feature} from '../world/tiles.ts'
import {shell} from './architecture.ts'
import {BRICK,GRAIN,PANEL,type Batch} from './batch.ts'
import type {PlayPlan} from './cheremushki-courts.ts'
import {garibaldiShowroom} from './cheryomushki-south-02.ts'
import {garibaldi36Building} from './cheryomushki-south-05.ts'
import type {Address} from './plates.ts'
import {apartments} from './residential.ts'

export function southBuilding(b:Batch,f:Feature,plates?:Address[]){
  const site=southSite(f),h=f.house
  if(!site||!h)return garibaldi36Building(b,f,!!plates)
  const y=ground(f.x,f.z)
  let bottom=y
  for(let i=0;i<f.p.length;i+=2)bottom=Math.min(bottom,ground(f.p[i],f.p[i+1]))
  b.level=y
  const depth=y-bottom+.37
  b.walls(f.p,-depth,depth-.075,0x867969,GRAIN,7,Math.max(depth/5,.16))
  if(site.no==='31 с1')garibaldiShowroom(b,f)
  else if(h.levels===5){
    // У 27 к1 пропущена серия. Выбираем ту же панельную основу, что у
    // соседей, без генерации входов, оборудования крыши и пристроек.
    const block=site.no==='27 к1'&&!h.design?{...f,house:{...h,design:'1-515/5'}}:f
    apartments(b,block)
  }else{
    // Период подтверждает назначение, но не раскладку витрин и второй этаж.
    shell(b,f,0xd7d3c7,0xbcbab1,0x81827f,f.style===2?BRICK:PANEL,h.levels*.25)
  }
  b.level=null
  return true
}

// Для двух контуров из дополнения grounds нет инвентаря с датой.
// Пустой состав исключает откат к типовым горкам, качелям и скамьям.
export function southPlay(f:Feature):PlayPlan|undefined{
  if(f.kind!==PITCH||f.style!==1||f.p.length!==8)return
  if(f.seed===27753&&Math.hypot(f.x+3734,f.z-8945,f.p[0]+3737.3,f.p[1]-8924.7)<.08||
     f.seed===27752&&Math.hypot(f.x+3856.05,f.z-8872.2,f.p[0]+3870.6,f.p[1]-8876.2)<.08)
    return {seats:[]}
}
