import type {CityData,Feature} from '../world/tiles.ts'
import {ground} from '../world/relief.ts'
import type {Decor} from './streets.ts'
import {Batch,SLABS} from './batch.ts'
import {Elevation} from './architecture.ts'
import type {Address} from './plates.ts'

/** В карте уже лежат три угла площадки по ходу движения и опора знака.
 * На Кржижановского есть узкие островки, на Вавилова — общий тротуар. */
export function tramPlatform(f:Feature){
  const [,,ax,az,bx,bz,cx,cz,poleX,poleZ]=f.p
  const length=Math.hypot(bx-ax,bz-az),u=(bx-ax)/length,v=(bz-az)/length
  return {x:(ax+cx)*.5,z:(az+cz)*.5,u,v,half:length*.5,
    width:Math.hypot(cx-bx,cz-bz),poleX,poleZ,turn:Math.atan2(v,-u)}
}

/** Знак 5.17 и трафарет с названием. Все грани попадают в тот же буфер,
 * что и улица. Надпись делит текстуру с адресами домов. */
function stopPost(b:Batch,x:number,z:number,turn:number,name:string,plates:Address[]){
  const a=new Elevation(b,x,z,turn),base=ground(x,z)
  b.level=base
  a.box(0,.01,0,.088,3.54,.088,0x69716e)
  a.box(0,.02,0,.148,.31,.148,0x414947)
  a.box(0,1.21,.055,.38,.55,.067,0x536673)
  a.panel(0,1.24,.091,.337,.48,0xd7d8c6)
  a.panel(0,1.64,.093,.337,.063,0x2d5895)
  for(let i=0;i<5;i++)a.panel(-.012,1.29+i*.067,.093,.25+(i%2)*.048,.018,0x798985)
  // Табличка параллельна бордюру, знак виден вдоль улицы.
  const w=Math.min(3.43,Math.max(1.69,name.length*.115))
  a.box(0,2.14,0,w,.375,.104,0x1e4478)
  const blue='#204e8c'
  a.sign(plates,0,base+2.158,.055,w-.03,.34,name.toUpperCase(),blue,'#fffdec')
  const face=new Elevation(b,x,z,turn+Math.PI)
  face.sign(plates,0,base+2.158,.055,w-.03,.34,name.toUpperCase(),blue,'#fffdec')
  a.box(0,2.67,0,.081,1.03,.728,0x1f549c)
  for(const s of [-1,1]){
    const p=a.at(0,0,s*Math.PI/2),ink=0x303638
    p.panel(0,2.91,.042,.624,.679,0xfaf9e9)
    p.panel(0,3.058,.044,.51,.188,ink)
    for(let i=-2;i<=2;i++)p.panel(i*.094,3.14,.046,.069,.076,0xfaf9e9)
    for(const i of [-1,1]){
      p.panel(.162*i,3.018,.044,.078,.045,ink)
      b.beam(p.pt(0,3.252,.057),p.pt(.079*i,3.347,.057),.021,ink)
      b.beam(p.pt(.079*i,3.347,.057),p.pt(0,3.446,.057),.021,ink)
    }
    p.panel(0,3.434,.044,.21,.023,ink)
    p.panel(0,2.984,.044,.557,.02,ink)
  }
  b.level=null
}

export function boarding(b:Batch,d:Decor,plates:Address[],f:Feature,world:CityData){
  const p=tramPlatform(f)
  const {x,z,half,width,u,v,poleX,poleZ,turn}=p
  b.level=null
  const a=new Elevation(b,x,z,turn)
  const r=width*.5
  b.strip(x-u*half,z-v*half,x+u*half,z+v*half,.042,.042,width,0xe6dfcc,SLABS,width/5,half*.4)
  // Выцветшая светлая полоса по краю посадки.
  b.quad(a.pt(-half,.046,r),a.pt(half,.046,r),a.pt(half,.046,r-.104),a.pt(-half,.046,r-.104),0xeddfb7)
  stopPost(b,poleX,poleZ,turn,f.stopName??'Трамвай',plates)
  d.obstacles.push({x:poleX,z:poleZ,w:.14,d:.14,heading:-turn})
  const count=width<1.1?1:2+f.seed%2
  for(let j=0;j<count;j++){
    const seed=f.seed+107*j,along=[-.24,-2.14,1.71][j],offset=[.08,-.14,.32][j]
    const x=p.x+u*along+v*offset,z=p.z+v*along-u*offset
    if(Math.hypot(x-poleX,z-poleZ)<.87||world.onPath(x,z,.35,true))continue
    const glance=[.84,.12,.43][j]
    d.walks.push({a:{x,z},b:{x:x+v-u*glance,z:z-u-v*glance},style:1+seed%7,phase:(seed%97)/97,y:.046,kind:'wait'})
  }
  return p
}
