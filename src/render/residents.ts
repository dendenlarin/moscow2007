import type * as T from 'three'
import {clamp,dist2,mix,segmentDistance2,type Vec} from '../math.ts'
import {ground} from '../world/relief.ts'
import {makePerson,posePerson,poseWaitingPerson} from '../models/street.ts'
import {makeYardBall,poseYardBall} from '../models/yard-ball.ts'
import type {WalkerLine,Prop,Parked,Plant} from './streets.ts'
import type {Stage} from './stage.ts'

/** Ограды и контуры проверены при сборке карты. При обновлении видимых
 * кварталов остаются только фактически выбранные машины, деревья и киоски. */
export function localWalks(lines:WalkerLine[],at:Vec,cars:Parked[],props:Prop[],trees:Plant[]){
  let n=0
  for(const line of lines){
    const {a,b,kind}=line
    if(dist2(a,at)>144**2&&dist2(b,at)>144**2)continue
    if(kind&&kind!=='game'){
      const end=kind==='wait'?a:b
      const hit=(p:Vec,r:number)=>{
        if(Math.abs(p.x-a.x)>52||Math.abs(p.z-a.z)>52)return false
        return segmentDistance2(p.x,p.z,a.x,a.z,end.x,end.z)<(r+(kind==='pair'?.83:.35))**2
      }
      if(cars.some(c=>hit(c,2.52))||trees.some(t=>hit(t,t.type===8?.42:.21)))continue
      if(props.some(p=>hit(p,p.kind==='stop'?(kind==='wait'?.55:2.55):
        p.kind==='flowers'||p.kind==='kiosk'?2.28:p.kind==='bench'||p.kind==='metro'?1.1:.25)))continue
    }
    lines[n++]=line
  }
  lines.length=n
  lines.sort((l,r)=>dist2(l.a,at)+dist2(l.b,at)-dist2(r.a,at)-dist2(r.b,at))
}

type Shadows={add(x:number,y:number,z:number,turn:number,w:number,d:number,tint:number):void}

/** Пулы разделены по одежде. При смене улицы кости и буферы остаются
 * на месте, даже если изменился порядок загрузки домов. */
export class Residents {
  private people:T.Group[][]=Array.from({length:8},()=>[])
  private games:T.Group[][]=Array.from({length:3},()=>[])
  private used=new Uint8Array(8)
  private matches=new Uint8Array(3)
  private active:T.Group[]=[]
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

  update(stage:Stage,at:Vec,time:number,shadows:Shadows){
    for(const obj of this.active)obj.visible=false
    this.active.length=0
    this.used.fill(0)
    this.matches.fill(0)
    const low=stage.lowDetail,radius=low?55:76
    let budget=low?17:31,games=low?1:3
    for(const line of stage.city.walkers){
      const {a,b,phase,style,kind}=line
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
      if(len<.1||dist2(a,at)>(radius+len)**2)continue
      if(kind==='game'){
        if(!stage.playtime||!games)continue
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
      if(budget<=0||phase<stage.night*.68+stage.rain*.13)continue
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
      for(let j=0;j<=(pair?1:0);j++){
        const id=j?1+(style+2)%7:style
        const side=pair?(j?.448:-.448):0
        const px=x-dz*side/len,pz=z+dx*side/len
        const obj=this.take(stage,id)
        obj.position.set(px,ground(px,pz)+(line.y??.04),pz)
        obj.rotation.y=-yaw+(pair?.08*Math.sin(time+j+id):0)
        if(waiting)poseWaitingPerson(obj,time,phase)
        else posePerson(obj,time*pace*4.06+id+phase*6,speed)
        shadows.add(px+.19,.055,pz-.18,.69,.76,1.51,0x1b2020)
        budget--
      }
    }
  }
}
