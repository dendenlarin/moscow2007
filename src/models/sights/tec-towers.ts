import {Model, TAU, lit, type Point} from './geometry.ts'

const iron=0x465155, rust=0x77574a, zinc=0x97a09f, black=0x252928
const red=0xb73e38, white=0xe6e0d1, marker=lit(0xff3527)

// Открытая к тёмному внутреннему объёму стойка. Торцы уходят в пояса,
// для маршей достаточно одного наружного ребра и лицевой полки.
function strut(m:Model,[x,y,z]:Point,[u,v,w]:Point,b:number,c:number,both=true){
  m.face(c,[x-b,y,z],[x+b,y,z],[u+b,v,w],[u-b,v,w])
  m.face(c,[x-b,y,z-b*2],[x-b,y,z],[u-b,v,w],[u-b,v,w-b*2])
  if(both)m.face(c,[x+b,y,z],[x+b,y,z-b*2],[u+b,v,w-b*2],[u+b,v,w])
}

// Цилиндрический бассейн, воздуховход на наклонных стойках и тонкая
// оболочка с обратной стороной. Вид сверху остаётся открытым.
export function cooler(r:number, throat:number, lip:number, variant:number){
  const m=new Model(), n=24
  const foot=r*.935, neck=r*throat, rim=r*lip
  const concrete=[0xa29d90,0x858681,0x8c8a83,0xbeb9ac,0x96968b,0xaba591][variant]
  m.lathe(0,0,[[-4,r-.4],[.65,r-.4],[.65,r],[1.36,r],[1.36,r-.8],[1,r-.8],[1,0]],
    n,(_,j)=>[0x77756c,0xa9a699,0x959084,0xc0bbae,iron,0x425151][j],0,false)
  m.lathe(0,0,[[1,r*.78],[3.6,r*.78],[6.3,foot-.4]],n,(_,j)=>j?black:0x45473f,0,false)
  m.around(n,0,(a,i)=>{
    const x=(r-.97)*Math.sin(Math.PI/n),z=(r-.97)*Math.cos(Math.PI/n)
    for(const s of [-1,1])strut(a,[s*x,1.31,z+.19],[0,6.32,foot-.26],.29,i%3?0x847f73:0x9b9788)
  })
  // Оттенки меняются по захваткам опалубки. Швы в том же слое сетки.
  const profile:[number,number][]=[[5.84,foot+.1],[6.4,foot+.1],[6.68,foot]]
  for(const h of [10,14,18,22,26,30,34,38,42,45,48.95]){
    const t=(42-h)/(42-6.68)
    profile.push([h,h<=42?Math.hypot(neck,Math.sqrt(foot*foot-neck*neck)*t):
      neck+(rim-neck)*((h-42)/7)**2])
  }
  profile.push([49,rim+.36],[49.84,rim+.36],[50,rim+.17],[50,rim-.52],
    [48.6,rim-.52],[42,neck-.34],[29,neck+.55],[13,foot-3.4],[7,foot-1],[7,0])
  m.lathe(0,0,profile,n,(i,j)=>{
    if(j<2)return j?0xb3ada0:0x706c61
    if(j>=13)return [iron,0x676863,zinc,0x757874,0x4c4e49,0x353934,0x272d2b,black,black,0x1d2423][j-13]
    const streak=(i*17+variant*7)%11
    const tone=(streak===1?-9:streak-5)+((i*3+j*13)%7)-3-(j===2?10:j===12?6:0)
    return concrete+tone*0x010101
  },0,false)
  // Редкие горизонтальные пояса и лестница повторяют кривизну стенки.
  for(const i of [4,7,10]){
    const [y,d]=profile[i]
    m.lathe(0,0,[[y-.076,d+.069],[y+.062,d+.036]],n,0x76746d,0,false)
  }
  // Поправка на разный поворот исходных многоугольников. На восточном
  // ряду марши читаются сбоку при взгляде с Канатчиковского проезда.
  const ladder=m.at(0,0,0,[-7,-16,-8,-8,13,-8][variant]*TAU/n)
  const rail=profile.slice(2,14)
  for(const side of [-.42,.42]){
    for(let i=1;i<rail.length;i++){
      const [y,z]=rail[i-1],[v,w]=rail[i]
      strut(ladder,[side,y,z+.45],[side,v,w+.45],.065,iron,false)
    }
  }
  for(let i=1;i<rail.length;i++){
    const [y,z]=rail[i-1],[v,w]=rail[i]
    for(let j=0;j<6;j++){
      const h=y+(v-y)*j/6,d=z+(w-z)*j/6+.475
      ladder.panel(0,h,d,.88,.085,iron)
    }
  }
  for(const i of [0,5,rail.length-1]){
    const [h,d]=rail[i]
    ladder.box(0,h-.23,d+.65,1.7,.19,1.82,iron,zinc)
    for(const x of [-.77,.77])ladder.box(x,h-.1,d+1.48,.09,1,.09,rust)
    ladder.box(0,h+.84,d+1.48,1.65,.084,.085,rust)
  }
  ladder.beam([0,1.3,r-.3],[0,6.68,foot+.6],.71,iron,.18)
  return m.finish('ТЭЦ-20 · башенная градирня')
}

