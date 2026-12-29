import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation,shell} from './architecture.ts'
import {BARE_BRICK,BRICK_WINDOWS,SASH,type Batch} from './batch.ts'
import type {Address} from './plates.ts'

const brick=0xc18460,plinth=0x8c4c43,cream=0xe6ded0,rim=0x89523a
export const kedrovaArch=(f:Feature)=>f.seed===20874&&f.house?.street==='улица Кедрова'&&f.house.no==='14 к2'

// Кедрова, 14. Два коротких крыла с проездами связывают второй
// корпус с первым и кинотеатром. Ступени у стены узкие, вплотную к проезду.
export function kedrovaBlock(b:Batch,f:Feature,plates?:Address[]){
  const link=kedrovaArch(f),h=f.height,step=(h-1.42)/5
  shell(b,f,brick,cream,0x6d6963,BARE_BRICK,5)
  b.walls(f.p,-.32,1.14,plinth)
  eachWall(b,f.p,(a,w)=>{
    if(w<6.9)return
    const front=link&&w>58
    const width=front?w-5.8:w
    const n=Math.max(2,Math.round(width/3.31)),pitch=width/n
    if(!plates){
      a.panel(0,.82,.035,width,5*step,brick,BRICK_WINDOWS,n,5)
      return
    }
    a.ledge(0,h-.51,.14,w,.21,.53,cream)
    a.panel(0,h-.75,.041,w,.22,0x744e39)
    a.ledge(0,.81,.065,w,.094,.28,0xb57767)
    if(w>12){
      const x=-w/2+(front?2.45:.31)
      a.box(x,-.25,.148,.113,h-.29,.127,0x888684)
      for(let j=0;j<5;j++)a.box(x,j*step+1,.148,.158,.068,.168,0x71655b)
    }
    const studio=!link&&Math.cos(a.turn-2.606)>.995
    for(let i=0;i<n;i++){
      const x=(i+.5-n*.5)*pitch
      a.panel(x,h-.76,.069,.31,.25,cream)
      const door=front&&(i===1||i===n-2)
      for(let j=0;j<5;j++){
        if(!j&&(door||studio&&Math.abs(x)<8))continue
        const y=1.28+j*step,frame=i%5===1?0x9c8973:cream
        a.panel(x,y-.07,.035,1.68,2.38,0x5d392d)
        a.glass(x,y,.056,1.51,2.24,1,1,0x45484b,SASH)
        a.panel(x,y+1.53,.077,1.54,.079,frame)
        if(i%3!==1)for(const s of [-1,1])a.panel(x+.745*s,y,.077,.071,2.24,frame)
        a.panel(x,y,.078,.059,1.55,frame)
        if(!j)a.box(x,y-.12,.08,1.77,.093,.3,rim)
      }
      if(door){
        const [u,,v]=a.pt(x,0,.4),y=ground(u,v)-b.level!
        a.box(x,y-.12,.28,2.23,.28,.66,0x89746a)
        a.panel(x,y+.13,.056,1.65,2.63,0x57443b)
        a.panel(x,y+.19,.078,1.43,2.43,0x4b5757)
        a.panel(x+.24,y+.19,.091,.032,2.43,0x332925)
        a.box(x+.15,y+1.18,.114,.048,.29,.135,cream)
        a.ledge(x,y+2.7,.397,2.26,.142,.87,0x6a483d)
        for(const s of [-1,1])a.beam(x+s*.9,y+2.22,.13,x+s*.9,y+2.7,.72,.043,0x3f4240)
      }
    }
  })
}

// Три круглые ниши на кирпичном поясе и арочные окна верхнего этажа.
export function bridgeWindows(a:Elevation,half:number,rise:number,top:number,detail:boolean){
  const w=2*half+.37,pitch=w/3,r=pitch*.306
  const sill=top-3.68
  for(const y of [rise+1.11,sill-.56])a.ledge(0,y,.034,w,.19,.3,rim)
  for(const i of [-1,0,1]){
    const x=i*pitch
    a.disk(x,rise+2.21,.047,r*.82,0x684436,r*.82,10)
    if(detail)a.disk(x,rise+2.16,.06,r*.72,0x806454,r*.72,10)
    a.disk(x,sill+1.45,.043,r*1.22,0x4c5354,r*1.15,10)
    a.panel(x,sill,.059,r*2.44,1.46,0x515860)
    if(detail){
      a.arc(x,sill+1.45,.081,r*1.21,.069,cream,r*1.15,0,Math.PI,7)
      a.glass(x,sill,.079,r*2.44,1.44,1,1,0x5b5757,SASH)
      a.panel(x,sill+1.42,.101,r*2.44,.061,cream)
      a.panel(x,sill,.104,.057,1.45+r*1.12,cream)
      a.ledge(x,sill-.13,.049,r*2.61,.12,.27,rim)
    }
  }
  if(detail)for(let i=-5;i<=5;i++)a.panel(i*w/11,top-.79,.076,.25,.26,cream)
}
