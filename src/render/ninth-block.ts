import {dist2,gridKey,randomSequence,TAU,type Vec} from '../math.ts'
import {courtyardMonument,pools} from '../world/academic.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {Batch,GRAIN,LIT,RIPPLE,SLABS,type P3} from './batch.ts'
import type {Decor} from './streets.ts'

const keyOf=({x,z}:Vec)=>gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
const monumentKey=keyOf(courtyardMonument)
const poolKeys=pools.map(keyOf)

// Скамейки у дорожек обращены к воде. Места и породы на фотографиях
// читаются только в общих чертах, шаг подобран по местам между тропинками.
const rows=[[13.8,3,6,10,20,22],[6.3,15,20,25,31],[14.34,12,17,21,25,32]]
const seats=pools.flatMap(({x,z},n)=>{
  const [radius,...positions]=rows[n]
  return positions.map(i=>{
    const a=TAU*i/36
    return {x:x+radius*Math.cos(a),z:z+radius*Math.sin(a),heading:Math.PI*.5+a}
  })
})

export function inCourtyardClearing(x:number,z:number){
  if(x< -2746||x> -2654||z<6400||z>6830)return false
  if(x> -2710&&x< -2699&&z>6629&&z<6639)return true
  return seats.some(p=>(p.x-x)**2+(p.z-z)**2<1.73**2)
}

function waterside(b:Batch,n:number,d:Decor){
  const pool=pools[n]
  b.level=null
  for(const p of seats){
    if(dist2(p,pool)>16**2)continue
    const a=new Elevation(b,p.x,p.z,-p.heading)
    const [x,,z]=a.pt(0,0,-.63),[u,,v]=a.pt(0,0,n===1?2.54:3.37)
    b.strip(x,z,u,v,-.033,-.033,2.52,0xcbbb9f,SLABS,.41,.62)
    d.props.push({...p,y:0,kind:'bench'})
  }
  // Ивы из двора за Гримау, 14. Стоят за чашей с двух сторон.
  if(n===0)d.plants.unshift(
    {x:-2721.9,z:6803.2,r:4.83,seed:2178,type:6},
    {x:-2692.8,z:6812.7,r:4.46,seed:3882,type:6})
  const rnd=randomSequence(884+n*137)
  for(let i=0;i<(n===1?17:44);i++){
    const a=i*2.399+rnd()*.16
    const t=n===1?8+rnd()*8:16+rnd()*(n===2?10:13)
    const x=pool.x+Math.cos(a)*t,z=pool.z+Math.sin(a)*t
    if(inCourtyardClearing(x,z)||d.plants.some(p=>(x-p.x)**2+(z-p.z)**2<13))continue
    const under=i%4===0
    d.plants.push({x,z,r:under?.93+rnd()*.42:3.65+rnd()*2.36,seed:281+n*431+i,type:under?8:1+i%3})
  }
}

// Обходящие чашу плитки следуют склону, зеркало воды остаётся горизонтальным.
function basin(b:Batch,n:number,d?:Decor){
  const {x,z,height:h,p}=pools[n]
  const rim=(f:number)=>p.map((v,k)=>v+f*(v-(k%2?z:x)))
  b.level=null
  if(d)b.plane(rim(n===1?.36:.105),-.03,0xd4c0ac,SLABS,5.9)
  if(d)waterside(b,n,d)
  b.level=ground(x,z)
  const width=n===1?.13:.052
  const inside=rim(-width)
  b.walls(p,-.47,h+.47,0x96413a,GRAIN,4,1,0xc45c48)
  b.plane(p,h,0xd66a52,GRAIN,3,0,0,[inside])
  if(d){
    b.walls(rim(.004),h-.092,.078,0x762622,GRAIN,3,1,0xc65a48)
    b.walls(rim(.002),h-.014,.019,0xe68c74)
    b.walls(rim(-width+.001),h-.147,.15,0x95d1c9,GRAIN,4,1,0xdde8d7,true)
  }
  b.walls(inside,h-.18,.18,0x55b9bc,GRAIN,4,1,0x99d5d3,true)
  b.plane(inside,h-.17,0x71b9c9,RIPPLE)
  if(n===0){
    // Каменный островок и одиночная высокая струя на снимке 2009 года.
    const a=new Elevation(b,x,z,0)
    for(let i=0;i<11;i++){
      const t=TAU*i/11,r=1.13+.23*Math.sin(i*2.4)
      b.box(x+Math.cos(t)*r,h-.18,z+Math.sin(t)*r,.94,.32+(i%4)*.123,.87,
        i%2?0x716c5f:0x89857d,t,0xb7b4a1)
    }
    b.disk(x,h+.18,z,1.08,0x635e53,GRAIN,3,12)
    if(d){
      // Дуги разбиты на короткие ленты. Прозрачный проход здесь не требуется.
      for(let i=0;i<18;i++){
        const t=i*2.4,r=.44+(i%4)*.26,top=3.12+(i%5)*.49
        const point=(u:number):P3=>a.pt(Math.cos(t)*(.12+u*u*r),h+.12+4*top*u*(1-u),Math.sin(t)*(.12+u*u*r))
        for(let j=0;j<7;j++){
          b.beam(point(j/7),point((j+1)/7),.12-j*.015,[0xd6eded,0x9ac4d3,0xe9f9ff][(i+j)%3])
        }
      }
      for(let i=0;i<22;i++){
        const t=i*2.4,r=1.41+(i%4)*.185
        b.disk(x+r*Math.cos(t),h-.148,z+r*Math.sin(t),.13+i%4*.073,0xc4e4dc,GRAIN,.5,6)
      }
    }
  }
  b.level=null
}

