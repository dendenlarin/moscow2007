import {gridKey,TAU} from '../math.ts'
import {CELL} from '../world/roads.ts'
import {east,isTemple,plan,south} from '../world/hram-troitsy.ts'
import type {Feature} from '../world/tiles.ts'
import {Elevation} from './architecture.ts'
import {Batch,METAL,PLAIN,SLABS,tint,type P3,type Paint} from './batch.ts'
import type {Address} from './plates.ts'
import type {Decor} from './streets.ts'

const white=0xf1efe9,red=0xb93530,green=0x245c40,roof=0x55524f,dark=0x37302d,gold=0xd9ab3c
const wood=0x8a5a2c,glass=0x34373b

// Высоты в метрах от земли. Найдены совместной привязкой пяти снимков
// к ширине контура, точность около полуметра, у глав около метра.
// Восточный край участка ниже западного на полметра, стены доходят до земли.
const foot=-.55,eaves=6.8,ridge=10.6,box=10.2
const chapelSpring=10.8,chapelTop=13.5,naveSpring=13.5,naveTop=18.7

type Map3=(x:number,y:number,d:number)=>P3
type Curve=readonly (readonly [number,number])[]
type Path={s:number;w:number;ns:number;nw:number}[]
type Side=0|1|2|3 // север, запад, юг, восток

const face=(b:Batch,s:number,w:number,side:Side)=>
  new Elevation(b,east(s),south(w),[Math.PI,-Math.PI/2,0,Math.PI/2][side])
const on=(a:Elevation):Map3=>(x,y,d)=>a.pt(x,y,d)

/** Тянет профиль [отступ наружу, высота] вдоль линии плана. */
function sweep(b:Batch,path:Path,prof:Curve,c:Paint,round=false,tile=PLAIN){
  const at=(p:Path[number],[o,y]:readonly [number,number]):P3=>[east(p.s+p.ns*o),y,south(p.w+p.nw*o)]
  for(let j=1;j<prof.length;j++){
    const lo=prof[j-1],hi=prof[j]
    if(!round){
      for(let i=1;i<path.length;i++)b.quad(at(path[i-1],lo),at(path[i],lo),at(path[i],hi),at(path[i-1],hi),c,tile,2,1)
      continue
    }
    // Круглые стены и главы гладкие, поэтому нормаль берём из профиля.
    const l=Math.hypot(hi[0]-lo[0],hi[1]-lo[1])||1,out=(hi[1]-lo[1])/l,up=(lo[0]-hi[0])/l,base=b.size
    for(const p of path)for(const q of [lo,hi])b.put(at(p,q),c,p.ns*out,up,p.nw*out,tile,0,0)
    for(let i=0;i<path.length-1;i++){
      const k=base+i*2
      b.index.push(k,k+2,k+3,k,k+3,k+1)
    }
  }
}
/** Точка в центре, радиус задаёт профиль. */
const circle=(s:number,w:number,n:number):Path=>Array.from({length:n+1},(_,i)=>{
  const a=i*TAU/n
  return {s,w,ns:Math.sin(a),nw:Math.cos(a)}
})
/** Восьмерик: грани смотрят точно по сторонам света. */
const octagon=(s:number,w:number):Path=>Array.from({length:9},(_,i)=>{
  const a=(i-.5)*TAU/8,k=1/Math.cos(TAU/16)
  return {s,w,ns:Math.sin(a)*k,nw:Math.cos(a)*k}
})
const rect=(s0:number,s1:number,w0:number,w1:number):Path=>[
  {s:s0,w:w1,ns:-1,nw:1},{s:s1,w:w1,ns:1,nw:1},{s:s1,w:w0,ns:1,nw:-1},{s:s0,w:w0,ns:-1,nw:-1},{s:s0,w:w1,ns:-1,nw:1}]

// Килевидная дуга придела и трёхлопастная дуга главного куба, x и y в долях.
const keel:Curve=[-90,-72,-54,-36,-18,-7,0,7,18,36,54,72,90].map(a=>{
  const t=a*Math.PI/180
  return [Math.sin(t),a?Math.cos(t)*.95:1] as const
})
const lobes:Curve=(()=>{
  const left:[number,number][]=[]
  for(let i=0;i<=4;i++){const t=i*Math.PI/8;left.push([-1+.57*(1-Math.cos(t)),.52*Math.sin(t)])}
  for(let i=1;i<=4;i++){const t=i*Math.PI/10;left.push([-.43*Math.cos(t),.52+.45*Math.sin(t)])}
  return [...left,[0,1],...left.map(([x,y])=>[-x,y] as [number,number]).reverse()]
})()
const coarse=(c:Curve)=>c.filter((_,i)=>i%2===0||i===(c.length-1)/2)
const scale=(c:Curve,half:number,y:number,rise:number):Curve=>c.map(([x,v])=>[x*half,y+v*rise] as const)

