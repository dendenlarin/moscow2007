import type * as T from 'three'
import {angleDiff,clamp,dist2,mix,segmentDistance2,type Vec} from '../math.ts'
import {ground,relief} from '../world/relief.ts'
import {makePerson,poseImpactPerson,posePerson,poseWaitingPerson} from '../models/street.ts'
import {makeYardBall,poseYardBall} from '../models/yard-ball.ts'
import {movingCar,pedestrianImpact,type PedestrianImpact,type ImpactCar,type ImpactDriver} from '../game/pedestrian-impact.ts'
import type {WalkerLine,Prop,Parked,Plant} from './streets.ts'
import {clearWalk} from './sidewalk.ts'
import type {Stage} from './stage.ts'

/** Ограды и контуры проверены при сборке карты. Проёмы лестниц зависят
 * от рельефа и регистрируются уже при загрузке города. */
export function localWalks(lines:WalkerLine[],at:Vec,cars:Parked[],props:Prop[],trees:Plant[]){
  let n=0
  for(const line of lines){
    const {a,b,kind}=line
    if(dist2(a,at)>144**2&&dist2(b,at)>144**2)continue
    const end=kind==='wait'?a:b,radius=kind==='pair'?.83:.35
    // Уличные линии без kind тоже проходят мимо спусков. Парапет выступает
    // за край выреза до 30,5 см (15 см порога и 15,5 см навершия).
    if(kind!=='game'&&Math.abs(line.y??0)<.45&&relief?.cuts.nearStairs(a.x,a.z,end.x,end.z,radius+.31))continue
    if(kind&&kind!=='game'){
      const hit=(p:Vec,r:number)=>{
        if(Math.abs(p.x-a.x)>52||Math.abs(p.z-a.z)>52)return false
        return segmentDistance2(p.x,p.z,a.x,a.z,end.x,end.z)<(r+radius)**2
      }
      if(cars.some(c=>hit(c,2.52))||trees.some(t=>hit(t,t.type===8?.42:.21)))continue
      if(props.some(p=>hit(p,p.kind==='stop'?(kind==='wait'?.55:2.55):
        p.kind==='flowers'||p.kind==='kiosk'?2.28:p.kind==='bench'||p.kind==='metro'?1.1:.25)))continue
    }
    // На границе квартала линия может встретить предмет или машину соседа.
    if(!kind&&!clearWalk(line,{props,cars,plants:trees}))continue
    lines[n++]=line
  }
  lines.length=n
  lines.sort((l,r)=>dist2(l.a,at)+dist2(l.b,at)-dist2(r.a,at)-dist2(r.b,at))
}

type Shadows={add(x:number,y:number,z:number,turn:number,w:number,d:number,tint:number):void}
type Reaction={line:WalkerLine;slot:number;hit:PedestrianImpact;elapsed:number}

/** Пулы разделены по одежде. При смене улицы кости и буферы остаются
 * на месте, даже если изменился порядок загрузки домов. */
export class Residents {
  private people:T.Group[][]=Array.from({length:8},()=>[])
  private games:T.Group[][]=Array.from({length:3},()=>[])
  private used=new Uint8Array(8)
  private matches=new Uint8Array(3)
  private active:T.Group[]=[]
  private nearby:(ImpactCar|ImpactDriver)[]=[]
  private reactions:Reaction[]=[]
  private take(stage:Stage,id:number,match=false){
    const list=match?this.games[id]:this.people[id]
    const slot=match?this.matches[id]++:this.used[id]++
    let obj=list[slot]
    if(!obj){
      obj=list[slot]=match?makeYardBall(id*2):makePerson(id)
      stage.scene.add(obj)
    }
    this.active.push(obj)
    obj.visible=true
    return obj
  }

  // Пересортировка кварталов меняет место в пуле, но сохраняет сам WalkerLine.
  // У пары две независимые реакции. До конца подъёма и возврата повторный удар исключён.
  private contact(stage:Stage,line:WalkerLine,slot:number,x:number,z:number,rotation:number,
    vx:number,vz:number,dt:number,limit:number){
    for(let i=0;i<this.reactions.length;i++){
      const state=this.reactions[i]
      if(state.line!==line||state.slot!==slot)continue
      const active=state.hit.advance(state.elapsed,x,z,rotation)
      state.elapsed=0
      if(active)return state.hit
      this.reactions.splice(i,1)
      return
    }
    if(this.reactions.length>=limit)return
    for(const car of this.nearby){
      // Машина игрока обновляется шагами 1/120 с. В одном кадре может
      // оказаться ещё и остаток предыдущего шага, особенно на частоте 90 Гц.
      const span='vx' in car?dt+1/120:dt
      const hit=pedestrianImpact(x,z,line.y??.04,vx,vz,car,span)
      if(!hit)continue
      if(stage.city.world&&Math.abs(line.y??0)<.45)hit.limitTravel(stage.city.world)
      hit.advance(0,x,z,rotation)
      this.reactions.push({line,slot,hit,elapsed:0})
      return hit
    }
  }

