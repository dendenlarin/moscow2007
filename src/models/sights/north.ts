import { Model, TAU, type Point } from './geometry.ts'

const concrete=0xc4bfb3, light=0xe0ded6, steel=0x868e92, shade=0x626a6e
const glass=0x526974, blue=0x789399, red=0xb43e35, lamp=0xff4b2c

// Цвет относится к полосе между предыдущей и данной отметкой.
type Level=[y:number, r:number, color:number]

function shell(m:Model,levels:Level[],n:number){
  m.lathe(0,0,levels.map(([y,r])=>[y,r]),n,(i,j)=>{
    const c=levels[j+1][2]
    return c===glass && (i+2*j)%5===0 ? blue : c
  },-Math.PI/n,false)
  for(let i=1;i<levels.length;i++){
    const [y,r,c]=levels[i]
    if(c!==glass)continue
    const base=levels[i-1][0]
    m.around(n,r*Math.cos(Math.PI/n),side=>{
      side.panel(0,base,.018,.115,y-base,steel)
    })
  }
}

function supports(m:Model){
  // Вершины сводов лежат посередине между осями ног. Внутреннюю
  // поверхность свода видно снизу из прохода вокруг остеклённого ядра.
  const phase=-.0305
  m.around(10,0,leg=>{
    let outer:Point[]=[],inner:Point[]=[]
    for(const [y,r,half] of [[-.8,30.75,.105],[.65,30.45,.105],[11.8,25.68,.145],
      [15.9,23.96,.183],[17.85,23.14,.239],[18.5,22.87,Math.PI/10]]){
      const arc=(radius:number):Point[]=>Array.from({length:5},(_,i)=>{
        const a=(i/2-1)*half
        return [radius*Math.sin(a),y,radius*Math.cos(a)]
      })
      const a=arc(r),b=arc(r-1.08)
      if(outer.length){
        for(let i=0;i<4;i++){
          leg.face(y<1?steel:concrete,outer[i],outer[i+1],a[i+1],a[i])
          leg.face(0x928e84,inner[i+1],inner[i],b[i],b[i+1])
        }
        leg.face(light,inner[0],outer[0],a[0],b[0])
        leg.face(light,outer[4],inner[4],b[4],a[4])
      }
      outer=a
      inner=b
    }
    // Вторая линия опор с округлённым наружным ребром.
    leg.lathe(0,19.5,[[-.55,2.52],[.72,2.52],[.86,2.35],[18.5,2.35]],10,
      (_,j)=>j===0?steel:0xaba89f,0,false,.54)
    leg.box(0,-.25,14.01,2.86,3.54,.47,shade)
    for(const s of [-1,1])leg.panel(s*.67,.12,14.26,1.19,2.87,blue)
  },phase)
  shell(m,[[-.7,14,steel],[1.65,14,steel],[4.35,14,glass],[5.55,14,steel],
    [8.25,14,glass],[9.45,14,steel],[12.15,14,glass],[13.35,14,steel],
    [16.35,14,glass],[18.5,14,steel]],30)
  m.lathe(0,0,[[18.5,13.85],[18.5,21.79],[18.5,22.87],[40.3,14],
    [45,13],[45,14.63],[45.55,14.63],[47.4,14.63],[47.4,12.5],
    [60,9.14],[62.7,9.14],[62.7,8.96]],40,(_,j)=>
    [shade,concrete,concrete,concrete,shade,light,steel,light,concrete,light,steel][j],phase,false)
}

// Горизонтальные антенны на выносных кронштейнах.
function relays(m:Model,y:number,r:number,count:number){
  m.around(count,r,side=>{
    side.beam([0,y-.83,-1.7],[0,y+.34,.61],.15,shade)
    side.beam([0,y+.34,-.6],[0,y+.34,.61],.18,steel)
    const hub:Point=[0,y+1.24,.25]
    const rim=(i:number):Point=>[1.15*Math.sin(i*TAU/10),y+1.24+1.15*Math.cos(i*TAU/10),.79]
    for(let i=0;i<10;i++){
      side.face(light,hub,rim(i+1),rim(i))
      side.face(steel,hub,rim(i),rim(i+1))
    }
    side.beam(hub,[0,y+1.24,1.32],.115,shade)
  },Math.PI/count)
}

