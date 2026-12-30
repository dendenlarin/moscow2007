import {distance} from '../math.ts'
import type {MetroEntrance} from '../world/metro.ts'
import {shallowEntrances} from '../world/metro-south.ts'
import {relief} from '../world/relief.ts'
import {Elevation} from './architecture.ts'
import {FELT,SLABS,type Batch} from './batch.ts'
import {canopySign,streetCanopy} from './metro-entrance.ts'
import {southMouth} from './metro-south.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

const frame=0x516065

// У северного павильона в плане восемь граней. У южного витраж
// скруглён, по центру остекления оставляем свободную группу дверей.
function rotunda(a:Elevation,e:MetroEntrance,d:Pick<Decor,'obstacles'>,plates:Address[]){
  const b=a.b,n=e.seed===15710?8:16,r=16/Math.cos(Math.PI/n)
  const ring:number[]=[]
  const edge=(i:number)=>{
    const t=(2*i-1)*Math.PI/n
    return a.at(r*Math.sin(t),r*Math.cos(t)-16)
  }
  for(let i=0;i<n;i++){
    const p=edge(i),q=edge(i+1),len=distance(p,q)
    ring.push(p.x,p.z)
    const v=new Elevation(b,(p.x+q.x)/2,(p.z+q.z)/2,Math.atan2(p.z-q.z,q.x-p.x))
    const panel=(x:number,w:number)=>{
      v.box(x,-1.34,0,w,1.77,.27,0x665954)
      v.glass(x,.43,0,w,3.98,Math.ceil(w/1.49),2,0x53757b)
      v.box(x,2.38,.05,w,.08,.105,frame)
    }
    if(i===0){
      const w=(len-4.66)/2
      for(const k of [-1,1]){
        panel(k*(2.33+w/2),w)
        v.box(k*2.35,0,0,.17,3.29,.38,frame)
      }
      v.box(0,3.24,0,4.72,1.2,.23,0x3f585d)
      v.ledge(0,3.12,.7,6.6,.19,1.92,0xb6b8ad)
    }else panel(0,len)
    v.box(-len/2,0,0,.17,4.55,.18,0xc3bbaa)
    v.box(0,4.39,0,len+.28,.62,.56,0xc3bbaa)
    v.box(0,5.01,0,len+.42,.13,.8,frame)
    const axis=v.at(0,-.45)
    d.obstacles.push({x:axis.x,z:axis.z,w:len+.08,d:.72,heading:-v.turn})
  }
  b.plane(ring,5.04,0x545c5c,FELT)
  for(const s of [-1,1]){
    const face=a.at(s*2.28,-.48,s*Math.PI/2)
    face.glass(0,.1,0,.92,2.27,1,1,0x5c7579)
    face.box(0,.89,0,.93,.079,.095,0xc3bbaa)
    face.box(-s*.45,.03,0,.074,2.36,.095,frame)
  }
  canopySign(a.at(0,1.52),3.12,e.name,plates)
}

// Все корпуса и навесы входят в общий буфер квартала.
export function greyEntrances(b:Batch,key:number,d:Pick<Decor,'props'|'obstacles'>,plates:Address[]){
  const sites=shallowEntrances(relief,key)
  if(!sites)return
  const level=b.level
  for(const {e,stairs} of sites){
    const a=new Elevation(b,e.x,e.z,-e.inside.heading)
    // Короткая площадка у верхней ступени повторяет уклон тротуара.
    const edge=a.at(0,2.38)
    b.level=null
    const start=stairs?a.at(0,.96):a
    b.strip(start.x,start.z,edge.x,edge.z,.014,.014,stairs?2*stairs.half+.54:5.25,0xcac1ab,SLABS,1,.46)
    if(!stairs){
      b.level=e.inside.y
      rotunda(a,e,d,plates)
      continue
    }
    const covered=e.station!=='otradnoe'
    // Знак над входом заменяет типовую стойку у нижней ступени.
    southMouth(b,stairs,d,!covered)
    if(!covered)continue
    b.level=stairs.top.y
    streetCanopy(a,stairs.half,distance(stairs.top,stairs.bottom),false,e.name,plates)
  }
  b.level=level
}
