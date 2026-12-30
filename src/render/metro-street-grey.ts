import {distance} from '../math.ts'
import type {MetroEntrance} from '../world/metro.ts'
import {shallowEntrances} from '../world/metro-south.ts'
import {relief} from '../world/relief.ts'
import {Elevation} from './architecture.ts'
import {FELT,LIT,METAL,SLABS,type Batch} from './batch.ts'
import {southMouth} from './metro-south.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

const frame=0x516065,sky=0x90a7a9
function sign(a:Elevation,e:MetroEntrance,plates:Address[],h:number){
  a.box(0,h,-.14,4.59,.48,.21,0x243f58)
  a.sign(plates,0,a.b.level!+h+.025,-.015,4.48,.42,e.name.toUpperCase(),'#243f58','#fffbe7')
  for(const s of [-1,1]){
    a.beam(s*.83,h+.63,0,s*.51,h+1.73,0,.224,0xd22922)
    a.beam(s*.51,h+1.73,0,0,h+.77,0,.224,0xd22922)
  }
}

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
  sign(a,e,plates,2.64)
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
    b.strip(e.x,e.z,edge.x,edge.z,.014,.014,stairs?2*stairs.half+.54:5.25,0xcac1ab,SLABS,1,.46)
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
    const l=distance(stairs.top,stairs.bottom),w=stairs.half+.14
    for(const k of [-1,1]){
      const x=k*w
      for(let j=0;j<=4;j++)a.box(x,.83,-j*l/4,.11,2.24,.11,frame)
      a.box(x,2.53,-l/2,.12,.08,l,frame)
    }
    a.box(0,2.93,-l/2,2*w+.42,.21,l+.86,frame,sky)
    a.ledge(0,2.91,-l/2,2*w+.36,.03,l+.84,0xc9c6b7)
    a.panel(0,1.05,-l,2*w,1.87,sky,METAL,5,1)
    a.panel(0,2.72,-l+.02,2.46,.11,0xfdf6d8,LIT)
    sign(a,e,plates,2.5)
  }
  b.level=level
}
