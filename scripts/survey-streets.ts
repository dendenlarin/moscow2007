import {inside, segmentDistance2} from '../src/math.ts'
import {CHUNK, HOUSE, PATH, PAVING, laneWidth, type CityData, type Feature} from '../src/world/tiles.ts'
import {GARAGE, SKYBRIDGE, inFeature} from '../src/world/houses.ts'
import {BRIDGE, CELL, LINK, ONE, ROUND, TECHNICAL, TRAM, TUNNEL, roadClass, type Roads} from '../src/world/roads.ts'
import {relief} from '../src/world/relief.ts'

export type Hit = {kind:string, x:number, z:number, key:string, detail:string, street?:string, score:number}
type Report = (r:Hit)=>void
const xy = (x:number,z:number)=>x.toFixed(1)+','+z.toFixed(1)
const groundEdge = (g:Roads,id:number)=>roadClass(g.attr[id])<TECHNICAL &&
  !(g.attr[id]&(BRIDGE|TUNNEL)) && !g.raised(id)

// Параметры пересечений с границами именно нижнего этажа. Продольное
// касание отсекается ниже по расстоянию до стен. Шага дискретизации нет.
function crossing(f:Feature, ax:number,az:number,bx:number,bz:number,margin:number) {
  if(Math.max(ax,bx)<f.minX+margin || Math.min(ax,bx)>f.maxX-margin ||
     Math.max(az,bz)<f.minZ+margin || Math.min(az,bz)>f.maxZ-margin)return
  const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
  if(len<3)return
  const rings=f.arcade?.walls ?? [f.p,...f.holes??[]]
  const ts=[0,1]
  for(const p of rings)for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const u=p[i]-p[j],v=p[i+1]-p[j+1],det=dx*v-dz*u
    if(Math.abs(det)<1e-8)continue
    const a=p[j]-ax,b=p[j+1]-az,t=(a*v-b*u)/det,s=(a*dz-b*dx)/det
    if(t>0&&t<1&&s>=0&&s<=1)ts.push(t)
  }
  ts.sort((a,b)=>a-b)
  let best
  for(let k=1;k<ts.length;k++){
    const length=(ts[k]-ts[k-1])*len
    if(length<3 || best && length<=best.length)continue
    const t=(ts[k]+ts[k-1])*.5,x=ax+t*dx,z=az+t*dz
    if(!inFeature(f,x,z)||relief?.cuts.blocked(x,z))continue
    // Не принимать приподнятый объём за стену. У арок inFeature проверяет
    // отдельные простенки, у замкнутого двора вычитает внутренние кольца.
    if(f.volumes?.length&&!f.volumes.some(v=>v.bottom<=.25&&v.top>=2&&
        inside(x,z,v.p)&&!v.holes.some(h=>inside(x,z,h))))continue
    let clear=true
    for(const p of rings)for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)
      if(segmentDistance2(x,z,p[j],p[j+1],p[i],p[i+1])<margin*margin)clear=false
    if(clear)best={x,z,length}
  }
  return best
}

// Вход в корпус, гараж или шахту не доказывает сквозного проезда.
// Если узел внутри, ищем выход только по однозначному продолжению оси.
function exits(f:Feature,g:Roads,id:number,n:number){
  for(let k=0;k<5;k++){
    if(!inFeature(f,g.x[n],g.z[n]))return true
    if(g.degree(n)!==2)return false
    const j=g.offsets[n],next=g.edges[j]===id?g.edges[j+1]:g.edges[j]
    if(!groundEdge(g,next)||roadClass(g.attr[next])!==roadClass(g.attr[id]))return false
    id=next
    n=g.other(id,n)
  }
  return false
}

function wall(world:CityData,g:Roads,f:Feature){
  let best:Hit|undefined,count=0,chosen=''
  const take=(a:{x:number,z:number,length:number},rank:number,axis:string,street?:string)=>{
    const score=rank+Math.min(14,Math.floor(a.length))
    count++
    if(best&&(score<best.score||score===best.score&&axis>=chosen))return
    chosen=axis
    const kind=rank===80?'street-wall':rank===60?'street-drive-wall':'street-walk-wall'
    best={kind,x:a.x,z:a.z,key:'',street:street||f.house?.street||undefined,score,
      detail:axis+' · внутри стены '+a.length.toFixed(1)+' м'}
  }
  // nearby уже учитывает хранение ребра по середине и вынос до 28 м.
  g.nearby(f.x,f.z,Math.max(f.maxX-f.minX,f.maxZ-f.minZ)*.5,id=>{
    if(!groundEdge(g,id))return
    const a=g.a[id],b=g.b[id],c=roadClass(g.attr[id])
    const rank=c>=10?40:c===7||c===8?60:80
    const hit=crossing(f,g.x[a],g.z[a],g.x[b],g.z[b],rank===80?1.6:rank===60?1.2:.7)
    if(!hit||!exits(f,g,id,a)||!exits(f,g,id,b))return
    take(hit,rank,'ребро '+id+' ('+a+'→'+b+')',g.name(id))
  })

  // at ссылается на один и тот же PATH во всех затронутых ячейках.
  let seen:Set<Feature>|undefined
  for(let i=Math.floor(f.minX/CELL);i<=Math.floor(f.maxX/CELL);i++)
    for(let j=Math.floor(f.minZ/CELL);j<=Math.floor(f.maxZ/CELL);j++)
      for(const path of world.at(i*CELL,j*CELL)){
        if(path.kind!==PATH||path.style>4||path.maxX<f.minX||path.minX>f.maxX||
           path.maxZ<f.minZ||path.minZ>f.maxZ||seen?.has(path))continue
        seen??=new Set()
        seen.add(path)
        const p=path.p,drive=path.style===2
        if(inFeature(f,p[0],p[1])||inFeature(f,p[p.length-2],p[p.length-1]))continue
        for(let k=2;k<p.length;k+=2){
          const hit=crossing(f,p[k-2],p[k-1],p[k],p[k+1],drive?1.2:.7)
          if(!hit||relief?.cuts.nearStairs(p[k-2],p[k-1],p[k],p[k+1],1))continue
          take(hit,drive?60:40,'PATH '+path.style+' #'+path.seed+' @'+xy(p[0],p[1])+' звено '+k/2)
        }
      }
  if(best){
    const addr=[f.house?.street,f.house?.no].filter(Boolean).join(' ')
    const ref=f.seed+'@'+xy(f.x,f.z)+'/'+xy(f.p[0],f.p[1])
    best.key='street-wall:'+ref+':'+addr
    best.detail+=' · '+(addr||'без адреса')+' #'+ref+(count>1?' · звеньев '+count:'')
  }
  return best
}

