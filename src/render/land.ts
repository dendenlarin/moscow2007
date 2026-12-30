import {pavilionAt} from '../world/metro-pavilions.ts'
import {replacesMarker} from '../metro/gates.ts'
import {gameCourt} from './game-courts.ts'
import {miniField} from './minifield.ts'
import {fitness} from './fitness.ts'
import {yardObject} from './yard-objects.ts'
import {track} from './railway.ts'
import {southMouth} from './metro-south.ts'
import {southMouths,streetFlight} from '../world/metro-south.ts'
import {streetEntrance} from '../world/metro.ts'
import {metroExit} from '../world/academic.ts'
import {embankment} from './quays.ts'
import {carPark,courtyardLane,playground,rink} from './yards.ts'
import {FACET,ground,relief,DATUM} from '../world/relief.ts'
import {gridKey} from '../math.ts'
import {yardAsphalt,tramSlab,rampLength} from '../world/access.ts'
import { area, clamp, inside, randomSequence, segmentDistance2, type Vec } from '../math.ts'
import {ONE,type Roads} from '../world/roads.ts'
import { GRASS, KIOSK, LOT, METRO, PARK, PATH, PAVING, PITCH, RAIL, STOP, TRAMLINE, TREE, WALL, WATER, WORKS, YARD, type CityData, type Feature } from '../world/tiles.ts'
import { ASPHALT, Batch, FIELD, GRAIN, MEADOW, RIPPLE, SLABS, tint, white, type Paint } from './batch.ts'
import { clearOfRoads, type Decor } from './streets.ts'

/** Ориентация разметки вдоль реальной кромки, в том числе у полей,
 * которые заметно повёрнуты относительно сетки мира. */
export function sportsField(b:Batch,f:Feature,decor?:Decor,world?:CityData){
  if(f.style===3){
    b.plane(f.p,-.04,f.seed%2?0xa35b43:0x53756b,GRAIN,6)
    return
  }
  if(f.seed===46684&&Math.abs(f.x+2457)<3&&Math.abs(f.z-7658)<3)return rink(b,f,decor)
  if(f.style>=4)return gameCourt(b,f,decor,world)
  if(decor&&miniField(b,f,decor))return
  const p=f.p
  let longest=0,ux=0,uz=1
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const dx=p[i]-p[j],dz=p[i+1]-p[j+1],len=Math.hypot(dx,dz)
    if(len>longest){longest=len;ux=dx/len;uz=dz/len}
  }
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  for(let i=0;i<p.length;i+=2){
    const u=p[i]*uz-p[i+1]*ux,v=p[i]*ux+p[i+1]*uz
    left=Math.min(u,left);right=Math.max(u,right)
    top=Math.min(v,top);bottom=Math.max(v,bottom)
  }
  const w=Math.max(.1,right-left),d=Math.max(.1,bottom-top)
  const base=b.size
  b.level=null
  b.plane(p,-.033,white,FIELD,32)
  for(let k=base;k<b.size;k++){
    const x=b.pos[3*k],z=b.pos[3*k+2]
    b.uv[2*k]=clamp((x*uz-z*ux-left)/w,.0005,.9995)
    b.uv[2*k+1]=clamp((x*ux+z*uz-top)/d,.0005,.9995)
  }
  if(w<30||w>85||d<60||d>126||longest<.92*d||Math.abs(area(p))<.96*w*d)return
  const side=w>51?3.66:2.5
  for(const s of [-1,1]){
    const v=s>0?bottom-.018*d:top+.018*d
    const u=(left+right)*.5
    const x=uz*u+ux*v,z=uz*v-ux*u
    b.level=ground(x,z)
    for(const i of [-1,1]){
      const a=x+i*side*uz,c=z-i*side*ux
      b.box(a,-.42,c,.137,2.86,.137,white)
      b.beam([a,2.4,c],[a+ux*s*1.86,.12,c+uz*s*1.86],.082,white)
    }
    b.box(x,2.37,z,side*2+.14,.14,.14,white,Math.atan2(-ux,uz))
  }
  b.level=null
}

