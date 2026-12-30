import {gridKey,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {Batch,GRAIN,METAL,tint,type P3} from './batch.ts'
import type {Address} from './plates.ts'
import {clearOfRoads,type Decor} from './streets.ts'

/** Служебное здание «Канатчиково» к югу от вокзала: трёхэтажная часть
 * и низкая пристройка. Начало в углу у ворот, X идёт вдоль проезда на север,
 * поэтому само здание лежит на отрицательных X. D направлена к проезду. */
export const office={x:-1748.6,z:5394.9,turn:2.0344}
export const isOffice=(f:Feature)=>f.seed===13415&&Math.hypot(f.x+1744.85,f.z-5410.9)<3
export const atOffice=(x:number,d:number):Vec=>({
  x:office.x+Math.cos(office.turn)*x+Math.sin(office.turn)*d,
  z:office.z-Math.sin(office.turn)*x+Math.cos(office.turn)*d})

const blue=0x74b3c6,sea=0x4f9c93,trim=0xd9dcd8,slate=0xa5a29d,glass=0x3a4148,granite=0x3f2f2c,iron=0x3b3532
const L=9.9,W=7.6,H=9.9,apex=11.7,far=32,low=3.1

/** Обшивка: горизонтальные доски, зелёный низ и светлые вертикальные стыки. */
function siding(e:Elevation,l:number,r:number,h:number,seams:number[],near:boolean,deep=.8){
  const x=(l+r)/2,w=r-l
  e.panel(x,-deep,0,w,deep+.05,0x9b9a92,GRAIN,w/2,.5)
  e.panel(x,.05,.02,w,.6,sea);e.panel(x,.65,.02,w,h-.65,blue)
  if(!near)return
  for(let y=.2;y<h-.05;y+=.2)e.panel(x,y,.03,w,.045,y<.65?tint(sea,.72):tint(blue,.74))
  for(const s of seams)e.box(s,.05,.03,.06,h-.05,.05,trim)
}

function pane(e:Elevation,x:number,y:number,w:number,h:number,near:boolean,grid=false){
  e.panel(x,y-.05,.035,w+.14,h+.12,trim);e.panel(x,y,.045,w,h,glass);e.glass(x,y,.05,w,h)
  if(!near)return
  for(const s of [-1,1]){e.box(x+s*(w/2+.03),y,.07,.07,h,.1,trim);e.box(x+s*(w/2-.03),y,.06,.06,h,.03,0xf0f0ec)}
  e.box(x,y+h*.74,.06,w,.06,.03,0xf0f0ec);e.box(x,y,.06,.07,h*.74,.03,0xf0f0ec)
  e.box(x,y-.07,.11,w+.2,.05,.2,trim)
  // Решётки первого этажа из косых прутьев.
  if(grid)for(const k of [-1,1])for(let c=-h;c<w;c+=.24){
    const a=Math.max(0,-c),b=Math.min(h,w-c)
    if(b-a>.1)e.beam(x+k*(c+a-w/2),y+a,.12,x+k*(c+b-w/2),y+b,.12,.016,0xb9b5aa)
  }
}

/** Двускатная крыша вдоль проезда. */
function roof(a:Elevation,l:number,r:number,eave:number,top:number,o:number,color:number,hip:number){
  const u=l-o,v=r+(hip?0:o),k=(top-eave)/(W/2),y=eave-o*k+.1,m=-W/2,t=top+.1
  const front:[P3,P3]=[a.pt(u,y,o),a.pt(v,y,o)],back:[P3,P3]=[a.pt(u,y,-W-o),a.pt(v,y,-W-o)]
  const p=a.pt(hip?l+hip:u,t,m),q=a.pt(v,t,m),w=(v-u)/1.2
  a.b.quad(front[0],front[1],q,p,color,METAL,w,3);a.b.quad(back[1],back[0],p,q,color,METAL,w,3)
  if(hip)a.b.triangle(back[0],front[0],p,color,METAL,4,3)
  if(hip)a.b.quad(front[1],front[0],back[0],back[1],tint(trim,.6))
  else{
    const under=(p:P3):P3=>[p[0],p[1]-.06,p[2]],c=tint(trim,.7)
    a.b.quad(under(front[1]),under(front[0]),under(p),under(q),c);a.b.quad(under(back[0]),under(back[1]),under(q),under(p),c)
  }
  for(const d of [o,-W-o])a.beam(u,y-.05,d,v,y-.05,d,.14,trim)
  if(!hip)for(const x of [u,v])for(const d of [o,-W-o])a.beam(x,y-.03,d,x,t-.03,m,.14,trim)
}

function porch(a:Elevation,near:boolean){
  const x=-5.2,w=2.4,d=.8
  a.box(x,2.05,d/2,w,.62,d,granite)
  for(const s of [-1,1])a.box(x+s*.9,-.6,d/2,.6,2.65,d,granite)
  a.panel(x,0,.06,1.25,2.05,0x151212);a.box(x,-.6,d/2,1.2,.62,d,0x77716c)
  // Белый треугольный козырёк.
  const l=x-w/2-.14,r=x+w/2+.14,f=d+.16,y=2.67,t=3.06
  a.b.triangle(a.pt(l+.08,y,d+.02),a.pt(r-.08,y,d+.02),a.pt(x,t-.05,d+.02),trim)
  a.b.quad(a.pt(l,y,f),a.pt(x,t,f),a.pt(x,t,0),a.pt(l,y,0),trim);a.b.quad(a.pt(x,t,f),a.pt(r,y,f),a.pt(r,y,0),a.pt(x,t,0),trim)
  a.beam(l,y,f,x,t,f,.07,trim);a.beam(x,t,f,r,y,f,.07,trim)
  if(!near)return
  for(const s of [-1,1])for(let i=1;i<6;i++)a.box(x+s*.9,i*.41-.02,d/2,.61,.015,d+.01,tint(granite,.6))
  for(let i=-8;i<=8;i++)a.panel(x+i*.13,y,d+.03,.02,(1-Math.abs(i)/10)*.32,tint(trim,.75))
  a.box(x,1.93,d+.02,1.05,.1,.42,0xcfd0cc);a.disk(x,1.9,d+.24,.1,0xe9d9a0,.06,10)
}

export function kanatchikovoOffice(b:Batch,f:Feature,plates?:Address[]){
  if(!isOffice(f))return false
  const a=new Elevation(b,office.x,office.z,office.turn),near=!!plates,own:Address[]=[]
  const p=atOffice(-6,1.5),level=b.level=ground(p.x,p.z)
  const north=a.at(0,-W/2,Math.PI/2),south=a.at(-L,-W/2,-Math.PI/2),back=a.at(0,-W,Math.PI),tail=a.at(-far,-W/2,-Math.PI/2)
  // Угол у вокзала стоит над откосом, цоколь там глубже.
  siding(a,-L,0,H,[-7.9,-5.5,-4.7,-2.35],near);siding(back,0,L,H,[],near,2.8)
  siding(north,-W/2,W/2,H,[-2.5,-.8,.8],near,2.8);siding(south,-W/2,W/2,H,[],near)
  for(const e of [north,south]){
    e.b.triangle(e.pt(-W/2,H,.03),e.pt(W/2,H,.03),e.pt(0,apex,.03),trim,METAL,W/2.4,1)
    for(const s of near?[-1,1]:[])e.box(s*(W/2-.03),.05,.04,.1,H,.1,trim)
  }
  roof(a,-L,0,H,apex,.35,slate,0)
  // Три окна на этаж к проезду, внизу средняя ось занята крыльцом.
  for(const x of [-6.9,-5,-3.1])for(const y of [3.7,6.88])pane(a,x,y,1.15,1.85,near)
  for(const x of [-6.9,-3.1])pane(a,x,.62,1.15,1.65,near,true)
  // Торец: по два окна на этаже и ещё два на лестнице между этажами.
  // Ось X торца направлена от проезда.
  for(const y of [.66,3.7,7])for(const x of [.05,1.6])pane(north,x,y,.8,y<1?1.45:1.62,near)
  for(const y of [1.8,5.05])pane(north,-1.45,y,.8,1.68,near)
  // С перрона над деревьями видны четыре окна верхнего этажа.
  for(const x of [1.3,3.7,6.1,8.5])pane(back,x,6.88,1.15,1.85,near)
  porch(a,near)

  siding(a,-far,-L,low,near?[-29,-26,-23,-20,-17,-14.6,-13.5,-11.6]:[],near)
  siding(back,L,far,low,[],near);siding(tail,-W/2,W/2,low,[],near)
  roof(a,-far,-L,low,4.75,.35,slate,4.5)
  // Две двери щитовой, над каждой жалюзи.
  for(const x of [-12.75,-10.55]){
    a.panel(x,0,.045,1.1,2.02,0x7f8485);a.panel(x,2.05,.045,1.1,.42,0x39332e)
    if(!near)continue
    a.box(x,2.02,.06,1.2,.06,.08,trim);a.box(x,0,.05,.03,2.02,.03,0x5d6162)
    for(const s of [-1,1])a.box(x+s*.58,0,.06,.07,2.5,.08,trim)
    for(let y=2.1;y<2.45;y+=.07)a.panel(x,y,.055,1.06,.025,0x6b6259)
    a.b.triangle(a.pt(x-.14,1.35,.07),a.pt(x+.14,1.35,.07),a.pt(x,1.6,.07),0xd9b92f)
  }
  a.box(-9.5,-.3,.55,1.3,1.6,.75,0x4f4c4b);a.box(-9.5,1.3,.55,1.4,.06,.85,0x676463)
  if(near){
    // Водостоки у обоих углов, кондиционеры на торце, антенна на коньке.
    for(const x of [-.3,-L+.1]){a.beam(x,H-.15,.3,x,H-.55,.1,.09,trim);a.beam(x,H-.55,.1,x,.2,.1,.09,trim)}
    for(const x of [2.5,3.3])north.box(x,2.15,.22,.7,.55,.34,0x5b5e60)
    a.beam(-3.2,apex,-W/2,-3.2,apex+1.5,-W/2,.05,iron);a.beam(-5,apex+.45,-W/2,-1.6,apex+.45,-W/2,.04,iron)
    for(let i=0;i<8;i++)a.beam(-4.9+i*.45,apex+.45,-W/2,-4.9+i*.45,apex+.8,-W/2,.025,iron)
    a.sign(own,-5.2,2.2,.82,1.9,.26,'КАНАТЧИКОВО','#3f2f2c','#c9c4ba','bold 34px Times New Roman, serif')
    for(const q of own)plates!.push({...q,y:q.y+level})
  }
  b.level=null
  return true
}

const cellOf=(p:Vec)=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL)),row=1.7
const spans:Array<[number,number]>=[]
for(let x=-31.4;x<0;x+=2.4)spans.push([x,x+2.4])
const keys=new Set<number>()
for(let x=-34;x<=6;x+=2)for(const d of [0,2,4])keys.add(cellOf(atOffice(x,d)))

