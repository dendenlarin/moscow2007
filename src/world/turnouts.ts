import {segmentDistance2} from '../math.ts'
import {TRAMLINE,type CityData,type Feature} from './tiles.ts'
import {singleTrack,tramBridges} from './tramways.ts'

export const trackOffset=1.67
// nx,nz — поперечный вектор на метр смещения от оси.
export type Section={x:number,z:number,nx:number,nz:number,blade?:boolean,landing?:boolean}
export type Arm={u:number,v:number,length:number,seed:number}

function points(f:Feature){
  const p=f.p
  // На коротком звене внутренний край настила может завернуться назад.
  // На одиночном пути настил вдвое уже. Сохраняем короткие хорды
  // петли Вавилова, иначе пропадает дуга перед стрелкой на выходе.
  const limit=singleTrack.has(f.seed)?1.5:3
  let out:number[]|undefined
  for(let i=2;i<p.length-2;i+=2){
    const x=p[i],z=p[i+1],a=p[i-2],b=p[i-1],c=p[i+2],d=p[i+3]
    if(Math.min((x-a)**2+(z-b)**2,(x-c)**2+(z-d)**2)<limit*limit&&segmentDistance2(x,z,a,b,c,d)<.01){
      out??=Array.from(p.subarray(0,i))
    }else out?.push(x,z)
  }
  if(!out)return p
  out.push(p[p.length-2],p[p.length-1])
  return new Float32Array(out)
}

export function arm(p:Float32Array,i:number,j:number,seed:number):Arm{
  const x=p[j]-p[i],z=p[j+1]-p[i+1],length=Math.hypot(x,z)
  return {u:x/(length||1),v:z/(length||1),length,seed}
}
export const dot=(a:Arm,b:Arm)=>a.u*b.u+a.v*b.v

// Оба луча направлены от узла. Пересечение смещённых прямых даёт
// один и тот же срез на обоих звеньях, в том числе у границы тайла.
export function joint(x:number,z:number,a:Arm,b:Arm,sign:number):Section{
  const k=sign/Math.max(.5,1-dot(a,b))
  return {x,z,nx:(b.v-a.v)*k,nz:(a.u-b.u)*k}
}

// Съезд с одного из двух путей на квадратичной кривой
// плавно теряет боковое смещение, сохраняя касательные с обоих концов.
export function curveAt(x:number,z:number,a:Arm,b:Arm,sign:number,d:number,shift:number,kind:'turnout'|'half'|'bend'){
  const steps=kind==='half'?8:4
  const curve:Section[]=[]
  for(let j=kind==='half'?4:0;j<=steps;j++){
    const t=j/steps,r=1-t,s=shift*r*r*(1+2*t),ds=-3*shift*r*t
    const u=d*(t*a.u-r*b.u)+ds*b.v,v=d*(t*a.v-r*b.v)-ds*b.u,k=sign/Math.hypot(u,v)
    curve.push({x:x+d*(r*r*b.u+t*t*a.u)+s*b.v,
      z:z+d*(r*r*b.v+t*t*a.v)-s*b.u,nx:-v*k,nz:u*k,blade:kind==='turnout'&&j===0})
  }
  return curve
}

