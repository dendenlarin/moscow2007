import type {Feature} from '../world/tiles.ts'
import {isMoskvaStore} from '../world/moskva-store.ts'
import {ground} from '../world/relief.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {CURTAIN,FELT,GRAIN,PANEL,tint,type Batch} from './batch.ts'
import type {Address} from './plates.ts'

const plaster=0xe6d9bb,edge=0xd4c5a5,blue=0x465b63,frame=0x646764,glass=0xc6d4d2
const canopy=4.18,lower=5.1,upper=21.74,ribbon=24.18
const lettering=[
  [0,0,.03,.3,.28,.7,.31,1,.58,.04,.62,.34,.81,.76,.8,1,1,0],
  [.4,1,.17,.91,.04,.72,.05,.51,.26,.18,.51,0,.79,.07,.94,.27,.87,.56,.63,.94,.4,1],
  [.88,.76,.75,.93,.52,1,.28,.95,.1,.79,.07,.6,.2,.39,.45,.18,.49,0,.72,.04,.86,.21],
  [.1,1,.5,0,.35,.47,.59,.78,.62,.95,.8,1,.99,.97],
  [.08,.95,.45,0,.8,.06,.96,.16,.91,.33,.72,.46,.32,.49,.59,.58,.71,.72,.61,.92,.4,1,.08,.95],
  [.02,0,.07,.33,.32,.72,.36,1,.99,0]
]

// Наборная надпись на сквозной раме. Рисунок по видам 2010–2012,
// включая изогнутые стойки и две отдельные малые надписи.
function nameOnRoof(a:Elevation,y:number,plates?:Address[]){
  const base=y+.86
  for(const [i,points] of lettering.entries()){
    const x=(i-2.5)*2.89-1.17
    const line=(l:number,b:number,r:number,t:number)=>{
      const x0=x+l*2.34,x1=x+r*2.34,y0=base+b*2.65,y1=base+t*2.65
      if(plates){
        a.beam(x0,y0,0,x1,y1,0,.205,0x614d48)
        return
      }
      const k=.127/Math.hypot(x1-x0,y1-y0),u=(y1-y0)*k,v=(x0-x1)*k
      a.b.quad(a.pt(x0+u,y0+v,0),a.pt(x1+u,y1+v,0),a.pt(x1-u,y1-v,0),a.pt(x0-u,y0-v,0),frame)
    }
    for(let j=2;j<points.length;j+=2)line(points[j-2],points[j-1],points[j],points[j+1])
    if(i===3)line(.48,.64,1,.04)
    if(i===5)line(.09,.31,.79,.31)
  }
  a.box(0,base-.29,-.16,34.4,.15,.25,frame)
  for(const s of [-1,1]){
    a.panel(s*13,base+.24,-.05,8.1,.37,frame)
    if(plates)a.sign(plates,s*13,base+.6,.025,7.97,1.04,'УНИВЕРМАГ','','#3f4040','bold 34px Arial')
  }
  for(let k=-6;k<=6;k++){
    const x=k*2.8,h=Math.abs(k)<=3?3.06:1.55
    a.panel(x,y,-.28,.092,plates?h:Math.min(h,1.18),frame)
    if(plates)a.beam(x,y,-1.49,x,y+h,-.3,.063,frame)
  }
  if(plates)a.beam(-8.38,y+3.06,-.27,8.38,y+3.06,-.27,.077,frame)
}

// Две снятые грани — вдоль Ленинского (девять полей верхней ленты)
// и боковая слева в кадре В. Федоренко. Хозяйственная сторона не достраивается.
function displayWall(a:Elevation,w:number,front:boolean,top:number,detail:boolean){
  const count=front?9:5,width=w-(front?13.5:12.6),pitch=width/count
  const side=(w-width)/2
  for(const s of [-1,1]){
    a.panel(s*(w-side)/2,canopy,0,side,ribbon-canopy,tint(plaster,.84),GRAIN,side/5,4,0,0,plaster)
  }
  a.panel(0,canopy,0,width,lower-canopy,edge)
  a.panel(0,lower,detail ? .21 : 0,width,upper-lower,glass,CURTAIN,count*8,4)
  a.panel(0,upper,0,width,ribbon-upper,glass,CURTAIN,count*6,1)
  a.panel(0,ribbon,0,w,top-ribbon,plaster,GRAIN,w/5,.8)
  for(let k=0;k<=count;k++){
    const x=(k-count/2)*pitch
    a.panel(x,upper,.07,k===0||k===count ? .61 : 1.04,ribbon-upper,blue)
    if(detail&&k>0&&k<count)a.panel(x,lower,.245,.068,upper-lower,frame)
  }
  // На боковой стене различимы только два окна от ближнего угла.
  const holes=front?6:2
  for(let k=0;k<holes;k++){
    const x=(w-7.5)*(.5-k/(front?5:3))
    a.panel(x,ribbon+1.05,.05,1.08,1.08,blue)
    if(detail)a.panel(x,ribbon+1.31,.064,.56,.56,0x283236)
  }
  if(!detail)return
  for(const s of [-1,1]){
    a.box(s*width/2,lower-.26,.14,.53,upper-lower+.52,.51,plaster)
    a.box(0,s<0?lower-.26:upper,.14,width,.26,.51,plaster)
  }
  const step=(upper-lower)/4
  for(let k=0;k<4;k++){
    const y=lower+k*step
    a.panel(0,y,.27,width-.5,.49,0xb6bdbb)
    a.panel(0,y+.49,.28,width-.5,.083,frame)
    a.panel(0,y+step-.65,.27,width-.5,.065,0x909897)
  }
}

