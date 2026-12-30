import * as T from 'three'
import {mix} from '../math.ts'
import {lobbyWall,lobbyRoom,lobbyFurniture} from './metro-lobbies.ts'
import {metroDoorPair,tretyakovRoom} from './metro-tretyakov.ts'
import {bitzaFinish,bitzaPlatform} from './metro-bitza.ts'
import {yasenevoFinish,yasenevoDecor} from './metro-yasenevo.ts'
import {belyaevoFinish,belyaevoDecor,konkovoPlatform} from './metro-belyaevo.ts'
import {metroCars,metroDoors,metroExtent,trackOffset,type Metro,type MetroRide,type MetroRoom,
  type MetroSection,type MetroStation,type MetroTrain,type MetroWall} from '../world/metro.ts'
import {Batch,LIT,PLAIN,tint,type P3,type Paint} from './batch.ts'
import {northFinish,northPlatform} from './metro-north.ts'
import {southFinish,kaluzhskayaColumn,southDecor} from './metro-south.ts'
import {Elevation} from './architecture.ts'
import {crossRoom,greyFinish,greyPlatform} from './metro-grey.ts'
import {Model} from '../metro/model.ts'
import {lobby} from '../metro/lobby.ts'
import {platform as deepPlatform} from '../metro/hall.ts'

const sides=[-1,1] as const
const steel=0x9ca5a6,iron=0x364043,ivory=0xe7e2ce,light=0xfffce4,orange=0xe58126
const finish={
  ...northFinish,...southFinish,...belyaevoFinish,...yasenevoFinish,...bitzaFinish,...greyFinish,
  akademicheskaya:{marble:0xe6e1d6,floor:0x929597,inlay:0x646c74,wall:0xe8edeb,band:0x72a0be,base:0x242728},
  profsoyuznaya:{marble:0xa6a7a5,floor:0x999997,inlay:0x9d5140,wall:0xf2eee3,band:0xbab5a8,base:0x464745},
  leninsky:{marble:0xe5d6aa,floor:0x96897e,inlay:0x685346,wall:0xe8e6db,band:0xb5a98b,base:0x504840}
}

// Свет на неподвижных поверхностях запекаем в цвет вершин. В видеопамяти
// остаются только позиции, RGB, индексы и, для двух атласов, координаты UV.
function geometry(b:Batch,uv=false){
  const g=new T.BufferGeometry(),color=new Uint8Array(b.size*3)
  for(let i=0;i<b.size;i++){
    const k=3*i,f=b.tile[i]===LIT?1:.87+.09*b.normal[k]+.13*b.normal[k+1]-.07*b.normal[k+2]
    for(let n=k;n<k+3;n++)color[n]=Math.min(255,Math.round(255*f*b.color[n]))
  }
  g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3))
  g.setAttribute('color',new T.Uint8BufferAttribute(color,3,true))
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
  g.setIndex(b.index)
  g.computeBoundingSphere()
  return g
}
function paint(map:T.Texture|null=null){
  return new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map,toneMapped:false})
}
function flat(b:Batch,l:number,r:number,y:number,a:number,d:number,c:Paint,tile=PLAIN,end?:Paint){
  b.quad([l,y,a],[r,y,a],[r,y,d],[l,y,d],c,tile,1,1,0,0,end)
}

// Белая плитка, диагональная раскладка и стыки гладких панелей.
// Одна повторяемая текстура вместо тысяч мелких квадратов на путевых стенах.
function cladding(s:MetroStation){
  const palette=finish[s.id as keyof typeof finish],style='tile' in palette?palette:undefined
  const shade=s.id==='teplystan'||s.id==='yasenevo'?yasenevoFinish[s.id].shade:undefined
  const n=128,bytes=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=(i+j*n)*4
    const joint=style?i%style.tile===0||j%style.tile===0:s.id==='profsoyuznaya'?(i+j)%64<2||(i-j+128)%64<2:
      s.id==='leninsky'?i%64<2||j%32<2:i<1||j<1
    const value=(shade?shade(i,j):joint?165:250)-((i*37+j*97+i*j)%7)
    bytes[k]=bytes[k+1]=bytes[k+2]=value;bytes[k+3]=255
  }
  const texture=new T.DataTexture(bytes,n,n)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipMapLinearFilter
  texture.generateMipmaps=true;texture.needsUpdate=true
  return texture
}