export function ostankino(){
  const m=new Model()
  supports(m)
  // Между 62,7 и 311 м наружный радиус плавно убывает с 9,14 до 4,11 м.
  // Возврат профиля к стволу образует верх каждой открытой площадки.
  const trunk:Level[]=[[62.7,9.14,concrete]]
  const radius=(y:number)=>9.14-5.03*(y-62.7)/248.3
  for(const [a,b,r] of [[85.25,87,10],[128.3,129.7,10.51],[132.5,134,10.51],
    [147.2,150,11.51],[201.8,203.2,8.51],[239,240.4,8.51],[243.8,253,9.52],
    [257,258.4,8.01],[261,262.4,8.01],[265,266.4,8.01],[269,272.2,8.01],
    [288.25,290,6.01],[305.2,307,6.01]]){
    trunk.push([a,radius(a),concrete],[a,r,shade])
    if(a===147.2)trunk.push([148.4,r,light],[149.5,r,glass])
    if(a===243.8)trunk.push([246.5,r,light],[247.3,r,glass],[251.1,r,light],[251.9,r,glass])
    trunk.push([b,r,b===150||b===253?light:steel],[b,radius(b),light])
  }
  trunk.push([311,4.11,concrete],[323,4.11,concrete],[323,8.01,shade],[325,8.01,steel])
  shell(m,trunk,20)
  // Узкие окна лестницы повторяют наклон граней бетонного ствола.
  m.around(4,0,side=>{
    const z=(y:number)=>radius(y)*Math.cos(Math.PI/20)+.025
    for(const [a,b] of [[66,83],[90,127],[152,200],[205,237],[275,287],[292,304]]){
      for(let y=a;y+1.4<b;y+=4.2){
        side.face(shade,[-.28,y,z(y)],[.28,y,z(y)],[.28,y+1.4,z(y+1.4)],[-.28,y+1.4,z(y+1.4)])
      }
    }
  })
  relays(m,134,10.5,4)
  relays(m,258.4,8,5)
  relays(m,266.4,8,4)
  // Ленточные окна ресторана, вынос смотровой площадки и технические этажи.
  const r=9.52
  shell(m,[[325,7.88,steel],[325,r,shade],[326.5,r,light],[327.6,r,glass],
    [329,r,light],[330.6,r,glass],[332.1,r,light],[333.7,r,glass],[335.2,r,light],
    [336.8,r,glass],[337.3,r,light],[337.3,11.51,shade],[338.3,11.51,light],
    [340.1,11.51,glass],[340.8,11.51,light],[340.8,r,steel],[343,r,concrete],
    [344,r,glass],[344.5,r,concrete],[344.5,11.51,shade],[344.8,11.51,light],
    [344.8,r,steel],[346.8,r,concrete],[347.8,r,glass],[351.7,r,concrete],
    [352.7,r,glass],[355.4,r,concrete],[356.4,r,glass],[359,r,concrete],
    [359.9,r,glass],[360.6,r,light],[360.6,8.01,steel],[363,8.01,steel],
    [363,4.11,light],[385,4.11,concrete],[385,6.01,shade],[388,6.01,steel],
    [388,1.9,light]],28)
  // Антенна и кольцевые балконы на стыках её секций.
  const mast:Level[]=[[388,2,light]]
  for(const [a,b,shaft,deck,next] of [[420.55,423.61,2,4.11,1.49],
    [454.1,457.05,1.49,3.42,1.3],[478.5,480.9,1.3,2.74,.87],
    [503.77,505.4,.87,2.29,.36],[523.86,525.5,.36,1.3,.36]]){
    const mid=(mast[mast.length-1][0]+a)/2
    mast.push([mid,shaft,light],[a,shaft,red],[a,deck,shade],[b,deck,light],[b,next,steel])
  }
  mast.push([531.8,.36,light],[539.1,.36,red],[539.55,.46,lamp],[540,0,lamp])
  shell(m,mast,12)
  for(const [y,d] of [[47.4,14.3],[150,11.24],[253,9.3],[340.8,11.25],
    [363,7.8],[388,5.75],[423.61,3.9],[457.05,3.2],[480.9,2.5],[505.4,2.08]]){
    m.around(4,d,side=>side.lathe(0,0,[[y-.04,.25],[y+.29,.27],[y+.56,0]],5,lamp,0,false))
  }
  return m.finish('Останкинская телебашня')
}

