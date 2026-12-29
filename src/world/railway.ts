import {DATUM,ground,relief} from './relief.ts'
import {clamp,gridKey,segmentDistance2} from '../math.ts'
import {sharedSpans,tramDecks} from './tramways.ts'
import type {Roads} from './roads.ts'

/** Между встречными полосами высота настила зависит от обеих плит.
 * Возле торца звена доля продолжения нарастает плавно. */
export function alongBridge(g:Roads,x:number,z:number,u:number,v:number,length:number){
  const mx=x+u*length/2,mz=z+v*length/2,r=length/2+44
  if(!sharedSpans.some(([a,b,c,d])=>mx>a-215&&mx<c+215&&mz>b-215&&mz<d+215))return
  const lanes:number[]=[]
  g.nearby(mx,mz,r,i=>{
    if(!g.raised(i)||g.below(i))return
    const a=g.a[i],b=g.b[i]
    if(segmentDistance2(mx,mz,g.x[a],g.z[a],g.x[b],g.z[b])<r*r)lanes.push(i)
  })
  if(!lanes.length)return
  return (px:number,pz:number)=>{
    let w=0,sum=0,fade=0
    for(const i of lanes){
      const a=g.a[i],b=g.b[i],dx=g.x[b]-g.x[a],dz=g.z[b]-g.z[a]
      const tx=px-g.x[a],tz=pz-g.z[a],len=g.len[i]
      const d=(tx*dx+tz*dz)/len
      const over=Math.max(0,-d,d-len)
      if(over>=23)continue
      const side=Math.abs(tx*dz-tz*dx)/len
      if(side>=32)continue
      const factor=(1-over/23)*Math.min(1,(32-side)/11)
      const k=factor*factor/(36+side*side)
      // Две поднятые плиты продолжаем по касательной. На склоне
      // постоянная высота за торцом давала излом через каждые 20 м.
      const t=g.y[a]>1&&g.y[b]>1 ? d/len : clamp(d/len,0,1)
      const h=g.level(i,t,px,pz)
      fade=Math.max(fade,Math.min(1,(23-over)/18)*Math.min(1,(32-side)/11))
      sum+=h*k;w+=k
    }
    return w?sum/w*fade:0
  }
}

// Для отдельных пролётов поиск ограничен ячейкой 128 м. Ось нужна и
// при движении машины, и при укладке реальных сегментов архивного пути.
type Arc={ways:number[],x:number,z:number,y:number,u:number,v:number,length:number,dy:number}
const arcs=new Map<number,Arc[]>()
const arcKey=(x:number,z:number)=>gridKey(Math.floor(x/128),Math.floor(z/128))
for(const {ways,axis} of tramDecks)for(let i=1;i<axis.length;i++){
  const [x,z,y]=axis[i-1],[a,b,h]=axis[i]
  const length=Math.hypot(a-x,b-z)
  const arc={ways,x,z,y:y-DATUM,u:(a-x)/length,v:(b-z)/length,length,dy:(h-y)/length}
  for(let m=Math.floor((Math.min(x,a)-14)/128);m<=Math.floor((Math.max(x,a)+14)/128);m++)
    for(let n=Math.floor((Math.min(z,b)-14)/128);n<=Math.floor((Math.max(z,b)+14)/128);n++){
      const key=gridKey(m,n),list=arcs.get(key)??[]
      list.push(arc)
      arcs.set(key,list)
    }
}
function arcDeck(x:number,z:number,radius:number,seed?:number){
  const list=arcs.get(arcKey(x,z))
  if(!list)return
  let best=radius*radius,match:Arc|undefined,side=0,t=0
  for(const a of list){
    if(seed!==undefined&&!a.ways.includes(seed))continue
    // Под Панфиловским мостом проходит нижняя часть того же маршрута.
    if(seed===56539&&x< -8082)continue
    const px=x-a.x,pz=z-a.z,d=px*a.u+pz*a.v
    const u=clamp(d,0,a.length),s=pz*a.u-px*a.v,dist=s*s+(d-u)**2
    if(dist<best){best=dist;match=a;side=s;t=u}
  }
  if(!match)return
  const level=match.y+t*match.dy-ground(x,z)
  if(level>0)return {level,side,ux:-match.v,uz:match.u}
}
export const tramRise=(seed:number,x:number,z:number)=>arcDeck(x,z,13,seed)?.level??0
export const tramRamp=(seed:number,x:number,z:number)=>arcs.get(arcKey(x,z))?.some(a=>a.ways.includes(seed))

// Самостоятельный трамвайный пролёт 26325320 у Загородного путепровода.
// Для покрытия, ограды и колёс применяем одну отметку в метрах.
const x0=-1136.7,z0=6477.3,dx=-69.6,dz=50.1,len=Math.hypot(dx,dz)
export function tramDeck(x:number,z:number){
  if(x> -1128||x< -1215||z<6469||z>6535)return arcDeck(x,z,4)
  const side=((z-z0)*dx-(x-x0)*dz)/len
  const t=((x-x0)*dx+(z-z0)*dz)/(len*len)
  if(t< -6/len||t>1+6/len||Math.abs(side)>4)return
  return {side,level:tramHeight(x,z),ux:-dz/len,uz:dx/len}
}
export function tramHeight(x:number,z:number){
  if(x> -1118||x< -1225||z<6459||z>6546)return arcDeck(x,z,13)?.level??0
  // Шестиметровые переходы на обоих торцах общие у колёс и рельсов.
  const distance=((x-x0)*dx+(z-z0)*dz)/len
  const t=clamp(distance/len,0,1)
  const blend=1-Math.max(0,-distance,distance-len)/6
  if(blend<=0)return 0
  const y=ground(x0,z0)*(1-t)+ground(x0+dx,z0+dz)*t
  const beyond=distance-len*t
  return (y+Math.sin(t*Math.PI)*1.13-ground(x-dx*beyond/len,z-dz*beyond/len))*blend
}

export function railCut(x:number,z:number){
  return relief&&relief.bed(x,z)>.24
}
