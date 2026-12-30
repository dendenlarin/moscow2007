import test from 'node:test'
import assert from 'node:assert/strict'
import {city,model,roads} from './fixture.ts'
import {dir,distance,mix,type Vec} from '../src/math.ts'
import {MetroWalk} from '../src/game/metro-walk.ts'
import {porchHalf,porchRun,stairsHalf,stairsRun} from '../src/metro/layout.ts'
import {createMetro,streetEntrance} from '../src/world/metro.ts'
import {crossMetroDoor,type MetroDoor} from '../src/world/metro-doors.ts'
import {registerDeepMouths} from '../src/world/metro-deep-doors.ts'
import {registerMouths} from '../src/world/metro-south.ts'
import {joint} from '../src/world/portals.ts'
import {BRIDGE,TUNNEL} from '../src/world/roads.ts'
import {laneWidth,PATH} from '../src/world/tiles.ts'

const metro=createMetro(),walk=new MetroWalk(metro),mouths=registerMouths(model,metro.stations)
registerDeepMouths(model,metro.stations)

function box(p:Vec,u:Vec,w:number,start:number,end:number){
  const at=(d:number,q:number)=>({x:p.x+d*u.x+q*u.z,z:p.z+d*u.z-q*u.x})
  return [at(start,-w),at(start,w),at(end,w),at(end,-w)]
}

// Верхняя площадка, полный наружный габарит и подход с радиусом ног.
// У косого марша оси порога и парапетов различаются.
function footprint(d:MetroDoor){
  const e=d.entry,s=metro.stations.find(s=>s.id===e.station)!,u=dir(e.inside.heading)
  const parts=[box(d,{x:d.ux,z:d.uz},d.half+.31,d.street-1.31,d.hall)]
  if(s.plan){
    if(s.id==='petro')parts.push(box(e,u,porchHalf,-porchRun,0))
    else parts.push(box(e,u,stairsHalf+.35,-.36,stairsRun+.2))
  }else if(s.id==='vladykino')parts.push(box(e,u,5.25/2,-2.38,.19))
  else if(['oktyabrskaya','shabolovskaya','leninsky'].includes(s.id)){
    parts.push(box(d,{x:d.ux,z:d.uz},2.49+(s.id==='shabolovskaya'?.34:0),-distance(d,e.outside),.15))
  }else{
    const p=mouths.get(e.seed)!
    assert.equal(p.e,e,e.id)
    if(s.id==='akademicheskaya'){
      // Модель academic-square длиннее комнат станции, за последней ступенью ещё площадка.
      parts.push(box(p.top,u,3.26,-.45,5.26+5.48))
    }else{
      // В southMouth гранит выступает на 13 + 34/2 см, коллизия сзади доходит до +23 см.
      const run=distance(p.top,p.bottom)
      parts.push(box(p.top,u,p.half+.30,-.155,run+.23))
      parts.push(box(p.top,u,p.half+.27,s.line===9?-2.38:-.96,0))
    }
  }
  return parts
}

// Обрезаем полотно четырьмя гранями входа. На скосе поворота или у края
// перекрёстка пересечение может не содержать ни одного исходного угла.
function overlaps(rim:Vec[],road:Vec[],level:(p:Vec)=>number){
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length]
    const side=(p:Vec)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x)
    const next:Vec[]=[]
    let p=road.at(-1)!,v=side(p)
    for(const q of road){
      const w=side(q)
      if((v<0)!==(w<0))next.push({x:mix(p.x,q.x,v/(v-w)),z:mix(p.z,q.z,v/(v-w))})
      if(w>=0)next.push(q)
      p=q;v=w
    }
    if(!next.length)return false
    road=next
  }
  // Проверяем высоту в пятне контакта, включая въезды на мост и выходы
  // из тоннеля на уровень улицы. Проверка касается наружной части входа.
  const h=road.map(level)
  return Math.min(...h)<=1.12&&Math.max(...h)>=-.35
}

const disk=(x:number,z:number,r:number,n:number)=>Array.from({length:n},(_,i)=>
  ({x:x+r*Math.cos(i*2*Math.PI/n),z:z-r*Math.sin(i*2*Math.PI/n)}))

function asphalt(i:number){
  const a=roads.a[i],b=roads.b[i],w=roads.width[i]/2
  const ux=(roads.x[b]-roads.x[a])/roads.len[i],uz=(roads.z[b]-roads.z[a])/roads.len[i]
  const edge=(n:number,q:number)=>{
    const t=-q*joint(roads,i,n)
    return {x:roads.x[n]+ux*t-uz*q,z:roads.z[n]+uz*t+ux*q}
  }
  const faces=[[edge(a,-w),edge(a,w),edge(b,w),edge(b,-w)]]
  for(const n of [a,b])if(roads.degree(n)!==2)faces.push(disk(roads.x[n],roads.z[n],w+.04,16))
  if(!roads.raised(i)&&!(roads.attr[i]&(BRIDGE|TUNNEL)))
    for(const p of roads.courts?.paint.get(i)?.fills??[])faces.push(disk(p.x,p.z,p.r,10))
  return faces
}

