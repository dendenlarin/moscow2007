import {cross,head,barrel} from './courts.ts'
import {arches,spanHeight} from '../../world/fortress.ts'
import {Model,TAU,type Point} from './geometry.ts'
import {red,scarlet,chalk,base,shade,deep,ash,jade,gold} from './rampart.ts'
import {tent} from './bastions.ts'

export function gardenBridge(levels?:number[]){
  const m=new Model()
  const f=m.at(0,0,0,Math.PI/2)
  const h=(x:number)=>spanHeight(x,levels?.[1]??3.5,levels?.[2]??0)
  function block(x:number,u:number,z:number,r:number,y:number,v:number,c:number,top=c){
    const row=(dy:number):Point[]=>[[x,h(x)+dy,r],[u,h(u)+dy,r],[u,h(u)+dy,z],[x,h(x)+dy,z]]
    const p=row(y),q=row(v)
    f.join(p,q,c)
    f.face(top,q[0],q[1],q[2],q[3])
    f.face(c,p[3],p[2],p[1],p[0])
  }
  for(let i=0;i<60;i++){
    const a=2*i,b=a+2
    block(a,b,-5.45,5.45,-.43,.04,base,0x9b8270)
    if(a<12||a>=98)continue
    for(const s of [-1,1]){
      const z=5.28*s
      block(a,b,z-.31,z+.31,-.42,.09,ash)
      block(a,b,z-.25,z+.25,.09,.94,red)
      block(a,b,z-.34,z+.34,.94,1.14,chalk)
      block(a+.04,b-.04,z-.24,z+.24,1.14,1.21,ash)
      if(i%3===0)f.box(a,h(a)-.11,z,.78,1.45,.75,scarlet,ash)
    }
  }
  let end=11.26
  for(const [x,u] of arches){
    const width=x-end
    block(end,x,-5.2,5.2,-7,-.36,red)
    const n=14
    for(const s of [-1,1]){
      const z=4.94*s
      if(width<8)f.taper(x-width*.5,h(x)-4.21,z,width,3.54,2.52,width,1.31,base,ash)
    }
    const p=(j:number,z:number,t:number):Point=>{
      const x0=x+(u-x)*j/n
      return [x0,h(x0)-3.31+(2.31+t)*Math.sin(Math.PI*j/n),z]
    }
    for(let i=0;i<n;i++){
      const a=p(i,5.2,0),b=p(i+1,5.2,0),c=p(i+1,-5.2,0),d=p(i,-5.2,0)
      const g=([x,,z]:Point):Point=>[x,h(x)-.35,z]
      f.face(red,a,b,g(b),g(a))
      f.face(red,c,d,g(d),g(c))
      f.face(shade,d,c,b,a)
      for(const s of [-1,1]){
        const j=s>0?i:i+1,k=s>0?i+1:i,z=5.22*s
        f.face(ash,p(j,z,0),p(k,z,0),p(k,z,.32),p(j,z,.32))
      }
    }
    end=u
  }
  block(end,98.6,-5.2,5.2,-7,-.36,red)
  return m.finish('Троицкий мост')
}

function eagle(m:Model){
  m.oval(0,0,0,.35,.64,.18,gold)
  for(const j of [-1,1]){
    const f=m.at(0,0,0,j>0?0:Math.PI)
    f.beam([.06,.22,0],[.27,.68,0],.17,gold)
    f.oval(.37,.72,0,.24,.14,.12,gold)
    f.cyl(.35,.8,0,.1,.25,gold,6,.17)
    for(let i=0;i<5;i++){
      const u=.74+i*.154,y=.22-i*.156
      f.beam([.23,.14-i*.08,0],[u,y,0],.19,gold)
      f.beam([u,y,0],[u+.18,y+.56,0],.14,gold)
    }
    f.beam([0,-.18,0],[.48,-.73,0],.19,gold)
  }
}

