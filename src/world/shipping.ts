import {clamp} from '../math.ts'
import track from './channel.json'

export const waterline=120.2
const radius=19
const n=track.length/2-1
export const voyage=14613.2
const leg=voyage/5.48,turn=Math.PI*radius/1.82
export const period=2*(leg+turn)
export const interval=period/21
const line=new Float64Array(track.length)
for(let i=0;i<track.length;i++)line[i]=(line[i-2]||0)+track[i]

function cubic(i:number,t:number){
  const b=line[i],c=line[i+2]
  const u=(c-(i<2?2*b-c:line[i-2]))*.5
  const v=((i+4>=line.length?2*c-b:line[i+4])-b)*.5
  return b+t*(u+t*(3*(c-b)-2*u-v+t*(2*(b-c)+u+v)))
}

/** Сначала к Новоспасскому мосту, затем в обратную сторону.
 * На поворотах у причалов судно идёт малым ходом. */
export function shipAt(seconds:number){
  const time=(seconds%period+period)%period
  const sign=time<leg+turn?1:-1
  const s=time%(leg+turn)
  const f=clamp(s/leg,0,1)
  const progress=(sign===1?f:1-f)*n
  const i=Math.min(n-1,Math.floor(progress)),t=progress-i,k=i*2
  const x=cubic(k,t)*.1,z=cubic(k+1,t)*.1
  const angle=Math.atan2(cubic(k+1,t+.02)-cubic(k+1,t-.02),cubic(k,t+.02)-cubic(k,t-.02))
  const a=angle-Math.max(0,s-leg)*Math.PI/turn
  return {x:x-sign*radius*Math.sin(a),z:z+sign*radius*Math.cos(a),
    rotation:(sign>0?0:Math.PI)-a,slow:s>leg}
}

// Точки из OSM спроецированы на кромку. Угол отвечает направлению
// причала, +Z в местных координатах модели смотрит в реку.
export const landings=[
  {id:'portKiev',ref:478767708,name:'Киевский вокзал',x:-3036.83,z:715.03,rotation:1.1492},
  {id:'portEstrada',ref:444785278,name:'Театр Эстрады',x:-575.56,z:547.58,rotation:-2.175},
  {id:'portUstye',ref:444785277,name:'Большой Устьинский мост',x:962.09,z:147.86,rotation:-.4531},
  {id:'portNovo',ref:444765730,name:'Новоспасский мост',x:2129.04,z:2216.15,rotation:-.8085},
  {id:'portKlen',ref:525348664,name:'Кленовый бульвар',x:3254.05,z:7091.32,rotation:-2.7946}
]

/** Исключаем только опоры типовых пролётов на участке движения судов.
 * С обеих сторон остаётся место под габарит и след. Вызов при сборке ячейки. */
export function fairway(x:number,z:number){
  if(x< -5200||x>2300||z< -150||z>4650)return false
  for(let i=0;i<line.length;i+=2){
    if(Math.abs(x-line[i]*.1)>43)continue
    if((x-line[i]*.1)**2+(z-line[i+1]*.1)**2<43*43)return true
  }
  return false
}