const granite=0x9e8d82, paving=0xc6b9a9, bronze=0x544945, gold=0xc19b62
const rocketBase=107-Math.sqrt(11**2-1.12**2)

// Начало марша на верхней площадке, спуск в сторону +Z.
function stairs(m:Model,w:number,d:number,shift=0){
  const n=28,l=-w/2,r=w/2
  for(let i=0;i<n;i++){
    const y=5*(1-i/n),z=i*d/n,end=(i+1)*d/n
    const low=i===n-1?-.7:y-5/n
    const a=i*shift/n,b=(i+1)*shift/n
    m.face(paving,[l+b,y,end],[r+b,y,end],[r+a,y,z],[l+a,y,z])
    m.face(granite,[l+b,low,end],[r+b,low,end],[r+b,y,end],[l+b,y,end])
  }
  for(const s of [-1,1]){
    const x=s*w/2,end=x+shift
    m.beam([x,5.08,0],[end,.13,d],.29,granite,.42)
    m.beam([x,5.96,0],[end,1.01,d],.063,steel)
    for(let i=0;i<=4;i++)m.box(x+shift*i/4,5.03-i*1.25,d*i/4,.066,.94,.066,steel)
  }
}

// За наружной дугой козырька идёт вторая, утопленная дуга витражей.
function museumEntrance(m:Model){
  const n=16
  for(let i=0;i<n;i++){
    const u=i*2/n-1,v=u+2/n
    const wall=(t:number,y:number):Point=>[16.3*t,y,102-1.36*t*t]
    const lip=(t:number,y:number):Point=>[16.8*t,y,105-1.45*t*t]
    const back=(t:number,y:number):Point=>[14.22*t,y,91.75]
    m.face(i%3===0?blue:glass,wall(u,-.7),wall(v,-.7),wall(v,4),wall(u,4))
    m.face(shade,wall(u,4),wall(v,4),lip(v,4.52),lip(u,4.52))
    m.face(0x747f85,lip(u,4.52),lip(v,4.52),lip(v,7.67),lip(u,7.67))
    m.face(light,lip(u,7.67),lip(v,7.67),lip(v,8),lip(u,8))
    m.face(steel,lip(u,8),lip(v,8),back(v,5),back(u,5))
    m.beam(wall(u,.02),wall(u,4),.13,light)
    m.beam(wall(u,2.77),wall(v,2.77),.095,light)
    if(i%4===0)m.beam(lip(u,.02),lip(u,4.6),.26,steel)
  }
  for(const s of [-1,1]){
    const a:Point=[s*16.3,4,100.64],b:Point=[s*14.22,5,91.75]
    const c:Point=[s*16.8,8,103.55],d:Point=[s*16.8,4.52,103.55]
    const u:Point=[s*16.3,-1,100.64],v:Point=[s*14.22,-1,91.75]
    if(s>0){
      m.face(steel,u,v,b,a)
      m.face(steel,a,b,c,d)
    }else{
      m.face(steel,v,u,a,b)
      m.face(steel,b,a,d,c)
    }
  }
  m.beam([16.8,.02,103.55],[16.8,4.6,103.55],.26,steel)
  for(const x of [-5.1,-3.06,-1.02,1.02,3.06,5.1]){
    const z=102.05-.0051*x*x
    m.box(x,0,z,1.97,2.7,.15,shade)
    for(const s of [-1,1]){
      m.panel(x+s*.47,.21,z+.085,.84,2.37,blue)
      m.panel(x+s*.12,.91,z+.11,.045,.58,light)
    }
  }
}

