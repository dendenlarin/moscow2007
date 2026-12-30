import {HOUSE,type Feature} from '../world/tiles.ts'
import type {Elevation} from './architecture.ts'
import {BARE,PLAIN,WINDOWS,tint} from './batch.ts'

// Дмитрия Ульянова, 16 к2. Одна панельная пластина, а не две башни.
// Уличная грань от Академической к Вавилова разрезана узлом после третьей секции.
const outline=[-3095.6,6943.9,-3103,6956,-3169.7,6915.6,-3282.3,6847.1,-3274.9,6835,-3162.2,6903.5]
export function ulyanovaP3(f:Feature){
  if(f.seed!==(36455484&65535)||f.kind!==HOUSE)return false
  const h=f.house
  return h?.street==='улица Дмитрия Ульянова'&&h.no==='16 к2'&&h.levels===16&&h.year===1975&&
    h.design==='П3-1/16;П3-2/16'&&Math.abs(f.height-48.2)<.05&&Math.hypot(f.x+3188.95,f.z-6895.5)<.1&&
    !f.volumes&&!f.holes&&!f.arcade&&f.p.length===outline.length&&outline.every((v,i)=>Math.abs(f.p[i]-v)<.05)
}

const panel16=0xe6e5e0
const pier=0x8e3238,screen=0xb34548,slab=0xc9c9c4
const floors=16
const shade=tint(screen,.73),underside=tint(slab,.6)

// Снимок С. Сазанкова, май 2010. Перед окнами открытые балконы с низким
// экраном. Вдали красный низ и окно за ним читаются одной плоскостью.
function balconies(a:Elevation,x:number,w:number,y:number,step:number,detail:boolean,id:number){
  const half=w*.5,depth=1.03
  if(!detail){
    a.panel(x,y,0,w,step,panel16,WINDOWS,1,1,id)
    a.panel(x,y+step,0,w,step*(floors-1),shade,WINDOWS,.67,floors-1,id+.165,1,screen)
    return
  }
  a.panel(x,y,0,w,step*floors,tint(panel16,.66),WINDOWS,1,floors,id,0,panel16)
  const left=a.at(x-half,depth/2,-Math.PI/2),right=a.at(x+half,depth/2,Math.PI/2)
  for(let k=1;k<floors;k++){
    const bottom=y+k*step
    a.panel(x,bottom,depth,w,1.04,shade,PLAIN,1,1,0,0,screen)
    left.panel(0,bottom,0,depth,1.04,screen)
    right.panel(0,bottom,0,depth,1.04,screen)
    a.b.quad(a.pt(x-half,bottom,0),a.pt(x+half,bottom,0),
      a.pt(x+half,bottom,depth),a.pt(x-half,bottom,depth),underside)
  }
}

// Развёртка светлой части между двумя красными простенками. Разрез
// контура пересекает один простенок, поэтому две половины делят одно окно.
export function ulyanovaP3Wall(a:Elevation,w:number,i:number,base:number,h:number,cap:number,detail:boolean){
  const top=base+h
  if(i!==0&&i!==10)a.panel(0,top,0,w,cap,panel16,BARE,Math.round(w/3.2))
  if(i===2||i===8){
    a.panel(0,base,0,w,h,tint(panel16,.8),BARE,4,floors,0,0,panel16)
    return true
  }
  if(i!==0&&i!==10)return false
  const count=i===0?3:5,span=w/count,step=h/floors
  for(let j=0;j<count;j++){
    const section=i===0?j:3+j,id=section*8,x=(j+.5-count/2)*span
    const center=span*.19,side=span*.16,red=span*.1,wing=(span-center)/2-side-red
    a.panel(x,base,0,center,h,slab,WINDOWS,2,floors,id,0,panel16)
    a.panel(x,top,0,span-2*red,cap,panel16,BARE,6)
    a.box(x,top+cap,-.2,center+.9,.96,.4,panel16,slab)
    for(const s of [-1,1]){
      const key=id+(s<0?2:5),edge=x+s*span*.5
      a.panel(x+s*(center+side)/2,base,0,side,h,slab,WINDOWS,1,floors,key,0,panel16)
      balconies(a,x+s*(center/2+side+wing/2),wing,base,step,detail,key+1)
      const end=(section===0&&s<0)||(section===7&&s>0)
      const bay=end?red:span*.055
      a.panel(edge-s*bay/2,base,0,bay,h,tint(pier,.78),WINDOWS,end?1:.5,floors,
        end?key:80+section+(s<0?.5:1),0,pier)
      if(!end)a.panel(edge-s*(red+bay)/2,base,0,red-bay,h,pier,BARE,1,floors)
      a.panel(edge-s*red/2,top,0,red,cap,pier)
    }
  }
  return true
}
