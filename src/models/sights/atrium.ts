import {Model,TAU,glazed,lit} from './geometry.ts'
import {belt,perimeter,roof} from './courts.ts'
import {legend,sash,stone,light,ink,steel,glass} from './rail-detail.ts'

// Внешняя линия 27566774 из архива декабря 2009-го. Длинная стена
// с востока примыкает к надземному переходу с Курского вокзала.
export const atriumPlan={p:[
  [2399.4,-849.9],[2401,-890.8],[2404.8,-890.8],[2404.8,-898.9],[2412.3,-898.9],
  [2413.4,-906.4],[2449,-907],[2459.8,-901.6],[2512.7,-705.9],[2449.6,-688.1],
  [2444.8,-704.2],[2440.5,-710.7],[2430.8,-716.6],[2421.1,-721.4],[2397.9,-720.9],
  [2400.6,-732.2],[2408.1,-753.1],[2410.8,-772.5],[2405.4,-779],[2402.7,-787.6],
  [2404.8,-796.2],[2411.3,-801.5],[2410.2,-829.5],[2405.4,-832.7],[2403.7,-839.7]
]}
const apricot=0xecc78d,coral=0xce745b,silver=0x9ca9ad,petrol=0x294351,
  moss=0x748681,violet=0x473b65,red=0xad4443,metal=0x838991

function vault(m:Model){
  m.cyl(0,14.4,0,15.46,7.44,silver,10)
  m.cyl(0,21.78,0,16.18,.71,stone,10)
  m.cyl(0,22.43,0,15.77,3.8,metal,10,9.28)
  m.cyl(0,26.24,0,9.33,.34,steel,16)
  m.lathe(0,0,[[26.53,8.48],[28.84,7.64],[30.91,5.87],[32.18,3.26],[32.69,.2]],
    16,(i,j)=>glazed([glass,0x598294,0x89a6b0,0x8dabba][j]))
  for(let i=0;i<16;i++){
    const a=i*TAU/16,c=Math.cos(a),s=Math.sin(a)
    m.sweep([[8.52*s,26.5,8.52*c,.11],[7.68*s,28.87,7.68*c,.105],
      [5.89*s,30.92,5.89*c,.087],[3.29*s,32.23,3.29*c,.084],[0,32.75,0,.097]],steel,4)
  }
  for(const [y,r] of [[28.74,7.77],[30.85,5.98],[32.1,3.56]])m.cyl(0,y,0,r,.132,steel,16)
  m.around(10,14.69,(a,i)=>{
    if(i>2&&i<8)return
    a.box(0,.1,0,9.13,21.61,.59,silver)
    a.panel(0,1.53,.39,8.21,18.75,glazed(petrol))
    for(let k=0;k<8;k++)a.panel(0,3.21+2.32*k,.47,8.23,.117,silver)
    for(let j=-1;j<=1;j++)a.box(j*2.39,1.48,.46,.115,18.82,.129,metal)
    a.box(0,4.82,1.89,9.64,.25,4.69,silver,glass)
    a.beam([4.3,4.91,3.82],[4.3,6.42,.51],.103,steel)
    if(i===0)for(let k=-2;k<=2;k++)sash(a,k*1.53,1.13,1.34,2.88,false,2,silver,.52,petrol)
  })
}