/** Лента вдоль дуги: от отступа внутрь `a` до `z`. */
function ribbon(b:Batch,m:Map3,c:Curve,a:number,z:number,d:number,col:Paint){
  const inner=(i:number,k:number):P3=>{
    const p=c[Math.max(0,i-1)],q=c[Math.min(c.length-1,i+1)]
    const x=q[0]-p[0],y=q[1]-p[1],l=Math.hypot(x,y)||1
    return m(c[i][0]+y/l*k,c[i][1]-x/l*k,d)
  }
  for(let i=1;i<c.length;i++)b.quad(inner(i-1,z),inner(i,z),inner(i,a),inner(i-1,a),col)
}
/** Стена между двумя линиями с одинаковыми x. */
function fill(b:Batch,m:Map3,lo:Curve,hi:Curve,d:number,c:Paint){
  for(let i=1;i<lo.length;i++)b.quad(m(...lo[i-1],d),m(...lo[i],d),m(...hi[i],d),m(...hi[i-1],d),c)
}
const flat=(c:Curve,y:number):Curve=>c.map(([x])=>[x,y] as const)
/** Свод, вытянутый от плоскости фасада назад. */
function vault(b:Batch,m:Map3,c:Curve,front:number,back:number,col:Paint){
  for(let i=1;i<c.length;i++)b.quad(m(...c[i-1],front),m(...c[i],front),m(...c[i],back),m(...c[i-1],back),col)
}
function plate(b:Batch,m:Map3,x:number,y:number,d:number,w:number,h:number,c:Paint,tile=PLAIN,u=1,v=1){
  b.quad(m(x-w/2,y,d),m(x+w/2,y,d),m(x+w/2,y+h,d),m(x-w/2,y+h,d),c,tile,u,v)
}
const bow=(x:number,y:number,half:number,rise:number,n=8,point=0):Curve=>Array.from({length:n+1},(_,i)=>{
  const t=Math.PI*(1-i/n)
  return [x+half*Math.cos(t),y+rise*Math.sin(t)+(i===n/2?point:0)] as const
})

/** Арочное окно: `y` подоконник, `top` верх дуги. */
function light(b:Batch,m:Map3,x:number,y:number,top:number,w:number,d=.03,frame:Paint=0x5c4a3b){
  const r=w/2,spring=top-r
  for(const [k,c,e] of [[.07,frame,0],[0,glass,.02]] as const){
    plate(b,m,x,y-k,d+e,w+2*k,spring-y+k,c,PLAIN)
    const a=bow(x,spring,r+k,r+k,6)
    fill(b,m,flat(a,spring),a,d+e,c)
  }
  if(w>1)for(const s of [-.5,.5])plate(b,m,x+s*w/3,y,d+.035,.05,spring-y,frame)
}
/** Красная килевидная бровка над окном. */
const hood=(b:Batch,m:Map3,x:number,y:number,half:number,d=.05)=>
  ribbon(b,m,bow(x,y,half,half*.5,6,.12),0,.13,d,red)

function gable(b:Batch,s:number,w:number,side:Side,half:number,base:number,spring:number,top:number,depth:number,shape:Curve,near:boolean){
  const a=face(b,s,w,side),m=on(a),c=near?shape:coarse(shape)
  const wall=scale(c,half,spring,top-spring-.2),edge=scale(c,half+.35,spring-.05,top-spring+.05)
  a.panel(0,base,0,half*2,spring-base,white)
  fill(b,m,flat(wall,spring),wall,0,white)
  const o=near?.45:.12,cap=scale(c,half,spring-.05,top-spring+.05)
  if(!near){
    vault(b,m,cap,o,-depth,roof)
    return ribbon(b,m,cap,0,.6,o,red)
  }
  // Свес шире стены, а сам свод не шире, иначе он выйдет сквозь соседний щипец.
  vault(b,m,edge,o,0,roof)
  vault(b,m,cap,0,-depth,roof)
  for(let i=1;i<cap.length;i++)b.quad(m(...cap[i],0),m(...cap[i-1],0),m(...edge[i-1],0),m(...edge[i],0),dark)
  ribbon(b,m,edge,0,.12,o,dark)
  ribbon(b,m,edge,.12,.38,o-.04,red)
  ribbon(b,m,edge,.38,.58,o-.1,green)
  ribbon(b,m,edge,.58,.72,o-.14,red)
  // Подшивка свеса видна с земли.
  const under=scale(c,half-.3,spring-.05,top-spring-.6)
  for(let i=1;i<under.length;i++)b.quad(m(...under[i],o-.12),m(...under[i-1],o-.12),m(...under[i-1],0),m(...under[i],0),tint(white,.7))
}

const onion=(y:number,h:number,r:number,near:boolean):Curve=>
  (near?[[0,.86],[.08,.95],[.2,1],[.33,.98],[.45,.87],[.55,.66],[.64,.42],[.75,.22],[.88,.1],[1,.03]]:
    [[0,.86],[.2,1],[.4,.92],[.6,.52],[.76,.2],[1,.03]]).map(([v,k])=>[r*k,y+h*v] as const)

