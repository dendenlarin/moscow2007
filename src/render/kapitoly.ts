import {gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {BARE,Batch,FELT,GRAIN,OFFICE,SLABS,tint,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

/** Торговый центр «Рамстор», позже «Капитолий», Севастопольский, 11Е.
 * X идёт вдоль проспекта с севера на юг, Z — от стены к проезжей части. */
const north={x:-965.3,z:6837.5},length=239.4,turn=-2.0311
const front=(b:Batch)=>new Elevation(b,north.x,north.z,turn)
export const atKapitoly=(x:number,d:number):Vec=>({x:north.x+Math.cos(turn)*x+Math.sin(turn)*d,
  z:north.z-Math.sin(turn)*x+Math.cos(turn)*d})
export const isKapitoly=(f:Feature)=>f.seed===12354&&f.house?.no==='11Е'&&f.house.street==='Севастопольский проспект'

const white=0xe3e4df,red=0xa3302c,green=0x5f7d47,dark=0x3a4447,steel=0x5d6467
// Крыша горизонтальная, проспект поднимается к югу примерно на 11 м.
const roof=26.4,belts=[2,8.6,14.1]
const portals:[number,number][]=[[66,92],[118,144]]
// Северное крыло на ярус выше, но его первые метры у путепровода ниже остальных.
const tall=roof+5.5,step=17,annex=roof-4
const low=(x:number)=>{const p=atKapitoly(x,0);return ground(p.x,p.z)}

// Под поясом стена уходит вглубь. На длинном южном крыле утоплены два яруса.
const recess=1.7
type Bay=[from:number,to:number,belt:number]
const bays:Bay[]=[[1.2,portals[0][0]-1.2,2],[portals[0][1]+1.2,portals[1][0]-1.2,2],[portals[1][1]+1.2,169.3,2],[170.7,length-1.2,1]]
/** Тень под зелёным поясом и под парапетом. */
const shadeAt=(y:number)=>{
  let k=1
  for(const e of [0,...belts]){const t=roof-e-.35-y;if(t>=-.05&&t<1.1)k=Math.min(k,.76+.22*t)}
  return k
}
/** Стена из длинных панелей. Нижний край идёт по земле. */
function cladding(a:Elevation,from:number,to:number,c:Paint,near:boolean,d=0,top=roof,bottom?:number){
  if(to-from<.05)return
  const n=Math.max(1,Math.round((to-from)/(near?5.4:30)))
  const base=(x:number)=>{const [u,,v]=a.pt(x,0,d);return ground(u,v)}
  for(let i=0;i<n;i++){
    const l=from+(to-from)*i/n,r=from+(to-from)*(i+1)/n,yl=base(l),yr=base(r),w=r-l
    if(bottom===undefined)a.b.quad(a.pt(l,yl-1.3,d),a.pt(r,yr-1.3,d),a.pt(r,yr+.7,d),a.pt(l,yl+.7,d),0x7f827f,GRAIN,w/2.6,.8,0,0,0x969894)
    const y0=bottom??Math.max(yl,yr)+.7
    if(y0>=top)continue
    // На спуске между цоколем и ровным рядом панелей остаётся клин.
    if(bottom===undefined&&yr-yl>.01)a.b.triangle(a.pt(l,yl+.7,d),a.pt(r,y0,d),a.pt(l,y0,d),tint(c,.93))
    if(bottom===undefined&&yl-yr>.01)a.b.triangle(a.pt(l,y0,d),a.pt(r,yr+.7,d),a.pt(r,y0,d),tint(c,.93))
    if(!near){a.b.quad(a.pt(l,y0,d),a.pt(r,y0,d),a.pt(r,top,d),a.pt(l,top,d),c);continue}
    const marks=[y0,top]
    for(const e of [0,...belts])for(const t of [.35,1.5]){const y=roof-e-t;if(y>y0+.05&&y<top-.05)marks.push(y)}
    marks.sort((p,q)=>p-q)
    for(let k=1;k<marks.length;k++){
      const p=marks[k-1],q=marks[k]
      a.b.quad(a.pt(l,p,d),a.pt(r,p,d),a.pt(r,q,d),a.pt(l,q,d),tint(c,shadeAt(p+.01)),BARE,1,(q-p)/1.3,i+Math.round(from),p/1.3+40,tint(c,shadeAt(q-.01)))
    }
  }
}
/** Утопленный нижний ярус: задняя стена, потолок, пол и щёки. */
function niche(a:Elevation,[l,r,belt]:Bay,near:boolean){
  const top=roof-belts[belt]-.3,n=Math.max(1,Math.round((r-l)/8)),d=-recess
  if(top-low((l+r)/2)<2)return cladding(a,l,r,white,near,0,top)
  cladding(a,l,r,tint(white,.84),near,d,top)
  a.b.quad(a.pt(l,top,d),a.pt(r,top,d),a.pt(r,top,0),a.pt(l,top,0),tint(white,.3))
  for(let i=0;i<n;i++){
    const u=l+(r-l)*i/n,v=l+(r-l)*(i+1)/n
    a.b.quad(a.pt(u,low(u)+.04,.1),a.pt(v,low(v)+.04,.1),a.pt(v,low(v)+.04,d),a.pt(u,low(u)+.04,d),0x8e8c86,SLABS,(v-u)/3,.6)
  }
  for(const [x,s] of [[l,1],[r,-1]]){
    const q=[a.pt(x,low(x)-1.3,0),a.pt(x,low(x)-1.3,d),a.pt(x,top,d),a.pt(x,top,0)]
    if(s<0)q.reverse()
    a.b.quad(q[0],q[1],q[2],q[3],tint(white,.62))
  }
}

function portal(a:Elevation,from:number,to:number,near:boolean){
  const w=to-from,l=from+w*.47,r=to-w*.2,x=(l+r)/2,y=low(x),inner=-4.6,top=roof-4.4
  cladding(a,from,l,red,near,.5)
  cladding(a,r,to,red,near,.5)
  a.panel(x,top,.5,r-l,roof-top,red)
  // Глубокая ниша, внутри высокая стеклянная стена.
  for(const [u,s] of [[l,1],[r,-1]]){
    const q:[number,number,number][]=[a.pt(u,y-2,.5),a.pt(u,y-2,inner),a.pt(u,top,inner),a.pt(u,top,.5)]
    if(s<0)q.reverse()
    a.b.quad(q[0],q[1],q[2],q[3],tint(red,.74))
  }
  a.b.quad(a.pt(l,top,inner),a.pt(r,top,inner),a.pt(r,top,.5),a.pt(l,top,.5),tint(red,.6))
  a.b.quad(a.pt(l,y+.03,.5),a.pt(r,y+.03,.5),a.pt(r,y+.03,inner),a.pt(l,y+.03,inner),0xbdb5a5,SLABS,2,1)
  a.panel(x,y-.4,inner,r-l,top-y+.4,steel)
  const rows=near?Math.round((top-y-3.2)/2.3):1,cols=near?6:1,h=(top-y-3.4)/rows,cw=(r-l)/cols
  for(let i=0;i<cols;i++)for(let k=0;k<rows;k++)
    a.glass(l+cw*(i+.5),y+3.3+k*h,inner+.05,cw-.14,h-.13,1,1,dark,OFFICE)
  for(let i=0;i<4;i++)a.glass(l+(r-l)*(i+.5)/4,y+.1,inner+.05,(r-l)/4-.2,2.75,1,1,0x59605d,OFFICE)
  a.ledge(x,y+3,inner+1.1,r-l,.2,2.2,0xa9adac)
  // Зелёная стойка стоит в проёме, горизонтальные балки проходят насквозь.
  a.box(l+.75,y-.6,.35,1.15,roof-y-1.6,1.15,green)
  for(const e of belts)if(roof-e-.35<top)a.box(x,roof-e-.35,.35,r-l,.42,.42,green)
}

type Stroke=[number,number][]
const curve=(x:number,y:number,rx:number,ry:number,from:number,to:number):Stroke=>
  Array.from({length:9},(_,i)=>{const t=(from+(to-from)*i/8)*Math.PI/180;return [x+Math.cos(t)*rx,y+Math.sin(t)*ry]})
// Ширина буквы и её линии, высота прописной равна единице.
const glyphs:Record<string,[number,Stroke[]]>={
  M:[.86,[[[0,0],[.1,1],[.4,.2],[.72,1],[.76,0]]]],
  e:[.6,[[[.02,.36],[.5,.36]],curve(.26,.34,.25,.32,0,315)]],
  d:[.62,[curve(.24,.34,.24,.32,0,360),[[.5,0],[.5,1]]]],
  i:[.24,[[[.08,0],[.08,.64]],[[.08,.84],[.08,.96]]]],
  a:[.62,[curve(.24,.34,.24,.32,0,360),[[.5,0],[.5,.66]]]],
  r:[.42,[[[.06,0],[.06,.66]],[[.06,.44],[.18,.62],[.36,.64]]]],
  k:[.56,[[[.06,0],[.06,1]],[[.46,.66],[.08,.32],[.48,0]]]],
  t:[.42,[[[.16,1],[.16,.12],[.36,.02]],[[0,.66],[.36,.66]]]]
}
/** Вывеска Media Markt на северном крыле, как на снимке 14 октября 2007 года. */
function mediaMarkt(a:Elevation,near:boolean){
  const from=13.5,h=4.6,y=roof-12,ink=0xb3202e,wide=h*.98
  // Издалека от линии остаётся одна лицевая грань.
  const line=(x:number,y:number,u:number,v:number,t:number)=>{
    if(near)return a.beam(x,y,.4,u,v,.4,t,ink)
    const l=Math.hypot(u-x,v-y)||1,p=(y-v)/l*t/2,q=(u-x)/l*t/2
    a.b.quad(a.pt(x-p,y-q,.6),a.pt(u-p,v-q,.6),a.pt(u+p,v+q,.6),a.pt(x+p,y+q,.6),ink)
  }
  const word=(text:string,x:number)=>{
    for(const c of text){
      const [w,lines]=glyphs[c]
      for(const s of lines)for(let k=1;k<s.length;k++){
        const p=([u,v]:[number,number]):[number,number]=>[x+u*wide+v*h*.3,y+v*h]
        const [ax,ay]=p(s[k-1]),[bx,by]=p(s[k])
        line(ax,ay,bx,by,.62)
      }
      x+=w*wide
    }
    return x
  }
  // Спираль между словами собрана из изогнутых лучей.
  const x=word('Media',from)+h*.6,m=y+h*.44,rays=near?16:8
  for(let i=0;i<rays;i++)for(let k=0;k<4;k++){
    const p=(n:number)=>{const t=i*2*Math.PI/rays+n*.26,q=.35+n*h*.13;return [x+Math.cos(t)*q,m+Math.sin(t)*q] as const}
    const [u,v]=p(k),[c,d]=p(k+1)
    line(u,v,c,d,(.11+k*.063)*16/rays)
  }
  word('Markt',x+h*.56)
}

export function kapitoly(b:Batch,f:Feature,plates?:Address[]){
  if(!isKapitoly(f))return false
  const near=!!plates
  b.level=0
  const a=front(b)
  for(const [l,r] of portals)portal(a,l,r,near)
  let x=0
  const lid=(l:number)=>l<step?annex:roof
  for(const bay of bays){
    const [l,r,belt]=bay,to=portals.find(p=>p[0]>=r)?.[0]??length,end=bays.find(v=>v[0]>r)?.[0]??length
    const edge=Math.min(to,end)
    // Целая стена над поясом и узкие простенки по сторонам ниши.
    for(const [u,v] of x<step?[[x,step],[step,edge]]:[[x,edge]])
      cladding(a,u,v,white,near,0,lid(u),roof-belts[belt]-.3)
    cladding(a,x,l,white,near,0,roof-belts[belt]-.3)
    cladding(a,r,edge,white,near,0,roof-belts[belt]-.3)
    niche(a,bay,near)
    x=portals.find(p=>p[0]===edge)?.[1]??edge
  }
  const runs:[number,number][]=[[0,portals[0][0]],[portals[0][1],portals[1][0]],[portals[1][1],length]]
  for(const [l,r] of runs){
    for(const [i,e] of belts.entries())if(roof-e>low((l+r)/2)+2.6){
      const u=l<step&&!i?step:l
      a.box((u+r)/2,roof-e-.3,.12,r-u,.5,.4,green)
    }
    // Нижний ярус между зелёными стойками.
    const n=Math.max(2,Math.round((r-l)/9.4))
    for(let i=0;i<=n;i++){
      const u=l+.6+(r-l-1.2)*i/n,y=low(u)
      a.box(u,y-.9,.12,.95,roof-belts[u>170?1:2]-y+.8,.95,green)
    }
  }
  a.box(step/2,annex-.12,.05,step,.36,.5,0xa4a7a3)
  a.box((portals[0][0]+length)/2,roof-.12,.05,length-portals[0][0],.36,.5,0xa4a7a3)
  // Верхний ярус северного крыла и красный объём над первым порталом.
  const block=(p:[number,number][],from:number,to:number,c:Paint)=>{
    const q=p.map(([u,d])=>atKapitoly(u,d)).flatMap(v=>[v.x,v.z])
    b.walls(q,from,to-from,c);b.plane(q,to,0x7b7e7b,FELT)
  }
  const end=portals[0][0]
  cladding(a,step,end,white,near,0,tall,roof)
  a.box((step+end)/2,tall-2.3,.12,end-step,.5,.4,green)
  a.box((step+end)/2,tall-.12,.05,end-step,.36,.5,0xa4a7a3)
  block([[step,-.02],[end,-.02],[end,-35],[step,-20]],annex-.2,tall,white)
  block([[end,.5],[end+5,.5],[end+12,-9],[end+34,-9],[end+34,-20],[end,-20]],roof-.2,tall,red)
  for(const [l,r] of portals)a.box((l+r)/2,roof-.12,.55,r-l,.36,.6,tint(red,.8))
  // Остальные стены по контуру. Фасад на проспект уже собран.
  eachWall(b,f.p,(wall,w)=>{
    if(w>200&&Math.cos(wall.turn-turn)>.98)return
    // Задняя стена одна на оба объёма, поэтому делится там же, где фасад.
    const along=(u:number)=>{const [x,,z]=wall.pt(u,0,0);return (x-north.x)*Math.cos(turn)-(z-north.z)*Math.sin(turn)}
    const l=along(-w/2),r=along(w/2),cut=(step-l)/(r-l)
    const parts=cut>0&&cut<1?[[-w/2,w*(cut-.5)],[w*(cut-.5),w/2]]:[[-w/2,w/2]]
    for(const [u,v] of parts){
      const top=lid(along((u+v)/2)),m=(u+v)/2,wide=v-u
      if(w<8){
        const y=ground(wall.x,wall.z)
        wall.panel(m,y-1.4,0,wide,top-y+1.4,tint(white,.9))
        continue
      }
      cladding(wall,u,v,white,near,0,top)
      for(const e of belts)if(roof-e<top)wall.box(m,roof-e-.3,.1,wide,.5,.35,green)
      wall.box(m,top-.12,.05,wide,.36,.45,0xa4a7a3)
    }
  })
  b.plane(f.p,annex,0x7b7e7b,FELT)
  const deck=[[step,0],[length,0],[223.7,-87.5],[169.1,-70.5],[162.9,-68.5],[step,-22.7]].map(([u,d])=>atKapitoly(u,d))
  b.plane(deck.flatMap(v=>[v.x,v.z]),roof,0x7b7e7b,FELT)
  // Стена между низкой и высокой крышей.
  a.at(step,-.01,-Math.PI/2).panel(-10,annex-.1,0,20,roof-annex+.1,tint(white,.9))
  // Надстройки с зелёным остеклением и гранёный фонарь.
  for(const [u,d,w,l] of [[112,-24,22,14],[166,-24,30,17],[205,-30,20,20]]){
    const h=a.at(u,d)
    h.box(0,roof-.1,0,w,3.3,l,0xcfd1cd,0x7b7e7b)
    if(near)for(let k=0;k<Math.floor(w/4);k++)h.panel(-w/2+2.2+k*4,roof+1.4,l/2+.03,2.8,1.2,0x3f6660)
  }
  const [cx,,cz]=a.pt(188,0,-9),ring=(r:number)=>Array.from({length:8},(_,i)=>[cx+Math.cos(i*Math.PI/4)*r,cz+Math.sin(i*Math.PI/4)*r]).flat()
  b.walls(ring(2.6),roof-.1,4.4,0x537a74,OFFICE,2.6,2)
  b.plane(ring(2.9),roof+4.3,0xb6bab5)
  mediaMarkt(a,near)
  b.level=null
  return true
}

const cellOf=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const keys=new Set<number>()
for(let x=0;x<=length;x+=8)for(const d of [0,8,16])keys.add(cellOf(atKapitoly(x,d)))

/** Прохожие у входов. */
export function kapitolyStreet(key:number,{decor:d}:{decor:Decor}){
  if(!keys.has(key))return
  const own=(p:Vec)=>cellOf(p)===key
  const walk=(x:number,z:number,u:number,v:number,style:number)=>{
    const p=atKapitoly(x,z),q=atKapitoly(u,v)
    if(own(p))d.walks.push({a:p,b:q,style,phase:(style*.317)%1})
  }
  walk(134,1.8,134,12,1)
  walk(100,8,72,8,3)
  walk(121,2.4,142,2.4,5)
  walk(82,2,82,9,2)
  walk(50,7.6,10,7.6,6)
}
