import {gridKey,type Ring} from '../math.ts'
import {CURRENT} from '../world/houses.ts'
import {ground} from '../world/relief.ts'
import {CELL} from '../world/roads.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation} from './architecture.ts'
import {METAL,type Batch} from './batch.ts'
import type {Address} from './plates.ts'

// seed усечён до 16 бит, поэтому сверяем и центр. Направление к тротуару
// выбирает фасад, точный поворот даёт сама стена контура OSM.
const sites=new Map<number,[x:number,z:number,turn:number,ice:boolean]>([
  [32909,[-3463.2,8057.1,-.54,false]], // 435126413, Нахимовский проспект
  [32910,[-3535.8,8010.2,-.54,true]],  // 435126414, «Айсберри»
  [2256, [-2923.7,7936.2,2.60,true]],  // 449448144, Кржижановского у суда
  [35128,[-3546.3,7895.5,-2.13,false]], // 461343032, Профсоюзная
  [59915,[-3444.5,8067.4,-.56,true]],  // 465365515, Нахимовский проспект
  [24785,[-2925.5,6982.3,1.02,false]], // 475947217, переход у Дмитрия Ульянова
  [11219,[-3352.7,7679.4,1.03,false]]  // 486288339, переход у Кржижановского
])

const trim=0xe6e4d8,dark=0x203841
const headlines=[0xb83f34,0x346490,0x34766c,0x854466]

function display(a:Elevation,x:number,ice:boolean){
  if(ice){
    a.panel(x,.92,.05,1.04,1.32,x<0?0x5bbecb:0xec8c78)
    a.b.triangle(a.pt(x,1.02,.066),a.pt(x+.25,1.64,.066),a.pt(x-.25,1.64,.066),0xf3b754)
    a.disk(x,1.69,.08,.29,x<0?0xf27a91:0x754537,.24,12)
    a.disk(x-.05,1.94,.094,.21,0xffedbf,.19,12)
    return
  }
  for(let i=0;i<9;i++){
    const u=x+(i%3-1)*.34,y=.94+Math.floor(i/3)*.43
    a.panel(u,y,.05,.31,.39,0xede7d4)
    a.panel(u,y+.28,.064,.28,.085,headlines[(i+(x<0?1:0))%4])
    a.panel(u-.055,y+.06,.064,.16,.19,i%2?0x758890:0xbf8760)
    a.panel(u+.091,y+.06,.064,.065,.19,0xa9a9a0)
  }
}

function pavilion(b:Batch,p:Ring,turn:number,ice:boolean,plates?:Address[],base=0){
  const paint=ice?0x218991:0x245478
  b.walls(p,-.075,.255,dark)
  b.walls(p,.18,2.22,ice?0xf4e5c4:0x7499aa,METAL,5)
  eachWall(b,p,(a,w)=>{
    const facing=Math.cos(a.turn-turn)
    if(facing<-.9){
      if(!plates)return
      a.glass(-.73,.85,.032,1.19,1.46)
      display(a,-.73,ice)
      a.panel(.73,.18,.018,.98,2.05,dark)
      a.panel(.73,.20,.034,.89,1.98,paint)
      a.box(.42,1.07,.06,.14,.04,.07,trim)
      return
    }
    a.panel(0,.79,.016,w-.18,1.58,trim)
    a.glass(0,.85,.032,w-.3,1.46,w<3?2:3,1,0x698591)
    if(facing<.9)return
    // У всех семи павильонов глубина около 2,4 м. Свес шире над прилавком.
    a.ledge(0,2.4,-1.12,w+.36,.53,2.94,paint)
    a.box(0,2.93,-1.12,w+.46,.095,3.04,trim,0x899799)
    if(!plates)return
    a.sign(plates,0,base+2.45,.37,ice?3.43:2.86,.43,ice?'МОРОЖЕНОЕ':'ПРЕССА',
      ice?'#17767e':'#1e496c','#fff7db')
    for(const s of [-1,1]){
      display(a,s*1.17,ice)
      a.box(s*.58,.84,.065,.068,1.48,.085,trim)
      if(!ice)for(const y of [1.35,1.78])a.panel(s*1.17,y,.08,1.12,.032,trim)
    }
    a.panel(0,1.04,.05,1.1,.81,dark)
    a.panel(0,1.85,.07,1.12,.055,trim)
    a.ledge(0,.95,.18,1.31,.09,.46,paint)
  })
}

export function kiosk(b:Batch,f:Feature,plates?:Address[]):boolean{
  const site=sites.get(f.seed)
  if(!site||!f.house||!(f.house.flags&CURRENT))return false
  const [x,z,turn,ice]=site
  if(Math.abs(f.x-x)>.5||Math.abs(f.z-z)>.5)return false
  pavilion(b,f.p,turn,ice,plates)
  return true
}

// Узел 4597871104 «Пресса». Два других shop=kiosk уже внутри зданий.
const x=-2893.8,z=6798.7,cell=gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
export function kioskPoint(b:Batch,key:number,plates?:Address[]):boolean{
  if(key!==cell)return false
  const a=new Elevation(b,x,z,1.036),previous=b.level
  const p=[[-2,1.2],[2,1.2],[2,-1.2],[-2,-1.2]].flatMap(([u,d])=>{
    const [px,,pz]=a.pt(u,0,d)
    return [px,pz]
  })
  try{
    b.level=ground(x,z)
    b.walls(p,-.4,.325,dark)
    pavilion(b,p,a.turn,false,plates,b.level)
  }finally{b.level=previous}
  return true
}
