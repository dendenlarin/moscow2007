import {outerGates,riverGates,type Tower} from '../../world/fortress.ts'
import {Model,TAU} from './geometry.ts'
import {parapet,squareTier,tent,tip} from './bastions.ts'
import {red,scarlet,chalk,base,shade,deep,ash,jade,gold,merlon} from './rampart.ts'

type Entrance=typeof riverGates
function portal(m:Model,v:Entrance,h:number,light=false){
  const w=v.width,d=v.depth,r=v.arch,y=5.56
  for(const s of [-1,1]){
    const x=s*(w/4+r/2)
    m.box(x,-2.61,0,w/2-r,h+2.61,d,light?chalk:red)
    m.box(x,-2.75,0,w/2-r+.13,3.54,d+.22,ash)
  }
  m.vault(y,r,h,d,light?chalk:red,deep)
  m.around(2,d/2,f=>{
    for(const s of [-1,1]){
      f.box(s*(r+.196),-.85,.02,.4,y+.85,.39,ash)
      f.box(s*(r+.196),y-.27,.02,.66,.29,.62,chalk)
      f.box(s*(w/2-.63),.76,.08,.91,h-1.09,.5,light?ash:scarlet)
    }
    f.arc(0,y,.051,r+.43,r,light?scarlet:chalk,14)
    f.box(0,y+r-.21,.19,.53,.73,.47,ash)
  })
  m.box(0,h-.46,0,w+.72,.53,d+.64,light?scarlet:base,ash)
}

function steeple(m:Model,y:number,w:number,h:number,stone=false){
  m.box(0,y,0,w,h*.4,w,stone?chalk:red)
  m.box(0,y+h*.37,0,w*1.22,h*.068,w*1.22,ash)
  m.taper(0,y+h*.436,0,w,h*.53,w,.04,.04,stone?chalk:jade)
  m.oval(0,y+h*.954,0,.122*w,.06*h,.122*w,gold,6)
}

function trinity(m:Model,v:Tower){
  portal(m,v,32)
  parapet(m,v,32)
  m.walls(v.width,v.depth,(f,w)=>{
    for(let i=-2;i<=2;i++){
      const x=i*(w-3.7)/4
      f.archPanel(x,23,.02,1.1,2.4,base)
      f.archPanel(x,23.13,.052,.74,2.01,deep)
      f.panel(x,17.92,.025,.3,.9,shade)
    }
    f.box(0,32.13,-.25,w+.3,1.75,.68,scarlet)
    for(let i=-4;i<=4;i++){
      const x=i*w/9
      f.arc(x,35.27,.09,w/18,w/18-.23,chalk,6)
      f.box(x-w/18,33.84,-.23,.32,1.58,.51,chalk)
      f.box(x,35.83,-.14,w/9,.4,.6,ash)
      if(i%2!==0)steeple(f.at(x,0,-.17),36.21,.95,4.52,true)
    }
    for(const i of [-1,1]){
      const x=i*w*.241
      f.face(red,[x-2.37,34.02,.08],[x+2.37,34.02,.08],[x,38.67,.08])
      f.beam([x-2.38,34,.16],[x,38.74,.19],.4,chalk)
      f.beam([x+2.38,34,.16],[x,38.74,.19],.4,chalk)
      f.archPanel(x,34.61,.12,1.48,2.33,base)
      f.archPanel(x,34.78,.14,.95,1.68,deep)
    }
    const corner=f.at(w/2-1.21,0,-1.16)
    corner.cyl(0,27.18,0,.6,2.81,chalk,8,1.2)
    corner.cyl(0,29.89,0,1.25,8.35,red,8)
    for(const y of [30,33.67,37.66])corner.cyl(0,y,0,1.39,.38,chalk,8)
    corner.cyl(0,38.2,0,1.36,6.12,chalk,8,.12)
    corner.oval(0,44.47,0,.18,.27,.18,gold)
  })
  m.taper(0,32,0,19.7,5.55,20,11.86,11.86,jade)
  squareTier(m,11.84,11.84,37.51,7.63,3,true)
  m.cyl(0,45.1,0,6.09,4.61,red,8)
  m.cyl(0,49.58,0,6.52,.62,ash,8)
  m.cyl(0,50.2,0,3.62,5.7,deep,8)
  m.around(8,5.55,f=>{
    f.archPanel(0,45.59,.14,2.81,3.64,ash)
    f.archPanel(0,45.94,.17,2.07,2.94,base)
    f.box(-2.31,50.03,-.31,.91,4.46,1.06,red)
    f.box(-2.29,50.03,.22,.38,4.39,.47,chalk)
    f.arc(0,53.01,.07,2.21,1.77,chalk,8)
    f.face(red,[-2.65,54.86,.02],[2.65,54.86,.02],[0,58.48,.02])
    for(const d of [-1,1])f.beam([d*2.75,54.05,.14],[0,58.46,.17],.38,chalk)
    steeple(f.at(-2.29,0,-.07),54.15,.84,4.6,true)
  })
  tent(m,55.25,75.16,6.1)
  tip(m,v.height,1.92)
}

