import {mix} from '../math.ts'
import {DATUM, ground, relief} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import {GRAIN, LIT, MASONRY, METAL, PLAIN, SLABS, type Batch, type P3} from './batch.ts'

// Середина между берегами из banks.bin. Ось s идёт к Крымскому Валу,
// d — вправо по ходу. В Batch.box угол отсчитывается от +X к +Z.
const cx=-1314.9, cz=1789.5, angle=Math.atan2(348.8,617.2)
const u=Math.cos(angle), v=Math.sin(angle)
const point=(s:number,y:number,d:number):P3=>[cx+u*s-v*d,y,cz+v*s+u*d]
const half=344, edge=19.25, chain=15.55, tower=84, run=54.48
const depth=(s:number)=>3.18-1.3*Math.min(1,Math.max(0,(Math.abs(s)-tower)/19))
const steel=0x9caeb2, silver=0xd4dedb, dark=0x50636c, deep=0x37484e, granite=0x99938c
type Section={s:number, y:number, inner:number, outer:number}

/** У двух направлений разные узлы, уклоны и расстояния до оси моста.
 * В пределах звена абсолютные отметки настила интерполируются линейно. */
function profiles(roads:Roads) {
  const left=new Map<number,Section>(),right=new Map<number,Section>()
  roads.nearby(cx,cz,370,id=>{
    if(roads.name(id)!=='Крымский мост')return
    const a=roads.a[id], b=roads.b[id], side=roads.x[b]>roads.x[a]?1:-1
    const line=side>0?right:left
    for(const n of [a,b]){
      if(line.has(n))continue
      const x=roads.x[n],z=roads.z[n],dx=x-cx,dz=z-cz
      const s=u*dx+v*dz, d=side*(u*dz-v*dx), w=roads.width[id]/2+.34
      const y=ground(x,z)+roads.level(id,n===a?0:1,x,z)
      line.set(n,{s,y,inner:d-w,outer:d+w})
    }
  })
  return [left,right].map(line=>Array.from(line.values()).sort((a,b)=>a.s-b.s))
}

function section(line:Section[],s:number):Section {
  let i=1
  while(i<line.length-1 && line[i].s<s)i++
  const a=line[i-1],b=line[i],t=(s-a.s)/(b.s-a.s)
  return {s,y:mix(a.y,b.y,t),inner:mix(a.inner,b.inner,t),outer:mix(a.outer,b.outer,t)}
}

/** Крымский мост, 2009, пути 25093366 и 26598082. Асфальт и разметку
 * оставляем roadSegment. Весь мост передаётся в один городской Batch. */
export function krymsky(b:Batch,roads:Roads) {
  const lines=profiles(roads)
  if(lines.some(line=>line.length<2))return
  const level=b.level, profile=b.profile
  b.level=0
  b.profile=undefined
  try {
    draw(b,lines)
  } finally {
    b.profile=profile
    b.level=level
  }
}

