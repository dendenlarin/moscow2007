import {academyWalks} from './academy-walk.ts'
import {gridKey,TAU} from '../math.ts'
import {apron,portals} from '../world/academic.ts'
import {kioskPoint} from './kiosks.ts'
import {squareGarden,terrace} from './square-garden.ts'
import {gornyak} from './gornyak.ts'
import {ninthBlock} from './ninth-block.ts'
import {academic} from '../world/landmarks.ts'
import {ground,relief} from '../world/relief.ts'
import {streetFlight} from '../world/metro-south.ts'
import {CELL} from '../world/roads.ts'
import {Elevation} from './architecture.ts'
import {Batch,GRAIN,LIT,SLABS,tint} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

const cell=(p:{x:number;z:number})=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
const exits=portals.map(p=>({...p,cell:cell(p)}))
const monument=academic.hochimin,centre=cell(monument)
const slope=cell({x:-2618,z:6064})
const stone=0xb9ac9f,steel=0x9ca29c,granite=0x786960

type Detail={decor:Decor;plates:Address[]}

function stairs(b:Batch,p:typeof exits[number],detail?:Detail){
  const a=new Elevation(b,p.x,p.z,p.rotation)
  const rect=(w:number,d:number)=>[[-w,d],[w,d],[w,-d],[-w,-d]].flatMap(([u,v])=>{
    const [x,,z]=a.pt(u,0,v)
    return [x,z]
  })
  b.level=null
  b.plane(rect(5.1,10.8),.007,0xded8c9,SLABS,8)
  // Продольные борта следуют рельефу. Плоскость лестницы опирается на верхнюю ступень.
  for(const s of [-1,1]){
    a.box(3.065*s,-4.75,0,.32,5.62,10.84,stone)
    a.box(3.065*s,.87,0,.39,.105,10.91,granite,0xbfb5ac)
  }
  // Перемычка над открытым проходом, ниже неё продолжается переход.
  a.box(0,-.55,-5.32,5.92,1.42,.26,stone)
  a.box(0,.87,-5.32,5.95,.105,.32,granite)
  const [x,,z]=a.pt(0,0,5.26)
  b.level=ground(x,z)
  a.box(0,-.32,5.43,5.91,.411,.56,granite,0xd5cdbf)
  if(!detail){
    a.box(0,-1.7,0,5.97,.25,10.7,0x3e3734)
    b.level=null
    return
  }
  const drop=b.level-(streetFlight(relief,p.seed)?.bottom.y??(b.level-4.08))
  const run=9.5,n=Math.round(drop/.155),rise=drop/n,tread=run/n
  for(let i=0;i<n;i++){
    const c=tint(0xb9b0a1,.97-i*.49/n)
    a.box(0,-(i+1.5)*rise,5.26-(i+.5)*tread,5.9,rise+.004,tread+.001,tint(c,.73),c)
    if(!i||i===n-1)a.box(0,-(i+.5)*rise,5.26-(i+.91)*tread,5.62,.012,.044,0xf2c24b)
  }
  a.box(0,-drop-.21,-4.98,5.92,.196,1.49,0x847b70)
  a.panel(0,-.48,-5.16,4.7,.105,0xffe6bc,LIT)
  for(const x of [-2.77,2.77]){
    for(let i=0;i<=6;i++)a.box(x,-drop*i/6-.1,5.26-run*i/6,.068,1.01,.068,steel)
    for(const h of [.91,.51]){
      a.beam(x,h,5.26,x,h-drop,5.26-run,.068,steel)
      a.beam(x,h-drop,5.26-run,x,h-drop,-5.18,.068,steel)
    }
  }
  const [mx,,mz]=a.pt(0,0,-5.55)
  detail.decor.props.push({x:mx,z:mz,y:.965,kind:'metro',heading:-p.rotation})
  if(p.seed===18820)detail.decor.walks.push(...academyWalks)
  // Двухсторонняя табличка под буквой М. Вечером виден свет лестничного марша.
  const level=ground(mx,mz)
  b.level=level
  a.box(0,2.09,-5.55,3.8,.59,.19,0x193e5d)
  for(const turn of [0,Math.PI]){
    const face=a.at(0,-5.55,turn)
    face.sign(detail.plates,0,level+2.108,.104,3.735,.53,'АКАДЕМИЧЕСКАЯ','#154269','#fffbe1')
    face.panel(0,2.61,.111,3.72,.035,0xf5dbc3,LIT)
  }
  for(const s of [-1,1]){
    const side=a.at(3.065*s,0,Math.PI*s/2)
    for(let n=-4;n<=4;n++)side.panel(n*1.14,-.27,.166,.024,1.12,granite)
    side.sign(detail.plates,0,level+.36,.17,2.72,.33,s>0?'ВХОД  ←':'→  ВХОД','#164364','#fffbe1')
  }
  b.level=null
}