function cross(b:Batch,s:number,w:number,y:number,h:number){
  const x=east(s),z=south(w)
  b.box(x,y-.1,z,.09,h,.09,gold)
  b.box(x,y+h*.62,z,.07,.09,h*.5,gold)
}

/** Барабан с главой. Восемь окон, колонки, дуги и кокошники в основании. */
function drum(b:Batch,s:number,w:number,r:number,y:number,neck:number,tip:number,bulb:number,near:boolean){
  const path=circle(s,w,near?24:8)
  sweep(b,path,[[r,y],[r,neck]],white,true)
  sweep(b,path,near?[[r,neck-.75],[r+.1,neck-.7],[r+.1,neck-.5]]:[[r+.03,neck-.8],[r+.25,neck]],red,true)
  sweep(b,path,onion(neck,tip-neck,bulb,near),dark,true)
  if(!near)return
  sweep(b,path,[[r+.1,neck-.5],[r+.18,neck-.3]],green,true)
  sweep(b,path,[[r+.18,neck-.3],[r+.3,neck-.06]],red,true)
  sweep(b,path,[[r+.3,neck-.06],[r+.32,neck],[bulb*.84,neck+.02]],gold,true)
  const pitch=TAU/8*r,foot=y+(neck-y)*.24,spring=neck-1.35-pitch*.28
  for(let i=0;i<8;i++){
    const turn=i*TAU/8
    // Плоские детали ложатся на цилиндр: x становится углом.
    const m:Map3=(x,v,d)=>{
      const t=turn+x/r
      return [east(s+(r+d)*Math.sin(t)),v,south(w+(r+d)*Math.cos(t))]
    }
    light(b,m,0,foot+.45,spring+.12,r*.24,.03,0x8b8a84)
    ribbon(b,m,bow(0,spring,pitch/2,pitch*.42,6),0,.11,.06,red)
    plate(b,m,pitch/2,foot+.35,.06,.12,spring-foot-.35,red)
    ribbon(b,m,bow(0,y+.45,pitch/2,pitch*.42,6,.1),0,.13,.1,red)
    ribbon(b,m,bow(0,y+.45,pitch/2-.13,pitch*.42-.13,6,.1),0,.12,.09,green)
    for(let k=0;k<4;k++)plate(b,m,(k-1.5)*pitch/4,neck-1.0,.06,pitch/8,.28,red)
  }
}

/** Апсида: прямые бока от стены, полукруг, карниз с зубцами, полукупол. */
function apse(b:Batch,c:{s:number;w:number;r:number},from:number,h:number,top:number,near:boolean){
  const n=near?12:5,path:Path=[{s:from,w:c.w,ns:0,nw:1}]
  for(let i=0;i<=n;i++){
    const a=Math.PI*i/n
    path.push({s:c.s,w:c.w,ns:Math.sin(a),nw:Math.cos(a)})
  }
  path.push({s:from,w:c.w,ns:0,nw:-1})
  const r=c.r,rise=top-h
  sweep(b,path,[[r,foot],[r,h]],white,true)
  sweep(b,path,[[r+.04,h-.55],[r+.04,h-.2]],red,true)
  sweep(b,path,[[r+.5,h+.1],[r*.86,h+rise*.5],[r*.5,h+rise*.86],[0,top]],roof,true)
  if(!near)return
  sweep(b,path,[[r+.04,h-.2],[r+.14,h]],green,true)
  sweep(b,path,[[r+.14,h-.02],[r+.5,h+.02],[r+.5,h+.1]],dark,true)
  sweep(b,path,[[r+.03,1.5],[r+.03,1.68]],green,true)
  const count=Math.round(Math.PI*r/.42)
  for(let i=0;i<count;i++)plate(b,curved(c),((i+.5)/count-.5)*Math.PI*r,h-.86,.05,.2,.34,red)
}
/** Развёртка полукруга, x отсчитан от востока к северу. */
const curved=(c:{s:number;w:number;r:number}):Map3=>(x,y,d)=>{
  const t=Math.PI/2+x/c.r
  return [east(c.s+(c.r+d)*Math.sin(t)),y,south(c.w+(c.r+d)*Math.cos(t))]
}

