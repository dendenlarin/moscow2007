import {Model, TAU, type Point} from './geometry.ts'

const limestone=0xecdbba,ashlar=0xc3b192,ochre=0xc19660,ivory=0xfff0cc
const glass=0x52646a,deep=0x282e2e,slate=0x585956,bronze=0x796044
const rib=0x958876,cover=0xece7db,shade=0x89847a,iron=0x948267
const white=0xfffce9,red=0xb66045

// Два прямых участка по 66 м и две полуокружности. 72 оси опор.
// Индекс с дробной частью нужен для дополнительных рёбер и тонких швов.
function point(i:number,r:number,y:number,d=33):Point{
  const k=(i%72+72)%72,side=k<36?1:-1
  const n=k%36
  const angle=(n-6)*Math.PI/30
  if(n<=6)return [side*d*(n/3-1),y,side*r]
  return [side*(d+r*Math.sin(angle)),y,side*r*Math.cos(angle)]
}
const ring=(r:number,y:number,d=33)=>Array.from({length:72},(_,i)=>point(i,r,y,d))

function facade(m:Model){
  let a=ring(121.6,-3.6)
  // Сохранённая каменная стена, обрамление галереи и металлический
  // фриз под вынесенным желобом.
  for(const [r,y,c] of [[121.6,2.38,bronze],[120.7,2.42,ivory],[120.7,23.05,ashlar],
      [121.4,23.1,ivory],[121.4,23.64,limestone],[120.9,23.64,shade],[120.9,27.2,glass],
      [126.3,27.4,bronze],[126.3,28.24,iron],[126.85,28.41,ivory],[126.85,29,bronze],
      [123,29.03,ashlar]]){
    const b=ring(r,y)
    m.join(a,b,c)
    a=b
  }
  for(let i=0;i<72;i++){
    const [x,,z]=point(i,120.7,0),[u,,v]=point(i+1,120.7,0)
    const w=Math.hypot(u-x,v-z)
    const f=m.at((x+u)/2,0,(z+v)/2,Math.atan2(z-v,u-x))
    const entry=i%3===0
    f.panel(0,5.84,.045,w-.07,.77,limestone)
    f.panel(0,15.9,.05,w-.07,.44,limestone)
    f.panel(0,19.92,.05,w-.07,2.62,glass)
    for(let n=-1;n<=1;n++){
      const x=n*w*.293
      f.panel(x,2.39,.06,w*.23,3.3,entry?deep:glass)
      if(entry){
        f.panel(x,2.49,.07,.092,3.24,iron)
        f.panel(x,4.92,.083,w*.23,.11,iron)
        f.panel(x,5.49,.09,w*.22,.19,ivory)
      }
      f.panel(x,7.1,.06,w*.202,8.29,slate)
      f.panel(x,7.38,.074,w*.167,7.83,glass)
      f.panel(x,7.39,.097,.097,7.8,ashlar)
      for(let j=1;j<=2;j++)f.panel(x,7.44+j*2.56,.092,w*.17,.18,limestone)
      f.panel(x,16.75,.05,w*.174,2.33,deep)
      f.panel(x+.147*w,19.9,.11,.14,2.68,ashlar)
      if(n!==1)f.box(x+w*.147,6.6,.09,.47,9.3,.46,limestone)
    }
    f.panel(0,24.38,.09,w-.62,.16,iron)
    f.panel(0,26.35,.09,w-.62,.16,iron)
    f.box(w*.472,1.88,.17,.72,21.26,1.05,limestone)
    const [px,,pz]=point(i,124.4,0)
    const pillar=m.at(px,0,pz,Math.atan2(z-v,u-x))
    pillar.cyl(0,-2.62,0,1.03,4.63,ashlar,8)
    pillar.cyl(0,2,0,.78,26,limestone,10,.65)
    pillar.cyl(0,27.18,0,.91,.84,iron,8)
    pillar.box(0,28.65,0,1.39,1.9,1.58,bronze)
    if(entry){
      f.box(0,5.7,1.92,w*.93,.36,4.25,iron,limestone)
      f.panel(0,5.8,4.06,w*.7,.21,ivory)
    }
  }
}