export function resurrectionGate(){
  const m=new Model()
  m.box(0,-2.16,0,6.12,16.18,11.55,red)
  for(const i of [-1,1]){
    m.box(i*12.92,-2.16,0,8.02,16.18,11.55,red)
    m.at(i*5.985,0,0).vault(4.87,2.925,14.02,11.55,red,deep)
  }
  for(const y of [9.13,9.78,13.66,14.21])m.box(0,y,0,34.15,.34,12.08,chalk)
  m.taper(0,14.51,0,34.89,2.79,12.9,27.75,2.03,jade)
  m.around(2,5.78,f=>{
    for(const i of [-1,1]){
      const x=i*5.985
      f.arc(x,4.87,.04,3.51,2.94,chalk,16)
      for(const k of [-1,1]){
        f.box(x+k*3.23,-1,.08,.54,5.87,.37,ash)
        f.box(x+k*3.23,4.56,.09,.87,.36,.48,chalk)
      }
      f.box(x,7.38,.13,.69,1.14,.36,ash)
      f.box(x,7.91,.23,.94,.33,.31,chalk)
      f.archPanel(i*12.56,2.49,.044,2.43,4.26,ash)
      f.archPanel(i*12.56,2.69,.06,1.96,3.86,0x513735)
      f.arc(i*12.56,5.27,.09,.61,0,gold,10,0,TAU)
      f.archPanel(i*12.56,3.07,.11,1.11,1.85,base)
    }
    for(let k=-6;k<=6;k++){
      const x=k*2.47
      f.archPanel(x,10.45,.04,1.69,2.91,chalk)
      f.archPanel(x,10.72,.07,1.08,2.34,shade)
      f.box(x,10.37,.16,1.88,.27,.54,ash)
      f.box(x,11.75,.11,1.26,.11,.14,ash)
      f.box(x,10.73,.12,.085,2.21,.13,ash)
    }
    for(let k=-4;k<=4;k++)f.box(k*3.82,13.96,.29,.88,.69,.66,red)
  })
  for(const i of [-1,1]){
    const b=m.at(i*6.92,0,0)
    b.cyl(0,15.2,0,4.58,5.87,red,8)
    for(const y of [16.92,20.86])b.cyl(0,y,0,4.86,.47,chalk,8)
    b.around(8,4.23,f=>{
      f.archPanel(0,17.69,.03,2.23,2.92,ash)
      f.archPanel(0,17.91,.06,1.46,2.39,deep)
      f.box(-1.69,16.93,.11,.43,4.95,.49,chalk)
      f.arc(0,21.04,.04,1.73,1.39,chalk,8)
      f.arc(0,21.04,.02,1.39,0,red,8)
      f.cyl(-1.69,21.68,0,.34,2.03,jade,6,.06)
    })
    tent(b,21.46,31.69,4.51)
    b.cyl(0,31.6,0,.16,1.84,gold,8)
    eagle(b.at(0,33.66,0))
  }
  const c=m.at(0,0,8.47)
  c.box(0,-1.23,0,5.63,7.61,5.42,0xd7b891)
  c.box(0,5.8,0,5.97,.68,5.78,chalk)
  c.box(0,6.48,0,6.16,.22,5.92,ash)
  c.cyl(0,6.67,0,2.68,.67,chalk,20)
  c.lathe(0,0,[[7.31,2.79],[8.17,2.59],[8.85,1.93],[9.37,1.03],[9.53,.22]],24,0x28679e)
  c.around(12,2.66,f=>{
    f.star(0,8.02,-.01,.176,gold)
    f.beam([0,7.31,.13],[0,8.71,-.54],.058,gold)
  })
  c.oval(0,9.63,0,.36,.36,.36,gold)
  c.cyl(0,9.81,0,.093,1.45,gold,6)
  c.box(0,10.84,0,.94,.13,.16,gold)
  for(const i of [-1,1])for(const x of [1.71,2.49]){
    c.cyl(i*x,-.5,2.78,.24,6.24,ash)
    c.box(i*x,5.43,2.78,.63,.41,.69,chalk)
  }
  c.archPanel(0,-.57,2.76,2.62,5.78,shade)
  c.panel(0,.12,2.79,2.26,3.78,0x67472e)
  c.panel(0,.16,2.84,.086,3.71,gold)
  return m.finish('Воскресенские ворота и Иверская часовня')
}

