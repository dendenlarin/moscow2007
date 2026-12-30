import {TAU} from '../math.ts'
import type {Layout} from './layout.ts'
import type {Model,P} from './model.ts'

const white=0xe7e5df,steel=0x6a6863,granite=0x484848

// Под арками остаётся проход между теми же колоннами, что и в плане.
function arcade(m:Model,x:number,z:number){
  const n=m.low?4:8
  const p=(a:number,i:number,top=false):P=>[x+a*.64,top?3.26:2.4+.84*Math.sin(Math.PI*i/n),z-2.31*Math.cos(Math.PI*i/n)]
  for(let i=0;i<n;i++){
    for(const k of [-1,1])m.quad(p(k,i),p(k,i+1),p(k,i+1,true),p(k,i,true),white,.77,.94,'marble')
    m.quad(p(-1,i),p(1,i),p(1,i+1),p(-1,i+1),white,.66)
  }
}

// Матовые плафоны разного диаметра и общая подвеска узла решётки.
function globe(m:Model,x:number,y:number,z:number,r:number){
  const n=m.low?4:8,bands=m.low?2:4
  const p=(i:number,j:number):P=>{
    const a=TAU*i/n,b=.82*Math.PI*(j/bands-.5),d=r*Math.cos(b)
    return [x+d*Math.cos(a),y+r*Math.sin(b),z+d*Math.sin(a)]
  }
  for(let i=0;i<n;i++)for(let j=0;j<bands;j++)
    m.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),0xfff6d5,.88+j*.08,.96+j*.08)
  for(const j of [0,bands])for(let i=1;i<n-1;i+=2)
    m.quad(p(0,j),p(i,j),p(i+1,j),p(i+2,j),0xfff6d5,j?1.12:.88)
}

function lattice(m:Model,z:number){
  m.box(0,4.4,z,.062,1.76,.062,steel)
  m.box(0,4.37,z,1.74,.06,.06,steel)
  globe(m,0,4.4,z,.33)
  for(const k of [-1,1])globe(m,k*.87,4.4,z,.23)
  if(m.low)return
  m.box(0,4.37,z,.06,.06,1.74,steel)
  for(const k of [-1,1])globe(m,0,4.4,z+k*.87,.18)
  globe(m,0,5.17,z,.14)
}

// Вставка на путевой стене. Изображение молекулы не реконструировано.
function roundel(m:Model,x:number,z:number){
  const n=m.low?8:16
  const p=(i:number):P=>[x-Math.sign(x)*.114,2.05+.54*Math.sin(TAU*i/n),z+.54*Math.cos(TAU*i/n)]
  for(let i=1;i<n-1;i+=2)m.quad(p(0),p(i),p(i+1),p(i+2),0x966d63)
}

export function mendeleevHall(m:Model,l:Layout){
  for(const k of [-1,1]){
    for(const z of l.openings)arcade(m,k*4.25,z)
    for(const z of [-50.25,-16.75,16.75,50.25])roundel(m,k*(l.station.edge+3.33),z)
  }
  for(let z=-60;z<=60;z+=12)lattice(m,z)

  // Силуэт периодической таблицы на глухой южной стене.
  const end=l.end
  m.box(0,.41,end-.25,5.58,2.94,.11,granite)
  for(let i=0;i<7;i++)for(let j=0;j<18;j++){
    if(i===0&&j!==0&&j!==17||i<3&&j>=2&&j<12)continue
    const x=(j-8.5)*.29,y=2.46-i*.29
    m.quad([x-.135,y,end-.31],[x+.135,y,end-.31],[x+.135,y+.27,end-.31],[x-.135,y+.27,end-.31],
      0xb8a993,.75,1)
  }
}
