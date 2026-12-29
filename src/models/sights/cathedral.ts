import {Model,type Point} from './geometry.ts'
import {barrel,belt,bronze,cross,gilt,head,ivory,lead,light,perimeter,pine,roof,shade,stone,type CoreId} from './courts.ts'
import {tent} from './bastions.ts'
import {palace} from './palaces.ts'
import type {Sight} from '../sights.ts'
import type {Vec} from '../../math.ts'

function bell(m:Model,r:number,h:number){
  m.cyl(0,h*.5,0,.136,h*.62,shade,6)
  m.lathe(0,0,[[0,r],[h*.093,r],[h*.23,r*.76],[h*.69,r*.53],[h*.74,r*.43],[h*.8,.18]],10,0x967447)
  m.cyl(0,.15,0,r+.01,.095,gilt,10)
  m.oval(0,-.076,0,.18,.24,.18,shade)
}

function bellTier(m:Model,y:number,h:number,r:number,n=8){
  m.cyl(0,y,0,r,h-5.64,ivory,n)
  m.cyl(0,y+h-5.64,0,r*.58,5.21,shade,n)
  m.cyl(0,y+h-.5,0,r,.63,light,n)
  for(const z of [y+.12,y+h-6.33,y+h-.75])m.cyl(0,z,0,r+.21,.33,stone,n)
  const d=r*Math.cos(Math.PI/n),w=r*Math.sin(Math.PI/n)
  m.around(n,d,f=>{
    for(const i of [-1,1]){
      f.box(w*i*.86,y+.42,-.19,w*.29,h-1.11,.59,light)
      f.box(w*i*.78,y+h-5.84,-.345,w*.47,5.23,1.08,ivory)
    }
    const a=f.at(0,y+h-5.69,-.48)
    a.vault(3.12,w*.576,5.29,1,ivory,stone,7)
    a.arc(0,3.12,.54,w*.66,w*.56,light,8)
    bell(a.at(0,.52,-.08),w*.52,3.86)
    f.archPanel(0,y+h*.32,.027,.69,2.4,stone)
    f.archPanel(0,y+h*.32+.21,.038,.34,1.91,shade)
  })
}

function ivan(m:Model){
  const b=m.at(-112.27,0,-79.59,.316)
  b.cyl(0,-3.51,0,7.77,4.76,stone,8)
  bellTier(b,1.22,23.89,7.51)
  b.cyl(0,25.09,0,7.74,.65,ivory,8,5.43)
  bellTier(b,25.74,20.32,5.24)
  b.cyl(0,46.04,0,5.51,.7,stone,8,4.33)
  bellTier(b,46.68,11.86,4.2)
  b.cyl(0,58.57,0,4.24,8.35,light,20)
  for(const y of [59.43,62.12,66.55]){
    b.cyl(0,y,0,4.44,.36,stone,20)
    b.cyl(0,y+.34,0,4.46,.17,ivory,20)
  }
  for(const y of [63.82,64.57,65.32]){
    b.cyl(0,y,0,4.26,.61,bronze,20)
    b.around(40,4.28,(f,i)=>f.panel(0,y+.12,.01,i%3?.29:.46,.36,gilt))
  }
  head(b,67,4.47,7.64)
  cross(b,74.64,6.36)
}