function chapel(b:Batch,k:-1|1,near:boolean){
  const s=(plan.trapeza+plan.chapel)/2,half=(plan.chapel-plan.trapeza)/2,deep=2.9,w=k*7.8
  const outer:Side=k<0?0:2
  gable(b,plan.trapeza,w,1,deep,near?6.5:0,chapelSpring,chapelTop,half,keel,near)
  gable(b,plan.chapel,w,3,deep,0,chapelSpring,chapelTop,half,keel,near)
  gable(b,s,k*plan.side,outer,half,foot,chapelSpring,chapelTop,deep,keel,near)
  // К главному кубу обращён такой же щипец, снизу он закрыт кровлей.
  gable(b,s,k*4.9,k<0?2:0,half,chapelSpring-1,chapelSpring,chapelTop,deep,keel,false)
  drum(b,s,w,1.45,13,18.1,23.6,1.95,near)
  cross(b,s,w,23.6,2.3)
  apse(b,{...plan.small,w},plan.chapel,8.4,10.4,near)
  if(!near)return
  for(const [x,z,side,l] of [[plan.trapeza,w,1,deep],[plan.chapel,w,3,deep],[s,k*plan.side,outer,half]] as const){
    const a=face(b,x,z,side)
    a.disk(0,11.2,.03,.72,red)
    a.disk(0,11.2,.05,.58,green)
    a.disk(0,11.2,.07,.42,glass)
    a.panel(0,10.79,.085,.05,.82,0x6b5a4a)
    a.panel(0,11.18,.085,.82,.05,0x6b5a4a)
    for(const q of [-1,1])a.box(q*(l-.52),10.55,.06,1.08,.24,.14,red)
  }
  const m=on(face(b,s,k*plan.side,outer))
  light(b,m,0,4.8,7.2,.85)
  hood(b,m,0,7.25,.85)
  plate(b,m,0,1.5,.03,half*2,.18,green)
  const c=curved({...plan.small,w})
  light(b,c,k<0?.9:-.9,3.8,6.2,.62)
  hood(b,c,k<0?.9:-.9,6.3,.66)
}

function nave(b:Batch,near:boolean){
  const [s0,s1]=plan.nave,s=(s0+s1)/2,half=(s1-s0)/2,deep=plan.half
  gable(b,s0,0,1,deep,8,naveSpring,naveTop,half,lobes,near)
  gable(b,s1,0,3,deep,foot,naveSpring,naveTop,half,lobes,near)
  gable(b,s,-deep,0,half,foot,naveSpring,naveTop,deep,lobes,near)
  gable(b,s,deep,2,half,foot,naveSpring,naveTop,deep,lobes,near)
  drum(b,s,0,2.35,18.2,25.5,32.2,2.8,near)
  cross(b,s,0,32.2,2.4)
  for(const k of [-1,1])apse(b,{...plan.wing,w:k*plan.wing.w},s1,8.4,9.9,near)
  apse(b,plan.apse,s1,10.8,13.4,near)
  for(const k of [-1,1] as const)stairs(b,k,near)
  if(!near)return
  const window=(m:Map3,x:number,y:number,top:number)=>{
    light(b,m,x,y,top,.8)
    for(const q of [-1,1])plate(b,m,x+q*.58,y-.05,.05,.14,top-y-.25,red)
    ribbon(b,m,bow(x,top-.35,.65,.55,6,.15),0,.15,.06,red)
  }
  for(const [z,side] of [[-deep,0],[deep,2]] as const){
    const a=face(b,s,z,side),m=on(a)
    window(m,0,13.1,15.6)
    for(const q of [-1,1]){
      window(m,q*3.2,10.2,12.6)
      a.box(q*2.6,15.05,.05,.5,.2,.12,red)
    }
    ribbon(b,m,[[-1.9,10.25],[-.65,10.25],[0,11.25],[.65,10.25],[1.9,10.25]],0,.13,.04,red)
  }
  const west=on(face(b,s0,0,1))
  window(west,0,12.4,14.9)
  for(const side of [1,3] as const){
    const a=face(b,side===1?s0:s1,0,side)
    for(const q of [-1,1])a.box(q*2.4,15.05,.05,.5,.2,.12,red)
  }
  // Образ на средней апсиде, сюжет показан общим пятном.
  const c=curved(plan.apse)
  plate(b,c,0,6.1,.05,1.15,1.75,0x2b2926)
  plate(b,c,0,6.18,.07,.98,1.58,0xb08a3e)
  plate(b,c,0,6.2,.09,.62,.85,0x6b2f2b)
  plate(b,c,0,7.05,.09,.3,.42,0x8a6040)
  hood(b,c,0,7.95,.95)
  for(const q of [-1,1]){
    light(b,c,q*2.35,3.7,6.2,.75)
    hood(b,c,q*2.35,6.3,.75)
    const l=curved({...plan.wing,w:-q*plan.wing.w})
    light(b,l,q*1.15,3.8,6,.55)
    hood(b,l,q*1.15,6.1,.6)
  }
}

