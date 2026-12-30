import type {Feature} from '../world/tiles.ts'
import {doorwayOffsets,type Elevation} from './architecture.ts'
import {BARE,LOGGIA,PARAPET,WINDOWS,tint} from './batch.ts'

const concrete=0xe6e5db,slate=0x656889,steel=0x8c9ca3

// У двух внутренних групп средняя лоджия отступает за соседние.
// Сохраняем ступеньку и в дальнем плане. Подробности — docs/places/218-dubrovskaya.md.
function stack(a:Elevation,x:number,w:number,depth:number,y:number,h:number,n:number,detail:boolean){
  const front=a.at(x,0),key=Math.round(x+50),r=w/2,top=y+h
  // Распределение открытых и застеклённых балконов по этажам оценочное.
  if(!detail)front.panel(0,y,depth,w,h,tint(steel,.65),LOGGIA,1,n,key,key*2,steel)
  else for(let i=0;i<n;i++){
    const bottom=y+i*h/n
    if((key+i*7)%11<3){
      front.panel(0,bottom,.04,w,h/n,0x4e5056,WINDOWS,1,1,key,i)
      front.panel(0,bottom,depth,w,1.08,steel,PARAPET,Math.round(w/.18),1)
      // Откосы внутри открытой лоджии видны при взгляде вдоль фасада.
      const ceiling=bottom+h/n-.1
      for(const s of [-1,1]){
        front.at(s*(r-.04),depth/2,-s*Math.PI/2).panel(0,bottom,0,depth,ceiling-bottom,0x78797b)
      }
      const slab=(l:number,v:number)=>a.b.quad(front.pt(l,v,0),front.pt(-l,v,0),
        front.pt(-l,v,depth),front.pt(l,v,depth),0x777777)
      slab(-r,ceiling)
      slab(r,bottom+.04)
    }else{
      front.panel(0,bottom,depth,w,h/n,i%3?steel:0xb1aba1,LOGGIA,1,1,key,key*2+i)
    }
  }
  for(const s of [-1,1]){
    front.at(s*w/2,depth/2,s*Math.PI/2).panel(0,y,0,depth,h,0x939597,BARE,1,n,0,0,concrete)
  }
  a.b.quad(front.pt(-r,y,0),front.pt(r,y,0),front.pt(r,y,depth),front.pt(-r,y,depth),0x76777a)
  a.b.quad(front.pt(r,top,0),front.pt(-r,top,0),front.pt(-r,top,depth),front.pt(r,top,depth),concrete)
  if(detail){
    for(let i=0;i<=n;i++)front.panel(0,y+i*h/n-.06,depth+.025,w,.12,0xcac9be)
    for(const s of [-1,1])front.panel(s*(r-.05),y,depth+.035,.1,h,0xd5d5cf)
  }
}

// Три лестничные клетки на стороне площади. Оси берём с того же
// контура, что и подъезды, чтобы при уточнении входов они не разошлись.
export function dubrovskayaFront(f:Feature,a:Elevation,w:number,base:number,h:number,detail:boolean){
  const house=f.house
  if(house?.street!=='1-я Дубровская улица'||house.no!=='1 к2'||house.levels!==17||
    Math.hypot(f.x-3056.4,f.z-2139.05)>1||w<79||w>82||a.x>f.x)return false
  const stairs=doorwayOffsets(a.b,f)(a,w).sort((l,r)=>l-r)
  if(stairs.length!==3)return false
  const n=house.levels,step=h/n,half=2.6
  const gaps=[-w/2,(stairs[0]+stairs[1])/2,(stairs[1]+stairs[2])/2,w/2]
  // Половины внутренних групп и полные крайние лоджии, в метрах.
  const widths=[4.3,4.2,5.1,4.3]
  for(const [i,x] of stairs.entries()){
    a.panel(x,base,0,half*2,step,slate,BARE)
    a.panel(x,base+step,0,half*2,h-step,tint(slate,.7),BARE,1,n-1,0,0,slate)
    for(const side of [-1,1]){
      const k=side<0?i:i+1
      const span=Math.abs(gaps[k]-x)-half-widths[k]
      const seed=i*9+side*3
      a.panel(x+side*(half+span/2),base,0,span,h,tint(concrete,.72),WINDOWS,2,n,seed,11,concrete)
      a.panel(gaps[k]-side*widths[k]/2,base,0,widths[k],step,0xb7b6ac,WINDOWS,1,1,seed+2,11)
      // Узкие парные окна на площадках между этажами.
      for(let j=1;j<n;j++){
        const y=base+(j+.35)*step
        if(detail)a.panel(x+side*1.12,y-.08,.035,1.88,1.08,0x414458)
        a.glass(x+side*1.12,y,.06,1.73,.91,1,1,0x383e4a)
      }
    }
  }
  const y=base+step,run=h-step
  for(const i of [0,3])stack(a,gaps[i]-Math.sign(gaps[i])*widths[i]/2,widths[i],1.35,y,run,n-1,detail)
  for(const i of [1,2]){
    const x=gaps[i],span=widths[i]*.6
    stack(a,x,2*(widths[i]-span),.62,y,run,n-1,detail)
    for(const side of [-1,1])stack(a,x+side*(widths[i]-span/2),span,1.65,y,run,n-1,detail)
  }
  if(detail)a.ledge(0,base+h+.31,.04,w,.21,.38,concrete)
  return true
}
