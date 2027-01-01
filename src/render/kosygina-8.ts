import {gridKey} from '../math.ts'
import {CELL} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {ground} from '../world/relief.ts'
import {isKosygina8} from '../world/kosygina-8.ts'
import {doorwayOffsets,eachWall,Elevation} from './architecture.ts'
import {mappedDoors} from './residential.ts'
import {Batch,FELT,GRAIN,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

// Улица Косыгина, 8, и бюст перед домом. Южный фасад и западный торец сняты
// в начале 2009 года. Отметки сняты с того же кадра, см. docs/places/kosygina-8.md.
const cream=0xd3cab0,white=0xdad6c8,render=0xaaa396,slab=0x8d887c,timber=0x917862
const post=0x594a3f,brown=0x74452f,pale=0xc9c5b8
/** Низ плит балконов со второго по пятый этаж, шаг 3,37 м. */
export const decks=[5.1,8.47,11.84,15.21]
const plinth=1.75,parapet=1.38,soffit=17.75,recess=1.1,bays=8

function light(a:Elevation,x:number,y:number,d:number,w:number,h:number,frame:number){
  a.panel(x,y-.07,d,w+.14,h+.14,frame)
  for(const s of [-1,1])a.glass(x+s*w/4,y,d+.02,w/2-.08,h,1,1)
}

function south(a:Elevation,w:number,h:number,doors:number[],near:boolean){
  const inner=w-1,step=inner/bays,left=(i:number)=>-inner/2+step*i,back=-recess
  a.panel(0,-.5,back,w,soffit+.5,cream,GRAIN,w/5,4)
  // Боковые стены закрывают лоджии с торцов, сверху глубокий белый фриз.
  for(const s of [-1,1])a.box(s*(w/2-.25),-.5,back/2,.5,h+.5,recess,white)
  a.ledge(0,soffit,back/2,inner,h-.25-soffit,recess,white)
  if(!near){
    for(const y of [plinth,...decks])a.panel(0,y+.3,back+.05,inner,2.5,0x8f8a7c,WINDOWS,bays,.25)
    for(const y of decks)a.ledge(0,y,back/2,inner,parapet,recess,timber)
    return
  }
  for(const y of decks){
    a.ledge(0,y,back/2,inner,.2,recess,slab)
    a.box(0,y+.02,-.04,inner,parapet-.02,.08,timber,0x4d4138)
    // Вертикальная обшивка: редкие стыки досок.
    for(let i=0;i<bays*4;i++)a.panel(-inner/2+inner*(i+.5)/(bays*4),y+.03,.012,.035,parapet-.05,tint(timber,.78))
    a.box(0,y+parapet+.1,-.04,inner,.05,.05,post)
  }
  for(const [floor,y] of [plinth,...decks].entries())for(let i=0;i<bays;i++)
    light(a,left(i)+1.75,y+.3,back+.03,1.95,2.45,floor===2||floor===3?brown:0x6b625a)
  for(let i=1;i<bays;i++){
    a.box(left(i),-.5,.09,.16,h+.45,.16,post)
    // Перегородки стоят через один пролёт.
    if(i%2===0)a.box(left(i),-.5,back/2-.03,.1,soffit+.5,recess-.1,pale)
  }
  // Кондиционеры и тарелки, которые видно на снимке: пролёт, низ плиты, отступ.
  for(const [i,x] of [[0,3.15],[1,3.1],[3,3.1]])a.box(left(i)+x,decks[1]+2.55,back+.2,.75,.5,.4,0xc7c5bc)
  for(const [i,y] of [[1,decks[2]],[1,decks[1]],[0,decks[0]]] as const)
    a.disk(left(i)+2.95,y+1.95,back+.3,.4,0xd9d8d2,.4,10)
  // Низ дома закрыт елями. Вход из карты стоит на линии фасада, поэтому тамбур условный.
  for(const x of doors)a.box(x,-.5,back/2-.02,3.1,decks[0]+.5,recess,cream)
}

export function kosygina8(b:Batch,f:Feature,plates?:Address[]){
  if(!isKosygina8(f))return false
  const near=!!plates,h=f.height,doorsAt=doorwayOffsets(b,f)
  eachWall(b,f.p,(a,w)=>{
    const long=w>29,front=long&&a.z>f.z
    if(front)south(a,w,h,doorsAt(a,w),near)
    else{
      a.panel(0,-.5,0,w,h+.5,render,GRAIN,w/5,h/5)
      // На западном торце видны два столбца окон. Восточный и северный фасады условны.
      const side=a.x<f.x?1:-1,axes=long?Array.from({length:bays},(_,i)=>(i+.5-bays/2)*w/bays):[side*(w/2-7.9),side*(w/2-20.3)]
      if(near)for(const y of [plinth,...decks.slice(0,long?4:3)])for(const x of axes)light(a,x,y+1.05,.03,long?1.9:2.3,1.6,pale)
      else for(const x of long?[0]:axes)for(const y of [plinth,...decks.slice(0,long?4:3)])
        a.panel(x,y+1.05,.05,long?w-2:2.3,1.6,0x8f8a7c,WINDOWS,long?bays:1,.25)
    }
    if(near||front)a.box(0,h-.16,-.12,w,.2,.36,0x8d6f58)
    // Надстройка левее середины фасада. Отступ от края и глубина условны.
    if(front){
      a.box(-w/2+14.4,h-.1,-7,9.3,2.8,6,white,0x77756f)
      if(near)a.ledge(-w/2+14.4,h+2.55,-7,9.7,.2,6.4,0xb9bcbc)
    }
  })
  b.plane(f.p,h-.05,0x77756f,FELT)
  if(plates)mappedDoors(b,f,plates)
  return true
}

/** Середина постамента и поворот лицом к улице, параллельно южному фасаду. */
export const bust={x:-3483,z:4789.3,turn:.2416}
/** Точка съёмки 2009 года. До бюста от неё деревьев нет. */
export const camera={x:-3490.4,z:4801.2}
const home=gridKey(Math.floor(bust.x/CELL),Math.floor(bust.z/CELL))

/** Бронзовый бюст открыт 14 октября 2008 года. Портрет показан только силуэтом. */
export function kosyginaBust(b:Batch,key:number,decor:Decor){
  const u=Math.cos(bust.turn),v=Math.sin(bust.turn),dx=camera.x-bust.x,dz=camera.z-bust.z
  decor.plants=decor.plants.filter(p=>{
    const x=p.x-bust.x,z=p.z-bust.z
    const t=Math.max(0,Math.min(1,(x*dx+z*dz)/(dx*dx+dz*dz)))
    return !(Math.abs(x*u-z*v)<4.6&&Math.abs(x*v+z*u)<6)&&Math.hypot(x-dx*t,z-dz*t)>3.5
  })
  if(key!==home)return
  const a=new Elevation(b,bust.x,bust.z,bust.turn),granite=0x3b2f2d,edge=0x4a3c39
  // Земля понижается к улице, верх площадки почти вровень с её дальним краем.
  b.level=ground(bust.x,bust.z)-.1
  // Низкая площадка с бортом, на ней две ступени и гранитный столб.
  a.box(0,-.6,0,6.2,.68,7.6,0x55504d,0x6b6562)
  for(const s of [-1,1]){
    a.box(s*2.98,-.6,0,.24,.76,7.6,edge)
    a.box(0,-.6,s*3.68,5.72,.76,.24,edge)
  }
  a.box(0,.08,0,1.46,.28,1.46,granite,edge)
  a.box(0,.36,0,1.3,.31,1.3,granite,edge)
  a.box(0,.67,0,1.14,1.9,1.14,granite)
  a.box(0,2.57,0,1.2,.1,1.2,edge)
  a.box(0,2.67,0,1.02,.14,1.02,granite,edge)
  // Сечения бюста: высота, полуширина, полуглубина, вынос вперёд.
  const rings=[[2.81,.36,.25,0],[3.0,.49,.29,0],[3.2,.5,.27,0],[3.32,.34,.2,0],[3.38,.15,.16,.02],
    [3.46,.15,.17,.04],[3.55,.19,.24,.05],[3.72,.21,.26,.04],[3.86,.18,.23,.02],[3.94,.09,.13,.01]]
  const n=12,bronze=0x35302b
  const at=(k:number,j:number)=>{
    const [y,w,d,o]=rings[k],t=j*Math.PI*2/n
    return a.pt(Math.sin(t)*w,y,o+Math.cos(t)*d)
  }
  for(let k=1;k<rings.length;k++)for(let j=0;j<n;j++)
    b.quad(at(k-1,j),at(k-1,j+1),at(k,j+1),at(k,j),k>5?0x3b352f:bronze)
  const top=rings[rings.length-1]
  for(let j=0;j<n;j++)b.triangle(a.pt(0,top[0]+.02,top[3]),at(rings.length-1,j),at(rings.length-1,j+1),bronze)
  // Нос и лацканы дают профиль, портретного сходства нет.
  a.beam(0,3.73,.29,0,3.62,.34,.06,0x3b352f)
  for(const s of [-1,1])a.beam(s*.03,3.02,.3,s*.16,3.33,.2,.05,0x28231f)
  b.level=null
  decor.obstacles.push({x:bust.x,z:bust.z,w:1.46,d:1.46,heading:-bust.turn})
}