// Сидящая фигура Циолковского на оси аллеи перед южными лестницами.
function tsiolkovsky(m:Model){
  const stone=0x9e9992
  m.box(0,-.8,0,2.74,7.3,3.49,granite,paving)
  m.taper(0,6.5,-.4,1.96,1.46,1.83,1.67,1.58,stone)
  m.sweep([[0,7.78,-.29,.82],[0,8.65,-.42,.74],[0,9.52,-.65,.91],
    [0,9.91,-.64,.52]],stone,10)
  for(const s of [-1,1]){
    m.sweep([[s*.4,7.94,-.48,.45],[s*.55,7.92,.82,.4],
      [s*.61,6.78,1.04,.28],[s*.62,6.7,1.56,.21]],stone,7)
    m.sweep([[s*.72,9.49,-.57,.32],[s*.94,8.62,-.13,.27],
      [s*.59,8.38,.68,.21],[s*.43,8.28,.97,.15]],stone,7)
  }
  m.oval(0,10.26,-.59,.47,.62,.49,paving,10)
  m.taper(0,10.2,-.12,.21,.23,.27,.15,.19,paving)
  m.sweep([[0,10.11,-.26,.28],[0,9.86,-.14,.25],[0,9.65,-.17,.11]],stone,7)
}

function museum(m:Model){
  // Пятиметровый стилобат расширяется к северному входу, в сторону −X.
  m.box(-34.785,-1.5,0,113.93,6.5,55.56,granite,paving)
  for(const s of [-1,1]){
    const side=m.at(0,0,0,s===1?0:Math.PI)
    const bank=(a:number,b:number,l:number,r:number,za:number,zb:number)=>{
      const p:Point=[s*a,5,27.78],q:Point=[s*b,5,27.78]
      const u:Point=[s*l,.08,za],v:Point=[s*r,.08,zb]
      if(s>0)side.face(0x77835b,u,v,q,p)
      else side.face(0x77835b,v,u,p,q)
      const left=s>0?u:v,right=s>0?v:u
      side.face(granite,[left[0],-1.5,left[2]],[right[0],-1.5,right[2]],right,left)
      side.beam(p,q,.32,granite)
      side.beam(u,v,.34,granite)
    }
    const north=s>0?41.79:43.1,south=s>0?33.07:32.79
    bank(-91.75,-18.52,-104.82,-18.52,north,36.22)
    bank(-13.31,-8.13,-13.31,-8.13,35.87,35.43)
    bank(-5.5,22.18,-5.5,27.56,35.3,south)
    stairs(side.at(-15.915*s,0,27.78),5.21,8.44)
    stairs(side.at(-6.815*s,0,27.78),2.63,7.52)
    // Световые фонари выставочных залов на откосах.
    for(const start of [-91.3,-82,-70,-62.2,-48.3,-31.6,-1.5,8.7]){
      for(let j=0;j<4;j++){
        const x=start+j*2.45
        const d=x<-18.52?36.22+(-18.52-x)*(north-36.22)/86.3:35.3-(x+5.5)*(35.3-south)/33.06
        const z=27.78+.31*(d-27.78)
        side.taper(s*x,2.53,z,1.32,1.39,1.53,1.32,1.26,steel,light)
        side.panel(s*x,2.94,z+.734,1.09,.77,glass)
      }
    }
  }
  const front=m.at(0,0,0,Math.PI/2)
  const ramp=(a:number,b:number,l:number,r:number,z:number)=>{
    front.face(0x7f875f,[l,.08,z],[r,.08,z],[b,5,22.18],[a,5,22.18])
    front.panel((l+r)/2,-1.5,z,r-l,1.58,granite)
    front.beam([a,5,22.18],[b,5,22.18],.29,granite)
    front.beam([l,.08,z],[r,.08,z],.34,granite)
  }
  ramp(-27.78,-17.43,-33.07,-17.43,27.56)
  ramp(-11.59,10.58,-11.59,10.58,26.49)
  ramp(15.94,27.78,15.94,32.79,27.56)
  stairs(front.at(-14.51,0,22.18),5.84,5.38)
  stairs(front.at(13.26,0,22.18),5.36,5.38)
  tsiolkovsky(front.at(-.36,0,23.495))
  front.face(granite,[10.58,5,22.18],[10.58,.08,26.49],[10.58,.08,27.56])
  front.face(granite,[-11.59,5,22.18],[-11.59,.08,27.56],[-11.59,.08,26.49])
  const back=m.at(0,0,-.45,-Math.PI/2)
  for(const s of [-1,1]){
    const l=s<0?-42.65:22.64,r=s<0?-22.64:42.24
    back.face(0x798456,[l,.08,104.82],[r,.08,104.82],
      [s<0?-20.14:28.23,5,91.75],[s<0?-27.33:20.14,5,91.75])
    back.panel((l+r)/2,-1.5,104.82,r-l,1.58,granite)
    back.beam([l,.08,104.82],[r,.08,104.82],.34,granite)
    stairs(back.at(s*17.18,0,91.75),5.92,13.07,s*2.5)
  }
  museumEntrance(back)
  m.box(-33.2,5,.3,91.27,.25,38.17,granite,paving)
  m.box(-33.5,5.25,.25,89.16,.25,36.06,granite,paving)
  front.taper(-.35,5,14.28,9.75,1.5,3.68,7.87,3.18,granite,paving)
}

