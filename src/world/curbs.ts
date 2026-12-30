import {roadClass,TUNNEL,type Roads} from './roads.ts'

export type CurbGap={side:number;lo:number;hi:number}
// Край может слегка заходить на соседнее полотно на обычном стыке.
const inset=.3
// Почти параллельные проезжие части сохраняют разделительный бордюр.
const parallel=Math.sin(6*Math.PI/180)

/** Участки кромки, которые попали на асфальт другой улицы. При остром
 * примыкании радиуса узла мало, и бордюр ложится поперёк полос. */
export function curbOverlaps(g:Roads,id:number):CurbGap[]{
  const out:CurbGap[]=[]
  if(g.attr[id]&TUNNEL||g.raised(id))return out
  const a=g.a[id],b=g.b[id],len=g.len[id],half=g.width[id]*.5
  if(len<.08)return out
  const u=(g.x[b]-g.x[a])/len,v=(g.z[b]-g.z[a])/len
  g.nearby((g.x[a]+g.x[b])*.5,(g.z[a]+g.z[b])*.5,len*.5+20,j=>{
    if(j===id||roadClass(g.attr[j])>7||g.attr[j]&TUNNEL||g.raised(j)||g.len[j]<.08)return
    const c=g.a[j],d=g.b[j],size=g.len[j],p=(g.x[d]-g.x[c])/size,q=(g.z[d]-g.z[c])/size
    const cross=u*q-v*p,dot=u*p+v*q
    if(Math.abs(cross)<parallel)return
    // Излом той же улицы уже сведён общим скосом звеньев.
    if((c===a||d===a)&&g.degree(a)===2||(c===b||d===b)&&g.degree(b)===2)return
    const reach=g.width[j]*.5-inset
    for(const side of [-1,1]){
      const x=g.x[a]-v*half*side-g.x[c],z=g.z[a]+u*half*side-g.z[c]
      // Кромка в осях соседней улицы. Вдоль неё along + dot·t, поперёк across + cross·t.
      const along=x*p+z*q,across=z*p-x*q,k=-cross
      let lo=Math.min((-reach-across)/k,(reach-across)/k),hi=Math.max((-reach-across)/k,(reach-across)/k)
      if(Math.abs(dot)>1e-6){
        const s=-along/dot,e=(size-along)/dot
        lo=Math.max(lo,Math.min(s,e))
        hi=Math.min(hi,Math.max(s,e))
      }else if(along<0||along>size)continue
      lo=Math.max(0,lo)
      hi=Math.min(len,hi)
      if(hi-lo>.05)out.push({side,lo,hi})
    }
  })
  return out
}