/** Крытая лестница между апсидой придела и углом куба. */
function stairs(b:Batch,k:-1|1,near:boolean){
  const s0=17.2,s1=plan.nave[1],w0=k*plan.half,w1=k*8,mid=(s0+s1)/2,l=s1-s0,side:Side=k<0?0:2
  const top=(s:number)=>6.9-(s-s0)/l*3.2
  const a=face(b,mid,w1,side),m=on(a),dir=k<0?-1:1,at=(x:number)=>mid+dir*x
  const edge:Curve=[[-l/2,top(at(-l/2))],[l/2,top(at(l/2))]]
  if(!near)fill(b,m,flat(edge,foot),edge,0,white)
  else{
    // Две арки в плоскости стены: высокая у придела, низкая к углу.
    const arches=[[19.05,1.35,4.9],[22.05,1.15,2.95]].map(([s,r,h])=>[dir*(s-mid),r,h]).sort((p,q)=>p[0]-q[0])
    let x=-l/2
    const y=(v:number)=>top(at(v))
    const slab=(u:number,v:number)=>fill(b,m,[[u,foot],[v,foot]],[[u,y(u)],[v,y(v)]],0,white)
    for(const [c,r,h] of arches){
      slab(x,c-r)
      const o=bow(c,h-r,r,r)
      fill(b,m,o,o.map(([u])=>[u,y(u)] as const),0,white)
      fill(b,m,flat(o,foot),o,-.45,0x8d8b86)
      for(const e of [-1,1] as const){
        const p=m(c+e*r,foot,0),q=m(c+e*r,foot,-.45),t=m(c+e*r,h-r,-.45),v=m(c+e*r,h-r,0)
        if(e<0)b.quad(p,q,t,v,0xcfccc4);else b.quad(q,p,v,t,0xcfccc4)
      }
      x=c+r
    }
    slab(x,l/2)
    plate(b,m,dir*(23.5-mid),1.5,.02,.5,.18,green)
  }
  const e=face(b,s1,(w0+w1)/2,3)
  e.panel(0,foot,0,2.75,3.7-foot,white)
  if(near){const o=bow(0,1.9,.8,.8);fill(b,on(e),flat(o,foot),o,.02,0x6f6c68)}
  const p=(s:number,w:number,y:number):P3=>[east(s),y,south(w)]
  // Кровля спускается к углу куба и немного от стены наружу.
  const lo=s1+.4,hi=s0,out=w1+k*.4,y0=top(lo)+.12,y1=top(hi)+.12,rise=1.1
  const [n0,n1,v0,v1]=[p(lo,w0,y0+rise),p(hi,w0,y1+rise),p(lo,out,y0),p(hi,out,y1)]
  const skirt=([x,y,z]:P3):P3=>[x,y-.22,z]
  if(k>0)b.quad(v1,v0,n0,n1,roof,METAL,2,1);else b.quad(n1,n0,v0,v1,roof,METAL,2,1)
  if(k>0)b.quad(skirt(v1),skirt(v0),v0,v1,dark);else b.quad(skirt(v0),skirt(v1),v1,v0,dark)
  if(k>0)b.quad(skirt(v0),skirt(n0),n0,v0,dark);else b.quad(skirt(n0),skirt(v0),v0,n0,dark)
  const [q,r,t]=[p(s1,w1,3.7),p(s1,w0,3.7),p(s1,w0,3.7+rise)]
  if(k>0)b.triangle(q,r,t,white);else b.triangle(r,q,t,white)
}

/** Низкая трапезная: ряд арочных окон, пояса, зубчатый карниз, вальмовая кровля. */
function refectory(b:Batch,k:-1|1,near:boolean){
  const W=plan.side,S=plan.trapeza,t=3.1
  const corner={s:0,w:k*W,ns:-1,nw:k}
  const path:Path=k<0?[{s:S,w:-W,ns:0,nw:-1},corner,{s:0,w:-t,ns:-1,nw:0}]:
    [{s:0,w:t,ns:-1,nw:0},corner,{s:S,w:W,ns:0,nw:1}]
  sweep(b,path,[[0,foot],[0,eaves]],white)
  sweep(b,path,[[.06,eaves-(near?.25:.7)],[.12,eaves]],red)
  const y=eaves+.25,out=.9
  const p=(s:number,w:number,h:number):P3=>[east(s),h,south(k*w)]
  const a=p(-out,W+out,y),q=p(S,W+out,y),c=p(S,4,ridge),d=p(S,0,ridge),e=p(-out,0,y)
  if(k<0){b.triangle(q,a,c,roof,METAL,3,3);b.quad(a,e,d,c,roof,METAL,4,2)}
  else{b.triangle(a,q,c,roof,METAL,3,3);b.quad(e,a,c,d,roof,METAL,4,2)}
  const g=p(plan.nave[0],4.9,ridge),h=p(plan.nave[0],0,ridge),j=p(S,4.9,ridge)
  if(k<0)b.quad(j,d,h,g,roof);else b.quad(d,j,g,h,roof)
  if(!near)return
  sweep(b,path,[[.05,eaves-.5],[.1,eaves-.25]],green)
  sweep(b,path,[[.12,eaves],[out,eaves+.1]],0x8f6238)
  sweep(b,path,[[out,eaves+.1],[out,y]],dark)
  for(const [v,h,c] of [[1.5,.18,green],[2.72,.16,green],[2.88,.14,red],[4.1,.22,green],[4.32,.2,red]] as const)
    sweep(b,path,[[.03,v],[.03,v+h]],c)
  // Стены в местных координатах: [вид, оси окон, ширина, шаг].
  const west=face(b,0,k*(W+t)/2,1),long=face(b,S/2,k*W,k<0?0:2)
  const north=W-t
  for(const [a,w,step,axes] of [
    [west,north,2.6,[2.05,4.65,7.25].map(v=>k*(north/2-v))],
    [long,S,2.35,[1.4,3.75,6.1].map(v=>k*(v-S/2))]] as const){
    const m=on(a)
    for(const x of axes){
      if(Math.abs(x)>w/2-.2)continue
      light(b,m,x,3.05,5.2,1.7,.05)
      const l=Math.max(-w/2,x-step/2),r=Math.min(w/2,x+step/2)
      ribbon(b,m,bow(x,4.75,step/2,.85,8,.14).filter(([u])=>u>=l-.01&&u<=r+.01),0,.13,.07,red)
      // Полуподвальное окно.
      const o=bow(x,.05,.8,.75,6)
      fill(b,m,flat(o,-.1),o,.03,0x2b2a28)
    }
    const squares=Math.round(w/.87)
    for(let i=0;i<squares;i++){
      const x=((i+.5)/squares-.5)*w
      plate(b,m,x,1.86,.04,.56,.66,red)
      plate(b,m,x,2.05,.055,.24,.28,green)
    }
    const teeth=Math.round(w/.8)
    for(let i=0;i<teeth;i++){
      const x=((i+.5)/teeth-.5)*w
      plate(b,m,x,eaves-.78,.05,.56,.28,red)
      plate(b,m,x,eaves-1.05,.05,.26,.28,red)
    }
  }
}

