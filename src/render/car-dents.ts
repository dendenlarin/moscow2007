import * as T from 'three'
import {clamp,mix} from '../math.ts'
import {Builder} from '../models/cars/mesh.ts'
import type {CarKind} from '../models/cars/spec.ts'

/** У двери между арками всего одна грань. Разрезаем её и накладки
 * в одних и тех же плоскостях, только при первом повреждении. */
function foldedPanels(source:T.BufferGeometry,planes:[number,number][],wheels:number,
  [front,back,sill]:[number,number,number]){
  const {position,color,normal,axle}=source.attributes
  const points=Array.from(position.array),cuts:number[]=[]
  const geometry=new T.BufferGeometry(),indices:number[]=[]
  const original=source.index!.array
  const cabin=(i:number)=>points[3*i+1]>=sill&&points[3*i+2]>=front&&points[3*i+2]<=back

  function triangle(a:number,b:number,c:number,start=0){
    for(let k=start;k<planes.length;k++){
      const [axis,cut]=planes[k]
      const x=points[3*a+axis]-cut,y=points[3*b+axis]-cut,z=points[3*c+axis]-cut
      if(Math.min(x,y,z)>=-1e-5||Math.max(x,y,z)<=1e-5)continue
      const low:number[]=[],high:number[]=[]
      const edge=(i:number,j:number,d:number,e:number)=>{
        if(d<=1e-5)low.push(i)
        if(d>=-1e-5)high.push(i)
        if(d*e>=0||Math.abs(d)<=1e-5||Math.abs(e)<=1e-5)return
        const t=d/(d-e)
        // У двух граней на сгибе одна позиция, но разные нормали.
        for(const row of [low,high]){
          row.push(points.length/3)
          cuts.push(3*i,3*j,t)
          for(let l=0;l<3;l++)points.push(mix(points[3*i+l],points[3*j+l],t))
        }
      }
      edge(a,b,x,y);edge(b,c,y,z);edge(c,a,z,x)
      for(const row of [low,high])for(let i=2;i<row.length;i++)triangle(row[0],row[i-1],row[i],k+1)
      return
    }
    indices.push(a,b,c)
  }
  for(const g of source.groups){
    const start=indices.length
    for(let i=g.start;i<g.start+g.count;i+=3){
      const a=original[i],b=original[i+1],c=original[i+2]
      if(a>=wheels||cabin(a)&&cabin(b)&&cabin(c))indices.push(a,b,c)
      else triangle(a,b,c)
    }
    geometry.addGroup(start,indices.length-start,g.materialIndex)
  }
  // Переносим исходные типизированные массивы целиком, интерполируем
  // только новые вершины. Разрезы могут опираться на предыдущий разрез.
  const pivots=new Float32Array(points.length),colors=new Uint16Array(points.length),normals=new Int16Array(points.length)
  pivots.set(axle.array);colors.set(color.array);normals.set(normal.array)
  for(let i=0;i<cuts.length;i+=3)for(let l=0;l<3;l++){
    const a=cuts[i]+l,b=cuts[i+1]+l,out=position.array.length+i+l
    colors[out]=Math.round(mix(colors[a],colors[b],cuts[i+2]))
    normals[out]=normals[a]
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3,true))
  geometry.setAttribute('color',new T.BufferAttribute(colors,3,true))
  geometry.setAttribute('axle',new T.BufferAttribute(pivots,3))
  return geometry
}

/** Все координаты берём с целого кузова, в том числе при замене
 * сетевого снимка. Повторный удар меняет только позиции и нормали. */