function belfry(m:Model){
  perimeter(m,'belfry',(f,l)=>{
    f.panel(0,-5,0,l,24.76,ivory)
    if(l<3.51)return
    for(const y of [1.01,6.74,13.54,18.86])belt(f,l,y,.34,.52,stone)
    for(let i=0;i<Math.floor(l/3.5);i++){
      const x=-l/2+(i+.5)*3.54
      for(const y of [2.4,8.04,14.61])f.archPanel(x,y,.031,1.29,3.1,shade)
    }
  })
  roof(m,'belfry',19.74,pine)
  const b=m.at(-119.24,0,-99.17,.327)
  b.box(0,19.73,0,17.1,2.12,19.78,ivory)
  for(const i of [-1,1])b.box(i*6.4,21.8,0,4.31,13.69,18.5,ivory)
  b.vault(29.46,4.29,35.56,18.51,light,stone)
  b.around(2,9.26,f=>{
    f.arc(0,29.46,.037,4.65,4.29,stone)
    bell(f.at(0,23.26,-2.36),3.29,8.81)
  })
  b.box(0,35.53,0,17.75,.95,19.2,stone)
  b.taper(0,36.46,0,17.75,3.24,19.2,9.51,9.57,pine)
  barrel(b,39.46,7.81,4.06)
  head(b,47.26,4.22,5.16)
  cross(b,52.42,3.82)
  const f=m.at(-126.78,0,-113.43,.327)
  f.box(0,16.96,0,10.18,13.23,10.28,ivory)
  f.walls(10.21,10.31,(s,w)=>{
    s.archPanel(0,20,.05,4.88,8.1,shade)
    for(const i of [-1,1])s.box(i*w*.39,18,.09,.63,12.76,.52,stone)
    bell(s.at(0,21.33,.16),1.68,6.1)
    s.arc(0,25.57,.14,2.88,2.44,light,10)
  })
  f.taper(0,30.19,0,10.83,2,10.83,7.36,7.36,pine)
  tent(f,32.19,43.04,4.06)
  head(f,42.89,1.01,1.67)
  cross(f,44.55,1.97)
}

type Dome=[number,number,number,number,number]
const domes:Partial<Record<CoreId,Dome[]>>={
  assumption:[[-181.1,-104.3,4.96,32.1,40.4],
    ...[[-175.4,-114.8],[-170.7,-98.3],[-187.1,-93.6],[-191.9,-110.1]].map(([x,z]):Dome=>[x,z,4.02,27.83,33.6])],
  archangel:[[-136.8,-22,3.66,32.44,37.31],
    ...[[-143.7,-29.3],[-132.1,-30.8],[-130,-15],[-141.6,-13.5]].map(([x,z]):Dome=>[x,z,2.55,29.5,33.52])],
  twelve:[[-161.4,-151.6,3,26.89,32.07],
    ...[[-154.5,-150.1],[-157.7,-157.5],[-168.2,-152.9],[-165,-145.5]].map(([x,z]):Dome=>[x,z,2.2,24.23,29])],
  annunciation:[[-194.8,-3.2,1.92,22.5,27],
    ...[[-187.6,3.8],[-205.3,-9],[-193.3,-12.5],[-201.3,7.2]].map(([x,z]):Dome=>[x,z,1.19,17,20.5]),
    ...[[-200,-6.6],[-197.7,2.2],[-189.6,.1],[-191.9,-8.7]].map(([x,z]):Dome=>[x,z,1.24,21,24.5])]
}
function basilica(m:Model,id:CoreId){
  const white=id==='assumption',shell=id==='archangel',porch=id==='annunciation',h=white?20.5:shell?19.52:porch?11.31:15.72
  const arched=white||shell
  perimeter(m,id,(f,l)=>{
    f.panel(0,-4,0,l,4+h,ivory)
    f.panel(0,-4,.01,l,5.03,stone)
    if(l<1.6)return
    for(const y of [1.03,h*.51,h-.75])belt(f,l,y,.26,.38,stone)
    const n=Math.max(1,Math.round(l/(arched?7.04:5.43))),w=l/n
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*w
      f.box(x-w*.5,.92,.07,.53,h-.96,.73,light)
      if(w>2.65){
        f.archPanel(x,h*.63,.033,1.26,h*.242,stone)
        f.archPanel(x,h*.63+.26,.045,.69,h*.194,shade)
        if(!white)f.archPanel(x,h*.16,.033,.82,h*.214,shade)
      }
    }
  })
  roof(m,id,h,arched?lead:porch?gilt:pine)
  if(arched){
    const f=white?m.at(-184.69,0,-103.08,.282):m.at(-138.85,0,-21.76,.129)
    const width=white?36.57:30.17,depth=white?26.74:23.56
    f.walls(width,depth,(s,w,i)=>{
      const n=(i%2)?3:4,a=w/n
      for(let j=0;j<n;j++){
        const x=(j-(n-1)/2)*a
        s.panel(x,h-1.47,.05,a,1.57,ivory)
        s.arc(x,h,.06,a*.511,0,light,11)
        s.arc(x,h,.104,a*.525,a*.47,stone,11)
        s.arc(x,h,.14,a*.53,a*.491,lead,11)
        if(shell){
          s.arc(x,h,.11,a*.409,0,stone,10)
          for(let k=0;k<8;k++){
            const t=(k+.5)*Math.PI/8
            s.beam([x,h,.17],[x+a*.39*Math.cos(t),h+a*.39*Math.sin(t),.17],.21,ivory)
          }
        }
        // Полуцилиндр за закомарой.
        for(let k=0;k<10;k++){
          const point=(k:number,z:number):Point=>[x-.506*a*Math.cos(k*Math.PI/10),h+.504*a*Math.sin(k*Math.PI/10),z]
          s.face(lead,point(k,.04),point(k+1,.04),point(k+1,-6.91),point(k,-6.91))
        }
      }
    })
  }
  if(porch){
    const c=m.at(-194.8,0,-3.2,.284)
    c.box(0,11.24,0,13.1,5.62,13,light)
    c.taper(0,16.86,0,13.3,2.81,13.3,7.32,7.32,gilt)
    c.walls(13.13,13.07,(f,l)=>{
      for(let i=-1;i<=1;i++){
        f.arc(i*l/3,16.81,.06,2.23,0,ivory,9)
        f.arc(i*l/3,16.81,.14,2.26,2.07,gilt,9)
        f.archPanel(i*l/3,13.55,.09,.84,3.17,shade)
      }
    })
  }
  for(const [i,[x,z,r,y,top]] of domes[id]!.entries()){
    const b=m.at(x,0,z,.31)
    barrel(b,h-.1,y-h+.1,r*.91,r>3?12:8)
    head(b,y,r,top-y,shell&&i!==0||id==='twelve')
    cross(b,top,Math.min(r*.96,4.6))
  }
}