test('Въезд на уровень улицы отличается от пролёта над лестницей и тоннеля под ней',()=>{
  const lip=box({x:0,z:0},{x:0,z:1},3,-1,9)
  const road=box({x:0,z:3},{x:1,z:0},2,-12,12)
  assert.ok(overlaps(lip,road,p=>p.x))
  assert.ok(!overlaps(lip,road,()=>6))
  assert.ok(!overlaps(lip,road,()=>-7))
})

test('У всех 119 входов М6 и М9 площадка и парапеты вне асфальта улиц и дворов',async()=>{
  const world=city().forMap(),hits=new Set<string>()
  assert.equal(new Set(walk.doors.map(d=>d.entry.id)).size,119)
  for(const d of walk.doors){
    const parts=footprint(d)
    roads.nearby(d.x,d.z,56,i=>{
      if(roads.len[i]<.08)return
      const faces=asphalt(i)
      if(parts.some(r=>faces.some(f=>overlaps(r,f,p=>roads.levelAt(i,p.x,p.z)))))
        hits.add(d.entry.id+' — '+roads.name(i)+' #'+i)
    })
    await world.load(d,45)
    const local=new Set(parts.flat().flatMap(p=>world.at(p.x,p.z)))
    for(const f of local){
      if(f.kind!==PATH||f.style!==2)continue
      const w=laneWidth(f)/2,p=f.p
      for(let j=2;j<p.length;j+=2){
        const a={x:p[j-2],z:p[j-1]},b={x:p[j],z:p[j+1]},len=distance(a,b)
        if(len<.08)continue
        const u={x:(b.x-a.x)/len,z:(b.z-a.z)/len}
        const faces=[box(a,u,w,0,len),disk(a.x,a.z,w,7),disk(b.x,b.z,w,7)]
        if(parts.some(r=>faces.some(f=>overlaps(r,f,()=>0))))hits.add(d.entry.id+' — проезд '+f.seed)
      }
    }
  }
  assert.deepEqual([...hits],[])
})

test('Зарегистрированные вырезы лестниц и павильонов не выходят под полотно',()=>{
  const cuts=new Set([...model.cuts.byCell.values()].flat().filter(c=>c.stairs))
  assert.equal(cuts.size,118)
  for(const {ring,minX,minZ,maxX,maxZ} of cuts){
    // У выреза обход противоположен box. Один вырез под павильоном
    // может обслуживать несколько входов, поэтому проверяем и его.
    const rim=Array.from({length:ring.length/2},(_,i)=>({x:ring[2*i],z:ring[2*i+1]})).reverse()
    roads.nearby((minX+maxX)/2,(minZ+maxZ)/2,56,i=>{
      if(roads.len[i]<.08)return
      assert.ok(!asphalt(i).some(f=>overlaps(rim,f,p=>roads.levelAt(i,p.x,p.z))),
        'Вырез у '+minX+', '+minZ+' на дороге '+i)
    })
  }
})

test('Профсоюзная. Архивный ключ, уличная модель, вырез, порог и старт у всех шести лестниц',async()=>{
  const world=city(),doors=walk.doors.filter(d=>d.entry.station==='profsoyuznaya')
  assert.deepEqual(doors.filter(d=>d.entry.marker).map(d=>d.entry.seed),[55218,18216,55206,17147])
  assert.equal(doors.length,6)
  for(const d of doors){
    const e=d.entry,p=mouths.get(e.seed)!,node=e.marker??e,u=dir(e.inside.heading),start=walk.start(e)
    await world.load(d,30)
    assert.equal(streetEntrance(node.x,node.z,e.seed)?.id,e.id)
    assert.equal(metro.entrance(start.x,start.z),e)
    assert.ok(distance(e,p.top)<1e-6&&distance(d,p.top)<1e-6,e.id)
    assert.ok(distance(start,{x:d.x-2.15*u.x,z:d.z-2.15*u.z})<1e-6,e.id)
    assert.ok(!world.blocked(start.x,start.z,.31)&&model.cuts.blocked(d.x+u.x,d.z+u.z),e.id)
    assert.equal(d.half,2.16)
    const blocked=(x:number,z:number,r:number)=>world.blocked(x,z,r)
    for(const side of [-d.half,0,d.half]){
      const at=(t:number)=>({x:d.x+t*d.ux+side*d.uz,z:d.z+t*d.uz-side*d.ux,y:d.y})
      const hit=crossMetroDoor(doors,at(d.street-.05),at(d.street+.05),false,metro,blocked)
      assert.equal(hit?.door,d,e.id)
      assert.equal(crossMetroDoor(doors,hit!,{...at(d.hall-.05),y:hit!.y},true,metro,blocked)?.door,d,e.id)
    }
  }
  // Архивная точка находится на полосе и больше не активирует E на дороге.
  assert.equal(metro.entrance(-3660.3,8105.9),undefined)
})