class Signs{
  private b=new Batch()
  private index=new Map<string,number>()
  private context?:CanvasRenderingContext2D
  constructor(low:boolean){
    if(typeof document==='undefined')return
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=low?512:1024
    this.context=canvas.getContext('2d')??undefined
    if(low)this.context?.scale(.5,.5)
  }
  put(x:number,y:number,z:number,angle:number,w:number,h:number,text:string,bg='#193d5e',ink='#fffde9'){
    const ctx=this.context
    if(!ctx)return
    const key=text+bg+ink
    let row=this.index.get(key)
    if(row===undefined){
      row=this.index.size
      this.index.set(key,row)
      const top=row*64
      ctx.fillStyle=bg;ctx.fillRect(0,top,1024,64)
      ctx.font='bold 46px Arial, sans-serif'
      ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillStyle=ink
      ctx.save()
      ctx.translate(512,top+33)
      ctx.scale(Math.min(970/ctx.measureText(text).width,16*h/w),1)
      ctx.fillText(text,0,0)
      ctx.restore()
    }
    new Elevation(this.b,x,z,angle).panel(0,y,0,w,h,0xffffff,LIT,1,60/1024,0,1-(row*64+62)/1024)
  }
  addTo(parent:T.Group){
    if(!this.context||!this.b.size)return
    const map=new T.CanvasTexture(this.context.canvas)
    map.colorSpace=T.SRGBColorSpace
    parent.add(new T.Mesh(geometry(this.b,true),paint(map)))
  }
}

const arch=[[-2.25,-1.34],[-2.47,.62],[-2.28,1.94],[-1.54,2.96],[-.64,3.38],
  [.64,3.38],[1.54,2.96],[2.28,1.94],[2.47,.62],[2.25,-1.34]]

// Общие сечения на стыках сохраняют непрерывность и рельсов, и обделки
// в поворотах. На платформе используем тот же профиль пути без свода.
function tracks(b:Batch,a:MetroSection,d:MetroSection,covered:boolean){
  for(const side of sides){
    const at=(p:MetroSection,x:number,h:number):P3=>{
      const u=side*p.offset+x
      return [p.x+u*p.tz,p.y+h,p.z-u*p.tx]
    }
    const strip=(x:number,y:number,u:number,v:number,c:Paint,end?:Paint)=>
      b.quad(at(a,x,y),at(d,x,y),at(d,u,v),at(a,u,v),c,PLAIN,1,1,0,0,end)
    strip(-2.25,-1.34,2.25,-1.34,0x353639)
    for(const rail of [-.76,.76]){
      strip(rail-.052,-1.08,rail+.052,-1.08,0xaab3b1)
      strip(rail,-1.32,rail,-1.08,0x57534f)
    }
    if(!covered)continue
    // Отсечки по общей пикетной сетке, чтобы шаг шпал не прыгал на стыках.
    const span=d.distance-a.distance
    for(let i=Math.ceil(a.distance);i<d.distance;i++){
      const sleeper=(u:number,t:number):P3=>{
        const m=at(a,u,-1.28),n=at(d,u,-1.28)
        return [mix(m[0],n[0],t),mix(m[1],n[1],t),mix(m[2],n[2],t)]
      }
      const t=(i-a.distance)/span,k=t+.22/span
      b.quad(sleeper(-1.22,t),sleeper(1.22,t),sleeper(1.22,k),sleeper(-1.22,k),0x554d42)
    }
    for(const h of [.31,.44,.57,1.22])strip(-side*2.32,h,-side*2.32,h+.058,0x141920,0x36393b)
    // Прорези кабельных кронштейнов и пикетные полосы повторяются в метрах.
    for(let i=Math.ceil(a.distance/4)*4;i<d.distance;i+=4){
      const t=(i-a.distance)/span
      const ip=(x:number,y:number):P3=>{
        const m=at(a,x,y),n=at(d,x,y)
        return [mix(m[0],n[0],t),mix(m[1],n[1],t),mix(m[2],n[2],t)]
      }
      const x=-side*2.3
      b.beam(ip(x,.18),ip(x,1.34),.043,i%40?0x414348:0xe9c887)
      if(i%120===0){
        const edge=side*1.98
        b.beam(ip(edge,.22),ip(edge,1.23),.28,0x15181b)
        // Передняя сторона щита смещена вдоль пути, огни видны из кабины.
        const alpha=side*.16/span
        const lens=(y:number,c:Paint)=>{
          const p=ip(edge,y),q=at(a,edge,y),r=at(d,edge,y)
          const u=p[0]+alpha*(r[0]-q[0]),v=p[2]+alpha*(r[2]-q[2])
          b.box(u,p[1]-.075,v,.15,.15,.15,c)
        }
        lens(.99,0x50ffab);lens(.71,0x393e3d);lens(.43,0x4e3431)
      }
    }
    strip(side*1.35,-1.13,side*1.58,-1.13,0xa0855f)
    for(let i=1;i<arch.length;i++){
      const [x,y]=arch[i-1],[u,v]=arch[i]
      const shade=i===1||i===9?0x282b30:i===5?0x373a40:0x44464a
      // Тёплая кромка под плафоном и плавное затемнение в середине звена.
      const k=(x+u)*side>2?1.52:1.04
      const lit=tint(shade,k),dark=tint(shade,.61)
      const m=(x:number,h:number):P3=>{
        const p=at(a,x,h),q=at(d,x,h)
        return [mix(p[0],q[0],.54),mix(p[1],q[1],.54),mix(p[2],q[2],.54)]
      }
      const from=m(x,y),to=m(u,v)
      b.quad(at(a,x,y),at(a,u,v),to,from,lit,PLAIN,1,1,0,0,dark)
      b.quad(from,to,at(d,u,v),at(d,x,y),dark,PLAIN,1,1,0,0,lit)
      b.beam(at(a,x*.991,y),at(a,u*.991,v),.066,0x292d32)
    }
    const t=.1,x=side*2.18
    const p=at(a,x,1.64),q=at(d,x,1.64)
    b.beam(p,[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)],.135,0xffd69a,LIT)
  }
}