function statue(b:Batch,d?:Decor){
  const {x,z,rotation}=courtyardMonument
  const a=new Elevation(b,x,z,rotation)
  b.level=null
  b.disk(x,-.027,z,2.1,0xafa59b,SLABS,6)
  b.level=ground(x,z)
  a.box(0,-.19,0,1.56,.36,1.5,0x5b5756,0x918b82)
  a.box(0,.17,0,1.17,1.71,1.04,0x85352c,0xaf5845)
  a.box(0,1.88,0,1.22,.095,1.09,0xb16853)
  const tin=0x9e9a8b,shade=0x746e64
  for(const s of [-1,1]){
    a.box(.171*s,1.97,.1*s,.19,.11,.39,shade)
    a.beam(.171*s,2.04,.1*s-.06,.103*s,2.95,0,.225,tin)
  }
  a.box(0,2.93,0,.47,.77,.312,tin,0xbdb9ad)
  a.beam(.24,3.62,0,.34,2.92,.1,.152,tin)
  a.beam(.34,2.92,.1,.34,2.775,.119,.122,0xb4afa1)
  a.beam(-.23,3.63,0,-.57,3.96,.29,.187,tin)
  a.beam(-.57,3.96,.29,-.86,4.27,.52,.139,tin)
  a.beam(-.85,4.26,.51,-.95,4.34,.63,.091,0xd1caba)
  a.box(0,3.69,.035,.23,.28,.249,tin,0xc8c0af)
  if(d){
    for(const s of [-1,1]){
      a.beam(.199*s,3.68,.176,0,3.19,.175,.057,0xc8c0ac)
      a.beam(.149*s,3.51,0,.205*s,2.73,-.05,.205,shade)
    }
    a.beam(0,3.63,.19,.01,3.32,.19,.044,shade)
    a.box(0,3.818,.181,.067,.057,.086,0xc8c0ac)
    a.box(0,3.732,.143,.121,.073,.119,shade)
    a.box(0,3.969,.038,.193,.041,.201,0xc8c0b5)
    for(const y of [2.97,3.08,3.19])a.box(.04,y,.165,.029,.026,.025,shade)
    const path=a.at(0,-2.61)
    b.level=null
    b.strip(x,z,path.x,path.z,-.027,-.027,3.21,0xc8b7a4,SLABS,.6,.54)
    // Фонарь с четырьмя плафонами во дворе за домом 25.
    const lamp=a.at(-2.87,.63)
    b.level=ground(lamp.x,lamp.z)
    lamp.column(0,-.19,0,.075,3.91,0x475857,7)
    for(const s of [-1,1])for(const u of [-1,1]){
      lamp.beam(0,3.17,0,.46*s,3.59,.46*u,.048,0x3e4c48)
      lamp.box(.46*s,3.56,.46*u,.33,.085,.33,shade)
      for(let i=0;i<4;i++)lamp.at(.46*s,.46*u,i*Math.PI/2).panel(0,3.64,.148,.298,.36,0xffe6bc,LIT)
      lamp.box(.46*s,4,.46*u,.36,.078,.36,shade)
    }
  }
  b.level=null
}

// На месте кинотеатра в современном срезе виден котлован. Его
// стенки и дно видны сверху, с Гримау виден сплошной забор.
export function ninthBlock(b:Batch,key:number,d?:Decor){
  for(let n=0;n<poolKeys.length;n++)if(key===poolKeys[n])basin(b,n,d)
  if(key===monumentKey)statue(b,d)
}
