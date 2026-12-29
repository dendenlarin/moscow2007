/** Три каменных жилых дома на восточной стороне Тверской.
 * Дома № 4 и № 6 разделены переулком и дворовым проездом. */
import {ground} from '../world/relief.ts'
import {georgiev,savvin} from '../world/portico.ts'
import type {Feature} from '../world/tiles.ts'
import {balcony,vault} from './arcade.ts'
import {Elevation,eachWall,shell} from './architecture.ts'
import {Batch,STALIN,GRAIN} from './batch.ts'
import type {Address} from './plates.ts'

const white=0xffeed9,limestone=0xe6d6c1,honey=0xd6ac7d,ochre=0xc48565
const granite=0x886354,basalt=0x60453e,iron=0x494142,ash=0xb3a38b
const sides=[-1,1]
type Block=4|6|8

// Цоколь и витрины следуют уклону улицы. Верх витрин и вывеска
// на одной отметке для группы, а входы остаются на высоте тротуара.
function stores(a:Elevation,w:number,h:number,no:Block,plates:Address[],far:boolean){
  const dark=no===4?granite:no===6?basalt:ash
  const n=Math.max(1,Math.round(w/4.16)),bay=w/n
  const surface=(x:number)=>{
    const [u,,v]=a.pt(x,0,0)
    return ground(u,v)-(a.b.level??0)
  }
  const groups=Math.ceil(n/4)
  for(let i=0;i<groups;i++){
    const first=Math.round(i*n/groups),last=Math.round((i+1)*n/groups)
    const center=bay*(first+last)/2-w/2,width=bay*(last-first)
    const top=Math.max(h,surface(center)+4.52)
    const bottom=Math.min(surface(center-width/2),surface(center+width/2),surface(center))-.57
    a.masonry(center,bottom,.11,width,top-bottom,dark)
    a.ledge(center,top-.12,.17,width,.24,.63,dark)
    if(far){
      a.glass(center,surface(center)+.54,.15,width-.49,top-surface(center)-1.51,last-first)
      continue
    }
    const sign=(text:string,bg:string,ink='#ffe6bc',scale=.82)=>{
      a.sign(plates,center,top-.98,.32,width*scale,.77,text,bg,ink,'bold 34px Arial')
    }
    const key=(Math.abs(Math.round(a.x))+i)%6
    let slot=[7,3,0,9,13,4][key]
    if(no===4&&w<16&&a.x> -430&&a.x< -410){sign('П Р О Д У К Т Ы','#72382f');slot=14}
    else if(no===4&&w<16&&a.x> -405&&a.x< -401){sign('Евросеть   •   24 часа','#ffc522','#693113');slot=13}
    else if(width>9) {
      if(key===0)sign('О Б У В Ь','#42251c','#ffe9b7',.56)
      if(key===1)sign('Т К А Н И','#562829','#ffcb9c',.66)
      if(key===3)sign('К О Ф Е Й Н Я','#3b2420')
      if(key===4)sign('Ф О Т О   •   К О П И Я','#183748')
    }
    for(let j=first;j<last;j++){
      const x=bay*(j+.5)-w/2,y=surface(x)
      const door=last-first>=3&&j===first
      const u=bay-(door?1.06:.71),v=door?y+.23:Math.max(y+.54,top-5.67)
      const height=top-v-1.11
      a.panel(x,v-.15,.156,u+.26,height+.28,no===4?0xb49074:limestone)
      const view=slot<12&&slot!==7?Math.floor(slot/4)*4+((slot+j)%4):slot
      a.display(x,v,.18,u,height,view)
      for(const s of sides)a.box(x+s*u*.22,v,.22,.068,height,.077,iron)
      a.panel(x,v+height*.81,.263,u,.064,iron)
      a.ledge(x,v-.17,.18,u+.29,.13,.39,dark)
      if(door){
        a.panel(x,v,.267,u,.14,iron)
        a.box(x,y+.08,.34,u+.34,.15,.57,ash)
        a.box(x,v,.264,.07,height,.08,iron)
        a.box(x,v+1.01,.31,.52,.057,.086,white)
      }
    }
  }
}

function ornament(a:Elevation,x:number,y:number,d:number,r:number){
  // Веер из колосьев в верхнем фризе.
  for(let j=-3;j<=3;j++){
    const t=j*.36
    a.beam(x,y-.35*r,d,x+Math.sin(t)*r,y+(Math.cos(t)-.36)*r,d,.095,white)
  }
  for(const s of sides)a.disk(x+s*r*.69,y-r*.38,d+.038,.32*r,honey,.15*r,6)
}

