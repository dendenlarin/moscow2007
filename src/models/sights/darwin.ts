import type {Sight} from '../sights.ts'
import type {Vec} from '../../math.ts'
import {Model, glazed, lit, type Point} from './geometry.ts'
import {perimeter, roof} from './courts.ts'
import {flight, globe, naturalist, title, silver, steel} from './darwin-detail.ts'
import {exhibition} from './darwin-hall.ts'

const limestone=0xe1d6bf, ashlar=0xd5c8ae, joint=0xc6bba6, shadow=0x9b9180,
  black=0x353636, frame=0x302b2b, slate=0x606666, sky=0x536e76, glass=0x31464c
const right=Math.PI/2

// В осях главного входа. Слева от стеклянного вестибюля глухой
// ризалит с названием музея, справа три нависающих каменных объёма.
const podium={p:[
  [-26.32,-28.52],[-26.32,22.16],[-24.67,22.16],[-24.67,29.98],
  [-13.84,29.98],[-11.41,27.56],[-11.41,22.42],[23.87,22.42],
  [23.87,-12.94],[28.15,-12.94],[28.15,-25.5],[23.87,-25.5],[23.87,-28.52]
]}

function joints(m:Model,w:number,base:number,h:number){
  for(let y=base+.86;y<base+h-.1;y+=.86)m.panel(0,y,.009,w,.018,joint)
  const cols=Math.ceil(w/1.26)
  for(let j=1;j<cols;j++)m.panel(w*(j/cols-.5),base,.012,.014,h,joint)
}

function ribs(m:Model,w:number,y:number,h:number,d:number){
  m.box(0,y,d/2-.022,w,h,d+.044,ashlar,slate)
  const n=Math.ceil(w/.31)
  for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*w/n
    m.panel(x-.069,y,d+.014,.049,h,shadow)
    m.panel(x,y,d+.023,.087,h,limestone)
  }
}

function glazing(m:Model,w:number,y:number,h:number,n:number,tint:number){
  m.panel(0,y,.036,w,h,frame)
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5)
    m.panel(x,y+.075,.062,w/n-.086,h-.15,glazed(i%3?tint:0x486069))
    m.panel(x,y+h*.68,.105,w/n-.051,.065,frame)
    if(i)m.box(x-w/(2*n),y,.065,.087,h,.135,black)
  }
}

// Облицовка с узкими скосами и настоящими глубокими откосами.
// Стеклянные щели не закрыты стеной на плоскости наружных панелей.
function stacks(m:Model,w:number,n:number,d:number){
  const pitch=w/n,gap=1.72,b=3.12,h=17.36
  for(let i=0;i<n;i++){
    const f=m.at((i+.5-n/2)*pitch,0,0)
    const l=-pitch/2+(i?gap/2:0),r=pitch/2-(i===n-1?0:gap/2)
    const block={p:[[l,-.06],[l,d-.53],[l+.53,d],[r-.53,d],[r,d-.53],[r,-.06]]}
    perimeter(f,block,(s,v,_,j)=>{
      if(!j){
        s.panel(0,16.4,0,v,h-16.4,ashlar)
        return
      }
      s.panel(0,b,0,v,h-b,j===1||j===5?ashlar:limestone)
      s.panel(0,h-.096,.019,v,.11,slate)
      if(j===3)joints(s,v,b,h-b-.13)
    })
    roof(f,block,h,slate)
    const bottom=block.p.map(([x,z]):Point=>[x,b,z])
    for(let k=2;k<bottom.length;k++)f.face(shadow,bottom[0],bottom[k],bottom[k-1])
    glazing(f,pitch-.025,0,3.06,5,glass)
    if(!i)continue
    const g=f.at(-pitch/2,0,0)
    g.box(0,-3,.246,1,7.61,.62,black)
    glazing(g,gap,4.61,7.98,2,glass)
    g.panel(0,8.35,.174,gap,.106,steel)
    ribs(g,gap,12.59,3.81,d-.78)
  }
}

