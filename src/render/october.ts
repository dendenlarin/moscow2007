import type {Feature} from '../world/tiles.ts'
import {Batch,BARE,CURTAIN,METAL,WINDOWS,tint} from './batch.ts'
import {Elevation,eachWall,shell} from './architecture.ts'

const porcelain=0xf1eeea,sea=0x8bb6bc,deep=0x578289,glass=0x80a1af
// Проспект 60-летия Октября, 8. Выгибы эркеров набраны плоскими
// стеклянными секциями. Нижние два этажа продолжаются в обе пристройки.
export function october(b:Batch,f:Feature,detail:boolean){
  if(f.house?.street!=='проспект 60-летия Октября'||f.house.no!=='8')return false
  const h=f.height
  shell(b,f,porcelain,sea,0x69767a,BARE)
  if(f.seed!==17483){
    eachWall(b,f.p,(a,w)=>{
      const n=Math.max(1,Math.round(w/1.49))
      a.panel(0,.27,.049,w,h-1.11,glass,CURTAIN,n,2)
      a.panel(0,h-1,.081,w,.84,sea)
      if(detail)a.box(0,h*.5-.19,.06,w+.025,.35,.137,porcelain)
    })
    return true
  }
  const main=new Elevation(b,-2791.6,6087.3,-.154686)
  const base=6.9,dy=(h-base-.47)/23
  const arc=[.02,.58,1.27,1.54,1.27,.58,.02]
  for(let k=0;k<4;k++){
    const a=main.at(0,0,k*Math.PI/2).at(0,k%2?14.84:15.05)
    a.panel(0,.3,.06,28.55,base-.5,glass,CURTAIN,17,2)
    a.box(0,base-.6,.27,29.4,.61,.59,sea,porcelain)
    for(const s of [-1,1]){
      a.box(s*13.32,-.32,-.33,3.54,h+1.23,1.1,tint(sea,.84),sea)
      a.panel(s*12.23,.57,.239,1.61,h-.66,sea,WINDOWS,1,25)
      a.panel(s*9.67,base,.06,3.85,h-base-.49,porcelain,WINDOWS,2,23)
      if(detail)a.panel(s*14.77,.27,.24,.25,h+.6,deep)
    }
    for(let i=0;i<6;i++){
      const dx=2.61,dz=arc[i+1]-arc[i],w=Math.hypot(dx,dz)
      const side=a.at((i-2.5)*dx,.094+(arc[i]+arc[i+1])*.5,-Math.atan2(dz,dx))
      const face=i===2||i===3?sea:porcelain
      if(!detail){
        side.panel(0,base,0,w,h-base-.32,face,WINDOWS,1,23,i,0)
        continue
      }
      side.panel(0,base,0,w,h-base,face,BARE,1,23)
      for(let j=0;j<23;j++){
        const y=base+j*dy
        if(j===15){
          side.box(0,y,-.66,w+.02,.34,1.8,porcelain)
          side.panel(0,y+.34,.06,w,dy-.51,glass,CURTAIN,2,1)
        }else side.panel(0,y+.71,.038,w-.15,1.82,glass,CURTAIN,2,1,i,j)
      }
      side.box(0,h-.19,-.87,w+.06,.29,2.1,porcelain,deep)
    }
    a.box(0,h-.17,-.41,12.41,1.79,1.39,porcelain)
    a.panel(0,h+.16,.32,9.45,1.13,deep,METAL,3,1)
  }
  main.box(0,h,0,14.4,2.61,14.3,sea,deep)
  main.beam(-2,h+2.6,-3,-2,h+6.6,-3,.086,deep)
  return true
}
