import {lenDoor} from '../world/leninsky.ts'
import {leninskyFront} from '../world/metro-pavilions.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import type {Address} from './plates.ts'
import {Elevation} from './architecture.ts'
import {CURTAIN,FELT,GRAIN,LIT,PLAIN,POSTER,SLABS,white,type Batch} from './batch.ts'

const steel=0x9b9e97,sand=0xdfd9c9,ink=0x343a3a,granite=0x716963,wood=0x6a4835
const sides=[-1,1] as const

// Объёмная рама с прорезными блоками. Вся решётка входит в меш здания.
function lattice(a:Elevation,y:number,near:boolean){
  const n=near?18:9,m=near?5:3,w=10.4/n,h=2.14/m
  a.box(0,y,-.44,11.38,2.48,1.92,sand)
  a.panel(0,y+.17,.536,10.43,2.15,0x35312d)
  for(let i=0;i<m;i++){
    const v=y+.17+h*i
    for(let j=0;j<n;j++){
      const u=(j+.5-n*.5)*w
      a.panel(u,v,.547,w+.005,h*.25,0xfffaeb)
      a.panel(u+((i%2)-.5)*w*.45,v,.548,w*.21,h,0xcac1ab,PLAIN,1,1,0,0,sand)
      if(near)a.panel(u,v+h*.72,.55,w*.73,h*.081,0x99978f)
    }
  }
  a.ledge(0,y+2.42,-.45,11.56,.145,2.12,0xc8beaa)
}

// Щит и часы по силуэту 2007 года. Сюжет плаката из игрового атласа.
export function roofAd(a:Elevation,y:number,plates?:Address[],sideClock=false){
  const red=0xff4b2b
  for(const x of [-3.65,0,3.65]){
    a.box(x,y,-.42,.105,2.72,.13,ink)
    a.beam(x,y,-3.96,x,y+2.4,-.42,.092,ink)
    if(plates&&x<3)a.beam(x,y,-.42,x+3.65,y+1.86,-.42,.073,ink)
  }
  a.box(0,y+1.81,-.32,8.52,4.62,.26,ink)
  a.panel(0,y+1.93,-.161,8.3,4.37,white,POSTER,.49,.241,.505,.005)
  if(plates)for(const x of [-2.8,0,2.8]){
    a.beam(x,y+6.32,-.35,x,y+6.94,.76,.046,steel)
    a.box(x,y+6.81,.74,.34,.15,.23,ink)
    a.panel(x,y+6.825,.86,.27,.11,0xf5ebd7,LIT)
  }
  if(sideClock){
    a.box(-4.98,y+1.81,-.32,1.36,4.62,.24,ink)
    if(plates)for(const [i,t] of ['15','40','+17°'].entries())
      a.sign(plates,-4.98,y+5.23-i*1.41,-.172,1.26,.77,t,'#211d1e','#fa5038')
  }else{
    a.box(0,y+.71,-.28,7.94,.89,.26,0x282728)
    if(plates)a.sign(plates,0,y+.77,-.134,7.75,.71,'15:40     +17°     755 мм','#201c1c','#ff6141')
    else a.panel(0,y+1.16,-.134,7.55,.085,red,LIT)
  }
}

function maps(a:Elevation,y:number,near:boolean){
  a.panel(0,y-.48,.012,10.15,3.87,sand,GRAIN,3,1)
  a.panel(0,y-.4,.032,10.21,.7,granite)
  a.glass(0,y+2.49,.045,10.11,.75,9,1,0x495756,CURTAIN)
  if(!near)return
  for(const k of [-3.56,-1.34,.97,3.25]){
    a.panel(k,y+.78,.056,1.97,1.38,steel)
    a.panel(k,y+.83,.063,1.88,1.28,0xe9e1cf)
    a.panel(k,y+1.96,.07,1.88,.153,0x285682)
    for(let i=0;i<5;i++)a.panel(k,y+.98+i*.157,.072,1.55,.029,0x9e9c92)
  }
  for(const [i,c] of [0xe7872b,0x357950,0x385d85,0xbd3434].entries()){
    const x=-1.98+i*.37
    a.beam(x,y+.94,.093,x+.36,y+1.84,.093,.045,c)
  }
}