// Опорные высоты берём из единой модели рельефа при размещении.
// Все вершины постройки в одном буфере, внутренние дворы остаются открыты.
const anchors:Record<CoreId,[string,number,number]>={
  grand:['Большой Кремлёвский дворец',-267,-25],
  senate:['Сенатский дворец',-89.4,-360.4],
  fourteen:['14-й корпус',-5.6,-263.2],
  arsenal:['Арсенал',-234.9,-404.7],
  congress:['Государственный Кремлёвский дворец',-281.8,-158.5],
  museum:['Оружейная палата',-412.3,46.4],
  amusement:['Потешный дворец',-350.8,-138.2],
  chambers:['Палаты',-394.6,-22.1],
  garden:['Западный корпус',-367.7,-91.8],
  gallery:['Галерея',-333.3,-189.2],
  patriarch:['Патриаршие палаты',-205.9,-133.6],
  twelve:['Церковь Двенадцати Апостолов',-160.8,-152.7],
  assumption:['Успенский собор',-184.7,-103.2],
  archangel:['Архангельский собор',-138.5,-19.1],
  annunciation:['Благовещенский собор',-195.9,0],
  belfry:['Успенская звонница',-123.7,-97.2],
  ivan:['Колокольня «Иван Великий»',-112.3,-79.6],
}

export const cathedralSquare:(Sight&Vec)[]=(Object.keys(anchors) as CoreId[]).map(id=>{
  const [name,x,z]=anchors[id]
  const range=id==='ivan'?1870:['grand','assumption','archangel','belfry'].includes(id)?1370:940
  return {id:'core-'+id,name,x,z,radius:0,rotation:0,range,build:()=>{
    const root=new Model(),m=root.at(-x,0,-z)
    if(id==='ivan')ivan(m)
    else if(id==='belfry')belfry(m)
    else if(id in domes)basilica(m,id)
    else palace(m,id)
    return root.finish(name)
  }}
})
