import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {Batch,FELT,GRAIN,MASONRY,OFFICE,WINDOWS} from './batch.ts'
import type {Address} from './plates.ts'
import {slopeRoof} from './residential.ts'

const white=0xf5ebd7,metal=0x5c5952,gold=0xd5b572,clay=0xc1674d

function entrance(a:Elevation,water:boolean,plates?:Address[]){
  const [x,,z]=a.pt(0,0,3.8)
  const y=ground(x,z)-a.b.level!+.51
  const w=water?7.3:4.7
  a.box(0,y-.95,1.14,w,.95,2.52,0x806f62,0xaca394)
  a.box(0,y,.09,3.53,2.92,.31,water?metal:white)
  a.glass(0,y+.11,.266,3.17,2.62,4,1,0x363333,OFFICE)
  a.ledge(0,y+2.94,1.23,w,.54,2.81,water?0x52463c:white)
  if(!plates)return
  for(let i=0;i<2;i++)a.box(0,y-.89,2.573+i*.346,w+.3+i*.3,.72-i*.17,.346,0x877363,0xc0b5a6)
  a.panel(0,y+2.21,.294,3.17,.094,white)
  for(const s of [-1,1]){
    a.box(s*.17,y+.97,.326,.047,.59,.109,gold)
    a.box(s*1.93,y+.9,.092,.715,.94,.21,gold)
    for(let i=0;i<6;i++)a.panel(s*1.93,y+1.21+.068*i,.208,.47,.029,metal)
    a.beam(s*(w*.5-.076),y+.85,.38,s*(w*.5-.076),y+.85,2.17,.06,metal)
    for(let j=0;j<4;j++)a.box(s*(w*.5-.076),y,.46+j*.566,.045,.85,.047,metal)
    if(water)a.box(s*3.23,y,1.982,.29,2.94,.29,metal)
  }
  if(water){
    a.sign(plates,0,y+3.01,2.672,7.14,.42,'ФЕДЕРАЛЬНОЕ АГЕНТСТВО ВОДНЫХ РЕСУРСОВ','','#f0d496')
    a.box(0,y+3.43,1.91,.068,2.62,.068,metal)
    const b=a.b
    for(let i=0;i<3;i++){
      const v=y+5.73-i*.345,c=[0xf6f5ee,0x2451a6,0xc04136][i]
      const pt=(j:number,t:number)=>a.pt(-j*.89,v+t-j*.047,1.94+(j===1?.37:0))
      for(let j=0;j<2;j++){
        const p=pt(j,0),q=pt(j+1,0),r=pt(j+1,.345),s=pt(j,.345)
        b.quad(q,p,s,r,c)
        b.quad(p,q,r,s,c)
      }
    }
  }else if(a.turn<0)a.sign(plates,0,y+3.01,2.672,4.59,.41,'ЦЕНТР ПЕРЕВОДОВ','','#583834')
}

// Здания начала 1950-х. На Кедрова — светлые панели и широкий козырёк,
// на Кржижановского — красный кирпич и белые обрамления двух верхних ярусов.
export function academicOffice(b:Batch,f:Feature,plates?:Address[]){
  const h=f.height,water=f.seed===4841,color=water?0xeddcbb:clay
  const step=(h-1.42)/5
  b.walls(f.p,-.13,.77,0x695447,GRAIN,5)
  b.walls(f.p,.64,h-.95,water?0xcebc9d:0x9d4937,water?GRAIN:MASONRY,water?6:1.26,
    water?4:(h-.95)/.64,color)
  b.walls(f.p,h-.31,.31,white)
  b.plane(f.p,h,0x756f66,FELT)
  if(!water)slopeRoof(b,f,h,0x836256)
  eachWall(b,f.p,(a,w)=>{
    if(w<6)return
    const front=Math.abs(a.turn-2.594)<.01,door=front||!water&&w>50
    const n=w>35?(water?15:19):5,pitch=w/n
    if(!plates)a.panel(0,.64,.04,w-.3,h-1.43,color,WINDOWS,n,5)
    else{
      if(water){
        for(let i=0;i<15;i++)a.panel(0,.64+i*step/3,.022,w,.028,0xbeb396)
        for(let i=1;i<n*2;i++)a.panel(pitch*(i-n)/2,.64,.021,.027,h-1.37,0xc1b9a8)
      }else{
        a.ledge(0,.5+3*step,.06,w+.16,.172,.31,white)
        a.panel(0,.32+3*step,.022,w,.048,white)
      }
      for(let i=0;i<n;i++)for(let j=0;j<5;j++){
        const x=(i-(n-1)/2)*pitch,y=.64+j*step+.47
        if(!j&&door&&Math.abs(x)<(water?4:2.7))continue
        const pane=water&&n===5&&i===2?2.58:1.33
        if(!water&&j>=3)a.panel(x,y-.11,.037,1.69,2.39,white)
        a.panel(x,y,.056,pane+.17,2.18,water?0x8c8274:white)
        a.glass(x,y+.084,.077,pane,1.989,pane>2?2:1,1,0x464546,OFFICE)
        if(front||n===5){
          a.panel(x,y+.09,.099,.063,1.96,white)
          a.panel(x,y+1.63,.105,pane,.073,white)
          a.panel(x,y-.066,.129,pane+.25,.091,0xb4a38c)
          if(!j||front&&i%3===0)a.b.quad(a.pt(x-pane*.55,y,.22),a.pt(x+pane*.55,y,.22),
            a.pt(x+pane*.55,y,.02),a.pt(x-pane*.55,y,.02),white)
        }
        if(!front&&j>0&&(5*i+13*j+f.seed)%19===0){
          a.box(x-.04,y-.54,.26,.88,.48,.52,0xc8bcab)
          a.disk(x-.14,y-.29,.541,.19,metal,.19,8)
        }
      }
      if(water&&front)for(let i=-37;i<=37;i++)a.panel(i*.68,h-.73,.039,.31,.26,0x786a57)
    }
    a.ledge(0,h-.43,.093,w+.26,.25,.49,white)
    if(door){
      entrance(a,water,plates)
      if(plates&&front)a.tag(plates,w/2-2.23,2.14,.141,(water?'Кедрова|8 к1':'Кржижановского|14 к1'),2.35,.42)
    }
  })
}