// Две бронзовые процессии на расходящихся стенах постамента.
function relief(m:Model,s:number){
  const wall=m.at(-31,0,s*9.56-.075,s===1?.1706:Math.PI-.1745)
  wall.box(0,7.41,0,49.8,4.76,.22,bronze)
  wall.panel(0,7.63,.118,49.5,.18,gold)
  for(let i=0;i<20;i++){
    const x=(i-9.5)*2.39
    const height=2.63+.18*(i%4)
    const figure=wall.at(x,7.84,.115)
    const coat=i%3===0?0x8c7661:0x736150
    const shoulder=height*.78
    for(const k of [-1,1]){
      const a=k*.46,b=k*.18
      figure.face(coat,[a-.16,0,.025],[a+.16,0,.025],[b+.17,1.22,.13],[b-.17,1.22,.13])
      const raised=k===s&&i%3!==1
      const y=raised?height+.36:1.28
      const start=k>0?.38:-.95,end=k>0?.95:-.38
      const low=k>0?shoulder:y,high=k>0?y:shoulder
      figure.face(coat,[start,low-.19,.06],[end,high-.19,.06],[end,high+.19,.16],[start,low+.19,.16])
    }
    figure.face(coat,[-.42,1.04,.15],[0,1.07,.33],[0,shoulder+.22,.31],[-.52,shoulder+.22,.07])
    figure.face(0x95816e,[0,1.07,.33],[.42,1.04,.15],[.52,shoulder+.22,.07],[0,shoulder+.22,.31])
    figure.lathe(s*.08,.09,[[height-.66,0],[height-.19,.35],[height+.2,0]],6,0xa18a6e,0,false,.75)
    if(i%5===1)figure.panel(0,height+.01,.33,.77,.13,coat)
  }
  wall.star(-s*23.4,11.02,.16,.74,gold)
}

