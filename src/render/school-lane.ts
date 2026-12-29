import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE_BRICK,FELT,GRAIN,LIT,PANE,SLABS,type Batch} from './batch.ts'

export const bySchool=(f:Feature)=>f.seed===42730&&f.house?.street==='Новочерёмушкинская улица'&&
  f.house.no==='3'&&Math.hypot(f.x+1965.35,f.z-6735.5)<.1&&f.p.length===22
const byNursery=(f:Feature)=>f.seed===42540&&f.house?.street==='улица Шверника'&&
  f.house.no==='16А'&&Math.hypot(f.x+1838.95,f.z-6728.5)<.1&&f.p.length===16

// Узел входа 10725505052 делит прямой фасад на рёбра 6 и 7.
// Ближайшая вершина в 82 см от оси двери, здесь нет угла здания.
export function schoolLaneSpan(f:Feature,edge:number){
  if(edge===6&&bySchool(f)&&f.entrances?.length===2&&f.entrances[0]===6&&f.entrances[1]===222&&
    Math.hypot(f.p[12]+1957.2,f.p[13]-6739.2)<.1)return 4.5
}

const cream=0xefe8d2,steel=0x405655

// Дворовые двери без вывесок. На склоне привязываем ступени к земле
// у передней кромки, а площадку и навес оставляем горизонтальными.
function sideDoor(a:Elevation,nursery:boolean){
  const b=a.b,level=b.level,step=a.at(0,1.51)
  const y=ground(step.x,step.z)-level!+.27,w=2.28,paint=nursery?0x397d78:0x52667a
  a.box(0,y-.53,.54,w,.53,1.18,0x88857b,0xc0baaa)
  a.box(0,y-.53,1.34,w,.39,.42,0x918d82,0xd4cdbc)
  a.box(0,y,.045,1.76,2.29,.21,cream)
  a.panel(0,y+.03,.16,1.58,2.17,paint)
  for(const s of [-1,1]){
    a.glass(s*.395,y+.96,.18,.63,1.08,1,1,0x78949a,PANE)
    a.box(s*.085,y+.79,.22,.036,.34,.06,0xd5c196)
    a.beam(s*.94,y+1.87,.1,s*.94,y+2.42,1.22,.056,steel)
  }
  a.panel(0,y+.03,.19,.023,2.17,steel)
  a.ledge(0,y+2.42,.79,w+.22,.15,1.72,paint)
  a.panel(0,y+2.29,.18,.41,.105,0xffdb9c,LIT)
  const end=a.at(0,nursery?4.65:5)
  b.level=null
  b.strip(step.x,step.z,end.x,end.z,-.047,-.047,1.4,0xd4cdbd,SLABS,.24,.57)
  if(nursery){
    // Вдоль заглублённой стены, мимо угла крыла и дерева 48044.
    const left=a.at(-.7,5.35),right=a.at(13.45,5.35)
    b.strip(left.x,left.z,right.x,right.z,-.047,-.047,1.4,0xd4cdbd,SLABS,.24,2.36)
  }
  b.level=level
  return {a,w:w+.22,y}
}

// Общая привязка двери, дорожки и игровой площадки к стене между крыльями.
export function nurseryFront(b:Batch,f:Feature):Elevation|undefined{
  if(!byNursery(f)||f.volumes)return
  let front:Elevation|undefined
  eachWall(b,f.p,(a,w,i)=>{
    if(i===8&&Math.abs(w-21.78)<.1&&Math.hypot(a.x+1837.35,a.z-6725.05)<.1)front=a
  })
  return front
}

// Возвращаем проём для штатного пропуска окон первого этажа.
// Если у садика появятся входы из карты, они имеют приоритет.
export function nurseryExit(b:Batch,f:Feature){
  if(f.entrances)return
  const a=nurseryFront(b,f)
  if(a)return sideDoor(a.at(5.25,0),true)
}

// Спортзал 1281437395 не имеет своего адреса. Проверяем примыкание
// к северной ограде школы и сохраняем все десять рёбер исходного плана.
export function schoolLaneHall(b:Batch,f:Feature,near:boolean){
  if(f.seed!==11987||f.house?.street!==''||f.house.no!==''||f.entrances||f.volumes||
    f.p.length!==20||Math.hypot(f.x+1973.2,f.z-6700.65)>.1||
    Math.hypot(f.p[4]+1958.8,f.p[5]-6691)>.1||Math.abs(f.height-6.8)>.1)return false
  const h=f.height
  b.walls(f.p,-.075,h+.075,0xb7aa8d,BARE_BRICK,3.2,2,0xe5d6b7)
  b.plane(f.p,h,0x78797a,FELT,9)
  eachWall(b,f.p,(a,w,i)=>{
    if(near){
      a.panel(0,-.075,.012,w,.72,0x857f73,GRAIN,w/5,.22)
      a.panel(0,h-.3,.021,w,.3,0x57777a)
    }
    if(i!==4&&i!==8&&i!==12)return
    const n=Math.round(w/3.65),bay=w/n
    if(!near){
      a.glass(0,h-3.32,.05,w-1,2.48,3*n,1,0x90a7ae)
      return
    }
    for(let k=0;k<n;k++){
      const x=(k+.5)*bay-w/2
      a.panel(x,h-3.44,.032,bay-.48,2.7,cream)
      a.glass(x,h-3.32,.058,bay-.72,2.48,3,1,0x90a7ae)
      a.panel(x,h-1.6,.083,bay-.72,.09,cream)
      a.box(x,h-3.5,.1,bay-.33,.11,.29,0x9b978a,cream)
    }
    if(i===4)sideDoor(a.at(1.5,0),false)
  })
  return true
}
