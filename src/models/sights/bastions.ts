import {type Tower} from '../../world/fortress.ts'
import {Model,TAU} from './geometry.ts'
import {red,scarlet,chalk,base,shade,deep,ash,jade,fir,gold,merlon} from './rampart.ts'

export function tip(m:Model,y:number,star=0){
  if(star){
    m.cyl(0,y-4.9,0,.19,4.9-star,gold,8)
    m.oval(0,y-star*2-.21,0,.31,.31,.31,gold)
    m.star(0,y-star,0,star,gold,.23*star)
    m.star(0,y-star,0,star*.937,0xd0182a,.29*star)
    return
  }
  m.cyl(0,y-2.44,0,.062,2.42,gold,6)
  m.oval(0,y-1.6,0,.21,.23,.21,gold)
  const flag=m.at(0,y-.92,0,.3)
  flag.face(gold,[0,0,0],[1.37,.35,0],[0,.66,0])
  flag.face(gold,[0,.66,0],[1.37,.35,0],[0,0,0])
}

export function tent(m:Model,bottom:number,top:number,r:number,n=8){
  m.cyl(0,bottom-.2,0,r+.12,.27,fir,n)
  m.cyl(0,bottom,0,r,top-bottom,jade,n,.17)
  m.around(n,0,f=>f.beam([0,bottom,r],[0,top,.17],.104,0x7d9778),Math.PI/n)
}

export function squareTier(m:Model,w:number,d:number,y:number,h:number,n:number,bright=false){
  m.box(0,y,0,w,h,d,red)
  m.box(0,y+h-.42,0,w+.61,.48,d+.61,bright?chalk:scarlet,ash)
  m.box(0,y+.024,0,w+.35,.24,d+.35,bright?ash:base)
  m.walls(w,d,(f,l)=>{
    const step=(l-.71)/n
    for(let i=0;i<n;i++){
      const x=step*(i-(n-1)/2)
      const width=Math.min(step*.68,h*.55)
      f.archPanel(x,y+.52,.019,width,h-1.1,bright?chalk:base)
      f.archPanel(x,y+.67,.047,width*.68,h-1.48,shade)
    }
    for(const j of [-1,1])f.box(j*(l/2-.23),y+.21,.06,.47,h-.47,.31,bright?chalk:scarlet)
  })
}

export function parapet(m:Model,v:Tower,h:number,teeth=false){
  const {width:w,depth:d}=v
  m.box(0,h-2.53,0,w+.24,.29,d+.24,base)
  m.box(0,h-1.95,0,w+.42,1.88,d+.42,scarlet)
  m.box(0,h-.3,0,w+.73,.43,d+.73,base,0xbb6d4f)
  m.walls(w+.46,d+.46,(f,l)=>{
    const n=Math.max(4,Math.round(l/1.53)),a=l/n
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*a
      f.archPanel(x,h-2.12,.025,a*.65,1.47,base,5)
      f.archPanel(x,h-1.86,.037,.31,.97,deep,4)
      f.taper(x+a*.5,h-2.65,-.13,.34,.81,.07,.45,.58,red)
      if(teeth)merlon(f,x,h+.09,.25,a*.66,1.45,.66)
    }
  })
}

function casemate(v:Tower,m:Model,h:number){
  const {width:w,depth:d}=v
  m.box(0,-2.36,0,w+.49,3.55,d+.49,ash)
  m.taper(0,1.16,0,w+.35,h*.48,d+.35,w,d,base)
  m.box(0,h*.48+1.15,0,w,h*.52-1.22,d,red)
  m.walls(w,d,(f,l,i)=>{
    const n=Math.round(l/3.6)
    for(let k=0;k<n;k++){
      const x=(k+.5-n/2)*(l-1.34)/n
      f.archPanel(x,h-5,.018,.49,1.18,deep,4)
      if(i===0&&v.id!=='secret')f.panel(x,4.81,.16,.29,.88,deep)
    }
  })
  parapet(m,v,h)
}

function ordinary(m:Model,v:Tower){
  const H=v.height,w=v.width,id=v.id
  if(id==='peter'){
    casemate(v,m,12.41)
    squareTier(m,9.54,8.52,12.5,4.35,3)
    squareTier(m,6.85,6.41,16.91,3.53,2)
    tent(m,20.54,H-2,3.82)
  }else{
    const h=id==='secret'?16.58:id==='command'?22.4:id==='alarm'?18.86:id==='middle'?20.57:H*.474
    const l=id==='secret'?4.64:3.37
    casemate(v,m,h)
    if(id==='secret'||id==='constantine'){
      const f=m.at(0,0,v.depth*.5)
      f.archPanel(0,-.04,.23,5.51,7.86,0x873a2b)
      f.archPanel(0,-.05,.26,4.88,7.4,0x9c4634)
      f.arc(0,5.14,.28,2.87,2.61,ash,14)
    }
    const a=H-(id==='secret'?12.61:10.35)
    m.taper(0,h,0,w+.13,a-h,v.depth+.13,l,l,jade)
    m.around(4,0,(f,i)=>{
      const x=(i%2?v.depth:w)/2,z=(i%2?w:v.depth)/2
      f.beam([x,h,z],[l/2,a,l/2],.109,0x739174)
      if(id==='alarm'||id==='command'||id==='secret'){
        const s=(z+l*.5)*.53
        f.box(0,(h+a)*.5-.65,s,1.1,1.28,.6,red)
        f.archPanel(0,(h+a)*.5-.61,s+.31,.63,1.05,shade)
        f.taper(0,(h+a)*.5+.61,s,1.61,.87,1.15,0,.51,ash,jade,chalk)
      }
    })
    squareTier(m,l,l,a,H-a-6.49,id==='secret'?2:1,id==='alarm'||id==='annunciation')
    tent(m,H-6.4,H-2.06,l*(id==='second'?.62:.736),id==='second'||id==='annunciation'?8:4)
  }
  tip(m,H)
}