// Никольская отличается стрельчатыми проёмами и белыми пинаклями.
function ogive(m:Model,x:number,y:number,w:number,h:number){
  const t=y+h-w*.83
  m.panel(x,y,.04,w,t-y,deep)
  m.face(deep,[x-w/2,t,.04],[x+w/2,t,.04],[x,y+h,.04])
  for(const i of [-1,1]){
    m.box(x+i*(w*.5+.087),y,.065,.185,t-y,.21,chalk)
    m.beam([x+i*(w*.5+.087),t,.08],[x,y+h+.13,.08],.23,chalk)
  }
}
function nikolskaya(m:Model,v:Tower){
  portal(m,v,27.57)
  m.walls(v.width,v.depth,(f,w)=>{
    for(let i=-2;i<=2;i++){
      const x=i*(w-3.38)/4
      ogive(f,x,21.41,1.05,4.26)
      if(i!==0)f.archPanel(x,15.77,.029,.42,1.15,deep)
    }
    f.box(0,26.35,.043,w+.1,.44,.49,ash)
    f.box(0,27.42,.01,w+.14,.51,.53,chalk)
    for(let i=-3;i<=3;i++)steeple(f.at(i*w/8,0,-.13),27.84,.93,3.76,true)
    const b=f.at(w/2-.68,0,-.73)
    b.box(0,19.77,0,1.47,7.49,1.51,ash)
    b.box(0,27.26,0,1.85,7.15,1.86,chalk)
    b.archPanel(0,28.28,.94,.87,5.37,deep)
    steeple(b,34.37,2.16,7.29,true)
  })
  m.taper(0,27.42,0,15.2,2.09,15.3,11.15,11.15,jade)
  m.cyl(0,29,0,6.13,15.67,red,8)
  for(const y of [29.26,35.72,37.16,43.53,44.66])m.cyl(0,y,0,6.36,.41,chalk,8)
  m.around(8,5.66,f=>{
    for(const s of [-1,1]){
      ogive(f,s*.94,29.97,1.09,5.19)
      ogive(f,s*.94,37.62,1.32,5.46)
      f.box(s*2.19,29.59,.109,.33,15.56,.44,chalk)
      f.beam([s*2.42,44.8,.12],[0,49.16,.14],.37,chalk)
    }
    f.face(red,[-2.35,44.86,.02],[2.35,44.86,.02],[0,49,.02])
    f.arc(0,46.19,.12,.87,0,chalk,10,0,TAU)
    f.arc(0,46.19,.14,.59,0,deep,10,0,TAU)
    steeple(f.at(-2.3,0,-.16),45,1.18,6.22,true)
  })
  tent(m,45,65.93,5.72)
  tip(m,v.height,1.9)
}