function platform(b:Batch,tiles:Batch,signs:Signs,s:MetroStation,metro:Metro){
  if(greyPlatform(b,tiles,signs,s,metro,tracks))return
  if(bitzaPlatform(b,tiles,signs,s,tracks))return
  if(konkovoPlatform(b,tiles,signs,s,metro,tracks))return
  if(northPlatform(b,tiles,signs,s,metro,tracks))return
  const palette=finish[s.id as keyof typeof finish],style='tile' in palette?palette:undefined
  const {y,halfLength:l,halfWidth:w}=s,f=finish[s.id as keyof typeof finish],offset=trackOffset(s)
  const wall=offset+2.55,top=y+s.rooms[0].height
  const section=(z:number):MetroSection=>({x:0,y,z,offset,tx:0,tz:1,distance:z})
  tracks(b,section(-l),section(l),false)
  flat(b,-wall,wall,top,-l,l,0xe4ddca)
  // На граните видны светлые дорожки под плафонами и тень между колоннами.
  const shades=[[0,.84],[1.32,1.12],[2.12,.7],[3.38,1.14],[w,.69]]
  for(const z of [-63,0,63]){
    b.box(0,y+2.75,z,3.54,.56,.14,iron)
    for(const dir of sides){
      b.box(dir*1.52,y+3.31,z,.028,.99,.028,steel)
      signs.put(0,y+2.81,z+dir*.077,dir>0?0:Math.PI,3.45,.46,s.name.toUpperCase(),'#2d363d')
    }
    b.box(0,y+2.75,z,3.57,.052,.16,orange)
  }
  for(const side of sides){
    const x=side*w,edge=side*wall
    for(let i=1;i<shades.length;i++){
      const [u,a]=shades[i-1],[v,d]=shades[i]
      b.quad([side*u,y,-side*l],[side*u,y,side*l],[side*v,y,side*l],[side*v,y,-side*l],
        tint(f.floor,a),PLAIN,1,1,0,0,tint(f.floor,d))
    }
    const band=(u:number,v:number,c:Paint)=>flat(b,side*u,side*v,y+.008,side*l,-side*l,c)
    if(!style){band(.87,1.1,f.inlay);band(2.46,2.57,f.inlay)}
    band(w-.62,w-.48,0xfff1c0);band(w-.28,w,0xcec4ae)
    b.quad([x,y-1.35,l],[x,y-1.35,-l],[x,y,-l],[x,y,l],0x383537,PLAIN,1,1,0,0,0x706c64)
    const panel=(low:number,high:number,c:Paint,texture=false)=>{
      const repeat=style?.repeat??(s.id==='akademicheskaya'?1.3:.88),target=texture?tiles:b
      target.quad([edge,y+low,-l],[edge,y+low,l],[edge,y+high,l],[edge,y+high,-l],
        tint(c,.74),PLAIN,l*2/repeat,(high-low)/repeat,0,0,c)
    }
    panel(-1.35,.35,f.base)
    panel(.35,2.88,f.wall,true)
    panel(2.88,3.52,f.band,true)
    panel(3.52,4.32,f.wall,true)
    for(const z of [-60,-30,0,30,60]){
      const name=s.name.toUpperCase().split('').join(' ')
      signs.put(edge-side*.025,y+1.23,z,-side*Math.PI/2,s.id==='leninsky'?10.4:8.55,.65,name,'#e1e1d8','#302f2b')
    }
    // Продольные прогоны, парные полосы света и тёмные пазы под потолком.
    b.box(side*(style?.beam??2.12),top-.36,0,.91,.36,l*2,0xd1cbbf)
    for(const u of style?.lamps??[1.32,3.38]){
      flat(b,side*u-.225,side*u+.225,top-.38,-l,l,0x666762)
      for(let z=-76;z<=76;z+=4)flat(b,side*u-.145,side*u+.145,top-.399,z-1.87,z+1.87,light,LIT)
    }
    const line=metro.trains.find(t=>t.from===s&&t.side===side)
    if(line)for(const z of [-40,0,40]){
      const label=line.to.name.toUpperCase()
      const boardX=side*3.47
      b.box(boardX,y+2.63,z,2.53,.47,.12,iron)
      for(const dx of [-.86,.86])b.box(boardX+dx,y+3.1,z,.026,1.18,.026,steel)
      for(const facing of sides)
        signs.put(boardX,y+2.67,z+facing*.068,facing>0?0:Math.PI,2.48,.38,label,'#262c32')
      b.box(boardX,y+2.63,z,2.58,.045,.15,orange)
    }
    if(!metro.trains.some(t=>t.from===s&&t.side===-side)){
      const end=side*(l+45)
      tracks(b,section(side*l),section(end),true)
      b.quad([-wall,y-1.35,end],[wall,y-1.35,end],[wall,top,end],[-wall,top,end],0x090c11)
    }
    // Перемычка над лестничным проёмом в торце.
    b.quad([-wall,y+3.28,l*side],[wall,y+3.28,l*side],[wall,top,l*side],[-wall,top,l*side],0xbdb9ac)
    signs.put(0,y+3.38,(l-.05)*side,side>0?Math.PI:0,4.14,.55,'ВЫХОД В ГОРОД')
  }
}