export function terrain(b: Batch, decor: Decor, g: Roads, city: CityData, f: Feature) {
  const {p,kind,seed}=f
  const rnd=randomSequence(seed+331)
  if(kind===YARD)return yardObject(b,decor,city,f)
  if(kind===PATH&&f.style>=2)return courtyardLane(b,f,decor)
  if(kind===PITCH&&f.style===1)return playground(b,decor,g,city,f)
  if(kind===LOT&&f.style===1)return carPark(b,decor,g,city,f)
  if (kind===PARK || kind===GRASS) {
    b.plane(p,f.style?(kind===PARK?-.069:-.063):kind===PARK?-.078:-.071,kind===PARK?0xcad3be:0xf5ebca,MEADOW,15)
    // У общежитий отдельная раскладка рощицы и открытого склона.
    if((seed===9575||seed===9576)&&Math.abs(f.x+2618)<20&&Math.abs(f.z-6064)<20)return
    const dx=f.maxX-f.minX,dz=f.maxZ-f.minZ
    const count=Math.floor(dx*dz/(kind===PARK?82:f.style?155:380))
    for(let n=0;n<Math.min(825,count);n++){
      const x=f.minX+rnd()*dx,z=f.minZ+rnd()*dz
      // Плотность в лесопарке выше, чем на узком газоне.
      if(!inside(x,z,p) || city.blocked(x,z,1.1) || !clearOfRoads(g,x,z,1.55))continue
      decor.plants.push({x,z,r:2.2+rnd()*3.05,seed:(x*51+z*109)|0})
    }
  } else if(kind===WORKS) b.plane(p,-.088,0xb6b8b0,GRAIN,15)
  else if(kind===PAVING) {
    // Над плиткой пути (.0687) и ниже обеих головок рельса (.089).
    if(f.style===1){
      b.plane(p,tramSlab,0xaaa79c,SLABS,23)
      const r=g.courts?.ramps.get(f.seed)
      if(!r)return
      const {x,z,ux,uz,endX,endZ,width}=r
      const gap=Math.hypot(endX-x,endZ-z)
      if(gap>.01)b.strip(endX,endZ,x,z,tramSlab,tramSlab,width,0xcac1b2,SLABS,width/7,gap/7)
      b.strip(x,z,x+ux*rampLength,z+uz*rampLength,tramSlab,yardAsphalt,width,0xf9f3ea,ASPHALT,width/11,rampLength/11)
    }else b.plane(p,-.025,0xdac6af,SLABS,11)
  }
  else if(kind===PITCH) {
    sportsField(b,f,decor,city)
    if(f.style===3)fitness(b,decor,g,city,f)
  } else if(kind===LOT) {
    b.plane(p,-.05,tint(white,1.35),ASPHALT,12)
  } else if(kind===RAIL||kind===TRAMLINE)track(b,f,kind===TRAMLINE,g,city,decor)
  else if(kind===PATH || kind===WALL) {
    for(let n=2;n<p.length;n+=2){
      const x=p[n-2],z=p[n-1],bx=p[n],bz=p[n+1]
      const dx=bx-x,dz=bz-z,l=Math.hypot(dx,dz)
      if(l<=.01)continue
      const u=dx/l,v=dz/l,heading=Math.atan2(v,u)
      if(kind===PATH){
        const w=f.style===1?2.15:1.55
        b.strip(x,z,bx,bz,-.036,-.036,w,f.style?0xd7cbb5:0xbba375,f.style?SLABS:GRAIN,w/8,l/8)
        b.disk(x,-.038,z,w*.51,0xd7cbb5,SLABS,9,8)
      } else if(kind===WALL){
        // Красная кирпичная стена с «ласточкиными хвостами» и белокаменным цоколем.
        b.box(x+dx/2,0,z+dz/2,l+.18,12.55,4.8,0x9b3c2a,heading,0x883927)
        b.box(x+dx/2,.01,z+dz/2,l+.2,.88,4.99,0xcead93,heading)
        b.box(x+dx/2,11.73,z+dz/2,l+.2,.38,5.08,0xb9553c,heading)
        const n=Math.ceil(l/2.1)
        for(let k=0;k<n;k++){
          const t=(k+.5)*l/n
          const a=x+t*u+v*1.6,c=z+t*v-u*1.6
          b.box(a,12.53,c,1.22,1.55,.97,0xaa432d,heading,0xcc6a4b)
          for(const j of [-.42,.42]) b.box(a+u*j,14.08,c+v*j,.39,.39,.96,0x993622,heading)
        }
        decor.obstacles.push({x:x+dx/2,z:z+dz/2,w:l,d:4.7,heading})
      }
    }
  } else if(kind===TREE) {
    if(f.style===8||f.style===9){
      const bush=f.style===9
      for(let j=2;j<p.length;j+=2){
        const x=p[j-2],z=p[j-1],dx=p[j]-x,dz=p[j+1]-z
        const n=Math.max(1,Math.round(Math.hypot(dx,dz)/(bush?1.66:1.21)))
        for(let i=0;i<n;i++){
          const t=(i+.5)/n
          const u=x+t*dx+(bush?(rnd()-.5)*.64:0),v=z+t*dz+(bush?(rnd()-.5)*.64:0)
          if(!city.blocked(u,v,.63)&&clearOfRoads(g,u,v,.91))
            decor.plants.push({x:u,z:v,r:bush?.65+rnd()*.74:.72+rnd()*.24,seed:seed+j+i,type:8})
        }
      }
    }else if(!f.style||!city.blocked(f.x,f.z,.91)&&clearOfRoads(g,f.x,f.z,1.1))
      decor.plants.push({x:f.x,z:f.z,r:3.18+rnd()*1.34,seed,type:Math.max(0,f.style-1)})
  } else if(kind===STOP || kind===METRO || kind===KIOSK) {
    if(kind===METRO&&replacesMarker(f))return
    if(kind===STOP&&p.length===10)return // Платформы трамвая собираются с табличками в roadside.
    if(kind===METRO&&(metroExit(f.x,f.z,f.seed)||Math.hypot(f.x-2095.8,f.z-843.1)<35))return
    if(kind===METRO){
      const mouths=relief&&southMouths(relief,f.x,f.z,f.seed)
      if(mouths){
        for(const p of mouths)southMouth(b,p,decor)
        return
      }
      const entry=streetEntrance(f.x,f.z,f.seed)
      if(entry){
        const stairs=streetFlight(relief,f.seed)
        if(stairs?.e.id===entry.id){southMouth(b,stairs,decor);return}
        if(pavilionAt(city,entry))return
        const {x,z,heading:h}=entry.outside
        for(const side of [1,-1]){
          const u=x+side*1.86*Math.cos(h)-1.48*Math.sin(h),v=z+side*1.86*Math.sin(h)+1.48*Math.cos(h)
          if(city.blocked(u,v,.64)||!clearOfRoads(g,u,v,.56))continue
          decor.props.push({x:u,z:v,y:.043,kind:'metro',heading:h})
          break
        }
        return
      }
    }
    const near=g.nearest(f,80,(_,attr)=>(attr&15)<=6)
    if(!near)return
    const h=near.heading, d=(f.x-near.x)*Math.cos(h)+(f.z-near.z)*Math.sin(h)
    // Координаты на оси одностороннего проезда не указывают сторону.
    // Российский автобус подъезжает к правому краю этой проезжей части.
    const side=d>0||kind===STOP&&g.attr[near.id]&ONE&&Math.abs(d)<g.width[near.id]*.5?1:-1
    const dist=kind===STOP?2.45:kind===METRO?1.27:2
    const tramSide=kind===STOP&&g.name(near.id)==='Большая Черёмушкинская улица'
    // Между улицей и рельсами у Винокурова можно поставить навес,
    // у дома 22 остаётся узкая полоса для указателя без навеса.
    const short=tramSide&&seed===46586,shared=tramSide&&seed===5682
    const offset=short||shared?g.width[near.id]*.5+(short?1.39:2.45):
      Math.max(g.width[near.id]*.5+dist, Math.min(Math.abs(d),34))
    const pt=g.point(near.id,near.t,side*offset)
    const heading=h+side*Math.PI/2
    if(kind===STOP){
      const shift=short?-7:shared?7:0
      const x=pt.x+Math.cos(heading)*shift,z=pt.z+Math.sin(heading)*shift
      if(short){
        decor.props.push({x,z,heading:heading-Math.PI/2,kind:'busSign',stopName:f.stopName,y:.046})
        const a={x:x-1.42*Math.cos(heading),z:z-1.42*Math.sin(heading)}
        decor.walks.push({a,b:{x:a.x-Math.sin(heading),z:a.z+Math.cos(heading)},kind:'wait',style:3,phase:.56})
      }else addStop(decor,g,city,x,z,heading,f.stopName,g.courts?.paint.has(near.id)?seed:undefined)
      return
    }
    if(!city.blocked(pt.x,pt.z,.7)&&!city.onTrack(pt.x,pt.z,1.08)) {
      decor.props.push({...pt,y:.043,kind:kind===METRO?'metro':f.style?'flowers':'kiosk',heading})
    }
  }
}