function canopy(m:Model){
  // Сечение открытого в середине светопрозрачного навеса 1997 г.
  const shape=[[124.5,29.16],[119.3,33.23],[109.8,38.04],[98.7,42.19],[85,45.46],[71.5,47.41],[61,48]]
  let a=ring(shape[0][0],shape[0][1])
  for(const [r,y] of shape.slice(1)){
    const b=ring(r,y)
    m.join(a,b,i=>i%3===0?0xf6f1e4:cover)
    a=b
  }
  // Низ оболочки и внутреннее кольцо остаются видны со стороны поля.
  for(const [r,y] of [[61,44.1],[79,42.35],[96,39.12],[109,34.4],[119.4,28.58],[124.5,29.16]]){
    const b=ring(r,y)
    m.join(a,b,r===61?0x594e41:shade)
    a=b
  }
  m.join(ring(60.91,43.7),ring(60.91,44.16),bronze)
  m.join(ring(60.91,47.71),ring(60.91,48.08),iron)
  for(let i=0;i<72;i++){
    m.beam(point(i,124.3,29.05),point(i,111,36.57),.65,ochre)
    m.beam(point(i,124.1,29.34),point(i,116,29.44),.41,iron)
    m.beam(point(i,118,29.4),point(i,119.3,33.5),.39,ochre)
    for(let j=1;j<shape.length;j++){
      const [r1,y1]=shape[j-1],[r2,y2]=shape[j]
      const strip=(n:number,w:number,c:number)=>{
        m.face(c,point(n-w,r1,y1+.1),point(n+w,r1,y1+.1),point(n+w,r2,y2+.1),point(n-w,r2,y2+.1))
      }
      strip(i,.024,rib)
      strip(i+.5,.007,0xb7b2a8)
    }
    m.beam(point(i,60.87,43.95),point(i,60.87,47.99),.32,iron)
    m.beam(point(i,60.67,i%2?44:47.89),point(i+1,60.67,i%2?47.89:44),.23,ochre)
    if(i%3===0)m.beam(point(i,60.37,44.5),point(i+.6,60.37,44.5),.91,white)
  }
}

function bowl(m:Model){
  let a=ring(119.1,27.83)
  // Шаг в несколько рядов, отдельные радиальные проходы и два табло.
  for(let j=0;j<34;j++){
    const lo=27.83-j*.75
    const radius=119.1-j*1.72
    const b=ring(radius-.22,lo-.61)
    const c=ring(radius-1.72,lo-.75)
    m.join(a,b,i=>i%4===0?0x9c5e40:0xa65333)
    m.join(b,c,(i)=>j===14?0xcdc0ae:(i+j)%3===0?0xe5913f:0xd67439)
    a=c
  }
  m.join(a,ring(58,.77),ashlar)
  for(let i=0;i<72;i+=2){
    m.face(0xdac6a0,point(i-.08,119,28.1),point(i+.08,119,28.1),point(i+.12,60,2.62),point(i-.12,60,2.62))
    if(i%4===0)m.face(0x443c32,point(i-.32,96,18.3),point(i+.32,96,18.3),point(i+.32,90,15.5),point(i-.32,90,15.5))
  }
  for(const s of [-1,1]){
    const f=m.at(0,0,0,s*Math.PI/2)
    f.box(0,23.3,-135,23,10.96,2,slate)
    f.panel(0,23.99,-133.95,21.8,9.55,deep)
    f.panel(0,24.52,-133.91,19.67,.26,ochre)
  }
}

function pitch(m:Model){
  const y=.86
  m.box(0,-.8,0,184,1.44,120,0x597346)
  m.join(ring(57,.68,36),ring(47,.705,42.195),red)
  m.join(ring(47,.706,42.195),ring(36.4,.719,42.195),0xb5553f)
  for(let i=0;i<=8;i++){
    const r=36.5+1.22*i
    m.join(ring(r+.076,.732,42.195),ring(r,.732,42.195),white)
  }
  for(let n=0;n<12;n++)m.box(n*8.75-48.125,.73,0,8.75,.08,68,n%2?0x52994a:0x619f49)
  m.box(0,.745,0,105,.037,70.5,0x569648)
  const line=(x:number,z:number,w:number,d:number)=>m.box(x,y-.05,z,w,.05,d,white)
  line(0,0,.21,68)
  const circle=(r:number)=>Array.from({length:48},(_,i):Point=>[r*Math.sin(i*TAU/48),y,r*Math.cos(i*TAU/48)])
  m.join(circle(9.27),circle(9.09),white)
  m.cyl(0,.81,0,.26,.055,white)
  for(const s of [-1,1]){
    line(0,s*34,105,.18)
    line(52.5*s,0,.19,68)
    for(const [w,d] of [[16.5,40.32],[5.5,18.32]]){
      line(s*(52.5-w),0,.19,d)
      for(const t of [-1,1])line(s*(52.5-w/2),t*d/2,w,.19)
    }
    m.cyl(41.5*s,.84,0,.26,.044,white)
    for(const v of [-1,1])m.box(s*52.5,.87,3.66*v,.19,2.44,.19,white)
    m.box(s*52.5,3.31,0,.19,.19,7.55,white)
  }
}

export function mainArena(){
  const m=new Model()
  facade(m)
  canopy(m)
  bowl(m)
  pitch(m)
  return m.finish('Большая спортивная арена «Лужники»')
}