function facade(a:Elevation,w:number,h:number,no:Block,plates:Address[],far:boolean){
  const n=Math.max(1,Math.round(w/(no===8?3.77:3.88))),step=w/n
  const start=no===4?6.26:no===6?4.7:4.83,top=h-(no===8?.77:2.65)
  const floors=no===4?5:6,dy=(top-start)/floors
  const cladding=no===4?0xefe3d5:no===6?0xe7d5bc:0xd9cdb5
  a.masonry(0,-.7,.063,w,h+.63,cladding)
  a.ledge(0,h-.51,.14,w+.31,.34,.86,limestone)
  a.ledge(0,h-.24,.11,w+.61,.36,1.26,white)
  if(no===8){
    a.ledge(0,start+4*dy-.19,.18,w+.41,.31,.97,white)
  }else{
    a.ledge(0,top,.16,w+.05,.17,.42,honey)
    a.panel(0,top+.25,.13,w,h-top-.83,limestone,GRAIN,w/4,1)
  }
  // Крайние гранитные простенки принадлежат порталу.
  const west=no===4&&w<16&&a.x> -430&&a.x< -410||no===6&&w>24&&a.z> -1170&&a.z< -1155
  const east=no===4&&w<16&&a.x> -405&&a.x< -401||no===6&&w>55&&a.z> -1115
  const trim=no===4?3.29:2
  const openings=west||east?w-trim:w
  stores(a.at((Number(east)-Number(west))*trim/2,0),openings,start,no,plates,far)
  if(far){a.glass(0,start+.39,.119,w-.51,top-start-.44,n,floors);return}
  for(let j=0;j<n;j++){
    const x=step*(j+.5)-w/2,edge=Math.min(j,n-j-1)
    if(west&&j===n-1||east&&!j)continue
    const pier=no===8&&(edge===1||n>12&&edge%5===1)
    const feature=no!==8&&n>6&&(edge===2||edge>3&&edge%5===0)
    const pair=no!==8&&!feature&&j%2===0
    if(pier){
      a.box(x,h,-.33,step*1.83,.77,.71,limestone)
      a.pediment(x,h+.62,.05,step*1.9,.86,limestone,cladding)
    }else if(no!==8){
      if(j%2===0)ornament(a,x,top+1.12,.21,.97)
      else {
        a.panel(x,top+.5,.16,.51,.86,honey)
        a.panel(x,top+.6,.18,.33,.68,iron)
      }
      for(const s of sides)a.box(x+step*.25*s,h-.86,.26,.23,.38,.55,white)
    }
    if(no===8||feature){
      const high=no===8?start+4*dy:start+3*dy
      for(const s of sides){
        const u=x+(step-.45)*.5*s
        a.box(u,start,.19,.32,high-start,.37,no===8?limestone:honey)
        a.ledge(u,high-.37,.24,.48,.21,.64,white)
        if(feature)a.panel(u,start+.07,.396,.13,high-start-.57,ochre)
      }
      if(feature){
        a.masonry(x,start,.12,step-.75,3*dy,honey)
        a.ledge(x,high-.21,.17,step+.1,.31,.79,white)
      }
    }
    for(let k=0;k<floors;k++){
      const base=start+k*dy
      const above=no===4?4:no===6?3:2
      const show=(k===above&&edge%2===1)||(feature&&k===1)||(pier&&k>=3)||edge===0&&k>2
      const y=base+(show?.34:.82),height=Math.min(dy-.91,1.93)+(show?.48:0)
      if(k<2) {
        const [px,,pz]=a.pt(x,0,0)
        if(y<ground(px,pz)-(a.b.level??0)+4.6)continue
      }
      const frame=feature?honey:limestone
      if(pair){
        for(const s of sides)a.window(x+s*.68,y,.163,.97,height,frame)
      }else a.window(x,y,.158,pier?1.83:1.55,height,frame)
      if(show)balcony(a,x,y-.22,.19,2.52)
      if(k===floors-1&&feature)a.ledge(x,y+height+.18,.196,2.27,.2,.61,white)
      if((j+7*k)%19===7){
        a.box(x+1.25,y+.12,.38,.69,.49,.5,0xbfb8ab)
        a.disk(x+1.28,y+.36,.642,.19,0x787674,.19,7)
      }
    }
  }
}

