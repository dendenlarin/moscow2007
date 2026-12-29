import {Model,lit,glazed} from './geometry.ts'
import {belt,perimeter,roof} from './courts.ts'

const wall=0xe6e1d7,lime=0xf2eee3,beige=0xd4c4ae,shade=0x9b998f,
  frame=0x394244,iron=0x343737,zinc=0x758087,roofing=0x6a6d6c,
  blue=0x284e72,teal=0x38545c,smoke=0x30414a,concrete=0xc4c0b5
const hall={p:[
  [-46.81,8.15],[-39.08,8.32],[36.55,8.39],[36.56,6],[46.74,6.15],
  [47.17,-6.05],[27.26,-6.21],[26.96,-29.93],[12.77,-29.84],[12.92,-25.9],
  [-30.67,-27.24],[-31.12,-6.89],[-46.42,-7.59]
]}
const axis=-1.24,span=6.21

// Двухсветный витраж в глубине портика. Сквозь тонкие переплёты
// заметны разные по высоте фрамуги и глухие вставки нижнего яруса.
function curtain(f:Model,w:number,y:number,h:number,n:number){
  const step=w/n
  f.panel(0,y,.031,w,h,frame)
  for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*step
    const c=i%7===1?0x687470:i%5===3?0x42565b:teal
    f.panel(x,y+.07,.067,step-.089,h*.71-.08,i%9===5?smoke:glazed(c))
    f.panel(x,y+h*.71+.059,.071,step-.089,h*.29-.128,glazed(0x5b6d77))
    if(!(i%4))f.box(x-step*.5,y,.113,.11,h,.16,zinc)
  }
  belt(f,w,y-.08,.21,.091,shade,wall)
}

// В das.ts четыре проступи и площадка уже есть. Перед нижней
// (z=13.081, y=.435) мощение идёт поперёк лестницы с уклоном 1.4%.
// Новая проступь делит перепад пополам и кончается до узла дорожки z=13.392.
function firstStep(m:Model){
  // Шире поручней, но между крайними гранями двух вазонов.
  const a=m.at(axis,0,0),w=5.18,back=13.081,front=13.375
  const left=(.435+.106)/2,right=(.435+.250)/2,edge=front-.065
  a.face(0xdad7c9,[-w,left,edge],[w,right,edge],[w,right,back],[-w,left,back])
  a.face(shade,[-w,0,front],[w,0,front],[w,right,front],[-w,left,front])
  a.face(shade,[w,0,front],[w,0,back],[w,right,back],[w,right,front])
  a.face(shade,[-w,0,back],[-w,0,front],[-w,left,front],[-w,left,back])
  // Тёмная полоса по краю верхней площадки и нижней проступи.
  a.face(frame,[-w,left,front],[w,right,front],[w,right,edge],[-w,left,edge])
  a.face(frame,[-w,.935,11.73],[w,.935,11.73],[w,.935,11.665],[-w,.935,11.665])
}

function entrance(door:Model){
  // Стекло створок у кромки коллизии z=9.24 из sight_plan.
  // Боковины примыкают к тумбам, верх уходит под козырёк.
  door.panel(0,.93,.8,4.72,3.45,frame)
  for(const s of [-1,1]){
    door.panel(s*1.77,1.02,.835,1.04,2.24,glazed(teal))
    door.panel(s*1.77,3.36,.835,1.04,.92,glazed(0x5b6d77))
    door.panel(s*.55,3.44,.835,1.02,.84,glazed(smoke))
    door.box(s*1.135,.93,.92,.13,2.36,.27,frame)
    const x=s*.53
    door.panel(x,.94,.835,1.034,2.34,0x645344)
    door.panel(x,1.19,.875,.87,1.97,glazed(0x2d4148))
    door.panel(x,1.96,.896,1.02,.105,0x806c56)
    door.panel(x,1,.872,.93,.14,zinc)
    door.box(s*.154,1.75,.93,.044,.52,.11,0xc5af82)
  }
  door.box(0,3.29,.92,2.4,.13,.27,iron)
  // Под козырьком светится только рассеиватель.
  door.box(0,4.27,2.36,1.68,.11,.34,frame)
  door.face(lit(0xffe6ae),[-.76,4.259,2.24],[.76,4.259,2.24],
    [.76,4.259,2.48],[-.76,4.259,2.48])
  door.panel(0,4.27,2.54,1.52,.045,lit(0xffe6ae))
}

function lobby(m:Model){
  firstStep(m)
  const f=m.at(axis,0,8.365)
  // Два прохода по сторонам от средней опоры портика.
  for(const s of [-1,1]){
    curtain(f.at(s*21.59,0,0),31.95,.96,3.54,20)
    f.box(5.62*s,.83,.4,.32,3.77,.8,wall)
    entrance(f.at(s*3.1,0,0))
  }
  f.box(0,.85,.39,1.48,3.54,.79,beige)
  f.box(0,4.38,1.5,11.74,.22,3.34,zinc,shade)
  // Тёмные цокольные тумбы и рамки афиш рядом с проходной.
  for(const s of [-1,1]){
    f.box(s*7.24,-.31,.23,1.98,4.88,.47,beige)
    f.box(s*7.24,1.75,.53,1.54,1.97,.16,iron)
    for(let i=-1;i<=1;i++)f.panel(s*7.24+i*.445,1.99,.64,.405,1.39,
      i===0?0xc1aa80:0xe5dfcf)
    f.panel(s*7.24,3.11,.66,1.29,.125,blue)
  }
  curtain(f,75.2,4.99,2.17,48)
  f.box(0,4.54,.11,75.32,.42,.49,wall)
  f.box(0,7.17,.145,75.45,1.54,.46,wall)
  f.box(0,8.71,.26,75.57,.085,.56,zinc)
}