function wall(b:Batch,signs:Signs|undefined,w:MetroWall,accent:number){
  const {a,b:d,height}=w
  const at=(t:number,h:number):P3=>[mix(a.x,d.x,t),mix(a.y,d.y,t)+h,mix(a.z,d.z,t)]
  const strip=(low:number,high:number,c:Paint,top:Paint=c)=>
    b.quad(at(0,low),at(1,low),at(1,high),at(0,high),c,PLAIN,1,1,0,0,top)
  strip(-.11,.29,0x53504a)
  if(w.glass){
    strip(.29,2.38,0x8cabae,0xfffce4)
    strip(2.38,height,0x596568)
    for(let i=0;i<=4;i++)b.beam(at(i/4,.22),at(i/4,2.38),.075,iron)
    b.beam(at(0,.94),at(1,.94),.055,steel)
    const [x,y,z]=at(.5,2.47),long=a.z!==d.z
    for(const dir of long?[-Math.PI/2]:[0,Math.PI])
      signs?.put(x+.025*Math.sin(dir),y,z+.025*Math.cos(dir),dir,3.98,.52,'ВЫХОД В ГОРОД')
    return
  }
  strip(.29,1.05,0xb7b4ab,0xe3dece)
  strip(1.05,1.19,accent)
  strip(1.19,height,0xd7d4ca,0xf6f0dc)
}

function room(b:Batch,signs:Signs,r:MetroRoom,boards=b){
  const {a,b:d,half:w,height:h}=r
  const at=(t:number,x:number,dy:number):P3=>[mix(a.x,d.x,t)+x,mix(a.y,d.y,t)+dy,mix(a.z,d.z,t)]
  b.quad(at(0,-w,h),at(0,w,h),at(1,w,h),at(1,-w,h),0xd9d3be)
  if(r.zone==='stairs'){
    const n=Math.max(1,Math.round(Math.abs(a.y-d.y)/.155)),rise=(d.y-a.y)/n
    let prev=a.y
    for(let i=0;i<=n;i++){
      const [x,,z]=at(i/n,0,0),y=i===n?d.y:a.y+(i+.5)*rise
      b.quad([x-w,prev,z],[x+w,prev,z],[x+w,y,z],[x-w,y,z],0x706b62)
      if(i<n){
        const [u,,v]=at((i+1)/n,0,0)
        b.quad([x-w,y,z],[x+w,y,z],[u+w,y,v],[u-w,y,v],0xd4cbbc)
      }
      prev=y
    }
    for(const side of sides){
      const x=side*(w-.142)
      b.beam(at(0,x,.9),at(1,x,.9),.088,steel)
      b.beam(at(0,x,.52),at(1,x,.52),.046,steel)
      for(let j=0;j<=n;j+=5)b.beam(at(j/n,x,-.05),at(j/n,x,.91),.067,steel)
    }
    const lights=Math.ceil(Math.abs(d.z-a.z)/3.3)
    for(let i=0;i<lights;i++){
      const k=(i+.5)/lights
      const half=Math.min(1.25,w-.16)
      b.beam(at(k,-half,h-.08),at(k,half,h-.08),.13,light,LIT)
    }
    if(a.y>d.y){
      const dir=Math.sign(d.z-a.z),z=d.z+dir*.46
      const text=dir*a.x>0?'К ПОЕЗДАМ  →':'←  К ПОЕЗДАМ'
      boards.box(d.x,d.y+2.41,z,3.6,.5,.1,iron)
      for(const side of sides)boards.box(d.x+side*1.56,d.y+2.91,z,.035,.37,.035,steel)
      signs.put(d.x,d.y+2.45,z-dir*.061,dir>0?Math.PI:0,3.48,.42,text)
      signs.put(d.x,d.y+2.45,z+dir*.061,dir>0?0:Math.PI,3.48,.42,'ВЫХОД В ГОРОД')
    }
    return
  }
  flat(b,a.x-w,a.x+w,a.y,a.z,d.z,0xa9a399)
  const inset=Math.sign(d.z-a.z)*.31
  for(let x=a.x-w+1.5;x<a.x+w-.5;x+=3.1)
    b.beam([x,a.y+h-.09,a.z+inset],[x,a.y+h-.09,d.z-inset],.165,light,LIT)
  if(r.zone==='lobby'){
    const side=Math.sign(a.z),z=(a.z+d.z)/2
    b.box(0,a.y+2.42,z,4.75,.52,.11,iron)
    for(const k of sides)b.box(k*2.15,a.y+2.94,z,.036,.34,.036,steel)
    signs.put(0,a.y+2.46,z+side*.063,side>0?0:Math.PI,4.67,.43,'К ПОЕЗДАМ  ↓')
    signs.put(0,a.y+2.46,z-side*.063,side>0?Math.PI:0,4.67,.43,'ВЫХОД В ГОРОД  ↑')
    const red=0xec3531,m=side*.09
    for(const k of sides){
      b.beam([k*2.54,a.y+2.45,z+m],[k*2.69,a.y+2.9,z+m],.09,red,LIT)
      b.beam([k*2.69,a.y+2.9,z+m],[k*2.87,a.y+2.54,z+m],.09,red,LIT)
      b.beam([k*2.87,a.y+2.54,z+m],[k*3.05,a.y+2.9,z+m],.09,red,LIT)
      b.beam([k*3.05,a.y+2.9,z+m],[k*3.2,a.y+2.45,z+m],.09,red,LIT)
      b.box(k*2.87,a.y+2.42,z,.88,.52,.1,ivory)
    }
  }
}