function arch(b:Batch,no:4|6,plates:Address[],far:boolean){
  const q=no===4?georgiev:savvin
  const {front,back,top:h,inner:r,spring}=q
  const a=new Elevation(b,q.x,q.z,q.turn),width=2*r+(no===4?6.63:4.09)
  const y=spring+r+.95
  vault(a,0,r,spring,y,far?10:24,q)
  const deep=front-back
  a.box(0,y,(back+front)*.5,width,h-y,deep,limestone,0x69716b)
  for(const s of sides){
    const w=width/2-r
    // Лицевая и тыльная полосы упираются в облицовку. Внутреннюю
    // плоскость задаёт только косой свод по линии переулка.
    const inset=Math.abs(q.skew*back)+.06
    const l=s*(r+(w+inset)*.5)
    a.box(l,spring,(back+front)*.5,w-inset,y-spring,deep,honey)
    a.box(l,-.47,(back+front)*.5,w-inset,spring+.47,deep+.08,granite)
    a.ledge(l,spring-.11,front+.16,w+.5,.23,.69,basalt)
  }
  for(const side of sides){
    const d=side>0?front:back
    const u=a.at(d*q.skew,d,side>0?0:Math.PI)
    for(const s of sides){
      const ext=width/2-r
      u.masonry(s*(r+ext*.5),-.42,.08,ext,spring+.44,granite)
      u.masonry(s*(r+ext*.5),spring,.08,ext,y-spring,honey)
    }
    u.masonry(0,y,.048,width,h-y,limestone)
    u.ledge(0,h-.6,.13,width+.36,.66,1.08,white)
    u.ledge(0,y+3.26,.14,width+.22,.31,.74,white)
    u.ledge(0,h-2.61,.14,width+.06,.22,.52,honey)
    if(far){u.glass(0,y+.34,.09,width-.7,h-y-1,5,4);continue}
    const cols=no===4?5:3,row=(h-y-2.61)/(no===4?3:5)
    u.masonry(0,y,.089,width,3.23,honey)
    for(let i=0;i<cols;i++){
      const x=width*((i+.5)/cols-.5)
      for(let j=0;j<(no===4?3:5);j++){
        const ry=y+row*j+.61
        u.window(x,ry,.142,1.67,2.1,j===0?white:limestone)
        if((j+1)%2===1&&i%2===0)balcony(u,x,ry-.26,.22,2.53)
        if(!j&&i!==0&&no===4) {
          const l=x-width/cols/2
          u.panel(l,y+.34,.158,.85,2.66,ochre)
          ornament(u,l,y+1.52,.184,.44)
        }
      }
      ornament(u,x,h-1.42,.16,.99)
    }
    // Архивольт над Георгиевским переулком из тёмного камня.
    u.arc(0,spring,.224,r,.79,granite,r,0,Math.PI,28)
    u.arc(0,spring,.251,r+.54,.11,basalt,r+.54,0,Math.PI,28)
    u.box(0,spring+r-.03,.216,.88,1.07,.34,basalt)
    for(const s of sides){
      u.box(s*(r+.37),-.35,.15,.74,spring+.41,.26,granite)
      u.box(s*(r+.37),-.35,.31,.58,.96,.26,basalt)
      if(no===4){
        u.window(s*7.24,7.04,.183,1.47,2.11,honey)
        u.window(s*7.24,10.81,.183,1.47,2.11,honey)
        balcony(u,s*7.24,10.49,.18,2.38)
        u.disk(s*4.86,11.76,.144,.6,honey)
        u.arc(s*4.86,11.76,.19,.38,.07,white,.38,0,Math.PI*2)
      }
    }
  }
  if(far)return
  a.tag(plates,r+1.77,3.88,front+.39,'Тверская улица|'+no,2.18,.39)
  if(no===4)a.tag(plates,-r-1.72,4.59,front+.33,'Георгиевский переулок',2.52,.46)
}

export function blocks(b:Batch,f:Feature,plates:Address[],far:boolean){
  const no=parseInt(f.house!.no) as Block
  const yaw=no===4?georgiev.turn:no===6?savvin.turn:-.966
  shell(b,f,0xfffcf6,limestone,0x727d7b,STALIN,(no===6?8:7)*.25)
  eachWall(b,f.p,(a,w)=>{
    const face=Math.cos(a.turn-yaw)>.954
    const square=no===8&&Math.cos(a.turn-.49)>.977||no===6&&a.z< -1250&&Math.cos(a.turn+2.59)>.991
    if(!(face||square)||w<6.47)return
    facade(a,w,f.height,no,plates,far)
    if(far||!face)return
    if(no===6&&a.z< -1249||no===8&&w>60){
      const size=no===6?16:9.8,u=no===6?0:w*.5-5.8
      for(const s of sides){
        const x=u+size*.39*s
        a.box(x,f.height,-.66,.14,3.8,.15,iron)
        a.beam(x,f.height,-3.95,x,f.height+3.28,-.66,.134,iron)
      }
      if(no===6)a.sign(plates,u,f.height+1.02,-.55,size,1.96,'ГЛАВМОССТРОЙ','#603137','#ff9c88')
      else {
        a.sign(plates,u,f.height+1.24,-.55,size,2.73,'SHARP','#f6f5ee','#c94432')
        a.tag(plates,w*.5-2.55,3.93,.36,'Тверская улица|8',2.3,.41)
      }
    }
  })
  if(no===4&&f.z<georgiev.z||no===6&&f.z<savvin.z)arch(b,no,plates,far)
}
