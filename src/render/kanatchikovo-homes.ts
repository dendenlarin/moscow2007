import {gridKey,type Ring,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {BARE_BRICK,Batch,GRAIN,METAL,SLABS,tint,type P3,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import {clearOfRoads,type Decor} from './streets.ts'

/** Жилой дом железнодорожников при станции, Канатчиковский проезд, 7.
 * X идёт вдоль проезда на юг, D от дома к проезду, начало в середине контура. */
export const railHome={x:-1724.85,z:5367.7,turn:-1.1294}
export const isRailHome=(f:Feature)=>f.seed===13401&&Math.hypot(f.x-railHome.x,f.z-railHome.z)<3
export const atRailHome=(x:number,d:number):Vec=>({
  x:railHome.x+Math.cos(railHome.turn)*x+Math.sin(railHome.turn)*d,
  z:railHome.z-Math.sin(railHome.turn)*x+Math.cos(railHome.turn)*d})

const brick=0x774139,white=0xe9e8e3,stone=0xb4b9c4,tin=0x9aa2a8,frame=0xf0f1ef,dark=0x2f3a42,iron=0x232425
const plinth=1.2,belt=2.55,band=6.2,eave=8.35

// Южный щипец, углубление, шатровая башня, затем двор и южный выступ.
const plan=[[6.95,7.02],[2.55,7.02],[2.55,6.1],[-3.6,6.1],[-3.6,7.02],[-7.6,7.02],[-7.6,-6.4],[-.45,-6.4],
  [-.45,-7.02],[2.75,-7.02],[2.75,-6.4],[6.95,-6.4],[6.95,-4.8],[7.6,-4.8],[7.6,1.6],[6.95,1.6]]
const outline=new Float32Array(plan.flatMap(([x,d])=>{const p=atRailHome(x,d);return [p.x,p.z]})) as Ring

/** Кирпичный низ, белый верх, цоколь, пояс и рубчатый фриз. */
function wall(e:Elevation,w:number,near:boolean){
  const rows=(y:number,v:number)=>e.panel(0,y,0,w,v-y,brick,BARE_BRICK,w/3.1,(v-y)/1.7)
  e.panel(0,-.7,.07,w+.14,plinth+.7,tint(stone,.82),GRAIN,w/1.8,1,0,0,stone)
  e.box(0,plinth,.02,w+.1,.09,.14,stone)
  rows(plinth,band);e.panel(0,band,.03,w+.06,eave-band,white,GRAIN,w/1.8,1.2)
  e.box(0,belt,.04,w+.12,.3,.1,white)
  e.box(0,band-.02,.06,w+.14,.08,.12,white);e.box(0,band+.4,.06,w+.16,.09,.14,white)
  e.ledge(0,eave-.2,.12,w+.3,.2,.3,white)
  if(!near)return
  for(let i=0,n=Math.round(w/.16);i<n;i++)e.panel((i+.5)/n*w-w/2,band+.08,.075,.07,.3,tint(white,.72))
}

/** Окно в белой раме. Полукруглое внизу, с пологой перемычкой наверху. */
function window(e:Elevation,x:number,y:number,w:number,h:number,near:boolean,round:boolean){
  const rise=round?w/2:.2,spring=y+h-rise,n=near?12:6,trim=round?.26:.2
  const p=(i:number,k:number,d:number)=>{
    const t=Math.PI*i/n
    return e.pt(x+Math.cos(t)*(w/2+k),spring+Math.sin(t)*(rise+k),d)
  }
  for(let i=0;i<n;i++){
    e.b.triangle(e.pt(x,spring,.12),p(i,0,.12),p(i+1,0,.12),dark)
    e.b.quad(p(i,0,.16),p(i,trim,.16),p(i+1,trim,.16),p(i+1,0,.16),white)
  }
  e.glass(x,y,.12,w,spring-y)
  for(const s of [-1,1])e.box(x+s*(w/2+trim/2),y,.09,trim,spring-y,.15,white)
  // Белый водоотлив наклонён наружу.
  const l=x-w/2-.2,r=x+w/2+.2
  e.b.quad(e.pt(l,y-.16,.42),e.pt(r,y-.16,.42),e.pt(r,y+.02,.1),e.pt(l,y+.02,.1),white)
  e.b.quad(e.pt(l,y-.26,.3),e.pt(r,y-.26,.3),e.pt(r,y-.16,.42),e.pt(l,y-.16,.42),tint(white,.7))
  if(!near)return
  if(round)for(const s of [-1,1])e.box(x+s*(w/2+trim/2+.03),belt-.16,.13,trim+.12,.16,.22,white)
  else e.box(x,y-.62,.09,w+.1,.4,.16,white)
  for(const s of [-1,1])e.box(x+s*(w/2-.04),y,.14,.08,spring-y,.05,frame)
  e.box(x,spring-.04,.14,w,.08,.05,frame);e.box(x,y,.14,w,.08,.05,frame)
  if(w>.9)e.box(x+(round?0:-.12),y,.14,.08,spring-y,.05,frame)
}

/** Щипец с крутой жестяной кровлей. Конёк падает к середине дома. */
function gable(e:Elevation,x:number,d:number,half:number,top:number,depth:number,near:boolean){
  const base=eave-.02
  e.b.triangle(e.pt(x-half,base,d+.03),e.pt(x+half,base,d+.03),e.pt(x,top,d+.03),white,GRAIN,half,1.4)
  const o=.22,k=(top-base)/half,out=d+.35,low=base-o*k+.12,back=Math.max(9.6,top-.85)
  for(const s of [-1,1]){
    // Крутой передний отрезок и более низкая кровля за ним.
    const f0=e.pt(x+s*(half+o),low,out),f1=e.pt(x,top+.16,out),m0=e.pt(x+s*(half+o),low,d-1),m1=e.pt(x,top+.16,d-1)
    const n0=e.pt(x+s*(half+o),low,d-depth),n1=e.pt(x,back,d-depth),j=e.pt(x,back+.1,d-1.5)
    const face=(a:P3,b:P3,c:P3,q:P3,paint:Paint)=>s>0?e.b.quad(a,b,c,q,paint,METAL,1,2):e.b.quad(b,a,q,c,paint,METAL,1,2)
    face(f0,m0,m1,f1,tin);face(m0,n0,n1,j,tin)
    if(s>0)e.b.triangle(m0,j,m1,tin);else e.b.triangle(j,m0,m1,tin)
    const under=(p:P3):P3=>[p[0],p[1]-.07,p[2]]
    face(under(f1),under(m1),under(m0),under(f0),tint(white,.6))
    e.beam(x+s*(half+o),low-.02,out,x,top+.12,out,.13,white)
    if(near)e.beam(x+s*(half-.3),base,d+.06,x,top-.42,d+.06,.09,white)
  }
}

function tower(a:Elevation,near:boolean){
  const l=-7.6,r=-3.6,f=7.02,b=-1.8,x=(l+r)/2,top=12.6
  const ring=(o:number,y:number):P3[]=>[a.pt(l-o,y,f+o),a.pt(r+o,y,f+o),a.pt(r+o,y,b-o),a.pt(l-o,y,b-o)]
  const low=ring(.78,eave+.06),mid=ring(.1,eave+.62),p=a.pt(x,top,3.6),q=a.pt(x,top,1.6)
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    a.b.quad(low[i],low[j],mid[j],mid[i],tin,METAL,3,.5)
    const u=ring(.78,eave)[i],v=ring(.78,eave)[j],c=ring(0,eave)
    a.b.quad(v,u,c[i],c[j],tint(white,.72))
  }
  a.b.triangle(mid[0],mid[1],p,tin,METAL,3,3);a.b.triangle(mid[2],mid[3],q,tin,METAL,3,3)
  a.b.quad(mid[1],mid[2],q,p,tin,METAL,5,3);a.b.quad(mid[3],mid[0],p,q,tin,METAL,5,3)
  const e=a.at(x,f)
  if(!near)return
  // Двойное окно с кирпичным простенком, над ним аркатура и филёнка.
  for(const s of [-1,1])window(e,s*.55,4.5,.66,1.95,near,false)
  for(let i=0;i<7;i++)e.arc((i-3)*.42,7.1,.05,.15,.06,tint(white,.7),.15,0,Math.PI,6)
  e.box(0,7,.05,3.3,.06,.08,white);e.box(0,7.92,.05,2.9,.06,.08,white);e.box(0,7.52,.05,2.9,.06,.08,white)
  for(let i=0;i<13;i++)e.panel((i-6)*.21,7.6,.05,.1,.3,tint(white,.74))
  // Кронштейны под свесом и длинные подкосы на углах.
  for(let i=0;i<8;i++)e.box((i-3.5)*.5,eave-.16,.4,.09,.14,.66,white)
  for(const s of [-1,1]){
    e.beam(s*1.9,7.25,.05,s*1.9,eave-.06,.7,.1,white)
    a.at(s<0?l:r,f-.12,s*Math.PI/2).beam(0,7.25,.05,0,eave-.06,.7,.1,white)
  }
}

export function kanatchikovoHome(b:Batch,f:Feature,plates?:Address[]){
  if(!isRailHome(f))return false
  const a=new Elevation(b,railHome.x,railHome.z,railHome.turn),near=!!plates
  const door=atRailHome(5,8),level=b.level=ground(door.x,door.z)
  eachWall(b,outline,(e,w)=>wall(e,w,near))
  // Вальмовая кровля. Щипцы и шатёр врезаны в неё.
  const o=.4,x0=-7.6-o,x1=6.95+o,d0=-6.4-o,d1=6.1+o,h=10.2,mid=-.15
  const c=[a.pt(x0,eave,d1),a.pt(x1,eave,d1),a.pt(x1,eave,d0),a.pt(x0,eave,d0)],n=a.pt(-1.7,h,mid),s=a.pt(1.2,h,mid)
  b.quad(c[0],c[1],s,n,tin,METAL,9,3);b.quad(c[2],c[3],n,s,tin,METAL,9,3)
  b.triangle(c[1],c[2],s,tin,METAL,9,3);b.triangle(c[3],c[0],n,tin,METAL,9,3)
  b.quad(c[3],c[2],c[1],c[0],tint(white,.6))
  tower(a,near)
  const west=a.at(4.75,7.02),south=a.at(7.6,-1.6,Math.PI/2),east=a.at(1.15,-7.02,Math.PI)
  gable(west,0,0,2.2,10.8,7,near);gable(south,0,0,3.2,10.7,6,near);gable(east,0,0,1.6,10.5,6,near)

  window(west,0,1.35,1.2,2.05,near,true);window(west,0,4.55,1.25,2.1,near,false)
  window(south,0,1.35,.85,2,near,true);window(south,0,4.55,.85,1.95,near,false)
  window(a.at(-5.6,7.02),0,1.35,1.1,2,near,true)
  // В углублении за деревом на снимке видно только одно окно у щипца.
  window(a.at(1.5,6.1),0,1.35,1,1.95,near,true)
  // Двор: одно окно у южного угла, одно в щипце и четыре севернее.
  const yard=a.at(0,-6.4,Math.PI)
  window(yard,-4.9,1.35,.85,2,near,true);window(yard,-4.9,4.55,.85,1.95,near,false)
  window(east,0,4,.8,2.4,near,false)
  for(let i=0;i<4;i++){
    window(yard,1.5+i*1.65,4.55,.72,1.95,near,false)
    if(i)window(yard,1.5+i*1.65,1.35,.72,1.95,near,true)
  }
  if(!near)return done()

  // Слуховые окна с жалюзи и крупные швы штукатурки на щипце.
  for(const s of [-1,1]){
    west.panel(s*.32,7.75,.06,.3,.72,dark);west.disk(s*.32,8.47,.06,.15,dark,.15,10)
    west.arc(s*.32,8.47,.07,.15,.09,white,.15,0,Math.PI,8)
    for(let y=7.82;y<8.4;y+=.11)west.panel(s*.32,y,.07,.28,.03,0x59544c)
    west.box(s*1.93,band+.5,.05,.5,1.7,.1,white);west.panel(s*1.93,7.65,.11,.32,.28,tint(white,.8))
  }
  west.ledge(0,7.64,.1,1.3,.08,.2,white)
  for(const y of [7.05,7.45,8.75,9.15])west.panel(0,y,.045,Math.min(3.3,(10.4-y)*1.6),.018,tint(white,.78))
  for(const x of [-1.2,-.7,.7,1.2])west.panel(x,7.05,.045,.018,1.35-Math.abs(x)*.3,tint(white,.78))
  // Южный выступ: слепая ниша, пилястры по краям.
  south.arc(0,6.95,.06,.42,.14,white,.42,0,Math.PI,12);south.panel(0,6.7,.045,.84,.25,tint(white,.88))
  south.disk(0,6.95,.045,.42,tint(white,.88),.42,14)
  for(const s of [-1,1]){
    south.box(s*2.6,7,.06,.36,.95,.1,white);south.ledge(s*2.6,7.95,.1,.5,.1,.2,white);south.ledge(s*2.6,6.92,.08,.44,.08,.16,white)
  }
  // Дворовый щипец с резной деревянной аркой.
  east.arc(0,8.3,.3,.95,.13,white,1.05,0,Math.PI,12)
  for(const s of [-1,1])east.box(s*1.02,7.95,.3,.16,.4,.16,white)
  for(let i=1;i<8;i++){
    const t=Math.PI*i/8
    east.beam(Math.cos(t)*.3,9.55+Math.sin(t)*.1,.3,Math.cos(t)*.6,9.4+Math.sin(t)*.65,.3,.04,white)
  }
  // Кронштейны под карнизом южной стены, перильца на кровле, трубы.
  const side=a.at(6.95,4.31,Math.PI/2)
  for(let i=0;i<7;i++)side.box((i-3)*.7,eave-.48,.13,.2,.28,.24,white)
  for(const y of [.25,.5])a.beam(7.1,eave+y,6.4,7.1,eave+y,1.9,.035,iron)
  for(const d of [6.4,4.9,3.4,1.9])a.beam(7.1,eave,d,7.1,eave+.52,d,.035,iron)
  const pipe=(x:number,d:number)=>{
    a.beam(x+.1,eave-.1,d+.1,x,eave-.75,d,.12,iron);a.beam(x,eave-.75,d,x,.25,d,.12,iron)
    a.beam(x,.25,d,x+.22,.08,d,.12,iron)
  }
  pipe(7.08,6.86);pipe(7.08,-6.3)
  // Номер дома висит под верхним окном щипца, у самого угла.
  west.box(.83,3.75,.1,1.5,.34,.12,0x22388f)
  const own:Address[]=[]
  west.sign(own,.28,3.79,.17,.28,.26,'7','#17233f','#ffffff','bold 40px Arial')
  west.sign(own,1,3.79,.17,1.1,.26,'КАНАТЧИКОВСКИЙ ПРОЕЗД','#ffffff','#17233f','bold 30px Arial Narrow, Arial')
  for(const p of own)plates!.push({...p,y:p.y+level})
  return done()
  function done(){b.level=null;return true}
}

const cellOf=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
// Линия ограды по OpenStreetMap, она чуть расходится с фасадом.
const line=(x:number)=>12.6+(x-19.6)*.057
const spans:Array<[number,number]>=[]
for(let x=-26;x<5.9;x+=2)spans.push([x,x+2])
const keys=new Set<number>()
for(let x=-28;x<=18;x+=2)for(const d of [-6,0,8,12,18])keys.add(cellOf(atRailHome(x,d)))

/** Чёрная ограда, ворота, кирпичный столб и кусты перед домом. */
export function railHomeYard(b:Batch,key:number,{decor,roads}:{decor:Decor;roads:Roads}){
  if(!keys.has(key))return
  const place=(x:number,d:number)=>{
    const p=atRailHome(x,d)
    return cellOf(p)===key&&clearOfRoads(roads,p.x,p.z,.3)?p:undefined
  }
  // На снимке между тротуаром и оградой деревьев нет, въезд тоже свободен.
  decor.plants=decor.plants.filter(p=>{
    const c=Math.cos(railHome.turn),s=Math.sin(railHome.turn),u=p.x-railHome.x,v=p.z-railHome.z
    const x=u*c-v*s,d=u*s+v*c
    return !(x>-27&&x<16&&d>line(x)-1.4&&d<20)&&!(x>7&&x<16&&d>-8&&d<14)&&!(Math.abs(x)<9&&Math.abs(d)<10)
  })
  const at=(x:number,d:number,w:number,draw:(a:Elevation)=>void,deep=.12)=>{
    const p=place(x,d)
    if(!p)return
    b.level=ground(p.x,p.z)
    const turn=railHome.turn-.057
    draw(new Elevation(b,p.x,p.z,turn))
    b.level=null
    decor.obstacles.push({...p,w,d:deep,heading:-turn})
  }
  const bars=(a:Elevation,w:number)=>{
    for(const y of [.18,1.45,2.1])a.beam(-w/2,y,0,w/2,y,0,.045,iron)
    const n=Math.round(w/.15)
    for(let i=0;i<=n;i++)a.beam(-w/2+w*i/n,.08,0,-w/2+w*i/n,2.22,0,.022,iron)
  }
  for(const [l,r] of spans)at((l+r)/2,line((l+r)/2),r-l,a=>{
    bars(a,r-l);a.box(-(r-l)/2,-.3,0,.09,2.65,.09,iron)
  })
  // Две створки ворот с раскосами.
  for(const s of [-1,1])at(8.4+s*1.2,line(8.4),2.4,a=>{
    bars(a,2.36);a.beam(s*1.15,.2,0,-s*1.15,1.45,0,.04,iron);a.box(s*1.2,-.3,0,.12,2.7,.12,iron)
  })
  at(11.3,line(11.3),.85,a=>{
    for(const k of [0,1,2,3])a.at(0,0,k*Math.PI/2).panel(0,-.4,.42,.84,2.85,0x7d6a7c,BARE_BRICK,.27,1.68)
    a.box(0,2.45,0,1,.12,1,0x8a3d35);a.box(0,2.57,0,.7,.12,.7,0xb8b2a8)
  },.85)
  at(13.6,line(13.6),3.7,a=>{
    a.box(0,.08,0,3.7,2.3,.08,0x7e8a96);a.box(0,1.2,.05,3.7,.05,.03,0x6b5a50)
    for(const s of [-1,1])a.box(s*1.85,-.3,0,.12,2.8,.14,0x59626b)
  })
  // Плитка на въезде вдоль южной стены.
  for(let d=-7;d<19;d+=2){
    const p=atRailHome(9.3,d),q=atRailHome(9.3,d+2),m=atRailHome(9.3,d+1)
    if(cellOf(m)===key&&clearOfRoads(roads,m.x,m.z,2.2))b.strip(p.x,p.z,q.x,q.z,.03,.03,3.2,0xb8b0a8,SLABS,1.1,.7)
  }
  const tree=place(-.6,9.4)
  if(tree)decor.plants.push({...tree,r:2.3,seed:2011})
  for(let i=0;i<15;i++){
    const p=place(-20+i*1.7,line(-20+i*1.7)-.95)
    if(p)decor.plants.push({...p,r:.8+(i*5%4)*.1,seed:4100+i*19,type:8})
  }
}
