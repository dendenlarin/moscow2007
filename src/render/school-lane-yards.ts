import {gridKey} from '../math.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import {HOUSE,PITCH,YARD,type CityData,type Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {GRAIN,type Batch} from './batch.ts'
import {sandShade,type houseCourt} from './cheremushki-courts.ts'
import {bySchool,nurseryFront} from './school-lane.ts'
import type {Decor} from './streets.ts'

type Plot=NonNullable<ReturnType<typeof houseCourt>>
const shvernika='улица Шверника',cheryomushki='Новочерёмушкинская улица'
const plots:Record<number,[string,string,number,number,Plot['beds']]>={
  42436:[shvernika,'14/1 к1',-1875,6607.1,[[2,-15,6,4.5],[2,10,4,4.4]]],
  42429:[shvernika,'14/1 к2',-1870.45,6681.2,[[0,-10.7,5.3,4.5],[0,8.5,5.9],[0,31.2,3.8,4.3]]],
  // У к1 проезд в 4,3 м от входов, у к2 карманы. Озеленяем обратную сторону.
  42434:[cheryomushki,'3А к1',-1899.45,6778.8,[[0,-13,6,4.5],[0,11,6.6,4.7]]],
  42435:[cheryomushki,'3А к2',-1855.85,6802.9,[[2,-11.2,5.2,4.6],[2,6,6.6,4.7]]]
}

export function schoolLaneHome(f:Feature):Plot|undefined{
  const plot=plots[f.seed]
  if(!plot||f.entrances||f.estimatedDoors?.length!==6||f.p.length!==8)return
  const [street,no,x,z,beds]=plot
  if(f.house?.street===street&&f.house.no===no&&Math.hypot(f.x-x,f.z-z)<.1)
    return {seed:f.seed,x,z,beds}
}

// Одна секция до гаража или створка, распахнутая внутрь двора.
// Стойки и вырезы уже есть в grounds. По оси прохода ничего не добавляем.
function grille(b:Batch,d:Decor,x:number,z:number,u:number,v:number,leaf:boolean){
  const w=Math.hypot(u-x,v-z),a=new Elevation(b,(x+u)/2,(z+v)/2,Math.atan2(z-v,u-x))
  const h=leaf?1.86:2.16,paint=leaf?0x275550:0x273b45,n=Math.ceil(w/.17)
  for(const y of [.24,h])a.box(0,y-.033,0,w,.066,.07,paint)
  for(let i=1;i<=n;i++)a.box(w*(i/n-.5),.15,0,i===n?.063:.032,h-.06,.04,paint)
  if(leaf){
    a.beam(-w/2,.24,0,w/2,h,0,.045,paint)
    a.box(w/2-.14,.99,0,.27,.15,.09,0x867c5d)
  }
  d.obstacles.push({x:a.x,z:a.z,w,d:.07,heading:-a.turn})
}

// Низкая дощатая машинка. Колёса и фары плоские, проёмы кабины сквозные.
function truck(a:Elevation){
  const blue=0x346d89,red=0xad4736,wood=0xe0ae56,tyre=0x383936
  a.box(0,-.17,0,1.9,.44,1.02,0x615347)
  a.box(0,.27,0,2.04,.13,1.02,red,wood)
  a.box(-.55,.4,0,.34,.2,.96,wood)
  a.box(-.76,.4,0,.08,.51,.98,red)
  a.box(.72,.4,0,.56,.4,1,blue,wood)
  for(const s of [-1,1]){
    const side=a.at(0,s*.525,s>0?0:Math.PI)
    for(const x of [-.65,.65]){
      side.disk(x,.18,0,.26,tyre,.26,10)
      side.disk(x,.18,.01,.11,0xe3dbc0,.11,8)
    }
    for(const x of [-.29,.53])a.box(x,.4,s*.45,.072,.99,.072,blue)
  }
  a.ledge(.12,1.39,0,1.22,.087,1.12,red)
  const front=a.at(1.015,0,Math.PI/2),wheel=a.at(.32,0,-Math.PI/2)
  for(const x of [-.33,.33])front.disk(x,.6,0,.088,0xffe6a1,.088,8)
  front.panel(0,.5,0,.33,.15,tyre)
  a.beam(.54,.65,0,.32,.88,0,.056,tyre)
  wheel.arc(0,.88,0,.15,.036,tyre,.15,0,2*Math.PI,10)
  wheel.panel(0,.86,0,.31,.04,tyre)
}

function playCorner(a:Elevation,d:Decor,world:CityData){
  const b=a.b,sand=a.at(21.1,3),car=a.at(21.5,7.3),seat=a.at(24.4,4.35,-Math.PI/2)
  for(const p of [sand,car,seat]){
    if(world.blocked(p.x,p.z,1.9)||world.onPaving(p.x,p.z,1.9)||world.has(p.x,p.z,PITCH,2))return
  }
  const from=a.at(21.75,1.2),to=a.at(21.75,8.65)
  b.strip(from.x,from.z,to.x,to.z,-.061,-.061,6.3,0xc0a276,GRAIN,1,1.2)
  b.level=ground(sand.x,sand.z)
  sand.box(0,-.23,0,2.38,.35,2.38,0xe1c48b)
  for(const s of [-1,1]){
    sand.box(s*1.21,-.19,0,.17,.45,2.59,0x367573)
    sand.box(0,-.19,s*1.21,2.25,.45,.17,0xbc5839)
  }
  sandShade(sand)
  d.obstacles.push({x:sand.x,z:sand.z,w:2.59,d:2.59,heading:-sand.turn})
  b.level=ground(car.x,car.z)
  truck(car)
  d.obstacles.push({x:car.x,z:car.z,w:2.05,d:1.12,heading:-car.turn})
  b.level=null
  d.props.push({x:seat.x,z:seat.z,y:0,heading:-seat.turn,kind:'bench'})
  for(const [u,v] of [[24.9,-1.7],[25.1,.35],[25.2,2.1],[7,7.65],[8.65,7.7]]){
    const p=a.at(u,v),seed=Math.round(100*u+v)
    d.plants.push({x:p.x,z:p.z,r:.74+.08*(seed%3),seed,type:8})
  }
}

export function schoolLaneYard(b:Batch,d:Decor,world:CityData,f:Feature){
  const front=nurseryFront(b,f)
  if(!front&&!bySchool(f))return
  const level=b.level,items=world.owned(gridKey(Math.floor(f.x/CELL),Math.floor(f.z/CELL)))
  b.level=null
  if(front){
    if(items.some(o=>o.kind===YARD&&o.style===9&&o.seed===12237&&Math.hypot(o.p[0]+1863.7,o.p[1]-6714.9)<.1))
      grille(b,d,-1863.7,6714.9,-1862.8,6716,true)
    playCorner(front,d,world)
  }else if(items.some(o=>o.kind===YARD&&o.style===12&&o.seed===17182&&Math.hypot(o.x+1947.4,o.z-6697.7)<.1)&&
    items.some(o=>o.kind===HOUSE&&o.seed===36549&&Math.hypot(o.p[0]+1943.1,o.p[1]-6700.3)<.1)){
    grille(b,d,-1944.88,6699.11,-1943.1,6700.3,false)
  }
  b.level=level
}
