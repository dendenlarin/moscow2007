import type {Feature} from './tiles.ts'

// План 30.12.2009, -2_2, слой 0, строка 24, way 44848921.
const corners=[-3732.1,5766.4,-3784.4,5815.1,-3754.2,5847.3,-3702,5798.6]
export function isMoskvaStore(f:Feature){
  if(f.seed!==(44848921&65535)||f.kind!==0||f.style!==3)return false
  const h=f.house
  return h?.street==='Ленинский проспект'&&h.no==='54'&&Math.abs(f.height-27.5)<.05&&
    Math.hypot(f.x+3743.2,f.z-5806.85)<.1&&!f.holes&&!f.volumes&&!f.arcade&&
    !f.entrances&&!f.estimatedDoors&&
    f.p.length===corners.length&&corners.every((v,i)=>Math.abs(f.p[i]-v)<.05)
}

// Внешний объём магазина не меняется. Семь этажей с верхним служебным
// поясом вместо девяти жилых рядов. В обеих картах правится один профиль.
export function moskvaStoreProfile(f?:Feature){
  if(f&&isMoskvaStore(f)&&f.house?.levels===9&&!f.house.year){
    f.house.levels=7
    f.house.year=1963
  }
}
