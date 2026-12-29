import type {InstancedMesh,Matrix4} from 'three'
import {mix} from '../math.ts'
import {trackOffset,type Metro,type MetroBlock,type MetroRoom,type MetroSection,
  type MetroStation,type MetroTrain} from '../world/metro.ts'
import {pierInner,pierOuter,railHalf} from '../world/metro-north.ts'
import {bridgeZ,bridgeHalf,hallNorth,hallSouth,hallEnd,islandHalf,
  transverse,transverseLevel} from '../world/metro-tretyakov.ts'
import {Elevation} from './architecture.ts'
import {LIT,PLAIN,tint,type Batch,type P3} from './batch.ts'

type Signs={put(x:number,y:number,z:number,angle:number,w:number,h:number,text:string,bg?:string,ink?:string):void}
type Tracks=(b:Batch,a:MetroSection,d:MetroSection,covered:boolean)=>void
const sides=[-1,1] as const
const metal=0x9b9e97,iron=0x343735,lamp=0xfff6d2,bronze=0x906547
export const tretyakovFinish={
  tretyakovskaya:{marble:0xe7e2d7,floor:0x898786,inlay:0x914838,wall:0xd9b39f,band:0x99624c,base:0x292a2c}
}

// Две створки каждого проёма есть с обеих сторон. Нечётные экземпляры
// закрыты. Меняем активный борт в пути, когда все двери уже закрыты.
export function metroDoorPair(left:InstancedMesh,right:InstancedMesh,tmp:Matrix4,car:Matrix4,
  index:number,train:MetroTrain,distance:number,doors:number){
  const reverse=train.from.id==='tretyakovskaya'&&train.side===-1&&distance<train.tunnel.length/2
  for(let i=0;i<2;i++){
    const opposite=reverse?i===0:i===1
    const x=opposite?-2.66:0,slide=i?0:.68*doors
    left.setMatrixAt(2*index+i,tmp.multiplyMatrices(car,tmp.makeTranslation(x,0,-slide)))
    right.setMatrixAt(2*index+i,tmp.multiplyMatrices(car,tmp.makeTranslation(x,0,slide)))
  }
}

function strip(b:Batch,x:number,u:number,y:number,a:number,d:number,c:number,tile=PLAIN){
  if(x>u)[x,u]=[u,x]
  b.quad([x,y,a],[x,y,d],[u,y,d],[u,y,a],c,tile)
}

// В месте лестницы над боковым залом свод опускается под ступени.
// Со стороны центрального зала проём, наоборот, поднимается над ними.
function vault(b:Batch,x:number,r:number,y:number,h:number,a:number,d:number,shade:number,
  bridge?:MetroRoom,above=false){
  const n=14,p=bridgeZ-bridgeHalf,q=bridgeZ+bridgeHalf
  const at=(i:number,z:number,cut=false):P3=>{
    const u=x-r*Math.cos(i*Math.PI/n),v=y+3.3+h*Math.sin(i*Math.PI/n)
    if(!cut||!bridge)return [u,v,z]
    const level=transverseLevel(bridge,u)!
    return [u,above?Math.max(v,level+3.09):Math.min(v,level-.24),z]
  }
  const color=(i:number)=>tint(shade,.74+.34*Math.sin(i*Math.PI/n))
  for(let i=0;i<n;i++){
    const span=(l:number,r:number,cut=false)=>b.quad(at(i,l,cut),at(i,r,cut),
      at(i+1,r,cut),at(i+1,l,cut),color(i),PLAIN,1,1,0,0,color(i+1))
    if(!bridge){span(a,d);continue}
    span(a,p);span(p,q,true);span(q,d)
    for(const z of [p,q]){
      const m=at(i,z),nxt=at(i+1,z),u=at(i,z,true),v=at(i+1,z,true)
      if(m[1]!==u[1]||nxt[1]!==v[1])b.quad(m,nxt,v,u,0xa9a498)
    }
  }
}