function tower(b:Batch,near:boolean){
  const s0=-2.4,s1=3.8,t=3.1,c=(s0+s1)/2,path=rect(s0,s1,-t,t)
  sweep(b,path,[[0,foot],[0,box]],white)
  sweep(b,path,[[.05,box-.5],[.12,box]],red)
  if(near){
    sweep(b,path,[[.06,box-.55],[.08,box-.28]],green)
    sweep(b,path,[[.12,box],[.7,box+.06],[.7,box+.2]],dark)
  }
  sweep(b,path,[[near?.7:.5,box+.2],[-.2,box+.75]],roof)
  const eight=octagon(c,0),r=2.95
  sweep(b,eight,[[r,box+.5],[r,12.3]],white)
  sweep(b,eight,[[r+.12,12.3],[r+.12,12.85],[r-.9,12.87]],red)
  // Ярус звона: проёмы между восемью столбами и тёмная глубина.
  const width=2*r*Math.tan(TAU/16),spring=15.5,apex=16.75
  const top=scale(near?keel:coarse(keel),width/2,spring,apex-spring)
  if(near)sweep(b,eight,[[r+.05,12.3],[r+.14,12.5]],green)
  if(near)sweep(b,eight,[[r-.95,12.8],[r-.95,16.4]],0x55504b)
  for(let i=0;i<8;i++){
    const a=new Elevation(b,east(c+r*Math.sin(i*TAU/8)),south(r*Math.cos(i*TAU/8)),i*TAU/8),m=on(a)
    if(!near){
      a.panel(0,12.8,0,width,spring-12.8,white)
      a.panel(0,12.9,.03,.95,2.6,0x55504b)
      fill(b,m,flat(top,spring),top,0,red)
      continue
    }
    const o=.48,p=(width/2-o)
    for(const q of [-1,1]){
      a.panel(q*(o+p/2),12.8,0,p,spring-12.8,white)
      a.panel(q*(o+p/2),14.62,.05,p,.22,green)
      a.panel(q*(o+p/2),14.84,.07,p,.24,red)
      const x=q*o,lo=m(x,12.8,0),li=m(x,12.8,-.9),hi=m(x,spring,-.9),ho=m(x,spring,0)
      if(q<0)b.quad(lo,li,hi,ho,0xd8d4cb);else b.quad(li,lo,ho,hi,0xd8d4cb)
      a.panel(q*.36,11.35,.03,.46,.5,0x3a3340)
      a.panel(q*.36,11.42,.045,.3,.36,0x7c6a92)
    }
    const hole=bow(0,spring,o,.5,12).map(([x,y])=>[x,y] as const)
    const above=hole.map(([x])=>[x,spring+(apex-spring)*Math.cos(Math.asin(Math.min(1,Math.abs(x)*2/width)))*.95] as const)
    fill(b,m,hole,above,0,white)
    for(const q of [-1,1]){
      const xs=[0,.33,.66,1].map(v=>q<0?-width/2+v*p:o+v*p)
      const h:Curve=xs.map(x=>[x,spring+(apex-spring)*Math.sqrt(Math.max(0,1-(x*2/width)**2))*.95])
      fill(b,m,flat(h,spring),h,0,white)
    }
    vault(b,m,top,.16,-1.1,roof)
    ribbon(b,m,top,0,.13,.16,red)
    ribbon(b,m,top,.13,.27,.13,green)
    ribbon(b,m,top,.27,.38,.1,red)
    a.rail(0,12.85,-.12,.94,.75,0x3b3632,.24)
    // Колокол в проёме.
    const bell=circle(c+(r-.5)*Math.sin(i*TAU/8),(r-.5)*Math.cos(i*TAU/8),8)
    sweep(b,bell,[[.33,14.15],[.24,14.35],[.18,14.7],[0,14.85]],0x3a332c,true)
    a.panel(0,14.85,-.5,.96,.1,0x8d3a30)
  }
  sweep(b,eight,[[2.72,15.9],[.82,21.4]],0x4b4247)
  const small=circle(c,0,near?16:6)
  sweep(b,small,[[.66,21.4],[.66,23.3]],white,true)
  sweep(b,small,onion(23.4,2.2,.95,near),gold,true)
  cross(b,c,0,25.6,2)
  if(!near)return
  sweep(b,eight,[[.82,21.4],[.95,21.45],[.95,21.6]],green)
  sweep(b,eight,[[.95,21.6],[.98,21.78],[.6,21.8]],gold)
  sweep(b,small,[[.68,22.95],[.8,23.2]],green,true)
  sweep(b,small,[[.8,23.2],[.86,23.4]],gold,true)
  for(const p of eight.slice(0,8)){
    const at=(o:number,y:number):P3=>[east(p.s+p.ns*o),y,south(p.w+p.nw*o)]
    b.beam(at(2.7,16.1),at(.84,21.42),.13,0xc2b183)
  }
  // Слуховые киоты на четырёх гранях шатра.
  for(const side of [0,1,2,3] as const){
    const turn=[[0,-1],[-1,0],[0,1],[1,0]][side],a=face(b,c+turn[0]*2.1,turn[1]*2.1,side),m=on(a)
    a.box(0,17.5,-.5,.95,1.6,1,roof)
    const o=bow(0,19.1,.56,.5,6,.1)
    vault(b,m,o,.06,-1.1,roof)
    fill(b,m,flat(o,17.5),o,.03,red)
    const g=bow(0,18.9,.34,.32,6)
    fill(b,m,flat(g,17.7),g,.05,green)
    plate(b,m,0,17.95,.07,.26,.55,0x8d7a4c)
  }
  // Икона Троицы над крыльцом: рама, золотистое поле, три фигуры.
  const a=face(b,s0,0,1)
  a.panel(0,7.75,.05,1.32,1.98,0x2b2926)
  a.panel(0,7.83,.07,1.16,1.82,0x9a8a4e)
  for(const [x,y,h] of [[-.34,8.2,.75],[0,8.45,.8],[.34,8.2,.75]]){
    a.panel(x,y,.085,.3,h,x?0x355b7a:0x7a3530)
    a.disk(x,y+h+.1,.09,.13,0xe0bd62,.13,8)
  }
  a.panel(0,7.9,.09,.5,.3,0xd8cfae)
}