function round(m:Model,v:Tower){
  const r=v.width*.5,H=v.height,water=v.id==='water',arsenal=v.id==='arsenal'
  const h=water?29.14:arsenal?34.6:26.15
  const n=arsenal?16:24
  m.cyl(0,-2.5,0,r+.24,3.86,ash,n)
  m.cyl(0,1.29,0,r+.09,h-1.32,red,n,r)
  if(water){
    for(let i=0;i<13;i++)m.cyl(0,1.55+i*.92,0,r+.22,.47,scarlet,n)
    m.cyl(0,13.43,0,r+.22,.27,chalk,n)
  }
  m.cyl(0,h-3.8,0,r+.15,1.37,base,n,r+.54)
  m.cyl(0,h-2.43,0,r+.54,2.4,red,n)
  m.cyl(0,h-.38,0,r+.72,.48,water?ash:scarlet,n)
  m.around(n,r*Math.cos(Math.PI/n), (f,i)=>{
    if(i%2===0)f.archPanel(0,h-7.45,.08,.51,1.46,deep,5)
    if(water){
      f.arc(0,15.48,.093,.86,.51,base,7)
      f.box(-.65,13.75,.024,.33,1.74,.23,base)
    }else if(i%2===1)f.panel(0,6.28,.12,.32,1.02,deep)
    const w=2*Math.PI*(r+.3)/n
    f.archPanel(0,h-2.36,.56,w*.67,1.59,base,5)
    f.archPanel(0,h-2.18,.576,.38,.99,shade,5)
    f.taper(w*.51,h-3.82,.12,.24,1.45,.35,.42,1.03,scarlet)
    merlon(f,0,h,.71,w*.61,1.49,.62,red)
  })
  if(water){
    m.cyl(0,h+.1,0,6.21,6.35,jade,8,4.13)
    m.cyl(0,35.86,0,4.03,7.37,red,8)
    m.cyl(0,35.58,0,4.29,.49,chalk,8)
    m.cyl(0,42.68,0,4.46,.65,chalk,8)
    m.around(8,3.75,f=>{
      f.archPanel(0,36.64,.04,2.04,5.6,ash)
      f.archPanel(0,36.94,.075,1.54,4.99,deep)
      f.archPanel(0,37.18,.09,1.04,4.43,shade)
      f.beam([-1.46,42.97,.13],[0,45.2,.1],.3,chalk)
      f.beam([1.46,42.97,.13],[0,45.2,.1],.3,chalk)
      f.cyl(-1.48,42.83,.07,.19,2.37,ash,6)
      f.cyl(-1.48,45.2,.07,.3,1.43,chalk,6,.02)
    })
    tent(m,43.32,56.78,4.27)
    tip(m,H,1.57)
  }else{
    const r0=arsenal?3.15:2.56
    m.cyl(0,h,0,r+.18,H-11-h,jade,8,r0)
    m.cyl(0,H-11,0,r0,4.05,red,8)
    m.cyl(0,H-11.21,0,r0+.29,.48,ash,8)
    m.around(8,r0*Math.cos(Math.PI/8),f=>{
      f.archPanel(0,H-10.43,.04,1.28,3.17,base)
      f.archPanel(0,H-10.21,.06,.87,2.75,shade)
    })
    tent(m,H-6.9,H-2.1,r0+.31)
    tip(m,H)
  }
}

function royal(m:Model){
  const h=10.63
  m.box(0,h-.45,0,4.74,.53,4.57,base)
  m.box(0,h+.08,0,4.92,.34,4.78,chalk)
  m.around(4,0,f=>{
    const col=f.at(1.69,h+.36,1.69)
    col.lathe(0,0,[[0,.46],[.6,.46],[.83,.36],[1.2,.52],[1.69,.55],[2.43,.33],[3.68,.33],[4.14,.51],[4.5,.51]],8,red)
    for(const y of [.68,1.12,2.47,3.5,4.18])col.cyl(0,y,0,.5,.21,chalk,8)
    f.arc(0,h+3.46,1.85,1.72,1.29,chalk,10)
    f.beam([-2.28,h+4.51,1.9],[0,h+6.05,1.9],.31,chalk)
    f.beam([2.28,h+4.51,1.9],[0,h+6.05,1.9],.31,chalk)
    col.cyl(0,4.39,0,.41,2.01,red,8)
    col.cyl(0,6.4,0,.46,1.74,jade,8,.01)
    col.oval(0,8.18,0,.16,.22,.16,gold)
  })
  m.box(0,h+4.77,0,4.5,.62,4.5,red)
  tent(m,h+5.23,h+14,2.46)
  m.around(8,2.24,f=>{
    for(const y of [5.66,6.24])f.panel(0,h+y,.05,1.27,.14,chalk)
  },TAU/16)
  tip(m,h+16)
}

export function bastion(v:Tower){
  const m=new Model()
  if(v.id==='royal'){
    // Основание скрыто в кладке под беседкой.
    m.box(0,-.25,0,3.48,10.94,3.5,red)
    royal(m)
  }else if(['water','arsenal','beklemishev'].includes(v.id))round(m,v)
  else ordinary(m,v)
  return m.finish(v.name)
}