// Новые пилоны со скруглёнными торцами, старые расширяются к карнизу.
function pylon(b:Batch,p:MetroBlock,north:boolean,side:number){
  const {x,y,z,w,d}=p,base=tretyakovFinish.tretyakovskaya
  const r=north?.65:.035,u=w/2,v=d/2
  const ring=[[u-r,v],[u,v-r],[u,-v+r],[u-r,-v],[-u+r,-v],[-u,-v+r],[-u,v-r],[-u+r,v]]
  const face=(low:number,high:number,spread:number,c:number)=>{
    for(let i=0;i<ring.length;i++){
      const [a,k]=ring[i],[m,t]=ring[(i+1)%ring.length]
      b.quad([x+a,y+low,z+k],[x+m,y+low,z+t],[x+m*spread,y+high,z+t],
        [x+a*spread,y+high,z+k],tint(c,.87+.08*Math.sin(z+i)),PLAIN,1,1,0,0,c)
    }
  }
  face(0,.18,1,base.base)
  face(.18,2.4,1,north?0xe9e5db:0xd6d6d2)
  face(2.4,3.3,north?1:1.16,base.marble)
  for(const k of sides){
    const a=x+k*(u+(north?.028:.18))
    b.box(a,y+3.16,z,.11,.13,d-.24,north?bronze:metal)
    strip(b,a-.061,a+.061,y+3.155,z-v+.13,z+v-.13,lamp,LIT)
  }
  if(north){
    for(const k of sides)b.box(x+side*(u+.016),y+2.35,z+k*(v-.78),.05,.78,.054,0xc0ad95)
  }
}

// Собственное бронзовое панно с палитрой и кистью. Без портретов,
// изображений из галереи или переноса реальных рельефов.
function palette(b:Batch,x:number,y:number,z:number,side:number){
  const f=new Elevation(b,x,z,-side*Math.PI/2)
  f.disk(0,y,0,.91,0x523e33,.93,16)
  f.disk(0,y,.024,.84,bronze,.85,16)
  f.arc(0,y,.045,.78,.03,0xcdab77,.8,0,2*Math.PI,16)
  f.disk(-.1,y,.05,.51,0xb38a5b,.41,12)
  f.disk(.14,y-.16,.07,.111,0x694930,.09,8)
  for(const [u,v] of [[-.43,.03],[-.26,.21],[-.04,.24],[.18,.15]])f.disk(u,y+v,.07,.066,0x6a4835,.067,7)
  f.beam(-.21,y-.6,.095,.46,y+.39,.095,.054,0xe4c084)
  f.beam(.46,y+.39,.095,.54,y+.54,.095,.1,0x664a37)
}

function sign(b:Batch,signs:Signs,x:number,y:number,z:number,w:number,text:string,angle:number){
  const f=new Elevation(b,x,z,angle)
  f.box(0,y+2.48,0,w,.51,.09,iron)
  f.box(0,y+2.48,0,w,.045,.11,0xe7862d)
  for(const k of sides)f.box(k*w*.37,y+2.99,0,.03,.3,.03,metal)
  const [a,,d]=f.pt(0,0,.054)
  signs.put(a,y+2.55,d,angle,w-.04,.4,text,'#243444')
}