function furniture(b:Batch,signs:Signs,s:MetroStation,low:boolean){
  const f=finish[s.id as keyof typeof finish]
  for(const block of s.blocks){
    const {x,y,z,w,d,kind}=block
    if(kind==='column'){
      if(s.line===9||s.id in northFinish||s.id in yasenevoFinish)continue
      if(s.id==='kaluzhskaya'){kaluzhskayaColumn(b,block);continue}
      const shade=1+.025*Math.sin(z*1.73+x)
      b.box(x,y,z,w,.22,d,f.base)
      b.box(x,y+.22,z,w,3.57,d,tint(f.marble,shade))
      b.box(x,y+3.79,z,w+.14,.18,d+.14,tint(f.marble,.94))
    }else if(kind==='bench'){
      for(const k of sides)b.box(x,y,z+k*.84,.44,.44,.13,iron)
      b.box(x,y+.44,z,w,.1,d,0x743c26,0,0xb47645)
      b.box(x-Math.sign(x)*.25,y+.53,z,.075,.46,d,0x985732)
    }else lobbyFurniture(b,signs,s,block,low)
  }
}

function stationModel(s:MetroStation,metro:Metro,material:T.MeshBasicMaterial,low:boolean){
  const group=new T.Group(),b=new Batch(),tiles=new Batch(),signs=new Signs(low)
  group.name=s.name
  group.position.set(s.x,0,s.z)
  group.rotation.y=Math.atan2(s.tx,s.tz)
  if(s.plan){
    const model=new Model(signs,low)
    deepPlatform(model,s.plan)
    lobby(model,s.plan)
    const hall=model.group()
    hall.position.y=s.y
    signs.addTo(hall)
    const at=(z:number)=>({x:0,z,y:s.y,offset:trackOffset(s),tx:0,tz:1,distance:z})
    tracks(b,at(-s.halfLength),at(s.halfLength),false)
    if(!metro.trains.some(t=>t.from===s&&t.side===-1))tracks(b,at(s.halfLength),at(s.halfLength+52),true)
    group.add(hall,new T.Mesh(geometry(b),material))
    return {root:group,surface:undefined}
  }
  platform(b,tiles,signs,s,metro)
  // Марши с открытым верхом уже есть в уличной ячейке. Их закрытый
  // вариант нужен издали, пока город ещё не загружен у следующей станции.
  const lid=new Batch()
  const levels=new Set(s.rooms.filter(r=>r.zone==='stairs'&&r.a.y>r.b.y).map(r=>r.a.y))
  if(s.id==='tretyakovskaya')levels.add(s.entrances[0].inside.y)
  for(const w of s.walls){
    const outside=levels.has(w.a.y)||levels.has(w.b.y)
    if(outside||!lobbyWall(b,s,w,low))wall(outside?lid:b,outside?undefined:signs,w,finish[s.id as keyof typeof finish].band)
  }
  for(const r of s.rooms){
    if(r.zone==='platform'||s.id==='tretyakovskaya'&&tretyakovRoom(b,r,lid)||s.line===9&&crossRoom(b,r))continue
    if(!levels.has(r.a.y)&&lobbyRoom(b,signs,s,r,low))continue
    room(levels.has(r.a.y)?lid:b,signs,r,b)
  }
  furniture(b,signs,s,low)
  southDecor(b,signs,s,metro)
  belyaevoDecor(b,signs,s)
  yasenevoDecor(b,tiles,signs,s)
  group.add(new T.Mesh(geometry(b),material),new T.Mesh(geometry(tiles,true),paint(cladding(s))))
  const surface=lid.size?new T.Mesh(geometry(lid),material):undefined
  if(surface){surface.name='Уличные лестницы';group.add(surface)}
  signs.addTo(group)
  return {root:group,surface}
}