  update(stage:Stage,at:Vec,time:number,shadows:Shadows,dt=0,car?:ImpactCar,traffic?:readonly ImpactDriver[],friends?:readonly ImpactCar[]){
    for(const obj of this.active)obj.visible=false
    this.active.length=0
    this.used.fill(0)
    this.matches.fill(0)
    const low=stage.lowDetail,radius=low?55:76,limit=low?3:6
    const cutoff=stage.night*.68+stage.rain*.13
    let budget=low?17:31,games=stage.playtime?(low?1:3):0
    // Удаляем реакции выгруженных маршрутов, не удерживая старые кварталы.
    for(let i=this.reactions.length-1;i>=0;i--){
      if((this.reactions[i].elapsed+=dt)>.5)this.reactions.splice(i,1)
    }
    this.nearby.length=0
    if(dt>0){
      if(car&&movingCar(car))this.nearby.push(car)
      if(friends)for(const c of friends)if(movingCar(c)&&dist2(c,at)<(radius+13)**2)this.nearby.push(c)
      if(traffic)for(const c of traffic){
        if(movingCar(c)&&dist2(c,at)<(radius+13)**2)this.nearby.push(c)
      }
    }
    for(const line of stage.city.walkers){
      if(!budget&&!games)break
      const {kind,phase}=line
      if(kind==='game' ? !games : !budget||phase<cutoff)continue
      const {a,b,style}=line
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
      if(len<.1||dist2(a,at)>(radius+len)**2)continue
      if(kind==='game'){
        const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5
        if((at.x-x)**2+(at.z-z)**2>radius*radius)continue
        games--
        const obj=this.take(stage,style%3,true),c=dx/len,s=dz/len
        obj.position.set(x,0,z)
        obj.rotation.y=Math.atan2(-dz,dx)
        poseYardBall(obj,time+phase*18,clamp(len*.5,2.4,5),
          (u,v)=>ground(x+u*c-v*s,z+u*s+v*c)-.018)
        for(let i=0;i<3;i++){
          const p=obj.children[i].position,scale=i===2?.35:1
          shadows.add(x+c*p.x-s*p.z+.11*scale,-.009,z+s*p.x+c*p.z-.12*scale,.69,.65*scale,1.19*scale,0x211c1a)
        }
        continue
      }
      const waiting=kind==='wait'
      const pair=kind==='pair'&&budget>=2
      const pace=1.03+.49*phase,walk=len/pace,leg=walk+.95
      const t=(phase*2*leg+time)%(2*leg),u=t%leg,back=t>=leg
      // Небольшая остановка перед разворотом, без мгновенного скачка на 180°.
      const k=clamp(u/walk,0,1),along=waiting?0:back?1-k:k
      const x=mix(a.x,b.x,along),z=mix(a.z,b.z,along)
      if((x-at.x)**2+(z-at.z)**2>radius*radius)continue
      const pivot=clamp((u-walk)/.95,0,1)
      const yaw=Math.atan2(dx,-dz)+(waiting?.16*Math.sin(phase*31):
        (Number(back)+pivot*pivot*(3-2*pivot))*Math.PI)
      const speed=waiting?0:pace*clamp(Math.min(u,walk-u)*4,0,1)
      const velocity=waiting||u>=walk?0:(back?-pace:pace)/len
      for(let j=0;j<=(pair?1:0);j++){
        const id=j?1+(style+2)%7:style
        const side=pair?(j?.448:-.448):0
        const px=x-dz*side/len,pz=z+dx*side/len
        const rotation=-yaw+(pair?.08*Math.sin(time+j+id):0)
        const hit=this.nearby.length||this.reactions.length?
          this.contact(stage,line,j,px,pz,rotation,dx*velocity,dz*velocity,dt,limit):undefined
        const obj=this.take(stage,id)
        if(waiting)poseWaitingPerson(obj,time,phase)
        else posePerson(obj,time*pace*4.06+id+phase*6,speed)
        const ox=hit?.x??px,oz=hit?.z??pz,level=line.y??.04
        obj.position.set(ox,ground(ox,oz)+level+(hit?.height??0),oz)
        obj.rotation.set(0,hit?.rotation??rotation,0,'YXZ')
        let flat=0
        if(hit){
          poseImpactPerson(obj,hit,id%2?1:-1)
          if(hit.flight&&!hit.returning){
            // Лежащую фигуру наклоняем по рельефу вдоль и поперёк спины.
            flat=hit.fall*(1-hit.rise)
            const weight=flat*Math.max(0,1-hit.height*4)
            if(weight>0){
              const u=hit.dx*.5,v=hit.dz*.5
              obj.rotation.x=weight*Math.atan(ground(ox-u,oz-v)-ground(ox+u,oz+v))
              obj.rotation.z=weight*Math.atan(ground(ox+v,oz-u)-ground(ox-v,oz+u))
            }
          }
        }
        const shadowTurn=flat ? .69+flat*angleDiff(.69,-obj.rotation.y) : .69
        shadows.add(ox+.19*(1-flat),Math.max(.055,level+.015),oz-.18*(1-flat),shadowTurn,
          .76+.38*flat,1.51+flat,0x1b2020)
        budget--
      }
    }
  }
}