export function dentedCar(source:T.BufferGeometry,kind:CarKind){
  const {s,w,f,b,low}=new Builder(kind,true)
  const {axles,wheel,deck,cabin,roof}=s
  const {axle,position:stock,normal:stockNormals}=source.attributes
  // В генераторе колёса идут подряд в конце, за ними может быть запаска.
  let first=0,last=axle.count-1
  while(first<axle.count&&!axle.getY(first))first++
  while(last>=first&&!axle.getY(last))last--
  const front=clamp(axles[0]-wheel-f-.02,.34,.72)
  const back=clamp(b-axles[1]-wheel-.02,.34,.72)
  const a=axles[0]+wheel+.08,c=axles[1]-wheel-.08
  const shoulder=deck[1]-.055,crease=mix(low,shoulder,.56)
  const geometry=foldedPanels(source,[
    [2,f+front*.43],[2,f+front],[2,a],[2,a*.4],[2,c*.48],[2,c],
    [2,b-back],[2,b-back*.43],[1,crease],
  ],first,[f+front,b-back,shoulder])
  const {position,normal}=geometry.attributes
  // Координаты штатных вершин уже есть в общей геометрии.
  const extra=position.array.slice(stock.array.length),extraNormals=normal.array.slice(stockNormals.array.length)
  const moved=new Uint8Array(position.count)
  const sums=new Float32Array(position.array.length)
  const p=new T.Vector3(),q=new T.Vector3(),r=new T.Vector3()
  const index=geometry.index!.array

  function accumulate(i:number){
    sums[3*i]+=q.x;sums[3*i+1]+=q.y;sums[3*i+2]+=q.z
  }

  function apply(dents:number){
    const level=(offset:number)=>((dents>>>offset)&15)/15
    const fl=level(0),fr=level(4),rl=level(8),rr=level(12)
    const lf=level(16),rf=level(20),lb=level(24),rb=level(28)
    for(let i=0;i<position.count;i++){
      if(i>=first&&i<=last)continue
      const rest=i<stock.count?stock.array:extra,j=3*(i<stock.count?i:i-stock.count)
      const x=rest[j],y=rest[j+1],z=rest[j+2]
      let dx=0,dy=0,dz=0
      if(i>last&&i<axle.count){
        // Перенос всей запаски вместе с креплением без изменения радиуса.
        position.setZ(i,z-.67*back*mix(rl,rr,.5+.145/(2*w)))
        continue
      }else if(z<f+front||z>b-back){
        const nose=z<0,span=nose?front:back
        const t=Math.max(0,nose?z-f:b-z)/span
        const left=nose?fl:rl,right=nose?fr:rr
        const force=mix(left,right,clamp(.5+x/(2*w),0,1))*clamp((roof-y)/(roof-deck[1]),0,1)
        // Торец уходит внутрь, передняя кромка проседает, следом
        // встаёт ребро складки. На вертикальной двери складка сходит на нет.
        const push=force*(1-t),ridge=Math.min(t/.43,(1-t)/.57)
        const length=nose?cabin[0]-f:b-cabin[3]
        const top=clamp((y-crease)/(deck[nose?0:2]-crease),0,1)
        dz=(nose?1:-1)*.67*span*push
        dx=-.085*x/w*push
        dy=force*ridge*top*Math.min(.17,span*.38,Math.max(0,length)*.29)-.046*push
      }else if(z>a&&z<c&&y>low&&y<shoulder){
        const near=x<0?lf:rf,far=x<0?lb:rb
        const side=z<a*.4 ? near*(z-a)/(-.6*a) : z>c*.48 ? far*(c-z)/(.52*c)
          : mix(near,far,(z-a*.4)/(c*.48-a*.4))
        const height=Math.min((y-low)/(crease-low),(shoulder-y)/(shoulder-crease))
        dx=-Math.sign(x)*.21*side*height*clamp(2*Math.abs(x)/w-1,0,1)
      }
      position.setXYZ(i,x+dx,y+dy,z+dz)
      moved[i]=dx||dy||dz ? 1 : 0
    }
    // Учитываем площадь, чтобы узкий треугольник не менял блик всей
    // панели. В нормализованный Int16 помещается только готовая нормаль.
    normal.array.set(stockNormals.array)
    normal.array.set(extraNormals,stockNormals.array.length)
    sums.fill(0)
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2]
      if(!(moved[a]||moved[b]||moved[c]))continue
      p.fromBufferAttribute(position,a)
      q.fromBufferAttribute(position,b).sub(p)
      r.fromBufferAttribute(position,c).sub(p)
      q.cross(r)
      accumulate(a);accumulate(b);accumulate(c)
    }
    for(let i=0;i<position.count;i++){
      if(i>=first&&i<axle.count)continue
      q.fromArray(sums,3*i)
      if(q.lengthSq()<1e-20)continue
      q.normalize()
      normal.setXYZ(i,q.x,q.y,q.z)
    }
    position.needsUpdate=normal.needsUpdate=true
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
  }
  return {source,geometry,apply}
}