// Дополнительные детали не участвуют в коллизиях. На слабом устройстве
// остаются объёмные ступени, все колонны, таблички, пути и турникеты.
function ornaments(s:MetroStation){
  const b=new Batch(),{halfLength:l,halfWidth:w,y}=s,f=finish[s.id as keyof typeof finish]
  if(s.plan){
    for(let z=-l;z<l;z+=2)for(const k of sides){
      const x=k*trackOffset(s)
      flat(b,x-1.17,x+1.17,y-1.327,z+.13,z-.13,0x5b5047)
    }
    return geometry(b)
  }
  for(const o of s.blocks){
    const {x,z}=o
    if(o.kind==='column'){
      if(s.line===9||s.id in northFinish||s.id in yasenevoFinish||s.id==='kaluzhskaya')continue
      flat(b,x-.42,x+.42,y+.014,z+.43,z-.43,tint(f.floor,.6))
      for(const level of [.95,1.81,2.64,3.46])
        b.box(x,y+level,z,o.w+.005,.016,o.d+.005,tint(f.marble,.64))
      b.box(x,y+3.65,z,o.w+.03,.041,o.d+.03,tint(f.marble,.78))
    }
    if(o.kind==='bench')for(const dz of [-.92,-.6,-.3,0,.3,.6,.92])
      flat(b,x-.29,x+.29,y+.547,z+dz+.012,z+dz-.012,0x583421)
  }
  if(s.line!==9&&s.id!=='konkovo'&&s.id!=='novoyasenevskaya'&&!(s.id in northFinish||s.id in yasenevoFinish))for(let z=-76;z<=76;z+=2){
    flat(b,-w+.66,w-.66,y+.004,z+.012,z-.012,tint(f.floor,.73))
    if(z%4===0)b.box(0,y+4.18,z,2*w,.13,.23,0xbcb9ae)
  }
  for(const side of sides){
    const x=side*trackOffset(s)
    for(let z=-l+.5;z<l;z+=1.1)flat(b,x-1.17,x+1.17,y-1.327,z+.13,z-.13,0x5b5047)
  }
  for(const r of s.rooms)if(r.zone==='stairs'&&r.a.y<r.b.y){
    const {a,b:d,half}=r,n=Math.max(1,Math.round(Math.abs(d.y-a.y)/.155))
    for(let i=0;i<n;i++){
      const t=(i+(d.y>a.y?.06:.94))/n,x=mix(a.x,d.x,t),z=mix(a.z,d.z,t)
      flat(b,x-half+.15,x+half-.15,mix(a.y,d.y,(i+.5)/n)+.007,z+.017,z-.017,
        i===0||i===n-1?0xffdb63:0xb6aea1)
    }
  }
  return geometry(b)
}