function pine(m:Model,v:Tower){
  const w=v.width,d=v.depth
  m.box(0,-2.88,0,w,22.64,d,red)
  m.box(0,-2.97,0,w+.26,4.01,d+.32,ash)
  parapet(m,v,19.78)
  m.walls(w,d,(f,w)=>{
    for(let i=-1;i<=1;i++)f.archPanel(i*w/4,13.2,.04,.59,1.22,deep)
  })
  squareTier(m,11.79,11.88,19.89,6.03,3)
  squareTier(m,9.33,9.47,25.96,5.05,3)
  squareTier(m,7.59,7.52,31.12,4.98,2)
  m.cyl(0,36.16,0,3.49,4.14,red,8)
  m.cyl(0,40.31,0,3.7,.32,ash,8)
  m.around(8,3.25,f=>f.archPanel(0,36.41,.03,1.4,3.64,deep))
  tent(m,40.68,49.9,3.64)
  tip(m,v.height,1.63)
}

function kutafya(m:Model,v:Tower){
  portal(m,v,9.22,true)
  m.walls(v.width,v.depth,(f,w,i)=>{
    const n=i%2?7:5,step=w/n
    f.box(0,8.65,0,w+.45,.4,.73,red)
    for(let j=0;j<n;j++){
      const x=(j-(n-1)/2)*step
      f.box(x-step*.5,9.17,-.35,.64,2.11,.76,red)
      f.box(x-step*.5,10.48,-.35,.94,.39,.91,chalk)
      f.arc(x,10.86,.021,step*.5,step*.5-.4,red,8)
      f.arc(x,10.86,.042,step*.5-.31,step*.5-.45,chalk,8)
      for(const s of [-1,1])f.beam([x+s*step*.5,11.45,-.04],[x,12.95,-.04],.41,red,.7)
      f.oval(x,13.17,-.13,.25,.33,.25,ash)
      if(i%2){
        f.archPanel(x,4.45,.03,1.19,2.4,ash)
        f.archPanel(x,4.69,.06,.65,1.62,deep)
      }
    }
  })
}
export function sideGate(){
  const m=new Model()
  portal(m,riverGates,riverGates.height)
  m.walls(riverGates.width,riverGates.depth,(f,w)=>{
    for(let i=-3;i<=3;i++)merlon(f,w*i/7,13.46,.28,1.11,1.42,.61)
  })
  m.taper(0,13.5,0,10.64,2.16,12.2,3.56,5.17,0x684636)
  return m.finish('Боровицкие ворота')
}

export function gateway(v:Tower){
  const m=new Model()
  if(v.id==='trinity')trinity(m,v)
  if(v.id==='nikolskaya')nikolskaya(m,v)
  if(v.id==='pine')pine(m,v)
  if(v.id==='kutafya')kutafya(m,v)
  if(v.id in outerGates){
    const [width,depth,height,arch]=outerGates[v.id],trinity=v.id==='trinity'
    const fore=m.at(0,0,(depth+v.depth)*.5-.08)
    portal(fore,{...v,width,depth,arch},height)
    fore.walls(width,depth,(f,w,i)=>{
      if(i===2)return
      const n=trinity?8:6
      for(let j=0;j<n;j++){
        const x=(j-(n-1)/2)*w/n
        if(trinity)merlon(f,x,height,.34,1.18,1.62,.76)
        else steeple(f.at(x,0,-.26),height,.91,3.72,true)
      }
    })
    const f=fore.at(0,0,depth/2)
    // На снимках 2009 года место надвратной иконы ещё оштукатурено.
    f.box(0,9.7,.12,3,3.13,.48,ash)
    f.panel(0,9.89,.38,2.63,2.74,chalk)
    f.box(0,12.82,.15,3.25,.25,.81,chalk)
    if(trinity){
      f.arc(0,16.91,.09,2.16,0,ash,20,0,TAU)
      f.arc(0,16.91,.12,1.85,0,red,20,0,TAU)
    }
  }
  return m.finish(v.name)
}