/** Кованая ограда вдоль проезда и ворота у северного угла. */
export function officeYard(b:Batch,key:number,{decor,roads}:{decor:Decor;roads:Roads}){
  if(!keys.has(key))return
  // Между фасадом и проездом на снимке только трава.
  decor.plants=decor.plants.filter(p=>{
    const c=Math.cos(office.turn),s=Math.sin(office.turn),u=p.x-office.x,v=p.z-office.z
    const x=u*c-v*s,d=u*s+v*c
    return !(x>-33&&x<6&&d>-1&&d<4)
  })
  const post=(a:Elevation,x:number)=>{a.box(x,-.3,0,.09,1.6,.09,iron);a.box(x,1.3,0,.1,.09,.1,tint(iron,1.4))}
  const section=(l:number,r:number,gate:boolean)=>{
    const p=atOffice((l+r)/2,row),w=r-l
    if(cellOf(p)!==key||!clearOfRoads(roads,p.x,p.z,.3))return
    b.level=ground(p.x,p.z)
    const a=new Elevation(b,p.x,p.z,office.turn),h=w/2-.05
    for(const y of [.18,.42,1.02,1.16])a.beam(-h,y,0,h,y,0,.03,iron)
    for(let i=1,n=Math.round(w/.17);i<n;i++)a.beam(-h+2*h*i/n,.18,0,-h+2*h*i/n,1.16,0,.02,iron)
    // Ромб в середине и пологая дуга над ним.
    for(const c of gate?[-w/4,w/4]:[0]){
      for(const r of [.3,.16])for(const [s,t] of [[1,1],[1,-1],[-1,1],[-1,-1]])a.beam(c+s*r,.72,.02,c,.72+t*r,.02,.022,iron)
      a.beam(c-.5,1.08,.02,c,1.22,.02,.025,iron);a.beam(c,1.22,.02,c+.5,1.08,.02,.025,iron)
    }
    post(a,-w/2);if(gate){post(a,w/2);post(a,0)}
    b.level=null
    decor.obstacles.push({...p,w,d:.12,heading:-office.turn})
  }
  for(const [l,r] of spans)section(l,r,false)
  section(spans.at(-1)![1],spans.at(-1)![1]+3.2,true)
}
