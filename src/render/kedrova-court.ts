import {ground} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import {PATH,PITCH,type CityData,type Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {GRAIN,SLABS,type Batch} from './batch.ts'
import {frontGarden,sandShade,type houseCourt} from './cheremushki-courts.ts'
import {kedrovaSix,kedrovaWalls} from './kedrova-six.ts'
import type {Decor} from './streets.ts'

type Garden=NonNullable<ReturnType<typeof houseCourt>>
type Plot={beds:Garden['beds'];seats:[number,number]}

// Номера сторон после объединения прямых участков. Стены 4 и 5 выходят
// во двор. Лавки стоят у стен, карманы и фонари остаются на своих местах.
const plots:Record<string,Plot>={
  '6 к1':{seats:[.3,7.3],beds:[[5,-3.3,6.6,3.54],[2,-10,8.2,3.96],[2,9.3,7.6,3.92]]},
  '6 к2':{seats:[-3.3,-5.7],beds:[[4,-12.1,5,3.28],[4,2.4,8.6,3.54],[1,6.5,8,3.82]]},
  '6 к3':{seats:[-5.5,-1.7],beds:[[4,-14,2.7,3.53],[1,-10,6.4,4.1],[2,4.5,8.2,4.18]]}
}

// Подложка и асфальт идут по триангуляции земли. Высота каждого
// предмета задаётся отдельно, на площадке перепад около 40 см.
function pad(a:Elevation,w:number,d:number,y:number,color:number,tile=SLABS){
  const p=a.at(0,-d/2),q=a.at(0,d/2)
  a.b.strip(p.x,p.z,q.x,q.z,y,y,w,color,tile,w/6,d/6)
}

function prop(a:Elevation,d:Decor,kind:'bench'|'bin'){
  d.props.push({x:a.x,z:a.z,heading:-a.turn,y:0,kind})
}

function clear(world:CityData,a:Elevation,r:number){
  return !world.onPaving(a.x,a.z,r)&&!world.blocked(a.x,a.z,r)&&!world.has(a.x,a.z,PITCH,r)
}

// У конца дорожки 57583, между кустами и карманами. Никакой ограды
// со стороны подхода. Основание грибка внутри песочницы.
function sandbox(b:Batch,d:Decor,world:CityData){
  const a=new Elevation(b,-3408.6,7227.7,Math.atan2(-7.8,12.7))
  const box=a.at(4.4,2.32),seat=a.at(-1.07,2.36,Math.PI/2),bin=a.at(-1.36,3.95)
  if(!world.at(a.x,a.z).some(f=>f.kind===PATH&&f.style===4&&f.seed===57583&&
      Math.hypot(f.p[0]-a.x,f.p[1]-a.z)<.1)||
      !clear(world,box,2)||!clear(world,seat,1.08)||!clear(world,bin,.53))return
  pad(a.at(2.4,2.19),8.84,4.65,-.047,0xd4b480,GRAIN)
  prop(seat,d,'bench')
  prop(bin,d,'bin')
  b.level=ground(box.x,box.z)
  box.box(0,-.24,0,2.34,.36,2.34,0xe6cc96)
  for(const s of [-1,1]){
    box.box(s*1.22,-.19,0,.18,.46,2.62,0x307471)
    box.box(0,-.19,s*1.22,2.26,.46,.18,0xb45337)
  }
  sandShade(box)
  d.obstacles.push({x:box.x,z:box.z,w:2.62,d:2.62,heading:-box.turn})
  b.level=null
}

// На поперечной аллее оставлен проход в разрыве живой изгороди.
// Доска на столе нарисована в том же статическом пакете, что и двор.
function chess(b:Batch,d:Decor,world:CityData){
  const a=new Elevation(b,-3444.5,7186.6,Math.atan2(-28.4,43.7)).at(24.3,0)
  const table=a.at(0,4.86)
  if(!world.at(a.x,a.z).some(f=>f.kind===PATH&&f.style===4&&f.seed===57571&&
     Math.hypot(f.p[4]+3444.5,f.p[5]-7186.6)<.1)||!clear(world,table,2.36))return
  pad(a.at(0,1.97),1.68,2.44,-.039,0xc3b7a3)
  pad(table,4.47,3.65,-.044,0xb5ab94,GRAIN)
  b.level=ground(table.x,table.z)
  for(const s of [-1,1]){
    prop(table.at(1.26*s,0,-s*Math.PI/2),d,'bench')
    table.box(0,-.19,s*.47,.65,.88,.113,0x366257)
  }
  table.box(0,.69,0,.88,.081,1.44,0x76513a,0xc1aa7a)
  const at=(i:number,j:number)=>table.pt((i-4)*.08,.775,(j-4)*.08)
  for(let i=0;i<8;i++)for(let j=i%2;j<8;j+=2){
    b.quad(at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j),0x554634)
  }
  d.obstacles.push({x:table.x,z:table.z,w:.88,d:1.44,heading:-table.turn})
  b.level=null
}

export function kedrovaCourt(b:Batch,d:Decor,g:Roads,world:CityData,f:Feature){
  const h=kedrovaSix(f)
  if(!h)return false
  const plot=plots[h.no],garden={seed:f.seed,x:f.x,z:f.z,beds:plot.beds}
  b.level=null
  kedrovaWalls(b,f,h,(a,w,wall,doors)=>{
    const depth=doors.length?1.39:.75
    pad(a.at(0,depth/2),w,depth,-.052,0xb9ac97)
    frontGarden(a,wall,garden,d,g,world)
    if(!doors.length)return
    // Дальше уже лежат девять дорожек из grounds. Плиты заходят под
    // ступени и не дотягиваются до кромки дворового асфальта.
    for(const x of doors)pad(a.at(x,1.12),2.88,1.96,-.014,0xdacdb9)
    const seat=a.at(plot.seats[wall-4],.82)
    if(!clear(world,seat,.58))return
    pad(seat,2.45,1.22,-.036,0xc6bbaa)
    prop(seat,d,'bench')
  })
  if(h.no==='6 к2'){
    sandbox(b,d,world)
    chess(b,d,world)
  }
  return true
}