export function leninskyBuilding(b:Batch,f:Feature,plates:Address[]|undefined,
  entrance:(a:Elevation,y:number,plates?:Address[])=>void){
  const plan=leninskyFront(f)
  if(!plan)return false
  const {site,x,z,turn,left:l,right:r}=plan,a=new Elevation(b,x,z,turn)
  const y=ground(x,z)-b.level!,c=(l+r)/2,w=r-l,d=site.depth+.69,near=!!plates
  // Три наружные стены и плита. Лицевой фасад собран вокруг двух
  // реальных проходов, сплошной стены за створками нет.
  const back=a.at(c,-d,Math.PI)
  back.panel(0,y-.55,0,w,3.94,0xaea693,GRAIN,w/4,1)
  for(const k of sides){
    const face=a.at(k<0?l:r,-d/2,k*Math.PI/2)
    face.panel(0,y-.64,0,d,4.1,sand,GRAIN,d/5,1)
    face.glass(0,y+1.04,.018,d-.85,2.14,Math.ceil(d/1.26),1,0x788881,CURTAIN)
    const outer=k<0?l:r,inner=k*(lenDoor+2.38)
    const span=Math.abs(outer-inner),mid=(outer+inner)/2
    a.panel(mid,y-.6,0,span+.11,4.05,sand)
    a.glass(mid,y+.42,.035,span-.36,2.78,Math.max(1,Math.round(span/1.23)),1,0x576964,CURTAIN)
    const leaf=a.at(k*lenDoor,0)
    entrance(leaf,y,plates)
    leaf.glass(0,y+2.66,.034,4.79,.58,4,1,0x445556,CURTAIN)
    for(const edge of sides)leaf.box(edge*2.445,y-.53,.041,.14,3.87,.13,steel)
  }
  maps(a,y,near)
  a.ledge(c,y+3.29,-d/2+.92,w+1.16,.27,d+3.04,sand)
  a.box(c,y+3.55,-d/2+.92,w+1.19,.084,d+3.06,steel)
  a.box(0,y+3.58,-d/2-.2,11.26,2.47,d-.55,0xb6ab95,0xb7b3a5)
  a.panel(0,y+3.76,-.44,10.8,2.18,0x646565,FELT)
  lattice(a,y+3.61,near)
  if(site.pin===6969)roofAd(a.at(0,-.52),y+6.16,plates)
  else{
    a.box(0,y+6.17,-.22,8.41,.7,.21,ink)
    if(plates)a.sign(plates,0,y+6.25,-.103,8.19,.55,'ЛЕНИНСКИЙ ПРОСПЕКТ','#263844','#fff8e4')
  }
  for(const k of sides){
    a.panel(k*lenDoor,y+3.325,2.457,4.88,.125,wood)
    a.box(k*lenDoor,y+3.2,1.35,3.26,.083,.32,0xffffdc)
    if(near){
      const lamp=a.at(k*lenDoor,1.35)
      lamp.panel(0,y+3.19,.17,3.12,.068,0xfff9d1,LIT)
    }
  }
  if(plates)a.sign(plates,0,y+3.307,2.457,9.82,.31,'С Т А Н Ц И Я    Л Е Н И Н С К И Й   П Р О С П Е К Т','','#463f32','bold 25px Arial')
  const base=b.level
  b.level=null
  b.quad(a.pt(l,.022,2.71),a.pt(r,.022,2.71),a.pt(r,.022,0),a.pt(l,.022,0),0xb9ae9d,SLABS,w/5,.54)
  b.level=base
  return true
}