function sun(b:Batch,detail?:Detail){
  const {x,z,rotation}=monument
  const f=new Elevation(b,x,z,rotation)
  b.level=null
  b.plane(apron,.005,0xe3c2b1,SLABS,6)
  b.level=ground(x,z)
  terrace(b,f)
  const r=3.67,y=5.81,bronze=0x4c5756
  f.box(0,1.27,0,1.7,1.45,.84,0x483e33)
  const point=(t:number,d:number)=>f.pt(Math.cos(t)*r,y+Math.sin(t)*r,d)
  const n=detail?56:24
  for(let i=0;i<n;i++){
    const t=i*TAU/n,k=(i+1)*TAU/n
    b.quad(point(k,-.215),point(t,-.215),point(t,.215),point(k,.215),0x6a6255)
    b.triangle(f.pt(0,y,-.235),point(k,-.215),point(t,-.215),bronze)
    b.triangle(f.pt(0,y,.343),point(t,.215),point(k,.215),tint(bronze,.92+Math.sin(t)*.18+(i%2)*.027))
  }
  if(!detail){b.level=null;return}
  // Авторский чеканный рельеф на диске. Фигуры у основания сведены к силуэту.
  f.arc(0,y,.225,r-.092,.085,0x958268,r-.092,0,TAU,56)
  f.arc(0,y,.253,r-.16,.025,0x443b32,r-.16,0,TAU,56)
  for(const s of [-1,1]){
    f.beam(s*2.08,1.43,.68,s*.48,2.64,.52,.225,0x504438)
    f.beam(s*1.57,1.39,.46,s*.38,2.57,.72,.24,0x302d28)
    f.beam(s*.87,1.36,.98,s*.37,2.13,.91,.268,0x4f4539)
    f.arc(0,y+.19,.376,1.15,.082,0x948263,1.53,s>0?-.63:2.06,s>0?1.18:3.74,16)
  }
  f.disk(0,y+.1,.398,1.14,0x433d34,1.56,27)
  f.disk(.09,y+.19,.417,1.02,0x8c7c61,1.43,27)
  f.arc(.16,y+.23,.436,.93,.079,0xafa082,1.31,-.34,2.4)
  f.star(0,y+.09,.454,.78,0xb6a47b)
  f.box(0,1.31,.53,.74,1.55,.63,0x3b342c)
  f.beam(0,1.32,1.26,.19,2.09,1,.42,0x514839)
  f.beam(-.6,1.34,.66,.13,2.04,.94,.33,0x433d32)
  f.beam(.11,1.94,.97,-.31,2.96,.97,.51,0x504439)
  f.disk(-.48,3.06,1.24,.26,0x776451,.33)
  f.beam(-.36,2.69,.99,-.92,2.21,1.16,.19,0x776655)
  f.beam(-.92,2.21,1.16,-1.07,1.38,1.21,.17,0x524535)
  f.beam(-.18,2.61,.98,.79,2.38,1.23,.19,0x736653)
  f.sign(detail.plates,0,b.level+.932,2.215,4.38,.278,'ХО ШИ МИН','#474a43','#bbb29e','bold 25px Georgia')
  squareGarden(b,f,detail.decor)
}

export function academicSquare(b:Batch,key:number,detail?:Detail){
  if(detail&&key===slope)gornyak(b,detail.decor,detail.plates)
  ninthBlock(b,key,detail?.decor)
  if(key===centre)sun(b,detail)
  kioskPoint(b,key,detail?.plates)
  for(const p of exits)if(key===p.cell)stairs(b,p,detail)
}