function terraceStairs(m:Model){
  const a=m.at(-37.92,.41,9.37)
  // Встречные марши на открытую террасу, разворот на средней галерее.
  for(let k=0;k<2;k++){
    const start=k?8.12:0,end=8.12-start,h=4.33,y=k*h,z=k*1.56
    const dx=(end-start)/25
    for(let i=0;i<25;i++){
      const x=start+(i+.5)*dx,t=y+h*(i+1)/25
      a.box(x,t-.118,z,.334,.118,1.48,wall,shade)
    }
    for(const s of [-1,1]){
      a.beam([start,y-.15,z+s*.59],[end,y+h-.15,z+s*.59],.21,shade)
      for(const r of [.46,.99])a.beam([start,y+r,z+s*.71],[end,y+h+r,z+s*.71],.067,iron)
      for(let i=0;i<=5;i++)a.box(start+5*dx*i,y+h*i/5-.06,z+s*.71,.057,1.08,.057,iron)
    }
  }
  a.box(8.97,4.08,.78,1.83,.25,3.08,wall,shade)
  a.box(.01,-1.7,.65,1.83,1.7,2.17,shade,wall)
  for(const z of [-.69,2.25])a.box(9.78,4.33,z,.065,1,.065,iron)
  a.box(9.78,5.29,.78,.068,.066,3.01,iron)
}

function portico(m:Model){
  // Опоры отступают к стеклу у земли. Спереди их объединяет узкий
  // пояс, выше которого остаётся открытой галерея под навесом.
  const a=m.at(axis,0,0)
  a.box(0,4.43,12.31,75.62,.55,.69,lime)
  // Проём над верхним маршем оставлен в перекрытии.
  a.box(0,8.74,6.37,75.6,.33,7.31,wall,roofing)
  a.box(0,8.74,12.58,75.6,.33,1.25,wall,roofing)
  a.box(-37.24,8.74,10.99,1.12,.33,1.93,wall,roofing)
  a.box(3.12,8.74,10.99,69.36,.33,1.93,wall,roofing)
  a.box(0,9.05,12.92,75.68,2.73,.63,wall)
  a.box(0,11.78,8,75.77,.21,10.63,lime,roofing)
  a.box(0,11.99,8,75.84,.075,10.72,zinc)
  for(let i=-6;i<=6;i++){
    const x=i*span
    // У колонн утолщена верхняя часть. Четыре боковых грани вместо
    // вертикальных коробок сохраняют изменяющуюся глубину опор.
    const byStairs=i<=-5,foot=byStairs?10.74:9.91,tip=byStairs?12.68:12.19
    const ring=(y:number,z:number,w:number,d:number):[number,number,number][]=>
      [[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],[x-w,y,z-d]]
    a.join(ring(-.68,foot,.21,.52),ring(8.85,tip,.31,byStairs ? .52 : 1.01),lime)
    a.box(x,8.58,7.94,.39,.2,10.38,wall)
    a.box(x,9,3.25,.25,2.91,.25,concrete)
    if(i===6)continue
    const u=x+span/2
    a.panel(u,11.11,13.269,span-.42,.39,0x5e6363)
    a.box(u,11.49,13.314,span-.4,.075,.29,lime)
    if(i> -6)a.box(u,8.69,10.73,1.64,.072,.16,lit(0xece1c3))
    a.box(u,9.04,12.06,.093,.94,.13,iron)
  }
  for(const s of [-1,1]){
    a.box(s*37.65,11.46,7.98,.32,.39,10.18,wall)
    a.box(s*37.58,8.79,7.98,.42,.34,10.18,wall)
    a.box(s*37.62,4.47,10.33,.42,.41,4.41,wall)
  }
  for(const y of [9.47,9.95])a.box(0,y,12.06,74.55,.069,.073,iron)
  terraceStairs(m)
}

