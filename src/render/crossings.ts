import * as T from 'three'
import {dist2,clamp,mix,type Vec} from '../math.ts'
import {BRIDGE,type Roads} from '../world/roads.ts'
import {mainSpans,sharedDeck,type MainSpan} from '../world/river-crossings.ts'
import {ground,DATUM} from '../world/relief.ts'
import {waterline} from '../world/shipping.ts'
import {ASPHALT,Batch,GRAIN,GLASS,LIT,MASONRY,PLAIN,SLABS,type P3} from './batch.ts'
import {RIVER_LAYER} from './river.ts'

type Side={s:number;y:number;inner:number;outer:number}
const iron=0x465253,metal=0x728285,cream=0xddd2bb,cap=0xb9b0a1,concrete=0x918c80
const channel=waterline-DATUM

/** Каждая сторона пролёта привязана к своей линии графа. Снимаем
 * поперечники в объединении узлов, не требуя совпадения двух сеток. */
function profiles(g:Roads,p:MainSpan){
  const directions=[new Map<number,Side>(),new Map<number,Side>()]
  g.nearby(p.x,p.z,360,id=>{
    const a=g.a[id],b=g.b[id]
    if(!(g.attr[id]&BRIDGE)||sharedDeck(g.name(id),g.x[a],g.z[a])!==p)return
    const sign=(g.x[b]-g.x[a])*p.u+(g.z[b]-g.z[a])*p.v>0?1:-1
    const side=directions[sign>0?1:0]
    for(const n of [a,b]){
      if(side.has(n))continue
      const x=g.x[n],z=g.z[n],dx=x-p.x,dz=z-p.z
      const s=p.u*dx+p.v*dz,d=p.u*dz-p.v*dx
      const y=ground(x,z)+g.level(id,n===a?0:1,x,z)
      const inner=d-sign*(g.width[id]*.5+.12),outer=d+sign*(g.width[id]*.5+.16)
      side.set(n,{s,y,inner,outer})
    }
  })
  return directions.map(m=>[...m.values()].sort((a,b)=>a.s-b.s))
}

function profile(line:Side[],s:number){
  let i=1
  while(i<line.length-1&&line[i].s<s)i++
  const a=line[i-1],c=line[i]
  const t=clamp((s-a.s)/(c.s-a.s||1),0,1)
  return {s,y:mix(a.y,c.y,t),inner:mix(a.inner,c.inner,t),outer:mix(a.outer,c.outer,t)}
}