function hall(b:Batch,tiles:Batch,signs:Signs,s:MetroStation,c:number,bridge:MetroRoom,destination:string){
  const north=c===hallNorth,{halfLength:l,y}=s,f=tretyakovFinish.tretyakovskaya
  const wall=islandHalf+1.47+2.55,inner=north?1:-1
  const floor=north?0x9d8b81:0x878789
  strip(b,c-pierOuter,c+pierOuter,y,-hallEnd,hallEnd,floor)
  vault(b,c,pierInner,y,2.45,-hallEnd,hallEnd,0xf0ebdf,bridge,true)
  // Узкие поперечные тяги по своду северного зала.
  if(north)for(const p of s.blocks){
    if(p.kind!=='column'||p.x<c||p.x>c+pierOuter)continue
    const rib=(i:number,d:number):P3=>[c-pierInner*Math.cos(i*Math.PI/14),
      y+3.26+2.45*Math.sin(i*Math.PI/14),p.z+d]
    for(let i=0;i<14;i++)b.quad(rib(i,-.071),rib(i,.071),rib(i+1,.071),rib(i+1,-.071),0xc7b99f)
  }
  for(const side of sides){
    const toward=side===inner,edge=c+side*wall,x=c+side*islandHalf,pier=c+side*pierOuter
    const mid=(edge+pier)/2
    strip(b,pier,x,y,-l,l,north?0xab9287:0x999995)
    strip(b,x-side*.77,x-side*.55,y+.012,-l,l,north?0x853d34:0x434342)
    strip(b,x-side*.23,x,y+.012,-l,l,0xf7edd0)
    strip(b,c+side*1.72,c+side*2.08,y+.01,-hallEnd,hallEnd,north?f.inlay:0x666766)
    vault(b,mid,(wall-pierOuter)/2,y,1.55,-l,l,0xeae6dc,toward?bridge:undefined)
    const inside=c+side*pierInner
    if(toward){
      strip(b,inside,pier,y+3.3,-hallEnd,bridgeZ-bridgeHalf,f.marble)
      strip(b,inside,pier,y+3.3,bridgeZ+bridgeHalf,hallEnd,f.marble)
    }else strip(b,inside,pier,y+3.3,-hallEnd,hallEnd,f.marble)
    const row=s.blocks.filter(o=>o.kind==='column'&&Math.abs(o.x-(c+side*(pierInner+pierOuter)/2))<.01)
    for(const [i,p] of row.entries()){
      pylon(b,p,north,side)
      if(i%3===0)signs.put(pier+side*.025,y+1.45,p.z,side*Math.PI/2,2.68,.37,
        side===1?'←  ВЫХОД В ГОРОД':'ВЫХОД В ГОРОД  →')
      if(!i)continue
      const prev=row[i-1],a=prev.z+prev.d/2,d=p.z-p.d/2,z=(a+d)/2
      if(toward&&Math.abs(z-bridgeZ)<.1)continue
      const arch=(i:number,x:number):P3=>[x,y+2.48+.82*Math.sin(i*Math.PI/8),z-(d-a)*.5*Math.cos(i*Math.PI/8)]
      for(let j=0;j<8;j++){
        b.quad(arch(j,inside),arch(j+1,inside),arch(j+1,pier),arch(j,pier),0xd6d1c5)
        for(const u of [inside,pier]){
          const a=arch(j,u),d=arch(j+1,u)
          b.quad(a,d,[u,y+3.3,d[2]],[u,y+3.3,a[2]],f.marble)
        }
      }
    }
    b.quad([x,y-1.35,-l],[x,y-1.35,l],[x,y,l],[x,y,-l],0x383537)
    b.quad([edge,y-1.35,-l],[edge,y-1.35,l],[edge,y+.39,l],[edge,y+.39,-l],f.base)
    if(!north){
      const u=edge-side*.012
      b.quad([u,y,-l],[u,y,l],[u,y+.39,l],[u,y+.39,-l],0xb99281)
      b.quad([u-side*.01,y+.18,-l],[u-side*.01,y+.18,l],
        [u-side*.01,y+.24,l],[u-side*.01,y+.24,-l],0x707b68)
    }
    const tone=north?f.wall:0xd7d6d1
    tiles.quad([edge,y+.39,-l],[edge,y+.39,l],[edge,y+3.3,l],[edge,y+3.3,-l],
      tint(tone,.76),PLAIN,2*l/1.26,3,0,0,tone)
    for(const z of [-60,-30,0,30,60]){
      signs.put(edge-side*.03,y+1.24,z,-side*Math.PI/2,8.52,.62,s.name.toUpperCase(),'#e8e2d6','#352d2b')
      if(north)palette(b,edge-side*.025,y+1.77,z+12,side)
    }
    for(let z=-76;z<=76;z+=4){
      if(toward&&Math.abs(z-bridgeZ)<4)continue
      const u=c+side*7.42
      strip(b,u-.16,u+.16,y+4.49,z-1.87,z+1.87,lamp,LIT)
    }
    for(const z of [-l,l]){
      b.quad([edge,y+3.38,z],[x,y+3.38,z],[x,y+4.85,z],[edge,y+4.85,z],0xbcb7aa)
      b.quad([pier,y,z],[pier,y+4.85,z],[x,y+4.85,z],[x,y,z],0xcac6b9)
      b.triangle([edge,y+.91,z],[edge,y+3.38,z],[edge-side*1.37,y+3.38,z],0xbcb7aa)
      b.triangle([x,y+2.67,z],[x,y+3.38,z],[x+side*.73,y+3.38,z],0xbcb7aa)
    }
    if(side===1)for(const z of [-52,4,52]){
      const u=c+7.13
      for(const k of sides)b.box(u+k*1.08,y+2.99,z,.035,1.64,.035,metal)
      for(const a of [0,Math.PI])signs.put(u,y+2.56,z+.061*Math.cos(a),a,2.96,.4,
        north?destination:'ТОЛЬКО ВЫСАДКА','#243444')
      b.box(u,y+2.48,z,3,.51,.1,iron)
      b.box(u,y+2.48,z,3,.045,.114,0xe7862d)
    }
  }
  // Закрытый восточный торец. Указатели есть только на доступных путях.
  sign(b,signs,c,y,-hallEnd+.075,4.7,north?'СЕВЕРНЫЙ ЗАЛ':'ЮЖНЫЙ ЗАЛ',0)
  const end=hallEnd
  b.quad([c-2.84,y+3.28,end],[c+2.84,y+3.28,end],[c+2.84,y+5.75,end],[c-2.84,y+5.75,end],0xe8dfce)
  signs.put(c,y+3.38,end-.033,Math.PI,5.55,.47,'ВЫХОД В ГОРОД')
  const u=c+inner*.38,angle=north?-Math.PI/2:Math.PI/2
  sign(b,signs,u,y,bridgeZ,3.75,north?'ЮЖНЫЙ ЗАЛ':destination,angle)
  b.box(c+inner*.45,y+3.05,bridgeZ,.08,2.7,bridgeHalf*2,0xe3dccd)
}