function end(world:CityData,f:Feature,p:Float32Array,i:number,sign:number):Section[]{
  const x=p[i],z=p[i+1],a=arm(p,i,i+2*sign,f.seed)
  const flat={x,z,nx:-sign*a.v,nz:sign*a.u}
  const other:Arm[]=[]
  // Только общая вершина, без поиска ближайшего рельса по расстоянию.
  for(const g of world.at(x,z)){
    if(g.kind!==TRAMLINE)continue
    const q=g===f?p:points(g)
    for(let j=0;j<q.length;j+=2){
      if(q[j]!==x||q[j+1]!==z||g===f&&j===i)continue
      for(const k of [j-2,j+2])if(k>=0&&k<q.length){
        const b=arm(q,j,k,g.seed)
        if(b.length>.08&&dot(a,b)<.99999&&!other.some(c=>dot(c,b)>.99999))other.push(b)
      }
    }
  }
  if(!other.length)return [flat]
  other.sort((b,c)=>dot(a,b)-dot(a,c))
  const [b,c]=other
  const single=singleTrack.has(a.seed)
  // На трёх поворотах 26-го архив даёт угол в 60–80° без дуги.
  // Два фрагмента берут по половине одной кривой с общей нормалью.
  if(other.length===1&&dot(a,b)>-.75&&dot(a,b)<0&&
      (a.seed===38491||b.seed===38491||a.seed===39509||b.seed===39509)){
    const d=Math.min(24,a.length*.89,b.length*.89)
    return curveAt(x,z,a,b,sign,d,0,'half')
  }
  if(other.length===1&&a.seed===50162&&b.seed===50162&&dot(a,b)>-.96)
    return curveAt(x,z,a,b,sign,.46*Math.min(a.length,b.length),0,'half')
  if(other.length===2&&!singleTrack.has(b.seed)&&single&&singleTrack.has(c.seed)
      &&dot(a,b)<-.25&&dot(c,b)<-.25){
    // Два рукава кольца подходят каждый к своему пути двухпутной линии.
    const side=Math.sign(b.v*(a.u-c.u)-b.u*(a.v-c.v))*trackOffset
    return [{x:x+b.v*side,z:z-b.u*side,nx:b.v*sign,nz:-b.u*sign}]
  }
  if(other.length===2&&!single&&singleTrack.has(b.seed)&&singleTrack.has(c.seed)
      &&dot(a,c)<-.25)return [flat]
  // Стрелку строит только отделяющийся луч. Если через узел проходит
  // одна архивная линия, её шов важнее сходства углов разных линий.
  if(other.length===2&&dot(b,c)<-.8&&dot(a,b)<-.04
      &&singleTrack.has(b.seed)===singleTrack.has(c.seed)&&(single||!singleTrack.has(b.seed))
      &&![a,b,c].some(r=>tramBridges.has(r.seed))){
    const branch=b.seed===c.seed?a.seed!==b.seed||dot(b,c)<dot(a,b)
      :a.seed!==b.seed&&a.seed!==c.seed&&dot(b,c)<dot(a,b)
    const d=Math.min(11,b.length*.88,a.length*.7)
    const minLength=single&&singleTrack.has(b.seed)?.9:1.8
    if(branch&&d>minLength){
      const shift=single&&!singleTrack.has(b.seed)?Math.sign(b.v*a.u-b.u*a.v)*trackOffset:0
      return curveAt(x,z,a,b,sign,d,shift,'turnout')
    }
  }
  // В крутом изломе кольца нет места для кривой. Съезд заканчивается
  // прямо в срезе кольца, иначе его внутренний рельс оборвётся раньше.
  if(other.length===2&&b.seed===c.seed&&a.seed!==b.seed&&dot(b,c)<0
      &&single&&singleTrack.has(b.seed))return [joint(x,z,c,b,sign)]
  const next=other.find(q=>q.seed===f.seed)??b
  if(dot(a,next)>=.45)return [flat]
  const cut=joint(x,z,a,next,sign)
  if(single!==singleTrack.has(next.seed)){
    if(other.length>1)return [flat]
    if(single){
      cut.x+=cut.nx*trackOffset
      cut.z+=cut.nz*trackOffset
    }
  }
  if(next.seed===45384)cut.landing=true
  return [cut]
}

export function tramSections(f:Feature,world:CityData){
  const p=points(f)
  const out=end(world,f,p,0,1)
  for(let i=2;i<p.length-2;i+=2){
    const a=arm(p,i,i+2,f.seed),b=arm(p,i,i-2,f.seed)
    if(f.seed===50162&&dot(a,b)>-.96)
      out.push(...curveAt(p[i],p[i+1],a,b,1,.46*Math.min(a.length,b.length),0,'bend'))
    else out.push(joint(p[i],p[i+1],a,b,1))
  }
  return out.concat(end(world,f,p,p.length-2,-1).reverse())
}