// Вагон в локальных координатах. +Z вперёд по движению, +X всегда
// к острову. Все четыре пары сдвижных дверей делят два набора матриц.
const blue=0x32688a,darkBlue=0x244d67,cream=0xe6d6ad,seat=0x984f32
function carPanel(b:Batch,x:number,z0:number,z1:number,y0:number,y1:number,c:Paint){
  b.quad([x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0],c)
}
function carDoor(b:Batch,x:number,z:number,dir:number){
  const end=z+dir*.655
  carPanel(b,x,z,end,0,.98,blue)
  carPanel(b,x,z,end,1.81,2.08,blue)
  carPanel(b,x,z,z+dir*.055,.98,1.81,iron)
  carPanel(b,x,end,end-dir*.068,.98,1.81,blue)
  carPanel(b,x+.009,z,z+dir*.024,0,2.08,iron)
  carPanel(b,x+.011,z,end,.68,.783,cream)
}
function slidingDoors(dir:number){
  const b=new Batch()
  for(const z of metroDoors)carDoor(b,1.33,z,dir)
  return geometry(b)
}
function carriage(){
  const b=new Batch(),l=9.24
  b.box(0,-.79,0,2.52,.79,l*2,0x293133,0,0x776b5b)
  flat(b,-1.36,1.36,.021,l,-l,0x78736b)
  flat(b,-1.36,1.36,2.32,-l,l,ivory)
  flat(b,-1.36,1.36,2.4,-l,l,steel)
  for(const side of sides){
    const x=side*1.36
    b.box(0,-1.08,side*6.28,1.93,.44,2.62,0x26282a)
    carPanel(b,x,-l,l,-.32,-.02,darkBlue)
    carPanel(b,x,-l,l,2.06,2.32,blue)
    carPanel(b,x,-l,l,2.32,2.4,steel)
    // Салон светлее наружной панели, под окном металлическая рейка.
    carPanel(b,side*1.345,-l,l,1.88,2.24,ivory)
    let start=-l
    for(let i=0;i<=metroDoors.length;i++){
      const end=i===metroDoors.length?l:metroDoors[i]-.65
      carPanel(b,x,start,end,-.02,.68,blue)
      carPanel(b,x,start,end,.68,.783,cream)
      carPanel(b,x,start,end,.783,.98,blue)
      carPanel(b,x,start,end,1.86,2.06,blue)
      for(const z of [start,end-.15])carPanel(b,x,z,z+.15,.98,1.86,blue)
      carPanel(b,x,(start+end)/2-.024,(start+end)/2+.024,.98,1.86,steel)
      carPanel(b,side*1.342,start,end,.57,.99,0xd5ccaf)
      carPanel(b,side*1.335,start,end,.95,.994,steel)
      const length=end-start-.26,mid=(start+end)*.5
      b.box(side*1.05,.17,mid,.52,.31,length,0x663820,0,seat)
      b.box(side*1.27,.48,mid,.1,.43,length,seat)
      start=end+1.3
    }
    for(const z of metroDoors){
      flat(b,side*1.22,side*1.35,.03,z-.64,z+.64,0xdcb968)
      const k=side*.765
      for(const q of [-1,1]){
        const u=z+q*.765
        carPanel(b,k,u-.019,u+.019,.05,1.98,steel)
        b.quad([k-.015,.05,u],[k+.015,.05,u],[k+.015,1.98,u],[k-.015,1.98,u],steel)
      }
    }
    carPanel(b,side*.765,-8.92,8.92,1.94,1.98,steel)
    const end=new Elevation(b,0,side*l,side>0?0:Math.PI)
    end.panel(0,-.32,0,2.72,1.16,blue)
    end.panel(0,.84,0,2.72,1.12,0x243339)
    end.panel(0,1.96,0,2.72,.44,darkBlue)
    end.panel(0,.68,.01,2.72,.103,cream)
    end.panel(0,2.025,.016,1.26,.215,0x222522)
    // Межвагонная дверь и табличка с линией на внутренней стороне торца.
    end.panel(0,.026,-.018,2.69,2.27,0xd8ceb1)
    end.panel(0,.026,-.033,.94,1.99,iron)
    end.panel(0,.064,-.048,.86,1.92,0xb7b7aa)
    end.panel(0,.91,-.058,.66,.85,0x303a41)
    end.panel(.317,.69,-.07,.041,.19,steel)
    end.panel(-.87,1.07,-.044,.57,.56,0xf2eee6)
    end.panel(-.87,1.49,-.052,.56,.091,orange)
    for(const u of [-1,1]){
      end.panel(.42*u,.84,.018,.068,1.12,steel)
      end.disk(.91*u,.45,.026,.113,side>0?light:0xd64735,.113,8)
    }
  }
  for(const z of [-8,-6,-4,-2,0,2,4,6,8])flat(b,-.29,.29,2.275,z-.84,z+.84,light,LIT)
  return geometry(b)
}
function carriageTrim(){
  const b=new Batch()
  for(const side of sides){
    flat(b,side*.743,side*.787,1.96,-8.92,8.92,steel)
    for(const z of metroDoors)for(const edge of sides){
      const end=z+edge*.77
      b.box(side*.98,1.96,end,.5,.039,.039,steel)
    }
    for(const z of [-4.4,0,4.4]){
      for(const y of [.13,.25,.37,.49])b.box(side*1.364,y,z,.025,.048,2.85,0x5481a1)
      for(const dx of [-.9,-.3,.3,.9])b.box(side*1.05,.48,z+dx,.51,.008,.015,0x68351f)
    }
  }
  return geometry(b)
}

class RollingStock{
  private body:T.InstancedMesh
  private left:T.InstancedMesh
  private right:T.InstancedMesh
  private trim?:T.InstancedMesh
  private incoming?:MetroTrain
  private car=new T.Object3D()
  private matrix=new T.Matrix4()
  private instances(g:T.BufferGeometry,name:string,copies=2){
    const m=new T.InstancedMesh(g,this.material,metroCars.length*copies)
    m.name=name;m.count=0;m.frustumCulled=false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.parent.add(m)
    return m
  }
  constructor(private parent:T.Group,private material:T.MeshBasicMaterial){
    this.body=this.instances(carriage(),'Вагоны')
    this.left=this.instances(slidingDoors(-1),'Левые створки',4)
    this.right=this.instances(slidingDoors(1),'Правые створки',4)
  }
  update(metro:Metro,s:MetroStation|undefined,x:number,z:number,low:boolean,ride?:MetroRide,elapsed=0){
    if(!low&&!this.trim)this.trim=this.instances(carriageTrim(),'Отделка салона')
    let count=0,close=0
    const add=(train:MetroTrain,t:number)=>{
      const {distance,doors}=train.state(t)
      for(const shift of metroCars){
        const p=train.at(distance+shift),dx=p.x-x,dz=p.z-z
        if(dx*dx+dz*dz>(low?126:190)**2)continue
        this.car.position.set(p.x,p.y,p.z)
        this.car.rotation.set(-p.pitch,Math.PI-p.heading,0,'YXZ')
        this.car.updateMatrix()
        const m=this.car.matrix
        this.body.setMatrixAt(count,m)
        metroDoorPair(this.left,this.right,this.matrix,m,count,train,distance,doors)
        if(!low&&this.trim&&dx*dx+dz*dz<44**2)this.trim.setMatrixAt(close++,m)
        count++
      }
    }
    if(ride){
      this.incoming=ride.train
      add(ride.train,elapsed)
    }else if(this.incoming?.to!==s)this.incoming=undefined
    // В конце игрового участка у прибывшего поезда нет следующего
    // отправления. После высадки оставляем его у платформы с открытыми дверями.
    let parked=false
    if(s)for(const train of metro.trains)if(train.from===s&&train.side!==ride?.train.side){
      add(train,0)
      if(train.side===this.incoming?.side)parked=true
    }
    if(!ride&&this.incoming&&!parked)add(this.incoming,this.incoming.duration)
    for(const mesh of [this.body,this.left,this.right,this.trim]){
      if(!mesh)continue
      mesh.count=mesh===this.trim?close:mesh===this.body?count:count*2
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
    }
  }
}