// Три широких красных поля. Высоты и диаметры устья по ведомости
// дымовых труб. Ствол сужается до обреза, внутри виден тёмный газоход.
export function chimney(h:number,diameter:number,reach:number){
  const m=new Model(),n=16,r=diameter*.5+.32
  const radius=(y:number)=>r+(h-y)*.027
  const shape:[number,number][]=[[-4,radius(0)+.7],[2.65,radius(0)+.7],[3,radius(3)]]
  for(const t of [.28,.424,.568,.712,.856,.984])shape.push([h*t,radius(h*t)])
  shape.push([h,r],[h,r-.32],[h-9,r-.32],[h-12,0])
  m.lathe(0,0,shape,n,(i,j)=>{
    if(j<2)return j?zinc:0x736d63
    if(j>=8)return [0x843d34,iron,0x382e2a,black][j-8]
    const base=j%2?red:white
    return base-((5*i)%7)*0x010101
  },0,false)
  // Балконы и сигнальные огни на трёх уровнях.
  for(const f of [.493,.723,.936]){
    const y=h*f,a=radius(y),b=a+.78
    m.lathe(0,0,[[y-.31,a-.09],[y-.15,b],[y+.03,b],[y+.03,a-.08]],n,iron,0,false)
    m.lathe(0,0,[[y+.91,b-.08],[y+1.04,b-.08]],n,iron,0,false)
    m.around(n,b-.08,(q,i)=>{
      q.panel(0,y,0,.135,1,iron)
      if(i%4===0)q.box(0,y+.95,0,.56,.52,.56,marker)
    })
  }
  const ladder=m.at(0,0,0,Math.PI*1.5)
  for(const x of [-.31,.31])ladder.beam([x,3,radius(3)+.26],[x,h-.18,r+.26],.095,iron)
  ladder.box(0,h-.23,r+.09,.81,.115,.59,iron)
  for(let i=0;i<80;i++){
    const y=4+i*(h-5)/80
    ladder.panel(0,y,radius(y)+.29,.75,.115,iron)
  }
  // Прямоугольный газоход с поперечными бандажами. У двух вынесенных
  // труб длинный пролёт опирается на отдельную железобетонную раму.
  const wide=diameter>6?6.6:5.25
  m.box(0,13,reach/2,wide,5.25,reach,0x928e80,0xbab5a8)
  for(let z=6;z<reach-1;z+=4.5)m.box(0,12.88,z,wide+.21,5.51,.24,iron)
  if(reach>35){
    for(const x of [-2.7,2.7]){
      m.box(x,-4,26,.76,16.3,1,0x9a9488)
      m.beam([x,9,26],[x,12.7,26+Math.sign(x)*3.9],.38,iron)
    }
    m.box(0,12.15,26,7.3,.89,2.5,0xa8a496)
  }
  return m.finish('ТЭЦ-20 · дымовая труба')
}