// Ищем разрыв только между явным съездом и соосным началом PATH 2.
// Размеры раструба как в render/driveways.ts и render/streets.ts.
function entries(world:CityData,g:Roads,id:number,emit:Report){
  const list=g.courts?.entries.get(id)
  if(!list||!groundEdge(g,id)||g.attr[id]&(LINK|ROUND|TRAM))return
  const c=roadClass(g.attr[id]),len=g.len[id]
  if(c<2||c>6||len<1)return
  const a=g.a[id],b=g.b[id],u=(g.x[b]-g.x[a])/len,v=(g.z[b]-g.z[a])/len
  for(const e of list){
    if(e.paired||e.depth||e.at<3||len-e.at<3||Math.abs(e.slope)>.65)continue
    const shoulder=g.name(id).includes('набережная')?2.02:c<=3?5.8:3.1
    const r=(e.side<0&&g.attr[id]&ONE&&c<5?Math.min(shoulder,2.1):shoulder)+.45
    const d=e.side*(g.width[id]*.5+r),t=e.at+r*e.slope
    const x=g.x[a]+u*t-v*d,z=g.z[a]+v*t+u*d,l=Math.hypot(1,e.slope)
    const dx=(u*e.slope-v*e.side)/l,dz=(v*e.slope+u*e.side)/l
    let gap=Infinity,ref=''
    for(const f of world.at(x+7*dx,z+7*dz)){
      if(f.kind!==PATH||f.style!==2)continue
      const p=f.p
      for(const k of [0,p.length-2]){
        const j=k===0?2:k-2,px=p[k]-x,pz=p[k+1]-z
        const h=px*dx+pz*dz-laneWidth(f)*.5
        const vx=p[j]-p[k],vz=p[j+1]-p[k+1]
        if(h<2.5||h>10||h>=gap||Math.abs(px*dz-pz*dx)>.9||
           vx*dx+vz*dz<Math.max(3,.94*Math.hypot(vx,vz)))continue
        gap=h
        ref=f.seed+'@'+xy(p[k],p[k+1])
      }
    }
    if(!ref)continue
    const mx=x+dx*gap*.5,mz=z+dz*gap*.5
    if(world.onPath(mx,mz,.8)||world.onPaving(mx,mz,1)||world.has(mx,mz,PAVING,1)||
       world.blocked(mx,mz,1)||world.onTrack(mx,mz,1)||g.courts?.rampAt(mx,mz)||
       g.courts?.nearest({x:mx,z:mz},1)||g.nearest({x:mx,z:mz},5,i=>i!==id))continue
    emit({kind:'street-entry-gap',x:mx,z:mz,street:g.name(id)||undefined,score:55+Math.floor(gap),
      key:'street-entry-gap:'+ref,detail:'ребро '+id+' съезд @'+xy(x,z)+' → PATH 2 #'+ref+' · зазор по оси '+gap.toFixed(1)+' м'})
  }
}

/** Проверяет загруженный регион и не сохраняет ссылок на тайлы между вызовами. */
export function surveyStreets(world:CityData,roads:Roads,ix:number,iz:number,report:Report):void {
  const x=ix*CHUNK,z=iz*CHUNK
  const found=new Map<string,Hit>()
  const emit=(h:Hit)=>{
    if(h.x<x||h.x>=x+CHUNK||h.z<z||h.z>=z+CHUNK)return
    const prev=found.get(h.key)
    if(!prev||h.score>prev.score||h.score===prev.score&&h.detail<prev.detail)found.set(h.key,h)
  }
  // Даже на шве рассматриваем всю преграду и отдаём её только региону
  // лучшего пересечения. Нужны загруженные соседи, включая диагональные.
  const seen=new Set<Feature>()
  for(let i=x;i<x+CHUNK;i+=CELL)for(let j=z;j<z+CHUNK;j+=CELL)
    for(const f of world.at(i,j)){
      if(f.kind!==HOUSE||f.underpass||f.height<2||(f.house?.flags??0)&(GARAGE|SKYBRIDGE)||
          f.maxX<x||f.minX>=x+CHUNK||f.maxZ<z||f.minZ>=z+CHUNK||seen.has(f))continue
      seen.add(f)
      const h=wall(world,roads,f)
      if(h)emit(h)
    }
  if(roads.courts)roads.nearby(x+CHUNK/2,z+CHUNK/2,CHUNK/2+40,id=>entries(world,roads,id,emit))
  for(const h of [...found.values()].sort((a,b)=>b.score-a.score||(a.key<b.key?-1:1)))report(h)
}