// Общий вынос над стеклянной входной группой и боковыми витринами.
// Подошва следует локальным отметкам, нижний край выноса горизонтален.
function shopFloor(a:Elevation,w:number,front:boolean,near:boolean){
  const depth=2.36,shift=front?-depth*.5:0,len=front?w+depth:w
  a.ledge(shift,canopy-.63,depth/2,len,.63,depth,0x8c5142)
  if(!near){
    a.panel(0,-.16,0,w,canopy-.47,0x9caead,CURTAIN,Math.round(w/1.6),1)
    if(front)a.panel(0,-.15,.06,11.8,canopy-.48,0x5d7274,CURTAIN,8,1)
    return
  }
  for(const y of [canopy-.64,canopy-.07])a.panel(shift,y,depth+.02,len,.072,0xdedbc8)
  const sill=(x:number)=>{
    const [u,,v]=a.pt(x,0,.07)
    return ground(u,v)-a.b.level!
  }
  const store=(l:number,r:number)=>{
    const count=Math.max(1,Math.round((r-l)/3.2))
    for(let i=0;i<count;i++){
      const left=l+(r-l)*i/count,right=l+(r-l)*(i+1)/count
      const x=(left+right)/2,base=Math.max(sill(left),sill(right))+.23
      a.panel(x,-.18,0,right-left,base+.18,0x716864,GRAIN)
      a.panel(x,base,0,right-left,canopy-.63-base,0x9caead,CURTAIN,2,1,i)
      a.panel(left,base,.04,.12,canopy-.63-base,edge)
    }
  }
  if(!front){store(-w/2,w/2);return}
  const half=5.9
  store(-w/2,-half)
  store(half,w/2)
  a.panel(0,-.18,0,half*2,canopy-.45,0x403936)
  const base=sill(0)
  a.panel(0,base,.03,half*2,3.37-base,0x5d7274,CURTAIN,8,1)
  for(let k=-4;k<=4;k++){
    const x=half*k/4,y=sill(x)
    a.panel(x,y,.067,.095,3.37-y,frame)
  }
  a.panel(0,2.77,.075,half*2,.115,frame)
  a.panel(0,3.04,.105,6.1,.48,0x602f2f)
}

export function moskvaStore(b:Batch,f:Feature,plates?:Address[]){
  if(!isMoskvaStore(f)||f.house?.levels!==7||f.house.year!==1963)return false
  const h=f.height
  eachWall(b,f.p,(a,w,i)=>{
    const front=i===6
    if(front||i===4){
      displayWall(a,w,front,h,!!plates)
      shopFloor(a,w,front,!!plates)
    }else{
      // На двух невидимых в источниках сторонах остаётся штатный материал дома.
      a.panel(0,-.16,0,w,h+.16,tint(plaster,.65),PANEL,Math.round(w/3.12)/4,7/4,0,0,plaster)
    }
    if(plates)a.box(0,h-.33,.06,w+.13,.33,.41,edge)
    else a.panel(0,h-.33,.07,w,.33,edge)
    if(front){
      nameOnRoof(a.at(0,-.79),h,plates)
      if(plates){
        a.panel(-w/2+1.3,6,.08,.54,.56,0x233d61)
        a.sign(plates,-w/2+1.3,6.02,.105,2.62,.49,'54','','#fff8e9','bold 34px Arial')
      }
    }
  })
  b.plane(f.p,h,0x858782,FELT)
  return true
}
