import {clamp,dir} from '../math.ts'
import {metroPoint,walls,type MetroPoint,type MetroRoom,type MetroStation} from './metro.ts'
import {kitayCenter,kitayEnd,west,east} from './metro-kitay.ts'

type Height=(x:number,z:number)=>number
function flight(seed:number,mx:number,mz:number,x:number,z:number,run:number,half=1.95,across=false){
  return {seed,mx,mz,x,z,run,half,across}
}
type Flight=ReturnType<typeof flight>

// Узел слоя 30.12.2009 и верх марша в местных координатах станции.
// Один порог на узел. Первые три у Ильинских ворот, остальные на юге.
export const kitayFlights=[
  flight(36802,745.4,-780.7,39,-190,-8.5,1.8),
  flight(37289,732.5,-810.3,54.5,-222,-9,1.9,true),
  flight(36452,694.8,-755.3,-20.5,-193.5,-9),
  flight(31114,836,-350.4,-105.5,225.5,-8.5),
  // На стороне дома 1/4. Более широкий проём попал бы за Солянский тупик.
  flight(31090,991.2,-411.2,61.75,250.25,-8.5,1.3),
  flight(31174,926.5,-435.4,10.5,195,9)
]
export function kitayStreet(x:number,z:number,seed:number){
  const g=kitayFlights.find(f=>f.seed===seed&&Math.abs(f.mx-x)<.15&&Math.abs(f.mz-z)<.15)
  if(!g)return
  const p=kitayCenter,u=Math.cos(p.yaw),v=Math.sin(p.yaw)
  return [{ref:2,seed,x:p.x+u*g.x+v*g.z,z:p.z-v*g.x+u*g.z}]
}
export const kitayCross=211,kitayGate=-10.3
const border=45,height=3.28
const pt=(x:number,y:number,z:number)=>({x,y,z})

// С Маросейки лестница идёт вдоль X. Низ продолжается за
// восточную стенку коридора на два радиуса ног, чтобы не было щели.
function sideStairs(s:MetroStation,g:Flight,street:number,y:number){
  const {x,z,half:w,run}=g,start=border-.7,end=x+.7,u=(start+end)/2
  const profile=[pt(start,y,z),pt(x+run,y,z),pt(x,street,z),pt(end,street,z)]
  const r={zone:'passage' as const,a:pt(u,y,z-w+.31),b:pt(u,street,z+w-.31),half:(end-start)/2,height,profile}
  s.rooms.push(r)
  s.walls=s.walls.flatMap(wall=>{
    const {a,b}=wall
    if(a.x!==border||b.x!==border||a.z>z-w||b.z<z+w)return [wall]
    return [{...wall,b:pt(border,y,z-w)},{...wall,a:pt(border,y,z+w)}]
  })
  for(const k of [-1,1]){
    for(let i=1;i<profile.length;i++){
      const a=profile[i-1],b=profile[i]
      s.walls.push({a:pt(i===1?border:a.x,a.y,z+k*w),b:pt(b.x,b.y,z+k*w),height,glass:false})
    }
  }
  s.walls.push({a:pt(end,street,z-w),b:pt(end,street,z+w),height,glass:false})
}

// Переход идёт по склону. Переломы на свободном участке между
// примыканиями. У каждой лестницы горизонтальная нижняя площадка.
function grade(s:MetroStation,r:MetroRoom,x0:number,x1:number,delta:number){
  const y=r.a.y,sign=Math.sign(r.a.z)
  const lift=(x:number)=>delta*clamp((x-x0)/(x1-x0),0,1)
  // На юге отметка у лент совпадает с отметкой уличного перехода.
  // Их разделяет прямая галерея. Поперечный уклон заканчивается до неё.
  const branch=(p:MetroPoint)=>p.y===y&&p.z*sign>=kitayCross-25
  const at=(p:MetroPoint)=>branch(p)?pt(p.x,y+lift(p.x),p.z):p
  const cuts=[x0,x1].sort((a,b)=>a-b)
  const axis=(a:number,b:number)=>[a,...cuts.filter(x=>a<x&&x<b),b]
  // У перехода профиль поперечный, у остальных комнат уровень
  // сдвигается целиком только на стороне соответствующего тротуара.
  const profile=axis(r.a.x-r.half,r.a.x+r.half).map(x=>pt(x,y+lift(x),(r.a.z+r.b.z)/2))
  Object.assign(r,{profile})
  for(const q of s.rooms){
    if(q===r)continue
    q.a=at(q.a);q.b=at(q.b)
  }
  s.walls=s.walls.flatMap(w=>{
    const {a,b}=w
    if(a.z!==b.z||!branch(a)||!branch(b))return [{...w,a:at(a),b:at(b)}]
    const xs=axis(a.x,b.x)
    return xs.slice(1).map((x,i)=>({...w,a:at(pt(xs[i],y,a.z)),b:at(pt(x,y,b.z))}))
  })
}

