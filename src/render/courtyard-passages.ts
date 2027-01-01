import type {Feature} from '../world/tiles.ts'
import {bridgeWindows,kedrovaArch} from './kedrova.ts'
import {archTone,tallArch} from './vavilova-48.ts'
import type {Opening} from '../world/houses.ts'
import {ground} from '../world/relief.ts'
import {Elevation} from './architecture.ts'
import {Batch,GRAIN,LIT} from './batch.ts'
import type {Address} from './plates.ts'

/** У готовой стены может быть любая разбивка на окна, цоколь и карнизы.
 * Для домов с аркой отсекаем только участки треугольников внутри прохода.
 * Сохраняем исходную развёртку и градиент. Один раз при сборке квартала. */
function trim(b:Batch,first:number,a:Opening,y:number) {
  const {s,c,x,z,half}=a,end=a.length/2+1.6
  const side=(i:number)=>(b.pos[3*i]-x)*c-(b.pos[3*i+2]-z)*s
  const depth=(i:number)=>(b.pos[3*i]-x)*s+(b.pos[3*i+2]-z)*c
  const planes=[(i:number)=>b.pos[3*i+1]-y,(i:number)=>side(i)-half,(i:number)=>-side(i)-half,
    (i:number)=>depth(i)-end,(i:number)=>-depth(i)-end]
  function between(i:number,j:number,t:number){
    const id=b.size
    const copy=(values:number[],n:number)=>{
      for(let k=0;k<n;k++)values.push(values[i*n+k]*(1-t)+values[j*n+k]*t)
    }
    copy(b.pos,3)
    copy(b.color,3)
    copy(b.normal,3)
    copy(b.uv,2)
    b.tile.push(b.tile[i])
    return id
  }
  const input=b.index.splice(first)
  triangles:for(let n=0;n<input.length;n+=3){
    const i=input[n],j=input[n+1],k=input[n+2]
    for(const d of planes)if(d(i)>=0&&d(j)>=0&&d(k)>=0){
      b.index.push(i,j,k)
      continue triangles
    }
    let inside=[i,j,k]
    for(const d of planes){
      const keep:number[]=[],next:number[]=[]
      let u=inside[inside.length-1],du=d(u)
      for(const v of inside){
        const dv=d(v)
        if(du*dv<0){
          const p=between(u,v,du/(du-dv))
          keep.push(p)
          next.push(p)
        }
        if(dv>=0)keep.push(v)
        if(dv<=0)next.push(v)
        u=v
        du=dv
      }
      for(let l=2;l<keep.length;l++)b.index.push(keep[0],keep[l-1],keep[l])
      if(next.length<3)break
      inside=next
    }
  }
}

export function courtyardPassages(b:Batch,first:number,house:Feature,plates?:Address[],offset=0){
  const level=b.level!,high=kedrovaArch(house)
  for(const a of house.arcade!.openings){
    const own=tallArch(house,a),tall=high||own>0,rise=own||(high?12.62:5.28)
    const {x,z,c,s,half}=a
    const y=ground(x,z)
    trim(b,first,a,y+rise)
    const face=new Elevation(b,x,z,Math.atan2(s,c))
    const d=a.length*.5+.126
    if(plates)for(let i=plates.length-1;i>=offset;i--){
      const p=plates[i],u=p.x-x,v=p.z-z
      if(p.y+level<y+rise&&Math.abs(u*c-v*s)<half+.06&&Math.abs(u*s+v*c)<d+1.6)plates.splice(i,1)
    }
    b.level=y
    const spring=tall?rise-half-.24:4.18,cream=own?archTone:high?0xb37653:0xe0d4c3
    for(const side of [-1,1]){
      const wall=face.at(half*side,0,-side*Math.PI/2)
      wall.panel(0,-1,.018,d*2,1+spring,0x83796b,GRAIN,d,3,0,0,0xc0ad93)
      wall.panel(0,-1,.032,d*2,1.67,0x625e56)
      if(!tall)wall.panel(0,spring-.19,.041,d*2,.21,cream)
      const end=face.at(0,d*side,side===1?0:Math.PI)
      if(high){
        bridgeWindows(end,half,rise,house.height+level-y,!!plates)
        if(plates)end.arc(0,spring,.031,half,.18,0x89503c,half,0,Math.PI,12)
        continue
      }
      if(own){
        // Широкая гладкая полоса вокруг проезда, от земли до свода.
        for(const u of [-1,1])end.panel(u*(half+.34),-.5,.06,.68,spring+.5,cream)
        end.arc(0,spring,.06,half,.68,cream,half,0,Math.PI,plates?14:8)
        continue
      }
      for(const u of [-1,1]){
        end.box(u*(half+.13),-1,.02,.31,1+spring,.41,cream)
        end.box(u*(half+.13),spring-.24,.03,.43,.24,.55,0xd1c1ae)
      }
    }
    const parts=plates?10:4
    const point=(k:number,t:number,top=false)=>{
      const theta=k*Math.PI/parts
      return face.pt(-half*Math.cos(theta),top?rise+.09:spring+(tall?half:.92)*Math.sin(theta),t)
    }
    for(let i=0;i<parts;i++){
      const l=i,r=i+1
      b.quad(point(l,-d),point(r,-d),point(r,d),point(l,d),0x897f74,GRAIN,1,3)
      for(const sign of [-1,1]){
        const v=sign*d,u=sign>0?l:r,w=sign>0?r:l
        b.quad(point(u,v),point(w,v),point(w,v,true),point(u,v,true),cream)
      }
    }
    if(plates&&!tall)for(const side of [-1,1]){
      const f=face.at(0,d*side,side===1?0:Math.PI)
      f.ledge(0,rise-.09,.02,half*2+.86,.213,.48,0xbbaa96)
      const light=face.at(0,d*side*.53)
      light.box(0,4.92,0,1.42,.19,.33,0x605e55)
      light.panel(0,4.928,.173,1.31,.086,0xffd798,LIT)
    }
  }
  b.level=level
}