function balustrades(b:Batch,r:MetroRoom){
  const {a,b:d,half}=r
  for(const side of sides){
    const x=a.x+side*half/3
    for(const k of sides){
      const u=x+k*railHalf
      b.quad([u,a.y-.06,a.z],[u,d.y-.06,d.z],[u,d.y+.81,d.z],[u,a.y+.81,a.z],
        0x705038,PLAIN,1,1,0,0,0xba9866)
      b.beam([u,a.y+.87,a.z],[u,d.y+.87,d.z],.09,0x2a2927)
    }
    b.beam([x,a.y+.75,a.z],[x,d.y+.75,d.z],railHalf*2,metal)
    for(let i=0;i<10;i++){
      const t=(i+.5)/10,y=mix(a.y,d.y,t),z=mix(a.z,d.z,t)
      b.box(x,y+.8,z,.071,.38,.071,bronze)
      b.box(x,y+1.18,z,.19,.33,.19,lamp)
      b.box(x,y+1.51,z,.21,.03,.21,metal)
    }
  }
}

/** У поперечного марша меняется высота по X. Остальные ступени,
 * касса, турникеты и стены остаются в штатной сборке комнаты. */
export function tretyakovRoom(b:Batch,r:MetroRoom){
  if(!transverse(r)){
    if(r.zone!=='passage'||r.a.x===r.b.x)return false
    const {a,b:d,half:w}=r
    b.quad([a.x-w,a.y,a.z],[a.x+w,a.y,a.z],[d.x+w,d.y,d.z],[d.x-w,d.y,d.z],0xa9a399)
    const h=a.y+r.height
    b.quad([a.x-w,h,a.z],[a.x+w,h,a.z],[d.x+w,h,d.z],[d.x-w,h,d.z],0xd9d3be)
    for(const k of sides)b.beam([a.x+k,h-.12,a.z],[d.x+k,h-.12,d.z],.14,lamp,LIT)
    return true
  }
  const p=r.profile,a=r.a.z-.31,d=r.b.z+.31,bridge=p[0].z===bridgeZ
  for(let j=1;j<p.length;j++){
    if(bridge&&(j===1||j===p.length-1))continue
    const v=p[j-1],u=p[j],n=Math.max(1,Math.round(Math.abs(u.y-v.y)/.155))
    const end=!bridge&&j===p.length-1?u.x-.7:u.x
    const x=(i:number)=>mix(v.x,end,i/n),y=(i:number)=>mix(v.y,u.y,i/n)
    for(let i=0;i<n;i++){
      const h=y(i+.5)
      strip(b,x(i),x(i+1),h,a,d,0xc7bdae)
      if(n===1)continue
      const step=(t:number,l:number,r:number)=>b.quad([x(t),l,a],[x(t),l,d],[x(t),r,d],[x(t),r,a],0x716e67)
      step(i,y(Math.max(0,i-.5)),h)
      if(i===n-1)step(n,h,u.y)
    }
    const h=r.height
    b.quad([v.x,v.y+h,a],[v.x,v.y+h,d],[end,u.y+h,d],[end,u.y+h,a],0xe3dccd)
    for(const side of sides){
      const z=(side===1?a:d)+side*.012,k=z+side*.145
      if(bridge)b.quad([v.x,v.y-.19,z],[end,u.y-.19,z],[end,u.y+h,z],[v.x,v.y+h,z],0xd1c9b9)
      b.beam([v.x,v.y+.9,k],[end,u.y+.9,k],.081,metal)
    }
    if(bridge)b.quad([v.x,v.y-.19,a],[v.x,v.y-.19,d],[end,u.y-.19,d],[end,u.y-.19,a],0x8e887e)
    const count=Math.ceil((end-v.x)/3.2)
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,m=mix(v.x,end,t),l=mix(v.y,u.y,t)+h-.09
      b.beam([m,l,a+.55],[m,l,d-.55],.15,lamp,LIT)
    }
  }
  return true
}