function lobby(m:Model){
  const w=14.52
  for(const y of [4.5,9.21]){
    glazing(m,w,y,3.39,9,sky)
    for(let i=0;i<9;i++){
      const x=(i-4)*w/9
      m.panel(x,y+1.94,.131,w/9,.066,black)
      if(i===2||i===7)m.panel(x+.24,y+.09,.148,.057,1.87,frame)
    }
  }
  ribs(m,w,7.89,1.32,.82)
  ribs(m,w,12.6,3.87,.91)
  m.box(0,3.04,1.71,w,1.46,3.61,shadow,slate)
  m.box(0,3.11,1.75,w+.14,1.31,3.68,ashlar,limestone)
  const slabs=[0xddceb2,0xd1c4b1,0xe3d5bf,0xcac0b2]
  for(let j=0;j<3;j++)for(let i=0;i<24;i++){
    m.panel((i-11.5)*w/24,3.13+j*.42,3.608,w/24-.016,.411,slabs[(i*3+j*i+j)%4])
  }
  m.box(0,3.02,1.83,w+.22,.112,3.68,steel)
  for(let i=-3;i<=3;i++)m.box(i*1.94,2.965,2.78,.53,.076,.24,lit(0xffdfad))
  for(let i=0;i<5;i++){
    const door=m.at(-6.07+i*2.39,0,.12)
    door.box(0,0,0,2.38,3.02,.224,0x44332e)
    for(const s of [-1,1]){
      door.panel(s*.565,.32,.137,.97,2.05,glazed(0x24383d))
      door.panel(s*.56,2.52,.144,1.02,.377,glazed(glass))
      door.box(s*.173,.89,.23,.047,.51,.114,0xba965f)
      door.panel(s*.568,.13,.159,1.04,.092,steel)
    }
    if(i===0||i===4){
      door.panel(-.56,.86,.161,.66,1.19,i?0x947046:0x974944)
      for(let j=0;j<6;j++)door.panel(-.56,1.07+j*.119,.182,.45,.036,limestone)
    }
  }
  // В остеклении оставлен просвет до освещённой задней стенки.
  m.box(6.1,.017,.89,2.32,.19,1.85,black)
  m.panel(6.1,.2,.04,2.31,2.81,0x353334)
  for(const x of [4.99,7.16])m.box(x,.01,.95,.15,3.01,1.97,frame)
  m.box(6.09,2.86,1.05,2.19,.079,.53,lit(0xffe7af))
  naturalist(m.at(6.1,.21,.97,-.21))
  m.box(6.08,2.65,1.938,2.32,.081,.072,black)
  m.panel(6.08,2.73,1.932,2.04,.278,glazed(sky))
  // Юбилейный сезон 2009 года. Своя графика на месте растяжки.
  m.box(0,7.97,.915,12.81,1.14,.095,0x864238)
  title(m.at(0,8.265,.957),['ДАРВИН  1809–2009'],9.54,.56)
  for(const x of [-5.59,5.59]){
    m.arc(x,8.55,.988,.395,.36,0xe0b065,18,0,2*Math.PI)
    for(let i=-1;i<=1;i++)m.beam([x,8.27,1],[x+i*.235,8.71,1],.047,0xe6bf80)
  }
}

function planter(m:Model,w:number){
  m.box(0,0,0,w,.76,1.52,black,steel)
  m.box(0,.71,0,w+.12,.105,1.62,0x504d49,0x72685e)
  m.box(0,.785,0,w-.21,.06,1.36,0x4f4539)
  for(let i=0;i<Math.floor(w*1.9);i++){
    const x=(i+.5)*.527-w/2
    m.oval(x,.86,i%2?.18:-.19,.356,.17+(i%3)*.035,.467,i%3?0x537134:0x788340,5)
    if(i%2)m.oval(x,.998,.39,.166,.11,.15,i%4===1?0xd4824e:0xe9ba5a,5)
  }
}

function lantern(m:Model){
  // Четыре ската зенитного фонаря над центральным залом.
  m.box(0,16.33,0,23.14,.89,23.14,shadow,steel)
  m.taper(0,17.2,0,22.64,6.83,22.64,.42,.42,glazed(0x64818b),silver)
  m.around(4,0,f=>{
    for(let i=-4;i<=3;i++)f.beam([i*2.83,17.24,11.34],[i*.05,24.09,.21],.121,steel)
    for(let j=1;j<7;j++){
      const r=11.34-j*1.59
      f.beam([-r,17.27+.976*j,r],[r,17.27+.976*j,r],.092,silver)
    }
  })
  m.box(0,24,0,.69,.19,.69,steel)
}

