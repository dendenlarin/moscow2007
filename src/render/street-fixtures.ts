import {area,gridKey,type Vec} from '../math.ts'
import {PROP_SIZE} from '../models/street.ts'
import {ground} from '../world/relief.ts'
import {CELL,type Roads} from '../world/roads.ts'
import type {CityData} from '../world/tiles.ts'
import archive from '../world/street-fixtures.json' with {type:'json'}
import dated from '../world/street-fixtures-2012.json' with {type:'json'}
import type {Batch} from './batch.ts'
import {clearOfRoads,type Decor} from './streets.ts'

type Kind='stop'|'bench'|'bin'|'kiosk'
type Site=Vec&{kind:Kind;id:number;ring?:number[];onGround?:boolean}

// Номер первичного объекта OSM сохраняется целиком. В одном квадрате
// координата остановки и точка навеса могут иметь разные источники.
const cells=new Map<number,Site[]>()
function add(site:Site){
  const key=gridKey(Math.floor(site.x/CELL),Math.floor(site.z/CELL))
  const list=cells.get(key)
  if(list)list.push(site)
  else cells.set(key,[site])
}
for(const key of ['shelter','bench','bin','kiosk'] as const){
  for(const [id,,x,z] of archive[key])add({id,x,z,kind:key==='shelter'?'stop':key})
}
// Эти точки проверены по срезу 2012 года. Второе поле — версия узла OSM.
for(const key of ['shelter','kiosk'] as const){
  for(const [id,,x,z] of dated[key])add({id,x,z,kind:key==='shelter'?'stop':key,onGround:true})
}
for(const [id,,...ring] of archive.outline){
  // shop=kiosk также встречается на целом здании или торговом ряду.
  if(ring.length!==8||Math.abs(area(ring))>32)continue
  const x=(ring[0]+ring[2]+ring[4]+ring[6])/4,z=(ring[1]+ring[3]+ring[5]+ring[7])/4
  add({id,x,z,kind:'kiosk',ring})
}

function direction(g:Roads,p:Vec){
  const near=g.nearest(p,80,(_,attr)=>(attr&15)<=6)
  if(!near)return 0
  const h=near.heading,side=(p.x-near.x)*Math.cos(h)+(p.z-near.z)*Math.sin(h)
  return h+(side>0?1:-1)*Math.PI/2
}

/** Если архивная точка попала на полотно, не переносим её наугад.
 * Проверяем всю ширину, в том числе углы на поворотах. */
export function streetFixtures(b:Batch,key:number,d:Decor,g:Roads,world:CityData,reserved:Vec[]){
  const group=cells.get(key)
  if(!group)return
  for(const site of group){
    const {x,z,kind,ring}=site
    const heading=ring?Math.atan2(ring[3]-ring[1],ring[2]-ring[0]):direction(g,site)
    const u=Math.cos(heading),v=Math.sin(heading)
    let {width,depth}=PROP_SIZE[kind]
    if(ring){
      width=depth=0
      for(let i=0;i<ring.length;i+=2){
        const dx=ring[i]-x,dz=ring[i+1]-z
        width=Math.max(width,2*Math.abs(dx*u+dz*v))
        depth=Math.max(depth,2*Math.abs(dz*u-dx*v))
      }
      if(Math.abs(area(ring))<width*depth*.84)continue
    }
    const span=Math.ceil(width/.5),rows=Math.ceil(depth/.5)
    let clear=true,y=.034
    for(let i=0;i<=span&&clear;i++)for(let j=0;j<=rows;j++){
      const a=width*(i/span-.5),c=depth*(j/rows-.5)
      const px=x+u*a-v*c,pz=z+v*a+u*c
      // За кромкой тротуара опускаем опоры до нижнего угла земли (baseTile).
      if(site.onGround&&(i===0||i===span)&&(j===0||j===rows))y=Math.min(y,ground(px,pz)-ground(x,z)-.112)
      if(!clearOfRoads(g,px,pz,.1)||world.blocked(px,pz,.1)||world.onPath(px,pz,.1,!site.onGround)||world.onTrack(px,pz,.1)){
        clear=false
        break
      }
    }
    if(!clear)continue
    reserved.push(site)
    if(!ring){
      d.props.push({x,z,kind,heading,y})
      continue
    }
    // Свободно стоящий павильон по контуру. Без торговой марки и рекламы.
    const level=b.level
    b.level=ground(x,z)
    b.walls(ring,-.35,.53,0x434d56)
    b.walls(ring,.18,.77,0x68828c)
    b.walls(ring,.95,.08,0xb4bbb6)
    b.walls(ring,1.03,1.35,0x425968)
    b.walls(ring,2.38,.29,0x68828c)
    b.walls(ring,2.67,.09,0xb4bbb6)
    b.plane(ring,2.76,0x5c6366)
    b.level=level
    d.obstacles.push({x,z,heading,w:width,d:depth})
  }
}