export function crossingGeometry(p:MainSpan,g:Roads){
  const [lhs,rhs]=profiles(g,p)
  if(lhs.length<2||rhs.length<2)throw Error('Не найдено встречное направление '+p.name)
  const min=Math.max(lhs[0].s,rhs[0].s),max=Math.min(lhs.at(-1)!.s,rhs.at(-1)!.s)
  const cuts=[...new Set([min,max,...lhs.map(v=>v.s),...rhs.map(v=>v.s)])]
    .filter(s=>s>=min&&s<=max).sort((a,b)=>a-b)
  const b=new Batch(),angle=Math.atan2(p.v,p.u)
  const {kind,half}=p,metro=kind==='metro',rail=kind==='tram',stone=kind==='stone'
  const steel=stone?0xbb8976:kind==='box'?0x758890:0x5c6866
  const side=stone?0xd4a08c:0xaaa79c
  const point=(s:number,d:number,y:number):P3=>[p.x+p.u*s-p.v*d,y,p.z+p.v*s+p.u*d]
  const box=(s:number,d:number,y:number,w:number,h:number,l:number,c:number,top=c)=>{
    const a=point(s,d,y)
    b.box(a[0],y,a[2],w,h,l,c,angle,top)
  }
  const station=(s:number)=>{
    const l=profile(lhs,s),r=profile(rhs,s)
    const middle=(l.inner+r.inner)*.5
    const across=(f:number,h:number)=>point(s,mix(l.inner,r.inner,f),mix(l.y,r.y,f)+h)
    const at=(d:number,h:number)=>point(s,d,mix(l.y,r.y,clamp((d-l.inner)/(r.inner-l.inner||1),0,1))+h)
    return {s,l,r,mid:middle,y:(l.y+r.y)*.5,across,at}
  }
  const wide=metro||stone||rail||kind==='steel'
  const apron=wide?2.83:1.75
  let a=station(min)
  for(const s of cuts.slice(1)){
    const c=station(s),ds=c.s-a.s
    // Общий настил. В центре части мостов сходятся в одну точку.
    if(a.r.inner>a.l.inner+.08&&c.r.inner>c.l.inner+.08){
      b.quad(a.across(0,.055),a.across(1,.055),c.across(1,.055),c.across(0,.055),rail?0xd0c6b7:0xd9d3ca,
        rail?SLABS:ASPHALT,.8,ds/10,0,a.s/10)
      if(!rail){
        for(const d of [-.144,.144]){
          b.quad(a.at(a.mid+d-.064,.071),a.at(a.mid+d+.064,.071),c.at(c.mid+d+.064,.071),
            c.at(c.mid+d-.064,.071),0xe2ddd1,PLAIN)
        }
        if(kind==='box'||metro)b.beam(a.at(a.mid,.47),c.at(c.mid,.47),.54,concrete)
      }else if(Math.min(a.r.inner-a.l.inner,c.r.inner-c.l.inner)>5.8){
        for(const dir of [-1,1]){
          for(const d of [-.762,.762]){
            const u=dir*1.76+d
            b.beam(a.at(a.mid+u,.107),c.at(c.mid+u,.107),.109,iron)
            b.beam(a.at(a.mid+u,.164),c.at(c.mid+u,.164),.056,0xcac9be)
          }
          b.beam(a.at(a.mid+dir*1.76,5.91),c.at(c.mid+dir*1.76,5.91),.046,iron)
        }
      }
    }
    const l0=a.l.outer-apron,l1=c.l.outer-apron,r0=a.r.outer+apron,r1=c.r.outer+apron
    b.quad(a.at(l0,-1.34),c.at(l1,-1.34),c.at(r1,-1.34),a.at(r0,-1.34),0x6a6b63,GRAIN,ds/4,3)
    for(const sign of [-1,1]){
      const f=sign<0?a.l:a.r,h=sign<0?c.l:c.r
      const A=(d:number,y:number)=>point(f.s,f.outer+sign*d,f.y+y)
      const C=(d:number,y:number)=>point(h.s,h.outer+sign*d,h.y+y)
      const strip=(p0:P3,p1:P3,p2:P3,p3:P3,color:number,tile=PLAIN)=>{
        if(sign===1)b.quad(p0,p1,p2,p3,color,tile,.9,ds/6,0,a.s/6)
        else b.quad(p1,p0,p3,p2,color,tile,.9,ds/6,0,a.s/6)
      }
      strip(A(0,-.074),A(0,.169),C(0,.169),C(0,-.074),concrete)
      strip(A(0,.169),A(apron,.169),C(apron,.169),C(0,.169),0xd3cabc,SLABS)
      strip(A(apron,.169),A(apron,-1.34),C(apron,-1.34),C(apron,.169),side,stone?MASONRY:GRAIN)
      b.beam(A(apron,.043),C(apron,.043),.25,cream)
      b.beam(A(apron,-1.23),C(apron,-1.23),.24,steel)
      for(const y of [.31,.96,1.31])b.beam(A(apron-.23,y),C(apron-.23,y),y<.4?.284:.094,y<.4?cap:iron)
      const count=Math.ceil(ds/2.39)
      for(let j=0;j<count;j++){
        const t=j/count,y=mix(f.y,h.y,t)
        const d=mix(f.outer,h.outer,t)+sign*(apron-.23)
        box(a.s+t*ds,d,y+.23,.122,1.1,.14,iron,cap)
        if(wide&&ds/count>1.3){
          const q=(j+1)/count,w=(t+q)*.5
          const v=(v:number,dy:number)=>point(a.s+ds*v,mix(f.outer,h.outer,v)+sign*(apron-.23),mix(f.y,h.y,v)+dy)
          b.beam(v(t,.91),v(w,.359),.051,iron)
          b.beam(v(w,.359),v(q,.91),.051,iron)
        }
      }
    }
    a=c
  }
  // Опоры на урезе и две симметричные арочные фермы.
  for(const dir of [-1,1]){
    const s=dir*half,sec=station(s)
    const width=sec.r.outer-sec.l.outer+apron*1.78
    const foot=channel+(kind==='box'?5.4:metro?3.5:3.12)
    box(s,sec.mid,channel-.54,6.85,foot-channel+.54,width+2.7,0x897d6e,cream)
    box(s,sec.mid,foot-.51,7.18,.54,width+2.94,side,cap)
    for(const sign of [-1,1]){
      const d=(sign===1?sec.r.outer:sec.l.outer)+sign*(apron-1.6)
      const y=sign===1?sec.r.y:sec.l.y
      box(s,d,foot,3.8,Math.max(.4,y-foot-1.24),2.74,side)
      box(s,d,y-1.78,4.52,.52,3.23,cream)
      if(kind==='box')continue
      const arch=(abs:number,lo:boolean)=>{
        const t=station(abs),high=metro?channel+10.13:t.y-1.446
        const rise=high-foot
        const value=high-rise*(abs/half)**2
        return point(abs,d,value-(lo?1.13:0))
      }
      const steps=17
      for(let i=0;i<steps;i++){
        const x=s*i/steps,z=s*(i+1)/steps
        const a=arch(x,false),c=arch(z,false)
        b.beam(a,c,stone?1.76:.96,steel)
        if(stone){
          const f=station(x),h=station(z)
          const b0=point(x,d,f.y-1.19),b1=point(z,d,h.y-1.19)
          if(dir===sign)b.quad(a,c,b1,b0,side,MASONRY,Math.abs(z-x)/1.8,3)
          else b.quad(c,a,b0,b1,side,MASONRY,Math.abs(z-x)/1.8,3)
        }else{
          b.beam(arch(x,true),arch(z,true),.44,metal)
          if(i%2===1){
            b.beam(arch(x,true),c,.24,steel)
            b.beam(a,point(x,d,metro?channel+11.51:station(x).y-1.22),.39,metal)
          }
        }
      }
    }
  }
  // Опоры освещения и поперечины контактной сети.
  for(let s=Math.ceil(min/28)*28;s<max;s+=28){
    const sec=station(s)
    for(const dir of [-1,1]){
      const t=dir===1?sec.r:sec.l,d=t.outer+dir*(apron-.47),y=t.y
      const ornate=stone||kind==='steel'
      const h=ornate?7.04:8.6
      box(s,d,y+.14,.51,1.17,.52,iron,cap)
      box(s,d,y+1,.177,h-1,.185,iron)
      if(ornate){
        for(const side of [-1,1]){
          b.beam(point(s,d,y+h-.84),point(s+side*.88,d,y+h),.095,iron)
          box(s+side*.88,d,y+h,.36,.63,.36,0xd5c4a0,cream)
          box(s+side*.88,d,y+h+.62,.44,.12,.43,iron)
          const x=s+side*.88,z=d-dir*.19
          b.quad(point(x-.13,z,y+h+.06),point(x+.13,z,y+h+.06),
            point(x+.13,z,y+h+.58),point(x-.13,z,y+h+.58),0xffcf73,LIT)
        }
      }else{
        b.beam(point(s,d,y+h-.82),point(s,d-dir*2.35,y+h),.136,metal)
        box(s,d-dir*2.52,y+h-.15,.31,.17,.97,cap)
      }
    }
    if(rail)b.beam(sec.at(sec.l.outer-apron+.47,6.1),sec.at(sec.r.outer+apron-.47,6.1),.072,iron)
  }

  if(metro){
    // Нижний ярус со стеклянным залом станции «Воробьёвы горы».
    const y=channel+11.76
    box(0,0,y-1.45,263,1.49,18.3,0xafa79c,cap)
    for(const sign of [-1,1]){
      const d=sign*9
      for(let s=-130;s<130;s+=5){
        const top=Math.max(y+2.75,Math.min(y+6.04,station(s).y-1.87))
        const P=(u:number,h:number)=>point(u,d,h)
        const x=sign===1?s:s+5,z=sign===1?s+5:s
        b.quad(P(x,y),P(z,y),P(z,top),P(x,top),0x93b6c0,GLASS,.25,.5)
        box(s,d,y,.234,top-y,.331,cream)
        box(s+2.5,d,top-.119,5,.266,.47,cream)
        if(s%20===0){
          const rise=station(s).y-y-1.37
          box(s,d-sign*1.02,y,1.16,rise,1.51,0xd9cdb5)
        }
      }
      box(0,d,y-.87,263,.42,.49,0x98433b)
      box(0,d,y+1.54,261,.126,.32,lightMetal)
      box(0,d,y+3.46,261,.126,.32,lightMetal)
    }
    box(0,0,y+5.88,240,.32,18.34,cap)
  }
  return b.geometry()
}

const lightMetal=0xb8c0bb
export class Crossings {
  private cache=new Map<MainSpan,T.Mesh>()
  constructor(private root:T.Group,private g:Roads,private m:T.Material){}
  update(p:Vec,far:number){
    for(const span of mainSpans){
      let mesh=this.cache.get(span)
      const visible=dist2(p,span)<(far+345)**2
      if(visible&&!mesh){
        mesh=new T.Mesh(crossingGeometry(span,this.g),this.m)
        mesh.layers.enable(RIVER_LAYER)
        mesh.name=span.name
        mesh.matrixAutoUpdate=false
        mesh.castShadow=mesh.receiveShadow=true
        this.cache.set(span,mesh)
        this.root.add(mesh)
      }
      if(mesh)mesh.visible=visible
    }
  }
}