export function tretyakovPlatform(b:Batch,tiles:Batch,signs:Signs,s:MetroStation,metro:Metro,tracks:Tracks){
  if(s.id!=='tretyakovskaya')return false
  const {y,halfLength:l}=s,offset=trackOffset(s)
  const section=(z:number,x=0):MetroSection=>({x,y,z,offset,tx:0,tz:1,distance:z})
  const stub=(x:number,a:number,d:number)=>{
    tracks(b,section(a,x),section(d,x),true)
    const z=a< -l?a:d
    for(const side of sides)b.box(x+side*offset,y-1.35,z,5.1,4.9,.15,0x0b0c11)
  }
  tracks(b,section(-l),section(l),false)
  stub(0,-l-32,-l)
  // На обратных кромках только рельсы и тёмные порталы без указателей.
  tracks(b,section(-l,-offset),section(l,-offset),false)
  stub(-offset,-l-32,-l)
  stub(-offset,l,l+32)
  const bridge=s.rooms.find(r=>transverse(r)&&r.profile[0].z===bridgeZ)!
  const train=metro.trains.find(t=>t.from===s&&t.side===-1)!
  const destination=train.to.name.toUpperCase()
  for(const c of [hallNorth,hallSouth])hall(b,tiles,signs,s,c,bridge,destination)
  for(const r of s.rooms)if(r.zone==='stairs')balustrades(b,r)
  const lobby=s.rooms.find(r=>r.zone==='lobby')!,level=lobby.a.y
  sign(b,signs,0,level,132.8,5.8,'←  6   '+destination,0)
  sign(b,signs,-22.6,level,127.13,5.16,destination,0)
  sign(b,signs,hallSouth,level,127.13,5.03,'ЮЖНЫЙ ЗАЛ',0)
  sign(b,signs,35.4,level,139.2,5.42,'ВЫХОД В ГОРОД',0)
  sign(b,signs,35.4,level,138.8,5.42,'К ПОЕЗДАМ  →',Math.PI)
  sign(b,signs,1.7,level,142,5.38,'К ПОЕЗДАМ  →',Math.PI/2)
  // С первой ступени поворот за стеной не виден. Подвес между
  // светильниками указывает на правый поворот внизу лестницы.
  for(const r of s.rooms)if(transverse(r)&&r.profile[0].z!==bridgeZ){
    const [,a,d]=r.profile
    sign(b,signs,mix(a.x,d.x,.36),mix(a.y,d.y,.36)-.12,a.z,4.1,'К ПОЕЗДАМ  →',-Math.PI/2)
  }
  const door=s.walls.find(w=>w.glass)!
  signs.put(door.a.x+.03,door.a.y+2.46,(door.a.z+door.b.z)/2,Math.PI/2,5.91,.54,
    'Б. ОРДЫНКА  ·  КЛИМЕНТОВСКИЙ ПЕР.')
  return true
}
