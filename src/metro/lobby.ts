import {edgeZ,lanes,partition,porchHalf,stairsRun,stairPoint,type Layout} from './layout.ts'
import {Model,type P} from './model.ts'

const glow=0xfffada,cream=0xe6dabe
export function lobby(m:Model,l:Layout){
  const s=l.station,y=l.concourse,petro=l.index===1
  const mendel=s.id==='mendeleevskaya'
  const roof=y+(petro?6:3.34)
  // Пол, потолок и плоские плафоны вплотную примыкают к соседним
  // секциям. Внутренние грани коробок в коридоре не видны.
  const panel=(x:number,y:number,z:number,w:number,d:number,c:number,k:number,tile=false)=>{
    m.quad([x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2],
      c,k,k,tile?'tile':'plain',w/3,d/3)
  }
  const {floor,walls}=partition(l.rooms)
  for(const b of floor){
    const {x,z,w,d}=b
    if(l.stairAt(x,z))continue
    panel(x,y,z,w,d,0xb6aca0,1,true)
    panel(x,roof,z,w,d,cream,.65)
    if(!mendel&&w>1.3&&d>1.3){
      const n=Math.ceil(Math.max(w,d)/5)
      for(let j=0;j<n;j++){
        const a=(j+.5)/n-.5
        const u=x+(w>d?w*a:0),v=z+(w>d?0:d*a),span=Math.min(1.82,w*.67)
        if(m.low)panel(u,roof-.06,v,span,.23,glow,.96)
        else m.box(u,roof-.06,v,span,.07,.23,glow)
      }
    }
  }
  for(const b of walls){
    const {x,z,w,yaw}=b
    // У марша нет ни торцевой заглушки, ни второй стенки поверх парапета.
    if(l.stairAt(x,z,.001))continue
    if(Math.abs(x)<w/2&&z===s.top){
      for(const k of [-1,1])m.box(x/2+k*(w/4+1.8),y,z,w/2-3.6+x*k,roof-y,.18,cream,'marble')
      m.box(0,y+3.1,z,7.2,roof-y-3.1,.18,cream,'marble')
      continue
    }
    const a=petro?0x9b563a:0xdfd5bf
    const wall=(u:number,v:number,length:number)=>{
      m.box(u,y,v,length,roof-y,.15,a,'marble',yaw)
      m.box(u,y,v,length,.34,.22,0x514b44,'plain',yaw)
      m.box(u,y+2.8,v,length,.1,.18,0x815b39,'plain',yaw)
    }
    const g=petro&&l.entrances.find(g=>g.face===yaw&&
      (yaw===0?z===g.door.z&&Math.abs(g.door.x-x)<w/2:x===g.door.x&&Math.abs(g.door.z-z)<w/2))
    if(!g){wall(x,z,w);continue}
    const u=Math.cos(yaw),v=Math.sin(yaw),dx=g.door.x,dz=g.door.z
    const shift=(dx-x)*u-(dz-z)*v
    for(const k of [-1,1]){
      const len=w/2-k*shift-porchHalf,q=k*(porchHalf+len/2)
      wall(dx+q*u,dz-q*v,len)
      const jamb=stairPoint(g,.32,k*(porchHalf-.045))
      m.box(jamb.x,y,jamb.z,.09,2.85,.78,0x687476,'plain',yaw)
    }
    m.box(dx,y+2.85,dz,2*porchHalf,roof-y-2.85,.16,a,'marble',yaw)
    const p=stairPoint(g,.12)
    m.sign(p.x,y+3.2,p.z,3.8,.46,yaw,'ВЫХОД В ГОРОД','#195072')
    for(let i=-4;i<4;i++){
      const q=stairPoint(g,.11,(i+.5)*.51)
      m.box(q.x,y+3.55,q.z,.47,1.68+.54*Math.sin(i*.62),.09,[0xe4b453,0x41918f,0xcb704a,0x426b91][(i+8)%4],'plain',yaw)
    }
  }
  if(!mendel)for(const {gate:g} of l.stairs){
    const b=stairPoint(g,stairsRun+.12)
    m.sign(b.x,y+2.96,b.z,3.88,.47,g.face,'↑  '+g.label,'#1c537c')
    m.sign(b.x,y+3,b.z,3.84,.51,g.face+Math.PI,'М   '+s.name,'#f8f2da','#952822')
  }
  for(const [i,b] of l.obstacles.entries()){
    if(!i){
      m.box(b.x,y,b.z,b.w,3.54,b.d,0x9c6950,'marble')
      m.box(b.x,y+1,b.z,b.w+.1,1.66,b.d+.05,0x445456)
      if(mendel)continue
      m.sign(b.x-2.05,y+3,b.z,6,.49,-Math.PI/2,'К А С С Ы','#e6dec4','#413635')
      for(let j=-3;j<=3;j+=2){
        m.box(b.x-2.09,y+1,b.z+j,.33,.15,1.72,0xb7a58d)
        m.box(b.x-2.06,y+1.12,b.z+j,.06,1.48,.055,cream)
      }
    }else{
      m.box(b.x,y,b.z,b.w,1,b.d,0x9d9790,'marble')
      m.box(b.x,y+.98,b.z,b.w+.02,.08,b.d+.02,0x403937)
      if(!mendel&&i<=9){
        m.box(b.x,y+.7,b.z-.65,.15,.13,.06,b.x<=0?0x56fa8d:0xf54432)
        m.box(b.x,y+1.06,b.z-.41,.19,.04,.22,0xf5c154)
      }
    }
  }
  // С площадки видна одна сторона короба, с ленты — другая.
  const board=(h:number,z:number,w:number,height:number)=>{
    if(mendel)return
    m.box(0,h-height/2-.02,z,w+.04,height+.04,.25,0x303b42)
    m.sign(0,h,z-.14,w,height,Math.PI,'↓   '+s.name.toUpperCase())
    m.sign(0,h,z+.14,w,height,0,'↑  ВЫХОД В ГОРОД','#235784')
  }
  board(y+2.93,s.top,6.85,.61)
  if(!mendel){
    m.sign(0,y+2.75,l.turn+.1,5.71,.56,0,'↑   ВЫХОД В ГОРОД','#21567c')
    m.sign(0,y+2.75,l.turn-.1,5.71,.56,Math.PI,'↓   К ПОЕЗДАМ')
    for(const i of [-1,1])m.box(i*2.7,y+3,l.turn,.05,roof-y-3,.05,0x464339)
  }
  const d=s.bottom-s.top
  const slope=(x:number,h:number,t:number):P=>[x,h+(1-t)*y,s.top+t*d]
  for(let i=0;i<18;i++){
    // Свод набирает полную высоту после первых четырёх метров спуска.
    const p=(j:number,t:number)=>slope(4.14*Math.cos(j*Math.PI/18),
      Math.min(1+4*Math.sin(j*Math.PI/18),3.22+t*y),t)
    const t=4/d
    m.quad(p(i,0),p(i,t),p(i+1,t),p(i+1,0),0xe3d6c1,.87)
    m.quad(p(i,t),p(i,1),p(i+1,1),p(i+1,t),0xe3d6c1,.87)
  }
  // С края платформы виден стык бокового поручня с пятой свода.
  for(const k of [-1,1])m.quad(slope(k*3.75,.92,0),slope(k*4.14,1,0),
    slope(k*4.14,1,1),slope(k*3.75,.92,1),0x92613d)
  for(const x of [-3.6,-1.8,0,1.8,3.6]){
    for(const t of [0,1])
      m.quad(slope(x-.15,0,t),slope(x+.15,0,t),slope(x+.15,.92,t),slope(x-.15,.92,t),0x92613d)
    for(const k of [-1,1]){
      const a=x+.15*k
      m.quad(slope(a,-.42,0),slope(a,-.42,1),slope(a,.92,1),slope(a,.92,0),0x92613d,.38,.9)
    }
    m.quad(slope(x-.16,.92,0),slope(x-.16,.92,1),slope(x+.16,.92,1),slope(x+.16,.92,0),0x352f26)
    if(!mendel)for(let i=1;i<d;i+=m.low?10:5){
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
  // На Тимирязевской лента заканчивается за 50 см до плиты платформы.
  if(s.bottom< -edgeZ)m.box(0,-.22,(s.bottom-edgeZ)/2,7.2,.22,-edgeZ-s.bottom,0xb6aca0,'tile')
  m.box(0,3.36,s.bottom,8.5,l.index===2?5.44:3.72,.24,cream,'marble')
  for(const k of [-1,1]){
    const z=s.bottom
    // Торец между внешней балюстрадой, пятой свода и перемычкой.
    m.quad([k*3.75,0,z],[k*4.25,0,z],[k*4.25,.92,z],[k*3.75,.92,z],cream)
    m.quad([k*3.6,.92,z],[k*4.25,.92,z],[k*4.25,3.36,z],[k*3.6,3.36,z],cream)
    m.quad([k*3.3,3.32,z],[k*3.6,2.94,z],[k*3.6,3.36,z],[k*3.3,3.36,z],cream)
    const t=s.top
    m.quad([k*3.3,y+3.09,t],[k*3.6,y+2.94,t],[k*3.6,y+3.1,t],[k*3.3,y+3.1,t],cream)
  }
  board(2.95,s.bottom,5.72,.52)
}