function services(m:Model){
  // Высокий глухой торец зала с подъёмом покрытия к северу.
  // По задней стене идут четыре складки с узкими окнами.
  const r=m.at(19.89,0,-29.86)
  const slope=(z:number)=>5.47-z*.167
  for(const [z0,z1,lo,hi] of [[0,-25.53,-7.16,7.07],[-25.53,-39.38,-7.16,9.22]]){
    const a=slope(z0),b=slope(z1)
    r.face(roofing,[lo,a,z0],[hi,a,z0],[hi,b,z1],[lo,b,z1])
    r.face(wall,[hi,-3.6,z0],[hi,-3.6,z1],[hi,b,z1],[hi,a,z0])
    r.face(concrete,[lo,-3.6,z1],[lo,-3.6,z0],[lo,a,z0],[lo,b,z1])
    for(const x of [lo,hi])r.beam([x,a,z0],[x,b,z1],.18,zinc)
  }
  r.panel(8.13,-3.6,-25.53,2.18,slope(-25.53)+3.6,wall)
  r.panel(-.045,-3.6,0,14.23,9.07,wall)
  const rear=r.at(1.03,0,-39.38,Math.PI)
  rear.panel(0,-3.6,0,16.38,15.65,beige)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*4.09
    rear.panel(x,4.12,.06,3.97,3.23,glazed(0x4b514c))
    rear.panel(x,5.69,.105,3.97,.12,frame)
    const fin=rear.at(x,0,.4,.2)
    fin.box(0,-3.6,0,3.69,15.72,.23,wall)
    fin.panel(0,-3.6,.14,3.69,6.28,beige)
    fin.box(0,12.12,0,3.8,.12,.33,zinc)
  }
  const e=r.at(7.07,0,-13,Math.PI/2)
  for(let i=0;i<4;i++){
    e.panel(i*5-7.5,1.92,.034,.84,.88,shade)
    e.panel(i*5-7.5,2.01,.069,.66,.68,smoke)
  }
  // Средний хозяйственный объём и его пониженная пристройка.
  const h=m.at(.26,0,-60.16,.019)
  h.box(0,-3.5,0,25.09,7.83,17.55,beige)
  h.taper(0,4.33,0,25.48,1.98,17.86,25.48,0,zinc,roofing,concrete)
  for(const s of [-1,1]){
    const f=h.at(0,0,s*8.775,s<0?Math.PI:0)
    for(let i=0;i<7;i++){
      f.panel(i*2.39-9.17,1.42,.043,1.65,.71,shade)
      f.panel(i*2.39-9.17,1.52,.083,1.5,.51,smoke)
    }
    f.box(9.33,-2,.087,3.72,4.75,.18,zinc)
    f.box(9.33,2.74,.61,4.33,.14,1.64,roofing)
    f.box(9.33,-1,.21,.078,3.74,.066,frame)
    for(const x of [-11,5])f.cyl(x,-2,.19,.09,6.49,zinc,6)
  }
  const wing={p:[[-25.96,-39.43],[-21.94,-38.83],[-19.92,-51.92],
    [-12.03,-51.15],[-12.28,-65.82],[-20.84,-65.75]]}
  perimeter(m,wing,(f,w,_,i)=>{
    f.panel(0,-3.4,0,w,6.86,beige)
    belt(f,w,3.35,.17,.16,zinc)
    if(i===1||i===0){
      f.box(0,-2,.06,3.34,4.51,.13,0x627171)
      f.box(0,2.57,.6,3.89,.14,1.32,zinc)
      f.panel(0,-1,.17,.091,3.5,iron)
    }
  })
  roof(m,wing,3.46,roofing)
}

export function commonHall(m:Model){
  perimeter(m,hall,(f,w,_,i)=>{
    f.panel(0,-3.6,0,w,12.3,wall)
    f.panel(0,-3.6,.018,w,4.42,shade)
    if(i===2||i===0||i===5||i===8)return
    belt(f,w,8.61,.21,.16,zinc)
    if(w<5)return
    const n=Math.max(2,Math.round(w/1.94))
    curtain(f,w-.68,4.51,2.83,n)
    curtain(f,w-.92,.97,2.34,n)
    if(i===4||i===6||i===12){
      f.box(0,-1,.23,3.4,4.3,.51,iron)
      for(const s of [-1,1])f.panel(s*.79,.58,.54,1.47,2.62,glazed(smoke))
      f.box(0,3.38,1.11,4.62,.24,2.43,zinc)
    }
    if(i===10){
      const bay=f.at(6.9,0,0)
      bay.box(0,-1.62,.32,5.08,5.57,.67,shade)
      bay.panel(0,-1.46,.69,4.53,4.59,0x596c6a)
      for(let j=0;j<9;j++)bay.panel(0,j*.41-.35,.72,4.51,.049,frame)
      bay.box(0,-.8,.74,.089,3.88,.084,zinc)
      bay.box(0,3.64,1.76,6.35,.17,3.61,zinc)
      for(const s of [-1,1])bay.beam([s*2.38,2.37,.6],[s*2.38,3.61,3.03],.115,frame)
      bay.box(0,3.5,2.82,1.24,.12,.19,lit(0xece1c3))
    }
  })
  roof(m,hall,8.7,roofing)
  for(let i=0;i<5;i++){
    const h=m.at(-24.4+i*7.66,8.7,-14)
    h.box(0,0,0,4.98,.42,13.18,concrete)
    h.taper(0,.42,0,4.86,.88,13.08,0,13.08,glazed(0x52686f),zinc,zinc)
    for(const s of [-1,1])h.beam([s*2.44,.42,0],[0,1.32,0],.086,zinc,13.1)
    h.box(0,1.3,0,.14,.12,13.22,zinc)
  }
  lobby(m)
  portico(m)
  services(m)
}