export function kitayEntrances(s:MetroStation,ground:Height){
  const top=kitayFlights.map(g=>{
    const p=metroPoint(s,g.x,g.z),y=ground(p.x,p.z),{seed}=g
    const heading=g.across?Math.atan2(-s.tz,-s.tx):Math.atan2(Math.sign(g.run)*s.tx,-Math.sign(g.run)*s.tz)
    s.entrances.push({id:s.id+'-'+seed,station:s.id,name:s.name,seed,...p,
      inside:{...p,y,heading},outside:{...p,y,heading:heading+Math.PI}})
    return y
  })
  const north=top[2]-4.25,eastern=Math.min(top[0],top[1])-4.25
  const south=Math.min(top[4],top[5])-4.25,western=top[3]-4.25
  const passage=(left:number,right:number,a:number,b:number,y:number,zone:'passage'|'lobby'='passage')=>{
    const x=(left+right)/2
    const r={zone,a:pt(x,y,a),b:pt(x,y,b),half:(right-left)/2,height}
    s.rooms.push(r)
    return r
  }
  // С севера обе лестницы выводят в один коридор над путями. Отсюда
  // общий наклон к Маросейке. На юге у каждого зала свой наклон.
  const c=kitayGate,crossing=s.y+5.4,p=metroPoint(s,c-7,-141)
  const lobby=Math.min(north,ground(p.x,p.z)-4.5)
  const stairs=(x:number,y:number,a:number,h:number,b:number,half=2.84)=>{
    s.rooms.push({zone:'stairs',a:pt(x,y,a),b:pt(x,h,b),half,height})
  }
  for(const x of [west,east]){
    stairs(x,s.y,-kitayEnd,crossing,-88)
    stairs(x,s.y,kitayEnd,south,102)
  }
  passage(west-3.68,east+3.68,-95,-88,crossing)
  stairs(c,crossing,-95,lobby,-141,3.78)
  passage(c-7,c+7,-155,-141,lobby,'lobby')
  passage(c-2.84,c+2.84,-155,-kitayCross+3,lobby).b.y=north
  passage(west-3.68,east+3.68,102,114,south,'lobby')
  for(const k of [-1,1])for(const z of [105,111])
    s.blocks.push({kind:'column',x:c+k*3.4,y:south,z,w:.84,d:.84})
  passage(c-2.84,c+2.84,114,kitayCross-3,south)
  const ilyinka=passage(-24,border,-kitayCross-3,-kitayCross+3,north)
  const slavyanskaya=passage(-109,64,kitayCross-3,kitayCross+3,south)
  passage(36,border,-225,-214,north)
  for(const [i,g] of kitayFlights.entries()){
    if(g.across)continue
    const {x,z,run,half}=g,y=z<0?north:south,b=z+run,sign=Math.sign(run)
    const a=pt(x,top[i],z)
    s.rooms.push({zone:'stairs',a,b:pt(x,y,b),half,height})
    // Горизонтальная часть за порогом оставляет место для радиуса ног.
    passage(x-half,x+half,z-sign*.72,z,top[i])
    const to=Math.sign(z)*kitayCross-sign*3
    passage(x-half-.3,x+half+.3,Math.min(b,to),Math.max(b,to),y)
  }
  walls(s)
  grade(s,ilyinka,-4,33,eastern-north)
  grade(s,slavyanskaya,-16,-92,western-south)
  for(const [i,g] of kitayFlights.entries())if(g.across)sideStairs(s,g,top[i],eastern)
}

export function kitayPortals(s:MetroStation){
  return s.entrances.map((e,i)=>{
    const g=kitayFlights[i],k=g.across?g.run:0
    const x=g.x+k,z=g.z+(g.across?0:g.run),p=metroPoint(s,x,z)
    const r=s.rooms.find(q=>q.zone==='stairs'&&q.b.x===x&&q.b.z===z)
    const cross=s.rooms.find(q=>'profile' in q&&Math.abs((q.a.z+q.b.z)/2-z)<.001)
    const bottom={...p,y:(r?.b??cross!.a).y},top={x:e.x,y:e.inside.y,z:e.z},u=dir(e.inside.heading)
    const half=g.half,w=half+.12
    const edge=(t:number,d:number)=>[e.x+t*u.x-d*u.z,e.z+t*u.z+d*u.x]
    const run=Math.abs(g.run)
    return {e,top,bottom,half,ring:[...edge(.15,-w),...edge(.15,w),...edge(run,w),...edge(run,-w)]}
  })
}
