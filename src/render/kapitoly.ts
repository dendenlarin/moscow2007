import {gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {Batch,FELT,GRAIN,OFFICE,SLABS,tint,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import {clearOfRoads,type Decor} from './streets.ts'

/** Торговый центр «Рамстор», позже «Капитолий», Севастопольский, 11Е.
 * X идёт вдоль проспекта с севера на юг, Z — от стены к проезжей части. */
const north={x:-965.3,z:6837.5},length=239.4,turn=-2.0311
const front=(b:Batch)=>new Elevation(b,north.x,north.z,turn)
export const atKapitoly=(x:number,d:number):Vec=>({x:north.x+Math.cos(turn)*x+Math.sin(turn)*d,
  z:north.z-Math.sin(turn)*x+Math.cos(turn)*d})
export const isKapitoly=(f:Feature)=>f.seed===12354&&f.house?.no==='11Е'&&f.house.street==='Севастопольский проспект'

const white=0xe3e4df,red=0xa3302c,green=0x5f7d47,dark=0x3a4447,steel=0x5d6467
// Крыша горизонтальная, проспект поднимается к югу примерно на 11 м.
const roof=26.4,belts=[2.3,7.7,12.9]
const portals:[number,number][]=[[46,70],[105,131]]
const low=(x:number)=>{const p=atKapitoly(x,0);return ground(p.x,p.z)}

/** Стена из длинных панелей. Нижний край идёт по земле. */
function cladding(a:Elevation,from:number,to:number,c:Paint,near:boolean,d=0){
  const n=Math.max(1,Math.round((to-from)/(near?5.4:30))),rows=near?8:1
  const base=(x:number)=>{const [u,,v]=a.pt(x,0,d);return ground(u,v)}
  for(let i=0;i<n;i++){
    const l=from+(to-from)*i/n,r=from+(to-from)*(i+1)/n,yl=base(l),yr=base(r)
    a.b.quad(a.pt(l,yl-1.3,d),a.pt(r,yr-1.3,d),a.pt(r,yr+.7,d),a.pt(l,yl+.7,d),0x8d8f8c,GRAIN,(r-l)/5,.4)
    for(let k=0;k<rows;k++){
      const y=(g:number,m:number)=>g+.7+(roof-g-.7)*m/rows
      a.b.quad(a.pt(l,y(yl,k),d),a.pt(r,y(yr,k),d),a.pt(r,y(yr,k+1),d),a.pt(l,y(yl,k+1),d),
        tint(c,near?.96+.024*((i*5+k*3)%4):1))
    }
    if(near)a.panel(l,Math.max(yl,yr)+.7,d+.012,.045,roof-Math.max(yl,yr)-.7,tint(c,.76))
  }
}

function portal(a:Elevation,from:number,to:number,near:boolean){
  const w=to-from,l=from+w*.36,r=to-w*.22,x=(l+r)/2,y=low(x),inner=-4.6,top=roof-4.4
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
const glyphs:Record<string,Stroke[]>={
  'К':[[[0,0],[0,1]],[[.05,.45],[.9,1]],[[.25,.56],[1,0]]],
  'А':[[[0,0],[.5,1],[1,0]],[[.18,.32],[.82,.32]]],
  'П':[[[0,0],[0,1],[1,1],[1,0]]],
  'И':[[[0,1],[0,0],[1,1],[1,0]]],
  'Т':[[[0,1],[1,1]],[[.5,1],[.5,0]]],
  'О':[Array.from({length:13},(_,i)=>[.5+.52*Math.sin(i*Math.PI/6),.5+.5*Math.cos(i*Math.PI/6)] as [number,number])],
  'Л':[[[0,0],[.2,.1],[.35,1],[1,1],[1,0]]],
  'Й':[[[0,1],[0,0],[1,1],[1,0]],[[.2,1.34],[.5,1.2],[.8,1.34]]]
}
function roofSign(a:Elevation,from:number,near:boolean){
  const h=3.5,w=2.5,step=3.55,y=roof+3.5
  const word='КАПИТОЛИЙ'
  for(let i=0;i<word.length;i++){
    const x=from+5.4+i*step
    for(const [line,color,thick,d] of [[1,0xb03a33,.62,-.1],[1,0xf0e8dc,.38,.12]] as const){
      if(!near&&d<0)continue
      for(const s of glyphs[word[i]])for(let k=line;k<s.length;k++)
        a.beam(x+s[k-1][0]*w,y+s[k-1][1]*h,d,x+s[k][0]*w,y+s[k][1]*h,d,thick,color)
    }
    if(near)for(const u of [.2,w-.2])a.beam(x+u,roof-.1,-1.9,x+u,y+h*.8,-.35,.09,steel)
    if(near)a.beam(x+w/2,roof-.1,-.4,x+w/2,y+h*.9,-.4,.1,steel)
  }
  a.beam(from,y-.35,-.4,from+5.4+9*step,y-.35,-.4,.13,steel)
  // Два серпа фирменного знака слева от слова.
  for(const [x,s,c] of [[from-.6,1,0xc4352f],[from+4.6,-1,0x2d5794]] as const)for(let i=-6;i<6;i++){
    const p=(n:number)=>[x+s*2.5*Math.cos(n*.16),y+1.3+(s>0?.7:0)+3.3*Math.sin(n*.16)] as const
    const [ax,ay]=p(i),[bx,by]=p(i+1)
    a.beam(ax,ay,0,bx,by,0,.86-Math.abs(i+.5)*.11,c)
  }
}

export function kapitoly(b:Batch,f:Feature,plates?:Address[]){
  if(!isKapitoly(f))return false
  const near=!!plates
  b.level=0
  const a=front(b)
  let x=0
  for(const [l,r] of portals){
    cladding(a,x,l,white,near)
    portal(a,l,r,near)
    x=r
  }
  cladding(a,x,length,white,near)
  const runs:[number,number][]=[[0,portals[0][0]],[portals[0][1],portals[1][0]],[portals[1][1],length]]
  for(const [l,r] of runs){
    for(const e of belts)if(roof-e>low((l+r)/2)+2.6)a.box((l+r)/2,roof-e-.3,.12,r-l,.5,.4,green)
    // Нижний ярус между зелёными стойками.
    const n=Math.max(2,Math.round((r-l)/9.4))
    for(let i=0;i<=n;i++){
      const u=l+.6+(r-l-1.2)*i/n,y=low(u)
      a.box(u,y-.9,.3,.95,roof-belts[r===length?1:2]-y+.8,.62,green)
    }
  }
  a.box(length/2,roof-.12,.05,length,.36,.5,0xa4a7a3)
  for(const [l,r] of portals)a.box((l+r)/2,roof-.12,.55,r-l,.36,.6,tint(red,.8))
  // Остальные стены по контуру. Фасад на проспект уже собран.
  eachWall(b,f.p,(wall,w)=>{
    if(w>200&&Math.cos(wall.turn-turn)>.98)return
    if(w<8){
      const y=ground(wall.x,wall.z)
      wall.panel(0,y-1.4,0,w,roof-y+1.4,tint(white,.9))
      return
    }
    cladding(wall,-w/2,w/2,white,near)
    for(const e of belts)wall.box(0,roof-e-.3,.1,w,.5,.35,green)
    wall.box(0,roof-.12,.05,w,.36,.45,0xa4a7a3)
  })
  b.plane(f.p,roof,0x7b7e7b,FELT)
  // Надстройки с зелёным остеклением и гранёный фонарь.
  for(const [u,d,w,l] of [[66,-22,18,14],[118,-25,16,16],[164,-24,30,17],[205,-30,20,20]]){
    const h=a.at(u,d)
    h.box(0,roof-.1,0,w,3.3,l,0xcfd1cd,0x7b7e7b)
    if(near)for(let k=0;k<Math.floor(w/4);k++)h.panel(-w/2+2.2+k*4,roof+1.4,l/2+.03,2.8,1.2,0x3f6660)
  }
  const [cx,,cz]=a.pt(188,0,-9),ring=(r:number)=>Array.from({length:8},(_,i)=>[cx+Math.cos(i*Math.PI/4)*r,cz+Math.sin(i*Math.PI/4)*r]).flat()
  b.walls(ring(2.6),roof-.1,4.4,0x537a74,OFFICE,2.6,2)
  b.plane(ring(2.9),roof+4.3,0xb6bab5)
  roofSign(a,131,near)
  if(plates){
    const text=(x:number,y:number,w:number,h:number,title:string,ink:string)=>
      a.sign(plates,x,roof-y,.42,w,h,title,'',ink,'bold 34px Arial')
    text(153,-1.45,17,1.35,'ТОРГОВЫЙ ЦЕНТР','#2d5794')
    text(87,4.9,14,2.5,'АШАН СИТИ','#b52a26')
    text(87,10.2,11,1.7,'БОУЛИНГ','#4d3b86')
    text(150,5,20,2.3,'КИНОТЕАТР','#28508f')
    text(23,5,17,2.3,'КАПИТОЛИЙ','#ab2f2b')
    // Щиты кафе и магазинов без настоящих плакатов.
    const board=(x:number,y:number,w:number,h:number,title:string,bg:string,color:number,ink='#fff3d4')=>{
      a.box(x,roof-y-h/2,.3,w,h,.24,color)
      a.sign(plates,x,roof-y,.44,w-.5,h*.6,title,bg,ink,'bold 34px Arial')
    }
    board(173,10.4,7.2,3.2,'РЕСТОРАНЫ','#a82a28',0xa82a28)
    board(192,10.4,7.2,3.2,'КОФЕ','#4c332a',0x4c332a)
    board(211,10.4,7.2,3.2,'ЭЛЕКТРОНИКА','#91264d',0x91264d)
    for(const [x,title,bg,c] of [[8,'ОБУВЬ','#33435f',0x33435f],[20,'ОДЕЖДА','#6d3557',0x6d3557],[32,'ДЕТЯМ','#a55b22',0xa55b22]] as const)
      board(x,10.4,7.4,3,title,bg,c)
  }
  b.level=null
  return true
}

type Detail={decor:Decor;roads:Roads}
const cellOf=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const keys=new Set<number>()
for(let x=0;x<=length;x+=8)for(const d of [0,8,16])keys.add(cellOf(atKapitoly(x,d)))

/** Мощение у входов, флагштоки и прохожие. */
export function kapitolyStreet(b:Batch,key:number,detail:Detail){
  if(!keys.has(key))return
  const {decor:d,roads:g}=detail,own=(p:Vec)=>cellOf(p)===key
  b.level=null
  for(let x=2;x<136;x+=4)for(let z=1.6;z<13;z+=3){
    const p=atKapitoly(x,z)
    if(!own(p)||!clearOfRoads(g,p.x,p.z,2.1))continue
    const u=atKapitoly(x-2,z),v=atKapitoly(x+2,z)
    b.strip(u.x,u.z,v.x,v.z,-.022,-.022,3,0xc9c1b1,SLABS,.8,1)
  }
  for(let i=0;i<8;i++){
    const x=106+i*3.2,p=atKapitoly(x,9.2)
    if(!own(p)||!clearOfRoads(g,p.x,p.z,.8))continue
    const a=new Elevation(b,p.x,p.z,turn)
    b.level=ground(p.x,p.z)
    a.box(0,-.2,0,.6,.42,.6,0xa9a69e)
    a.beam(0,.2,0,0,9.6,0,.1,0xd4d7d6)
    const c=[0xb5312d,0xe4e1d8,0x2d5794][i%3]
    a.b.quad(a.pt(.06,6.2,0),a.pt(1.3,6,.12),a.pt(1.3,9.2,.12),a.pt(.06,9.4,0),c)
    a.b.quad(a.pt(1.3,6,.11),a.pt(.06,6.2,-.01),a.pt(.06,9.4,-.01),a.pt(1.3,9.2,.11),c)
    d.obstacles.push({...p,w:.6,d:.6,heading:0})
    b.level=null
  }
  const walk=(x:number,z:number,u:number,v:number,style:number)=>{
    const p=atKapitoly(x,z),q=atKapitoly(u,v)
    if(own(p))d.walks.push({a:p,b:q,style,phase:(style*.317)%1})
  }
  walk(119,1.8,119,12,1)
  walk(100,8,72,8,3)
  walk(116,2.4,134,2.4,5)
  walk(58,2,58,9,2)
  walk(50,7.6,10,7.6,6)
}