export function mausoleum(){
  const m=new Model(),dark=0x392d2c,garnet=0x774039,granite=0x9f6254,edge=0xb17b65
  m.box(0,-2.61,0,37.7,3.24,28.6,dark,granite)
  m.box(0,.62,0,35.86,2.01,27.44,garnet,edge)
  m.box(0,2.59,-1,35.53,1.29,25.22,granite,dark)
  m.box(0,3.88,-1,35.66,.47,25.4,dark)
  for(const i of [-1,1]){
    m.box(i*13.4,4.32,-1,8.6,1.16,23.16,garnet,edge)
    m.box(i*12.85,5.48,-1,7.12,.54,22.58,dark)
  }
  m.box(0,.1,10.11,17.17,5.85,9.09,granite)
  m.box(0,4.05,10.21,17.46,1.35,9.12,dark)
  m.box(0,.25,14.73,3.93,3.81,.41,dark)
  m.box(0,.28,14.96,2.91,3.52,.05,shade)
  for(const i of [-1,1])m.box(i*1.72,.17,14.98,.49,3.91,.34,0x211c1b)
  for(let i=0;i<4;i++)m.box(0,5.95+i*1.01,-.16,27.5-i*3.48,1.02,20.93-i*2.12,i%2?granite:garnet,edge)
  m.box(0,9.99,-.16,12.83,1.92,11.78,dark)
  for(const i of [-1,1])for(let n=-2;n<=2;n++)m.box(n*2.99,10,i*5.98,.53,1.97,.41,granite)
  m.box(0,11.91,-.16,14.36,.41,12.81,garnet,edge)
  m.box(0,12.32,-.16,14.76,.36,13.28,dark)
  // Надпись врезана в полосу тёмного камня.
  for(const [i,strokes] of [
    [[0,0,.23,1],[.23,1,.75,1],[.75,1,.75,0]],
    [[0,0,0,1],[0,0,.69,0],[0,.5,.56,.5],[0,1,.69,1]],
    [[0,0,0,1],[0,.5,.75,.5],[.75,1,.75,0]],
    [[0,0,0,1],[0,0,.75,1],[.75,1,.75,0]],
    [[0,0,0,1],[0,.5,.75,.5],[.75,1,.75,0]]
  ].entries())for(const [a,b,c,d] of strokes){
    const x=(i-2)*1.12-.33
    m.beam([x+a,4.29+b*.81,14.797],[x+c,4.29+d*.81,14.797],.094,edge)
  }
  return m.finish('Мавзолей')
}

export function tribune(){
  const m=new Model(),garnet=0x663e39,grey=0x8e6960
  m.box(0,-2.5,0,81.79,2.7,14.22,garnet)
  for(let i=0;i<11;i++){
    const z=6.5-i*1.14
    m.box(0,.19,z,81.79,.31*(i+1),1.16,garnet,grey)
    m.box(0,.13+.31*(i+1),z+.53,81.83,.078,.16,0xcca894)
  }
  m.box(0,.18,-6.29,81.79,4.07,1.68,garnet,grey)
  for(const s of [-1,1]){
    for(let i=0;i<6;i++)m.box(s*40.71,.19,6-i*2.08,.41,1.3+.53*i,2.17,0x7d5751)
  }
  for(const i of [-2,-1,0,1,2]){
    m.beam([i*16.1,1.39,6.73],[i*16.1,4.72,-6.07],.06,shade)
    for(let j=0;j<=4;j++)m.cyl(i*16.1,.29+j*.83,6.73-j*3.2,.047,1.15,shade,5)
  }
  m.box(0,4.99,-6.43,81.78,.086,.093,shade)
  for(let i=-16;i<=16;i++)m.box(i*2.52,4.19,-6.43,.055,.82,.055,shade)
  return m.finish('Гранитные трибуны')
}