type Chunk={path:MetroSection[]; start:number; end:number; x:number; z:number; mesh?:T.Mesh}
function chunks(metro:Metro){
  const list:Chunk[]=[]
  for(const {sections:path} of metro.tunnels){
    for(let start=0;start<path.length-1;start+=4){
      const end=Math.min(start+4,path.length-1),a=path[start],b=path[end]
      list.push({path,start,end,x:(a.x+b.x)/2,z:(a.z+b.z)/2})
    }
  }
  return list
}

/** Собственная камера и сцена. Положение камеры и модели людей задаёт игра.
 * При выходе можно приостановить update, при выгрузке вызвать dispose. */
export class MetroView{
  readonly scene=new T.Scene()
  readonly camera=new T.PerspectiveCamera(64,1,.055,190)
  private fog=new T.Fog(0x191c22,62,164)
  private content=new T.Group()
  private material=paint()
  private tracks=new T.Group()
  private train?:RollingStock
  private pieces:Chunk[]
  private place?:{s:MetroStation;root:T.Group;trim?:T.Mesh;surface?:T.Mesh;low:boolean}

  constructor(readonly metro:Metro){
    this.pieces=chunks(metro)
    this.scene.background=new T.Color(this.fog.color)
    this.scene.fog=this.fog
    // У стационарных объектов свой цвет света. Эти два источника освещают людей.
    const sky=new T.HemisphereLight(0xfff8e6,0xb6b5b5,2.45)
    const lamp=new T.DirectionalLight(0xffefd5,1.05)
    lamp.position.set(3,8,2)
    this.content.add(sky,lamp,this.tracks)
    this.scene.add(this.content)
  }

  private release(root:T.Group){
    root.removeFromParent()
    root.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      if(o instanceof T.InstancedMesh)o.dispose()
      o.geometry.dispose()
      if(o.material!==this.material){
        o.material.map?.dispose()
        o.material.dispose()
      }
    })
    root.clear()
  }

  update(x:number,z:number,lowDetail=false,ride?:MetroRide,elapsed=0,street=false){
    const range=lowDetail?105:164
    this.fog.near=range*.42;this.fog.far=range
    const station=this.metro.stations.find(s=>(x-s.x)**2+(z-s.z)**2<(range+metroExtent(s))**2)
    if(this.place?.s!==station||station?.plan&&this.place?.low!==lowDetail){
      if(this.place)this.release(this.place.root)
      this.place=undefined
      if(station){
        const model=stationModel(station,this.metro,this.material,lowDetail)
        this.content.add(model.root)
        this.place={s:station,...model,low:lowDetail}
      }
    }
    if(this.place){
      const site=this.place
      if(site.surface)site.surface.visible=!street
      const close=!street&&!lowDetail&&(x-site.s.x)**2+(z-site.s.z)**2<190**2
      if(close&&!site.trim){
        site.trim=new T.Mesh(ornaments(site.s),this.material)
        site.root.add(site.trim)
      }
      if(site.trim)site.trim.visible=close
    }
    // С тротуара виден только переход. Машинист, составы и тоннели
    // не занимают буферы, если игрок просто прошёл мимо.
    this.tracks.visible=!street
    if(street)return
    this.train??=new RollingStock(this.tracks,this.material)
    // Один буфер на 4 звена двух тоннелей. Запас на половину участка,
    // смещение путей относительно оси и отставание камеры.
    for(const chunk of this.pieces){
      if((x-chunk.x)**2+(z-chunk.z)**2>(range+58)**2){
        if(chunk.mesh){
          chunk.mesh.removeFromParent()
          chunk.mesh.geometry.dispose()
          chunk.mesh=undefined
        }
      }else if(!chunk.mesh){
        const b=new Batch()
        for(let i=chunk.start;i<chunk.end;i++)tracks(b,chunk.path[i],chunk.path[i+1],true)
        chunk.mesh=new T.Mesh(geometry(b),this.material)
        this.tracks.add(chunk.mesh)
      }
    }
    this.train.update(this.metro,station,x,z,lowDetail,ride,elapsed)
  }

  dispose(){
    this.release(this.content)
    this.material.dispose()
    this.pieces=[]
    this.place=undefined
  }
}