function draw(b:Batch,lines:Section[][]) {
  // Урез Москвы-реки в ячейках (-11,13) и (-10,14) равен 120,2 м.
  const base=(relief?120.2-DATUM:-1.38)-.65
  const box=(s:number,y:number,d:number,w:number,h:number,depth:number,color:number,top=color)=>{
    const [x,,z]=point(s,y,d)
    b.box(x,y,z,w,h,depth,color,angle,top)
  }
  const stations=new Set([-half,half])
  for(const line of lines)for(const p of line)if(Math.abs(p.s)<half)stations.add(p.s)
  const cuts=Array.from(stations).sort((a,b)=>a-b)
  const rows=cuts.map(s=>lines.map(line=>section(line,s)))

  // Закрываем просвет между осями и низ коробки. На восточном съезде
  // перепад между встречными частями достигает метра.
  for(let i=1;i<rows.length;i++){
    const [a,c]=rows[i-1], [e,f]=rows[i]
    const h=Math.max(a.y,c.y)+.17, k=Math.max(e.y,f.y)+.17
    const span=e.s-a.s
    b.quad(point(a.s,h,-a.inner),point(c.s,h,c.inner),point(f.s,k,f.inner),point(e.s,k,-e.inner),
      0xa39e94,SLABS,.45,span/5)
    b.quad(point(a.s,a.y-1.42,-chain),point(e.s,e.y-1.42,-chain),
      point(f.s,f.y-1.42,chain),point(c.s,c.y-1.42,chain),0x6a7372,GRAIN,span/6,5)
    for(let j=0;j<2;j++){
      const side=j?1:-1, p=rows[i-1][j], q=rows[i][j]
      // При обходе сечения от оси наружу нормаль верхней грани идёт вверх.
      const sweep=(a:P3,c:P3,e:P3,f:P3,color:number,tile=PLAIN,width=1)=>{
        if(side>0)b.quad(a,c,e,f,color,tile,width,span/5,0,cuts[i-1]/5)
        else b.quad(c,a,f,e,color,tile,width,span/5,0,cuts[i-1]/5)
      }
      const A=(d:number,y:number)=>point(p.s,p.y+y,side*d)
      const B=(d:number,y:number)=>point(q.s,q.y+y,side*d)
      sweep(A(p.inner,h-p.y),A(p.inner,-.05),B(q.inner,-.05),B(q.inner,k-q.y),granite)
      sweep(A(p.outer,-.05),A(p.outer,.18),B(q.outer,.18),B(q.outer,-.05),granite)
      sweep(A(p.outer,.18),A(edge,.18),B(edge,.18),B(q.outer,.18),0xd2cbbd,SLABS,1.1)
      sweep(A(edge,.18),A(edge,-.42),B(edge,-.42),B(edge,.18),steel,METAL,.18)
      sweep(A(edge,-.42),A(chain,-1.42),B(chain,-1.42),B(edge,-.42),dark,GRAIN)
    }
  }

  // Замыкаем торцы с учётом разной высоты левой и правой половин.
  for(const end of [-1,1]){
    const [p,q]=end<0?rows[0]:rows[rows.length-1]
    const cap=(r:number,bottom:number,top:number,t:number,otherBottom:number,otherTop:number)=>{
      const a=point(p.s,bottom,r), c=point(p.s,otherBottom,t)
      const e=point(p.s,otherTop,t), f=point(p.s,top,r)
      if(end<0)b.quad(a,c,e,f,granite,MASONRY,(t-r)/1.8,2)
      else b.quad(c,a,f,e,granite,MASONRY,(t-r)/1.8,2)
    }
    cap(-edge,p.y-.42,p.y+.18,-chain,p.y-1.42,p.y+.18)
    const middle=(p.y+q.y)/2-1.42
    cap(-chain,p.y-1.42,p.y,0,middle,p.y)
    cap(0,middle,q.y,chain,q.y-1.42,q.y)
    cap(chain,q.y-1.42,q.y+.18,edge,q.y-.42,q.y+.18)
  }

  for(let j=0;j<2;j++){
    const side=j?1:-1, line=lines[j], d=side*chain
    const deck=(s:number)=>section(line,s).y
    const at=(s:number,y:number,r=chain)=>point(s,y,side*r)
    const block=(s:number,y:number,r:number,w:number,h:number,depth:number,c:number,top=c)=>
      box(s,y,side*r,w,h,depth,c,top)
    // Накладки и головки заклёпок в плоскости продольной балки.
    const plate=(s:number,y:number,r:number,w:number,h:number,c:number,face:number,tile=PLAIN)=>{
      const a=w*.5*face*side
      b.quad(at(s-a,y-h/2,r),at(s+a,y-h/2,r),at(s+a,y+h/2,r),at(s-a,y+h/2,r),c,tile)
    }
    const pin=(s:number,y:number,r:number,size:number,face:number,c:number)=>{
      const a=size*side*face
      b.quad(at(s-a,y,r),at(s,y-size,r),at(s+a,y,r),at(s,y+size,r),c)
    }

    // У каждой стороны свои переломы уклона, для поручней чужие узлы не нужны.
    const sections=[section(line,-half),...line.filter(p=>Math.abs(p.s)<half),section(line,half)]
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1], c=sections[i]
      for(const y of [.42,1.28])
        b.beam(at(a.s,a.y+y,edge-.12),at(c.s,c.y+y,edge-.12),y>1?.105:.075,deep)
      b.beam(at(a.s,a.y-.45,edge-.12),at(c.s,c.y-.45,edge-.12),.2,silver)
    }
    for(let s=-half;s<=half;s+=4){
      const y=deck(s)
      for(const face of [-1,1])plate(s,y+.73,edge-.12+face*.045,.105,1.12,dark,face)
      if(s%8===0)b.beam(at(s,y-1.65),at(s,y-.43,edge-.24),.2,steel)
    }
    // Двухрожковые светильники с тёплыми рассеивателями городского атласа.
    for(let s=-315;s<=315;s+=30){
      const y=deck(s), r=edge-.48
      block(s,y+.18,r,.38,.86,.38,deep,steel)
      block(s,y+1.04,r,.17,6.94,.17,dark)
      for(const face of [-1,1]){
        const tip=s+face*1.12
        b.beam(at(s,y+7.13,r),at(tip,y+8.37,r-2.58),.12,dark)
        b.beam(at(s,y+7.96,r),at(tip,y+8.37,r-2.58),.09,steel)
        block(tip,y+8.26,r-2.85,.54,.19,1.22,dark,steel)
        const lamp=side*(r-2.85)
        b.quad(point(tip-.26,y+8.26,lamp-.6),point(tip+.26,y+8.26,lamp-.6),
          point(tip+.26,y+8.26,lamp+.6),point(tip-.26,y+8.26,lamp+.6),0xffe6ad,LIT)
        plate(tip,y+8.32,r-3.47,.43,.09,0xffdda2,-1,LIT)
      }
    }

    for(const end of [-1,1]){
      const s=end*tower, y=deck(s), foot=y-2.25
      block(s,base,chain,6.8,.98,6.3,0x645f5c)
      block(s,base+.98,chain,5.4,foot-base-1.63,5.1,granite)
      block(s,foot-.65,chain,5.95,.65,5.55,0xbab4a7)
      // Четыре самостоятельных стальных пилона высотой 28,7 м.
      block(s,foot,chain,3.55,2.88,2.26,dark,steel)
      block(s,y+.63,chain,3.17,.42,2.12,silver)
      block(s,y+1.05,chain,2.54,23.98,1.65,steel)
      for(const face of [-1,1]){
        // Продольные рёбра на торцах, обращённых к водителю.
        const front=s+face*1.285
        b.quad(point(front,y+1.08,d+face*.49),point(front,y+1.08,d-face*.49),
          point(front,y+24.99,d-face*.49),point(front,y+24.99,d+face*.49),dark,METAL,.32,4)
        for(const offset of [-.32,0,.32])box(front,y+1.08,d+offset,.12,23.91,.115,silver)
        const r=chain+face*.84
        plate(s,y+13.04,r,1.78,23.94,dark,face,METAL)
        for(const offset of [-1.12,1.12])
          block(s+offset,y+1.05,r,.23,23.98,.2,silver)
        for(let l=0;l<8;l++){
          const cy=y+2.55+l*2.99
          plate(s,cy,r+face*.018,1.59,2.75,steel,face)
          for(const dx of [-.68,.68])for(const dy of [-1.23,1.23])
            pin(s+dx,cy+dy,r+face*.04,.073,face,silver)
        }
      }
      block(s,y+25.03,chain,2.94,.32,1.99,silver)
      block(s,y+25.35,chain,3.24,.86,2.08,dark)
      block(s,y+26.21,chain,3.45,.24,2.28,silver)
      for(const face of [-1,1]){
        plate(s,y+25.8,chain+face*1.052,2.83,.56,steel,face)
        pin(s,y+25.8,chain+face*1.066,.26,face,deep)
      }
      // Анкерные блоки и промежуточные опоры подходов на суше.
      for(const t of [tower+run,186,234,282,318]){
        const pos=end*t, h=deck(pos), r=t<150?chain:10.8
        const [x,,z]=at(pos,h,r), bottom=ground(x,z)-1.2
        block(pos,bottom,r,2.45,h-bottom-2.14,3.9,granite)
        block(pos,h-2.14,r,3.1,.78,6.5,0xb4afa3)
        if(t<150)block(pos,h+.18,r,3.45,1.32,1.65,dark,steel)
      }
    }

    // Центральная парабола разбита на 28 звеньев, боковые ветви по 9.
    // По ломаной 175,65 + 2 × 60,68 ≈ 297 м, включая уход цепи под настил.
    const west=deck(-tower)+25.85, east=deck(tower)+25.85
    function link(n:number){
      if(Math.abs(n)<=14){
        const t=n/14
        return {s:t*tower,y:mix(west,east,(t+1)/2)-22.4*(1-t*t)}
      }
      const t=(Math.abs(n)-14)/9
      return {s:Math.sign(n)*(tower+run*t),y:(n<0?west:east)-26.35*t-8.4*t*(1-t)}
    }
    for(let n=-23;n<23;n++){
      const a=link(n),c=link(n+1), s=a.s, y=deck(s), h=deck(c.s)
      // Непрерывное сечение на шарнирах, без щелей на перегибе у седла.
      for(const face of [-1,1]){
        const r=chain+.32*face
        const l=face*side>0?a:c, q=face*side>0?c:a
        b.quad(at(l.s,l.y-.37,r),at(q.s,q.y-.37,r),at(q.s,q.y+.37,r),at(l.s,l.y+.37,r),
          steel,METAL,1.55,.24,0,0,silver)
      }
      for(const sign of [-1,1]){
        const w=.32*sign
        b.quad(point(s,a.y+.37*sign,d-w),point(s,a.y+.37*sign,d+w),
          point(c.s,c.y+.37*sign,d+w),point(c.s,c.y+.37*sign,d-w),sign>0?silver:dark)
      }
      if(n!==-23 && Math.abs(n)!==14){
        b.beam(at(s,y+.24),at(s,a.y-.31),.145,steel)
        block(s,y+.18,chain,.55,.49,.58,dark,steel)
        for(const face of [-1,1]){
          const r=chain+face*.34
          plate(s,a.y,r,.86,.88,dark,face)
          pin(s,a.y,r+face*.025,.29,face,silver)
          pin(s,a.y,r+face*.045,.15,face,dark)
          for(const dx of [-.32,.32])pin(s+dx,a.y-.31,r+face*.028,.054,face,silver)
        }
      }
      // Сквозная ферма и поперечины видны с воды. К набережным
      // нижний пояс поднимается, освобождая проезд под мостом.
      const low=y-depth(s), next=h-depth(c.s)
      b.beam(at(s,low),at(c.s,next),.32,steel)
      b.beam(at(s,y-1.4),at(c.s,h-1.4),.28,dark)
      b.beam(at(s,n%2?low:y-1.4),at(c.s,n%2?h-1.4:next),.2,steel)
      if(Math.abs(n)<15){
        b.beam(at(s,low),at(s,y-1.4),.16,dark)
        plate(s,low,chain+.18,.55,.36,dark,1)
        for(const dx of [-.15,.15])pin(s+dx,low,chain+.195,.064,1,silver)
      }
      if(j===0 && n%2===0)b.beam(at(s,y-1.53),point(s,section(lines[1],s).y-1.53,chain),.32,steel)
    }
  }
}