/** Крыльцо под аркой с портальной дверью и ступенями. */
function porch(b:Batch,near:boolean,plates?:Address[]){
  const s0=plan.porch,s1=-2.4,half=3.25,l=s1-s0
  const arc=bow(0,5.45,2.2,.95,8)
  const lip:Curve=[[-half-.2,5.45],...arc,[half+.2,5.45]]
  const a=face(b,s0,0,1),m=on(a)
  // Кровля от стены колокольни к волнистому краю.
  for(let i=1;i<lip.length;i++){
    const p=lip[i-1],q=lip[i]
    b.quad(m(p[0],p[1]+.12,.3),m(q[0],q[1]+.12,.3),m(q[0],7.1,-l),m(p[0],7.1,-l),roof,METAL,.4,1)
    if(!near)continue
    b.quad(m(p[0],p[1],.3),m(q[0],q[1],.3),m(q[0],q[1]+.12,.3),m(p[0],p[1]+.12,.3),dark)
    b.quad(m(p[0],p[1]-.02,0),m(q[0],q[1]-.02,0),m(q[0],q[1],.3),m(p[0],p[1],.3),tint(white,.55))
  }
  const o=1.75,spring=4.1,hole=bow(0,spring,o,1.65,8)
  const head=(x:number)=>Math.abs(x)>2.2?5.45:5.45+.95*Math.sqrt(1-(x/2.2)**2)
  const wall:Curve=[-half,-2.2,-o].map(x=>[x,head(x)])
  for(const w of [wall,wall.map(([x,y])=>[-x,y] as const).reverse()])fill(b,m,flat(w,-.3),w,0,white)
  fill(b,m,hole,hole.map(([x])=>[x,head(x)] as const),0,white)
  // Боковые стены с меньшими арками.
  for(const k of [-1,1] as const){
    const e=face(b,(s0+s1)/2,k*half,k<0?0:2),n=on(e),dir=k<0?-1:1
    const y=(x:number)=>5.45+(dir*x+l/2)/l*1.65
    const g=bow(dir*.55,3.9,.95,.95,8),x0=g[0][0],x1=g[8][0]
    fill(b,n,[[-l/2,-.3],[x0,-.3]],[[-l/2,y(-l/2)],[x0,y(x0)]],0,white)
    fill(b,n,[[x1,-.3],[l/2,-.3]],[[x1,y(x1)],[l/2,y(l/2)]],0,white)
    fill(b,n,g,g.map(([x])=>[x,y(x)] as const),0,white)
    if(near)for(const [r,z,c] of [[0,.16,red],[.16,.32,green],[.32,.44,red]] as const)ribbon(b,n,bow(dir*.55,3.95,1.4,1.4,8),r,z,.05,c)
  }
  const d=face(b,s1,0,1),n=on(d)
  if(!near){
    const g=bow(0,3.9,1.5,1.5,4)
    fill(b,n,flat(g,1),g,.02,0x7a5a35)
    ribbon(b,m,[[-half,4.6],[-2.4,4.6],...bow(0,4.6,2.3,1.55,4),[2.4,4.6],[half,4.6]],0,.5,.05,red)
    return
  }
  const crown:Curve=[[-half-.02,4.62],[-2.42,4.62],...bow(0,4.7,2.3,1.5,10,.08),[2.42,4.62],[half+.02,4.62]]
  ribbon(b,m,crown,0,.2,.1,red)
  ribbon(b,m,crown,.2,.36,.08,green)
  ribbon(b,m,crown,.36,.52,.06,red)
  // Под сводом крыльца тень: стена за аркой, толщина арки и потолок.
  d.panel(0,-.3,.015,2*half,7,0xa9a59b)
  for(let i=1;i<hole.length;i++)b.quad(m(...hole[i-1],-.75),m(...hole[i],-.75),m(...hole[i],0),m(...hole[i-1],0),0xb9b5ab)
  const bands=(e:Elevation,w:number)=>{
    for(const [y,h] of [[.08,.3],[1.72,.2],[2.98,.2]])e.panel(0,y,.03,w,h,green)
  }
  for(const k of [-1,1] as const){
    const inner=a.at(k*o,-.75,-k*Math.PI/2)
    inner.panel(0,-.3,0,1.5,spring+.3,0xdedbd2)
    bands(inner,1.5)
    for(const [e,w] of [[a.at(k*(half+o)/2,0),1.5],[face(b,s0+.62,k*half,k<0?0:2),1.24]] as const){
      bands(e,w)
      e.panel(0,2.05,.03,.72,.8,red)
      e.panel(0,2.28,.045,.34,.36,green)
    }
  }
  // Портал: резная дуга охристыми полосами и деревянная дверь.
  for(const [r,c,e] of [[1.62,0x6f6a45,.03],[1.45,0xa8854f,.05],[1.28,0x7b3a2c,.07],[1.18,0xb08c56,.09],[.98,wood,.11]] as const){
    const g=bow(0,3.7,r,r*.98,10)
    fill(b,n,flat(g,1.05),g,e,c)
  }
  d.panel(.42,1.05,.13,.82,2.6,0x1e1a18)
  for(const x of [-.55,0])d.panel(x,1.05,.13,.04,3.4,tint(wood,.6))
  for(const k of [-1,1])d.panel(k*1.3,3.45,.1,.62,.26,0xa9573a)
  for(let i=0;i<6;i++)a.box(0,-.3,-.35-i*.32-(l-.35-i*.32)/2,2*o,.3+(i+1)*.175,l-.35-i*.32,0x6d5a55,0x7d6963)
  if(!plates)return
  // Табличка у входа, три строки прочитаны на снимке 2010 года.
  a.box(2.5,3.35,.03,1.02,.52,.06,0xb7a77c)
  ;['Храм','Живоначальной Троицы','в Старых Черёмушках'].forEach((t,i)=>
    a.sign(plates,2.5,3.78-i*.16,.07,.96,.15,t,'#b7a77c','#3a3022','italic 25px Georgia'))
}

