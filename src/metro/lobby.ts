import {lanes,partition,stairsRise,stairsRun,stairPoint,type Layout} from './layout.ts'
import {Model,type P} from './model.ts'

const glow=0xfffada,cream=0xe6dabe
export function lobby(m:Model,l:Layout){
  const s=l.station,y=l.concourse,petro=l.index===1
  const roof=y+(petro?6:4.15)
  const {floor,walls}=partition(l.rooms)
  for(const b of floor){
    const {x,z,w,d}=b
    if(l.rise(x,z)>0)continue
    m.box(x,y-.22,z,w,.22,d,0xb6aca0,'tile')
    m.box(x,roof,z,w,.22,d,cream)
    if(w>1.3&&d>1.3){
      const n=Math.ceil(Math.max(w,d)/5)
      for(let j=0;j<n;j++){
        const a=(j+.5)/n-.5
        m.box(x+(w>d?w*a:0),roof-.06,z+(w>d?0:d*a),Math.min(1.82,w*.67),.07,.23,glow)
      }
    }
  }
  for(const b of walls){
    const {x,z,w,yaw}=b
    if(Math.abs(x)<w/2&&z===s.top){
      for(const k of [-1,1])m.box(x/2+k*(w/4+1.8),y,z,w/2-3.6+x*k,roof-y,.18,cream,'marble')
      m.box(0,y+3.4,z,7.2,roof-y-3.4,.18,cream,'marble')
      continue
    }
    const a=petro?0x9b563a:0xdfd5bf
    m.box(x,y,z,w,roof-y+4,.15,a,'marble',yaw)
    m.box(x,y,z,w,.34,.22,0x514b44,'plain',yaw)
    m.box(x,y+2.8,z,w,.1,.18,0x815b39,'plain',yaw)
  }
  for(const {gate:g} of l.stairs){
    const n=24
    for(let i=0;i<n;i++){
      const p=stairPoint(g,(i+.5)*stairsRun/n)
      m.box(p.x,y-.1,p.z,5.02,.1+stairsRise*(1-i/n),stairsRun/n+.005,0xbab4aa,'marble',g.face)
    }
    const v=stairPoint(g,4.5)
    m.box(v.x,y+7.13,v.z,5,.25,9,0xeee9d9,'plain',g.face)
    const a=stairPoint(g,.1),b=stairPoint(g,9.12)
    m.box(a.x,y+4,a.z,4.7,3,.12,0xc0e2f2,'plain',g.face)
    m.sign(b.x,y+2.96,b.z,4.52,.47,g.face,'↑  '+g.label,'#1c537c')
    m.sign(b.x,y+3,b.z,4.42,.51,g.face+Math.PI,'М   '+s.name,'#f8f2da','#952822')
  }
  if(petro)for(const g of l.entrances){
    for(const door of [g.door,g.back]){
      const west=g.number>2,a=west?Math.PI/2:0
      const u=Math.cos(a),v=Math.sin(a)
      const point=(x:number,d:number)=>({x:door.x+u*x+v*d,z:door.z-v*x+u*d})
      for(let i=0;i<6;i++){
        const p=point((i-2.5)*1.03,.15)
        m.box(p.x,y,p.z,1.015,2.7,.12,0xcfc9b6,'plain',a)
        const q=point((i-2.5)*1.03,.23)
        m.box(q.x,y+.26,q.z,.917,2.22,.04,0x718489,'plain',a)
        m.box(q.x,y+.88,q.z,.97,.08,.08,cream,'plain',a)
      }
      const p=point(0,.15)
      m.sign(p.x,y+3,p.z,5,.5,a,door===g.back?'ВЫХОД В ГОРОД':'ВХОД','#195072')
      for(let i=-6;i<6;i++){
        const p=point((i+.5)*.51,.16)
        m.box(p.x,y+3.43,p.z,.47,1.68+.54*Math.sin(i*.62),.09,[0xe4b453,0x41918f,0xcb704a,0x426b91][(i+8)%4],'plain',a)
      }
    }
  }
  for(const [i,b] of l.obstacles.entries()){
    if(!i){
      m.box(b.x,y,b.z,b.w,3.54,b.d,0x9c6950,'marble')
      m.box(b.x,y+1,b.z,b.w+.1,1.66,b.d+.05,0x445456)
      m.sign(b.x-2.05,y+3,b.z,6,.49,-Math.PI/2,'К А С С Ы','#e6dec4','#413635')
      for(let j=-3;j<=3;j+=2){
        m.box(b.x-2.09,y+1,b.z+j,.33,.15,1.72,0xb7a58d)
        m.box(b.x-2.06,y+1.12,b.z+j,.06,1.48,.055,cream)
      }
    }else{
      m.box(b.x,y,b.z,b.w,1,b.d,0x9d9790,'marble')
      m.box(b.x,y+.98,b.z,b.w+.02,.08,b.d+.02,0x403937)
      if(i<=9){
        m.box(b.x,y+.7,b.z-.65,.15,.13,.06,b.x<=0?0x56fa8d:0xf54432)
        m.box(b.x,y+1.06,b.z-.41,.19,.04,.22,0xf5c154)
      }
    }
  }
  m.sign(0,y+2.93,s.top-.13,6.85,.61,Math.PI,'↓   '+s.name.toUpperCase())
  m.sign(0,y+2.75,l.turn+.1,5.71,.56,0,'↑   ВЫХОД В ГОРОД','#21567c')
  m.sign(0,y+2.75,l.turn-.1,5.71,.56,Math.PI,'↓   К ПОЕЗДАМ')
  for(const i of [-1,1])m.box(i*2.7,y+3,l.turn,.05,roof-y-3,.05,0x464339)
  const d=s.bottom-s.top
  const slope=(x:number,h:number,t:number):P=>[x,h+(1-t)*y,s.top+t*d]
  for(let i=0;i<18;i++){
    const p=(j:number,t:number)=>slope(4.14*Math.cos(j*Math.PI/18),1+4*Math.sin(j*Math.PI/18),t)
    m.quad(p(i,0),p(i,1),p(i+1,1),p(i+1,0),0xe3d6c1,.87)
  }
  for(const x of [-3.6,-1.8,0,1.8,3.6]){
    for(const k of [-1,1]){
      const a=x+.15*k
      m.quad(slope(a,-.42,0),slope(a,-.42,1),slope(a,.91,1),slope(a,.91,0),0x92613d,.38,.9)
    }
    m.quad(slope(x-.16,.92,0),slope(x-.16,.92,1),slope(x+.16,.92,1),slope(x+.16,.92,0),0x352f26)
    for(let i=1;i<d;i+=m.low?10:5){
      m.post(x,y*i/d+.91,s.bottom-i,.04,.51,0xb8a789)
      m.post(x,y*i/d+1.42,s.bottom-i,.13,.45,glow,.1)
    }
  }
  const steps=m.low?170:300
  for(const x of lanes)for(let i=0;i<steps;i++){
    const [,h,z]=slope(x,0,i/steps),v=z+d/steps
    const u=x-.78,w=x+.78
    m.quad([u,h,z],[w,h,z],[w,h,v],[u,h,v],0x777677)
    m.quad([u,h,v],[w,h,v],[w,h-y/steps,v],[u,h-y/steps,v],0x494848)
    m.quad([u,h+.002,v-.028],[w,h+.002,v-.028],[w,h+.002,v],[u,h+.002,v],0xdac27e)
  }
  m.box(0,3.36,s.bottom,8.5,3.72,.24,cream,'marble')
  m.sign(0,2.95,s.bottom+.14,5.72,.52,0,'↑  ВЫХОД В ГОРОД','#235784')
}