export function lobnoye(){
  const m=new Model()
  m.cyl(0,-2,0,6.25,4.06,ash,32)
  m.cyl(0,.26,0,6.37,.31,chalk,32)
  m.cyl(0,1.88,0,6.41,.2,chalk,32)
  m.around(32,5.84,(f,i)=>{
    if(i===0||i===1||i===31)return
    f.box(0,2.06,0,1.24,1.02,.57,ash)
    f.box(0,3.04,0,1.25,.17,.81,chalk)
    f.panel(-.51,2.04,.295,.042,.97,0xa8957c)
  })
  for(let j=0;j<11;j++)m.box(0,0,8.48-j*.28,2.91,(j+1)*.19,.33,ash,chalk)
  for(const s of [-1,1]){
    m.beam([1.66*s,.58,8.76],[1.66*s,2.84,5.79],.46,ash)
    m.box(1.71*s,.02,6.68,.37,1.65,2.05,ash)
    m.box(1.73*s,2.07,5.74,.56,1.36,.63,chalk)
    m.cyl(s*1.39,1.8,5.83,.08,1.64,shade,6)
    for(let j=0;j<8;j++)m.cyl(s*(j+.5)*.167,1.93,5.83,.029,1.25,shade,5)
  }
  for(const y of [2.28,3.07])m.box(0,y,5.83,2.78,.06,.062,shade)
  return m.finish('Лобное место')
}

// Фасад Казанского собора, галерея и шатровая колокольня.
export function kazan(){
  const m=new Model(),brick=0xd86b58,coral=0xbd5145
  m.box(0,-2,0,24.36,3.14,25.32,ash)
  m.box(0,1.11,0,24.07,6.44,25.16,brick)
  m.box(0,7.23,0,24.42,.51,25.44,chalk)
  m.taper(0,7.74,0,24.92,2.17,25.74,17.42,16.91,jade)
  m.walls(24.07,25.16,(f,w)=>{
    for(let i=-3;i<=3;i++){
      const x=w*i/7
      f.box(x-w/14,.96,.1,.51,6.19,.54,chalk)
      f.archPanel(x,1.93,.06,2.22,4.16,chalk)
      f.archPanel(x,2.17,.085,1.58,3.57,shade)
      f.box(x,1.85,.21,2.62,.26,.54,ash)
      f.box(x,4.23,.12,1.58,.13,.16,bronzeColor)
      for(const k of [-.51,0,.51])f.box(x+k,2.19,.11,.08,3.28,.13,bronzeColor)
      f.arc(x,6.98,.08,1.71,0,chalk,9)
      f.arc(x,6.98,.12,1.44,0,brick,9)
      f.arc(x,6.98,.14,1.04,0,coral,8)
    }
  })
  const central=m.at(2,0,-2.53)
  central.box(0,8.8,0,13.4,8.22,13.4,brick)
  central.box(0,15.77,0,13.91,.73,13.91,chalk)
  central.walls(13.45,13.45,f=>{
    for(const i of [-1,0,1]){
      const x=i*4.29
      f.archPanel(x,10.36,.041,1.98,4.62,chalk)
      f.archPanel(x,10.68,.084,1.07,3.8,shade)
      for(const s of [-1,1])f.box(x+s*1.99,9.43,.04,.48,6.51,.61,chalk)
    }
  })
  for(let j=0;j<3;j++){
    const w=13.65-j*2.78,y=16.48+j*1.76
    central.box(0,y,0,w,1.86,w,coral)
    central.walls(w,w,f=>{
      const n=4-j
      for(let i=0;i<n;i++){
        const x=(i+.5-n/2)*w/n
        f.arc(x,y+.51,.19,w/(2*n),0,chalk,9)
        f.arc(x,y+.51,.23,w/(2*n)-.29,0,brick,9)
        f.arc(x,y+.51,.27,w/(2*n)-.63,0,coral,8)
      }
    })
  }
  barrel(central,21.64,4.36,2.84)
  head(central,26,3.43,4.64)
  cross(central,30.64,2.61)
  const b=m.at(-8.63,0,7.17)
  b.box(0,7.73,0,5.84,4.46,5.84,brick)
  b.cyl(0,12.19,0,3.43,.61,chalk,8)
  b.cyl(0,12.81,0,1.94,5.03,shade,8)
  b.around(8,2.82,f=>{
    f.box(-1.16,12.74,-.08,.51,4.89,.71,chalk)
    f.arc(0,16.43,.041,1.31,.91,brick,7)
    f.arc(0,16.43,.067,1.07,.86,chalk,7)
  })
  b.cyl(0,17.48,0,3.46,.65,chalk,8)
  tent(b,18.16,26.01,3.16)
  head(b,25.93,.91,1.31)
  cross(b,27.18,1.53)
  const a=m.at(3.6,0,12.72)
  a.box(0,.73,.11,6.4,5.24,.43,coral)
  a.archPanel(0,.99,.47,4.1,5.11,chalk)
  a.archPanel(0,1.02,.53,3.31,4.66,shade)
  for(let i=0;i<6;i++)a.box(0,-.7,2.37-i*.34,6.32,.82+i*.314,.39,ash)
  a.taper(0,5.89,.88,7.42,2.86,3.17,.11,3.17,jade,jade,brick)
  return m.finish('Казанский собор')
}
const bronzeColor=0x906a40