export function atrium(){
  const root=new Model(),m=root.at(-2455.3,0,797.55)
  perimeter(m,atriumPlan,(a,w,_,j)=>{
    const rear=j===8,high=rear||j>=1&&j<=7,h=high?22.29:16.69
    a.panel(0,-7,0,w,h+7,high?apricot:coral)
    a.panel(0,-7,.073,w,8.18,0x756057)
    belt(a,w,h-.41,.52,.52,light,metal)
    belt(a,w,5.53,.21,.23,stone)
    if(w<6.57||j>=18&&j<=21)return
    if(rear){
      // В 2009 году стена ещё без появившихся позже крупных росписей.
      for(const y of [5.98,15.64,20.87])belt(a,w,y,.39,.39,light)
      for(let i=0;i<21;i++){
        const x=(i-10)*w/21
        a.box(x-w/42,0,.24,.94,21.75,.53,stone)
        a.panel(x,1.17,.102,w/21-1.11,4.23,glazed(petrol))
        a.panel(x,6.5,.124,w/21-1.49,8.24,i%4?0xdb906a:0xbf725b)
        a.panel(x,17.13,.14,w/21-1.63,2.24,glazed(glass))
        if(i%3===0){
          sash(a,x,7.31,5.84,6.71,true,4,stone,.215)
          a.box(x,4.77,.91,8.39,.26,2.19,metal)
        }
      }
      return
    }
    const n=Math.max(1,Math.round(w/8.31)),dx=w/n
    for(let i=0;i<n;i++){
      const x=(i-(n-1)/2)*dx
      sash(a,x,5.91,dx-1.02,7.32,true,4,light,.16,glass)
      a.panel(x,1.21,.17,dx-1.13,3.28,glazed(0x46525a))
      a.panel(x,4.57,.29,dx-.93,.82,i%2?violet:red)
      for(let k=-1;k<=1;k++)a.panel(x+dx*k*.22,1.23,.22,.11,3.26,silver)
      if(high)sash(a,x,16.52,dx*.67,3.32,true,3,stone,.12)
    }
  })
  roof(m,atriumPlan,16.61,metal)
  const long=m.at(2457.93,0,-799.16,-1.3068)
  long.box(0,16.57,-1.45,191.32,5.6,48.91,apricot,metal)
  long.box(0,22.12,-1.45,191.68,.37,49.12,light,metal)
  long.box(-19,22.44,-4,79,3.79,18,apricot,metal)
  for(const x of [-76,47,63]){
    long.box(x,22.47,5.51,12.6,2.45,9.64,metal,silver)
    for(let i=0;i<3;i++)long.cyl(x-4+i*4,24.91,5.52,1.54,.53,steel,10)
  }
  for(let i=0;i<7;i++)sash(long.at(0,0,23.05),-84+8*i,17.84,4.74,3.64,true,4,stone)
  for(const x of [-69,-18,53])long.cyl(x,22.49,-19.8,7.1,1.83,stone,14,4.8)
  vault(m.at(2417.6,0,-787.21,-1.59))
  const tower=m.at(2408.11,0,-730.6)
  tower.cyl(0,1,0,8.9,19.94,apricot,8)
  tower.cyl(0,20.91,0,9.27,.64,light,8)
  tower.cyl(0,21.54,0,9.14,10.06,moss,8,.12)
  tower.around(8,8.23,f=>sash(f,0,16.94,2.73,2.8,true,2,stone),Math.PI/8)
  // Отдельные стелы с буквами перед главным фасадом.
  const west=m.at(2399.5,0,-787.6,-1.62)
  for(const [i,x] of [-38,-25,-12,12,25,38].entries()){
    const s=west.at(x,0,x<0?-2:-3)
    s.box(0,1,0,2.57,17.66,.91,silver,light)
    for(let n=0;n<3;n++)s.arc(0,4.13+n*4,.52,.272,0,steel,9,0,TAU)
    legend(s.at(0,15.7,.67),'АТРИУМ'[i],2.96,2.41,petrol)
    s.box(0,1.39,0,3.38,.145,1.23,lit(light))
  }
  const corner=m.at(2399.48,0,-871.53,-1.598)
  corner.box(0,4.71,.53,4.66,17.9,1.09,violet)
  for(let i=0;i<4;i++)legend(corner.at(0,18.15-i*3.89,1.13),'КИНО'[i],3.72,3.08,light)
  legend(long.at(0,23.11,-26.02,Math.PI),'АТРИУМ',31.1,3.77,ink)
  return root.finish('Атриум')
}