// Сечение задают продольные координаты двух кромок. В плане боковые
// грани шлейфа сходятся по прямым, а в профиль изгибается северная кромка.
function trail(m:Model){
  const section=(y:number,a:number,b:number,base=false):Point[]=>{
    const z=(x:number,s:number)=>.0026*x+s*(base?4.16-.1745*x:.75-.1971*x)
    return [[a,y,z(a,1)],[b,y,z(b,1)],[b,y,z(b,-1)],[a,y,z(a,-1)]]
  }
  const foot=section(5.5,-68.83,-4.02,true)
  const plinth=section(7,-68.83,-4.02,true)
  const ledge=section(12.5,-61.16,-3.42,true)
  const lower=section(12.5,-54.39,-3.48)
  const upper=section(17.5,-49.85,-2.65)
  m.join(foot,plinth,0x6a5651)
  m.join(plinth,ledge,0x89756d)
  m.join(ledge,lower,paving)
  m.join(lower,upper,0x98989a)
  for(const s of [-1,1])relief(m,s)
  const front=m.at(-3.42,0,0,Math.PI/2)
  front.box(0,7.78,-.22,6.7,4.19,.55,bronze)
  front.star(0,10.68,.08,1.02,gold,.23)
  for(let i=0;i<3;i++)front.panel(0,8.15+i*.39,.075,4.2+i*.64,.11,gold)
  // Отметки через 2,5 м, снятые с границ плоских и наклонных участков.
  const back=[-42.63,-39.12,-36.25,-33.64,-31.33,-29.14,-27.19,-25.34,-23.68,
    -22.07,-20.65,-19.19,-17.85,-16.62,-15.43,-14.29,-13.21,-12.18,-11.2,
    -10.29,-9.42,-8.59,-7.79,-6.96,-6.25,-5.55,-4.94,-4.3,-3.65,-3.05,-2.55,-2.09]
  const edge=[-8.34,-8.06,-7.79,-7.5,-7.23,-6.96,-6.67,-6.4,-6.14,-5.9,-5.61,
    -5.35,-5.1,-4.84,-4.54,-4.29,-4.02,-3.79,-3.51,-3.23,-2.94,-2.65,-2.43,
    -2.21,-1.95,-1.7,-1.45,-1.27,-1,-.75,-.54,-.27]
  let prev=section(17.5,back[0],edge[0])
  m.join(upper,prev,0xbbbebc)
  const titanium=[0xabb7bf,0xc0c9cd,0xb7c2ca,0xd1d8da,0xc8d1d6,0xe3e6e5]
  for(let i=1;i<=back.length;i++){
    const ring=i===back.length?section(rocketBase,-1.88,-.36):section(17.5+2.5*i,back[i],edge[i])
    // Разбивка на листы лежит в самой поверхности, без наложенных полос.
    for(const k of [0,2]){
      const at=(p:Point[],t:number):Point=>[p[k][0]*(1-t)+p[k+1][0]*t,p[k][1],
        p[k][2]*(1-t)+p[k+1][2]*t]
      for(let j=0;j<6;j++){
        const a=j/6,b=(j+1)/6
        const col=titanium[(k===0?j:5-j)^(i%4===0?1:0)]
        m.face(col,at(prev,a),at(prev,b),at(ring,b),at(ring,a))
      }
      const u=k+1,v=(k+2)%4
      m.face(k===0?0xe1e5e3:0x929fa9,prev[u],prev[v],ring[v],ring[u])
    }
    prev=ring
  }
  m.face(steel,prev[0],prev[1],prev[2],prev[3])
}

function rocket(m:Model){
  // Ось ракеты длиной 11 м продолжает касательную к шлейфу.
  // Нос находится точно над точкой привязки на отметке 107 м.
  const dx=1.12/11,dy=(107-rocketBase)/11
  const p=(h:number,x=0,z=0):Point=>[(h-11)*dx+x*dy,107+(h-11)*dy-x*dx,z]
  let prev=Array.from({length:12},(_,i):Point=>
    [-1.12+.75*Math.sin(i*TAU/12),rocketBase,.75*Math.cos(i*TAU/12)])
  for(const [h,r] of [[.65,.89],[1.26,.78],[5.72,.69],[7.89,.56],[9.4,.37],[10.45,.14]]){
    const ring=Array.from({length:12},(_,i)=>p(h,r*Math.sin(i*TAU/12),r*Math.cos(i*TAU/12)))
    m.join(prev,ring,h<1?steel:0xe6e7e2)
    prev=ring
  }
  for(let i=0;i<12;i++)m.face(light,prev[i],prev[(i+1)%12],p(11))
  for(let i=0;i<4;i++){
    const a=TAU*(i+.5)/4
    const fin=(h:number,r:number,t:number)=>p(h,r*Math.cos(a)-t*Math.sin(a),r*Math.sin(a)+t*Math.cos(a))
    const tip=fin(3.83,.71,0),end=fin(.14,1.63,0)
    const l=fin(.18,.7,-.19),r=fin(.18,.7,.19)
    m.face(steel,tip,end,l)
    m.face(0xc0c9ce,r,end,tip)
    m.face(shade,l,end,r)
  }
}

export function cosmos(){
  const m=new Model()
  museum(m)
  trail(m)
  rocket(m)
  return m.finish('Покорителям космоса и Мемориальный музей космонавтики')
}