function mainBuilding(){
  const root=new Model(),m=root.at(0,1.21,0,right)
  perimeter(m,podium,(s,w,_,j)=>{
    s.panel(0,-4,0,w,20.44,ashlar)
    s.panel(0,-4,.017,w,4.13,black)
    if(j>=3&&j<=6||j>=9&&j<=11){
      s.panel(0,.13,.023,w,17.27,limestone)
      s.panel(0,17.29,.061,w,.13,steel)
      joints(s.at(0,0,.023),w,0,17.22)
    }
  })
  roof(m,podium,16.44,slate)
  const tower={p:[[-24.67,21.82],[-24.67,29.98],[-13.84,29.98],[-11.41,27.56],[-11.41,21.82]]}
  roof(m,tower,17.41,slate)
  m.box(-18.04,16.4,22,13.21,1,.41,limestone)
  m.box(26,16.38,-19.22,4.31,1.023,12.56,ashlar,slate)
  title(m.at(-19.28,15.7,30.01),['ГОСУДАРСТВЕННЫЙ','ДАРВИНОВСКИЙ','МУЗЕЙ'],9.08,.686)
  m.beam([-24.03,17.38,29.87],[-24.03,17.62,30.92],.084,steel)
  m.box(-24.03,17.465,31.02,.4,.16,.5,steel)
  m.box(-24.03,17.435,31.02,.32,.042,.38,lit(0xffe1ae))
  lobby(m.at(-4.15,0,22.42))
  stacks(m.at(14.45,0,22.42),22.68,3,2.16)
  stacks(m.at(23.87,0,4.74,right),35.34,4,1.94)
  stacks(m.at(-26.32,0,-3.18,-right),50.68,6,1.83)
  const back=m.at(-1.225,0,-28.52,Math.PI)
  stacks(back.at(-5.365,0,0),39.46,5,1.43)
  for(const y of [1.32,5.98,10.43])glazing(back.at(19.73,0,0),8.6,y,2.09,6,glass)
  back.box(19.73,-2,.25,9.37,2.73,1.44,shadow)
  const service=m.at(28.15,0,-19.22,right)
  for(const y of [1.5,5.9,10.3,14.7])glazing(service.at(2,0,.04),4.03,y,1.95,3,glass)
  service.box(-3.21,-.57,.087,3.21,3.46,.27,black)
  for(const s of [-1,1])service.panel(-3.21+s*.74,.16,.25,1.4,2.6,steel)
  service.box(-3.21,2.92,.68,4.19,.19,1.53,slate)
  lantern(m.at(3.43,0,1.68))
  for(const x of [-20,17]){
    m.box(x,16.4,-20.3,9.42,1.71,5.4,ashlar,slate)
    for(let i=-1;i<=1;i++){
      m.cyl(x+2.94*i,18.09,-20.3,1.12,.47,steel,10,1.01)
      m.cyl(x+2.94*i,18.531,-20.3,.83,.051,black,10)
    }
  }
  flight(m.at(-2.24,0,22.42),18.33,4.39,9,[-7.91,-2.36,3.48,8.67])
  flight(m.at(-18.04,0,29.68),13.23,1.28,9,[])
  m.box(-12.61,-3,28.76,2.4,2.999,4.51,ashlar,0xb7a69a)
  m.box(16.37,-3,24.65,18.88,2.994,4.67,shadow,0xb7a69a)
  for(const x of [10.33,21.92])planter(m.at(x,-.006,26.06),6.12)
  globe(m.at(25.24,-.006,26.05))
  return root.finish('Государственный Дарвиновский музей')
}

// Центры минимальных повёрнутых прямоугольников, а не центроиды.
// Для общего уровня входных площадок передаём высоту у первого здания.
const main={x:-3677.86,z:6604.22}
export const darwin: (Sight & Vec)[]=[
  {id:'darwinMain',name:'Государственный Дарвиновский музей',...main,
    rotation:.97108,radius:0,range:870,build:mainBuilding},
  {id:'darwinHall',name:'Выставочные залы Дарвиновского музея',x:-3634.97,z:6604.42,
    rotation:.920122,radius:0,range:960,samples:[main],build:exhibition}
]