/** Храм по снимкам 22 мая 2010 и 29 июля 2011 года. */
export function temple(b:Batch,f:Feature,plates?:Address[]){
  if(!isTemple(f))return false
  const near=!!plates
  for(const k of [-1,1] as const){
    refectory(b,k,near)
    chapel(b,k,near)
  }
  nave(b,near)
  tower(b,near)
  porch(b,near,plates)
  return true
}

/** Мощёная площадка перед входом: [s0, s1, w0, w1]. Западный край по ступеням на снимке 2010 года. */
export const court=[-19.5,0,-11,14] as const
// Здесь на снимках открытые газоны и площадка, деревьев между камерой и храмом нет.
const open=[[-35,0,-11,14],[-22,30,-31,-10.7],[29,42,-8,11]] as const
export const inOpen=(x:number,z:number)=>{
  const s=x-east(0),w=z-south(0)
  return open.some(([a,b,c,d])=>s>a&&s<b&&w>c&&w<d)
}

export function templeYard(b:Batch,key:number,decor:Decor){
  decor.plants=decor.plants.filter(p=>!inOpen(p.x,p.z))
  const [s0,s1,w0,w1]=court,x=east((s0+s1)/2),z=south((w0+w1)/2)
  if(gridKey(Math.floor(x/CELL),Math.floor(z/CELL))!==key)return
  b.level=null
  // Плитка доходит до стен, крыльцо стоит поверх неё.
  b.strip(east(s0),z,east(s1),z,-.03,-.03,w1-w0,tint(0xf4e6cc,1.45),SLABS,(s1-s0)/8,(w1-w0)/8)
}