/** Ряды елей и фонари. Поперечные координаты относительно оси Мавзолея,
 * высоты от общей карты. Интервалы между деревьями приблизительны. */
const grove:number[][]=[]
for(const side of [-1,1]){
  for(let i=0;i<10;i++)grove.push([side*(16.8+10.2*i),-22.15+(i%3)*.51])
  for(let i=0;i<6;i++)grove.push([side*(24.01+18.46*i),-13.84,-1])
}
for(let i=-5;i<=5;i++)grove.push([i*23.42,79.7,-2])
export function paradeSamples(v:{x:number;z:number;rotation:number}){
  const u=Math.sin(v.rotation),w=Math.cos(v.rotation)
  return grove.map(([x,z])=>({x:v.x+x*w+z*u,z:v.z+z*w-x*u}))
}

function fir(f:Model,h:number){
  f.cyl(0,-.8,0,.24,3.8,0x563e33,6)
  const palette=[0x235548,0x396852,0x346655,0x3e7660,0x456b53,0x467c65,0x51816b]
  for(let j=0;j<7;j++){
    const r=(.222-j*.022)*h
    const y=h*(.107+.109*j)
    const n=10,rot=.47*j
    for(let i=0;i<n;i++){
      const p=(i:number):Point=>[r*Math.sin(TAU*i/n+rot),y+(i%2?.46:0),r*Math.cos(TAU*i/n+rot)]
      f.face(palette[(j+(i%3===0?1:0))%7],p(i),p(i+1),[0,y+h*.294,0])
      f.face(0x1e463b,p(i+1),p(i),[0,y+h*.04,0])
    }
  }
}

function lantern(m:Model){
  const iron=0x323132,glass=0xffe7a9
  m.lathe(0,0,[[-1,.35],[.52,.35],[.61,.26],[1.56,.19],[1.69,.27],[1.91,.132],[6.28,.093],[6.41,.22],[6.54,.18]],7,iron)
  for(const s of [-1,1]){
    m.beam([0,5.51,0],[s*1.1,6.51,0],.07,iron)
    m.beam([0,6.29,0],[s*.96,6.13,0],.063,iron)
  }
  for(const x of [-1.12,0,1.12]){
    const y=x===0?6.94:6.14
    m.cyl(x,y-.22,0,.083,.46,iron,6,.22)
    m.cyl(x,y+.24,0,.22,.85,glass,6,.43)
    m.cyl(x,y+1.09,0,.47,.29,iron,6,.06)
    m.oval(x,y+1.4,0,.08,.105,.08,0xa98342,5)
  }
}
export function parade(levels?:number[]){
  const m=new Model()
  for(const [i,[x,z,k]] of grove.entries()){
    const b=m.at(x,levels?.[i]??0,z)
    if(k===-2)lantern(b)
    else fir(b,k===-1?6.5+(i%3):11.82+(i%4)*1.12)
  }
  for(let i=-6;i<=6;i++){
    const x=i*18.2
    if(Math.abs(x)<20)continue
    for(let j=0;j<4;j++)m.box(x+j*4.4,-1,6.72,.23,1.92,.23,0x493630)
    m.box(x+6.6,.81,6.72,13.43,.111,.17,0x785649)
  }
  return m.finish('Красная площадь · ели у стены')
}