export function addStop(decor:Decor,g:Roads,city:CityData,px:number,pz:number,heading:number,stopName?:string,crowd?:number){
  const u=Math.cos(heading),v=Math.sin(heading)
  const clear=(x:number,z:number,r:number)=>!city.blocked(x,z,r)&&!city.onTrack(x,z,r)&&
    !city.onPath(x,z,r,true)&&clearOfRoads(g,x,z,r)
  // Не сдвигаем проверенные платформы. На остальных даём приоритет
  // свободному подходу и сохраняем расстояние до края проезжей части.
  const fixed=crowd===undefined||stopName==='Улица Шверника'||stopName?.includes('Академическая')
  for(const checkPath of fixed?[false]:[true,false])for(const delta of [0,4,-4,8,-8]){
    const x=px+u*delta,z=pz+v*delta
    if(!clear(x,z,1.22)||!clear(x-2.31*u,z-2.31*v,1.22)||!clear(x+2.31*u,z+2.31*v,1.22))continue
    if(checkPath&&[0,-2.16,2.16].some(t=>city.onPath(x+u*t,z+v*t,.61)))continue
    if(decor.props.some(p=>p.kind==='stop'&&(x-p.x)**2+(z-p.z)**2<5.4**2))return
    decor.props.push({x,z,heading,kind:'stop',stopName,y:.043})
    if(crowd!==undefined){
      const count=stopName?.includes('Метро')?3:1+crowd%2
      for(let j=0;j<count;j++){
        const along=[.87,2.88,-1.23][j],front=j===1?.4:1.45
        const a={x:x+u*along-v*front,z:z+v*along+u*front}
        if(!clear(a.x,a.z,.39))continue
        const seed=crowd+j*103
        decor.walks.push({a,b:{x:a.x-v-u*.42,z:a.z+u-v*.42},phase:(seed%97)/97,kind:'wait',style:1+seed%7})
      }
    }
    const sx=x-3.18*u-.81*v,sz=z-3.18*v+.81*u
    if(clear(sx,sz,.33))decor.props.push({x:sx,z:sz,kind:'busSign',heading:heading-Math.PI/2,y:.046})
    return
  }
}

