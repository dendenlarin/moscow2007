import {Euler,Vector3} from 'three'
import {metroCars,metroPoint,trackOffset,type MetroStation,type MetroTrain} from '../src/world/metro.ts'
import {edgeZ} from '../src/metro/layout.ts'

export type Portal={s:MetroStation,axis:number,side:number,dir:number}
export function mouths(s:MetroStation):Portal[]{
  const offset=trackOffset(s),tr=s.id==='tretyakovskaya'||s.id==='kitaygorod'
  // Независимая сверка с вызовами tracks в залах, включая вторую пару.
  const paths=tr?[[-2*offset,-1],[-offset,1],[0,-1],[offset,1]]:[[-offset,-1],[offset,1]]
  return paths.flatMap(([axis,side])=>[-1,1].map(dir=>({s,axis,side,dir})))
}

// x растёт от острова, z — вглубь устья. Высота относительно площадки.
export function point({s,axis,side,dir}:Portal,x:number,h:number,z:number){
  const p=metroPoint(s,axis+side*x,dir*((s.plan?edgeZ:s.halfLength)+z))
  return new Vector3(p.x,s.y+h,p.z)
}
export function platformView(p:Portal,range=8){
  const eye=point(p,-2.36,1.36+3.36*.22,-range)
  const target=point(p,0,1.32,0),look=target.clone().sub(eye)
  const rotation=new Euler(Math.atan2(look.y,Math.hypot(look.x,look.z)),Math.atan2(-look.x,-look.z),0,'YXZ')
  return {eye,rotation,fov:66,target}
}

// Как в MetroActors при C и нулевом отклонении взгляда. distance задаёт
// центр состава, а фото привязано к объективу в головном вагоне.
export function cabView(t:MetroTrain,distance:number){
  let a=0,d=t.duration
  for(let i=0;i<32;i++){
    const mid=(a+d)*.5
    if(t.state(mid).distance<distance)a=mid
    else d=mid
  }
  const elapsed=(a+d)*.5,car=t.at(distance+metroCars.at(-1)!)
  const sway=Math.max(0,Math.min(1,Math.min(elapsed-1.35,t.duration-elapsed-1.35)*.27))
  const bob=Math.sin(distance*.6)*sway*.012
  const eye=new Vector3(-.39,1.54+bob,8.12)
    .applyEuler(new Euler(-car.pitch,Math.PI-car.heading,0,'YXZ')).add(car)
  const rotation=new Euler(car.pitch-.122,-car.heading,sway*.004*Math.sin(distance*.16),'YXZ')
  return {eye,rotation,fov:66,elapsed,distance}
}

export function through(t:MetroTrain){
  const lead=metroCars.at(-1)!+8.12
  const exit=(t.from.plan?edgeZ:t.from.halfLength)-lead
  const enter=t.tunnel.length-(t.to.plan?edgeZ:t.to.halfLength)-lead
  return [0,exit-.6,exit+.6,exit+12,t.tunnel.length*.5,enter-14,enter-.6,enter+.6,enter+9]
    .map(distance=>cabView(t,distance))
}

// Самый выраженный поворот на средней половине перегона.
export function bendView(t:MetroTrain){
  const {sections:path,length}=t.tunnel
  let best=-1,at=0
  for(let i=1;i<path.length;i++){
    const a=path[i-1],d=path[i]
    if(a.distance<length*.25||d.distance>length*.75)continue
    const turn=Math.abs(a.tx*d.tz-a.tz*d.tx)/(d.distance-a.distance)
    if(turn>best){best=turn;at=(a.distance+d.distance)*.5}
  }
  return cabView(t,(t.side<0?at:length-at)-metroCars.at(-1)!-8.12)
}