export {tree} from './trees.ts'

/** Обработка подстилающей поверхности одного квадрата. Ровные участки
 * реки отделены от берегов и лежат на своей абсолютной отметке. */
export function baseTile(b:Batch,i:number,j:number,cell:number,color:Paint,tile:number,scale:number,detail:boolean){
  const x=i*cell,z=j*cell,X=x+cell,Z=z+cell
  const block=relief?.banks.get(gridKey(i,j))
  const y=-.112
  b.level=null
  if(!block){
    if(relief?.cuts.byCell.has(gridKey(i,j))||relief?.refinedTiles.has(gridKey(i,j))){
      b.quad([x,y,Z],[X,y,Z],[X,y,z],[x,y,z],color,tile,cell/scale,cell/scale,x/scale,-Z/scale)
      return
    }
    const start=b.size
    const n=cell/FACET
    for(let v=0;v<=n;v++){
      const p=z+v*FACET
      for(let u=0;u<=n;u++){
        const q=x+u*FACET
        b.put([q,y,p],color,0,1,0,tile,q/scale,-p/scale)
        if(u===0||v===0)continue
        const a=start+v*(n+1)+u
        b.index.push(a,a-n-1,a-n-2,a,a-n-2,a-1)
      }
    }
    return
  }
  const [,,level,dry,shore,styles]=block
  for(const poly of dry){
    const ring=poly.map((v,k)=>(k&1?z:x)+v*.1)
    b.plane(ring,y,color,tile,scale)
  }
  const depth=level?level*.1-DATUM:-1.38
  if(level)b.level=depth
  const Y=level?0:depth
  b.quad([x,Y,Z],[X,Y,Z],[X,Y,z],[x,Y,z],white,RIPPLE,cell/23,cell/23,x/23,-Z/23)
  b.level=null
  for(let k=0;k<shore.length;k+=4){
    const ax=x+shore[k]*.1,az=z+shore[k+1]*.1,bx=x+shore[k+2]*.1,bz=z+shore[k+3]*.1
    const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
    if(len<.08)continue
    const style=styles?.[k/4]
    if(style){
      embankment(b,ax,az,bx,bz,depth,style,detail)
      continue
    }
    const sections=Math.ceil(len/6)
    for(let n=0;n<sections;n++){
      const a=ax+dx*n/sections,c=az+dz*n/sections,d=ax+dx*(n+1)/sections,e=az+dz*(n+1)/sections
      const u=level?depth-ground(a,c)-.16:depth-.16,v=level?depth-ground(d,e)-.16:depth-.16
      b.quad([a,u,c],[d,v,e],[d,0,e],[a,0,c],0x887554,GRAIN,len/sections*.16,1,0,0,0xccc1aa)
    }
    if(detail)b.strip(ax,az,bx,bz,.014,.014,.73,0x958765,GRAIN,.5,len*.16)
  }
}
