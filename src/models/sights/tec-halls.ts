import {Model, glazed, lit} from './geometry.ts'
import {belt, perimeter, roof} from './courts.ts'

const wall=0xd6cfc0, ivory=0xeee7d6, grey=0xaaa99e, base=0x847e73, zinc=0x929996
const steel=0x49545a, tar=0x555958, glass=0x47616d, dark=0x293d45, doors=0x526862
const brick=0xb17b65, amber=lit(0xffdb96)

type Side=(m:Model,w:number,i:number)=>void

function shell(m:Model,p:number[][],h:number,paint:number,side:Side){
  perimeter(m,{p},(a,w,_,i)=>{
    a.panel(0,-6,0,w,h+6,paint)
    a.panel(0,-6,.036,w,8.36,base)
    belt(a,w,h-.39,.33,.41,zinc,steel)
    side(a,w,i)
  })
  roof(m,{p},h,tar)
}

// Промышленное остекление с несущими переплётами. Тёплыми оставлены
// только отдельные пролёты, в торцах видны тёмные неосвещённые стёкла.
function panes(m:Model,x:number,y:number,w:number,h:number,on:boolean){
  m.panel(x,y,.115,w,h,on?glazed(glass):dark)
  const count=Math.ceil(w/2.1)
  for(let k=1;k<count;k++)m.panel(x+w*(k/count-.5),y,.19,.12,h,zinc)
  for(let k=1;k<h/1.94;k++)m.panel(x,y+k*1.94,.205,w,.12,steel)
  m.panel(x,y-.22,.218,w+.28,.23,grey)
}

function portal(m:Model,x:number){
  m.panel(x,-.35,.105,5.86,6.83,steel)
  for(const s of [-1,1]){
    m.panel(x+s*1.38,-.3,.16,2.65,6.56,doors)
    m.panel(x+s*1.38,3.8,.22,2.26,1.14,glazed(glass))
    m.panel(x+s*1.38,3.78,.26,.1,1.18,grey)
    m.box(x+s*2.99,-1,.3,.38,7.88,.65,grey)
  }
  m.box(x,6.63,1.06,6.88,.27,2.4,steel,zinc)
  m.box(x,6.48,1.75,1.67,.16,.29,amber)
}

// Ряд верхних вытяжных фонарей с тёмными жалюзи и двускатными колпаками.
function vents(m:Model,x:number,y:number,z:number,length:number,n:number){
  const dx=length/n
  for(let k=0;k<n;k++){
    const v=m.at(x+(k+.5)*dx,y-.04,z)
    v.box(0,0,0,dx-1.6,1.8,5.48,steel)
    v.taper(0,1.72,0,dx-.65,.87,6.7,dx-.65,0,zinc,zinc,grey)
    for(const s of [0,Math.PI]){
      const a=v.at(0,0,0,s)
      for(const h of [.46,1.1])a.panel(0,h,2.8,dx-1.6,.18,0x899190)
    }
  }
}

function boilerFace(a:Model,w:number){
  // Крупные блочные окна котельного отделения с более узкими крайними осями.
  const step=w/9
  for(let i=0;i<9;i++){
    const x=(i-4)*step,b=i===0||i===8?step*.36:step*.61
    for(let k=0;k<4;k++)panes(a,x,14.4+k*7.32,b,5.57,(i*7+k)%5<2)
    a.box(x-step*.46,1,.24,.68,44,.53,grey)
    if(i===2||i===5||i===7)portal(a,x)
    else panes(a,x,5.6,b,4.35,i%3===0)
  }
  for(let k=0;k<14;k++)a.panel(0,3.9+k*3.06,.08,w,.086,grey)
  belt(a,w,11.86,.47,.42,grey)
  belt(a,w,43.72,.47,.47,ivory)
  // Открытая этажерка на стороне газоходов.
  for(const y of [6.9,11.94]){
    a.box(0,y,2.73,w-.78,.35,5.52,steel,zinc)
    a.box(0,y+1.33,5.41,w-.8,.112,.14,0x986346)
  }
  for(let k=0;k<=24;k++){
    const x=(k-12)*(w-2)/24
    a.box(x,-4,5.14,.28,17.35,.33,steel)
    if(k%2===0&&k<24)a.beam([x,7.25,5.14],[x+w/24,11.97,5.14],.21,steel)
  }
  for(const u of [3.84,4.69])a.sweep([[-w/2,8.17,u,.32],[w/2,8.17,u,.32]],0xadb5b1,7)
}

export function halls(){
  // Поворот минимального прямоугольника OSM направлен на северо-запад.
  // Для нумерации пролётов от первой очереди здесь разворачиваем ось.
  const root=new Model(),m=root.at(0,0,0,Math.PI)
  // Непрерывный машинный зал вдоль западной стены с коротким уступом у торца.
  shell(m,[[-201.5,6],[201.55,6],[201.55,8.65],[195.95,9],[196.2,50.7],
    [-201.6,51.25]],25.7,wall,(a,w,i)=>{
    if(i===1||w<8)return
    if(i===0||i===4){
      for(const x of [-12.7,-5.7,7.4,14.4])panes(a,x,6.9,4.65,14.6,true)
      portal(a,0)
      return
    }
    const pitch=w/32
    for(let k=0;k<32;k++){
      const x=(k-15.5)*pitch
      a.box(x-pitch*.47,-1,.21,.76,26.35,.57,grey)
      panes(a,x,9.3,pitch*.68,12.85,k%4!==2)
      if(k%8===1)portal(a,x)
      else panes(a,x,3.68,pitch*.56,3.37,k%4===0)
      if(k%4===0)a.box(x+pitch*.45,1.25,.84,.27,24,.35,zinc)
    }
    for(const h of [8.14,22.64])belt(a,w,h,.47,.43,ivory)
  })
  vents(m,-198,25.7,30,390,13)
  // Старый котельный зал. Невысокая полоса пристроек выходит к трубам №1 и №2.
  shell(m,[[-201.3,-26.4],[-76.45,-26.4],[-76.9,6.1],[-201.5,6.1]],
    39.9,wall,(a,w,i)=>{
      if(i===0){
        for(let j=0;j<5;j++)for(let k=0;k<2;k++)
          panes(a,-11.1+j*4.86,26.4+k*5.91,2.67,4.55,j%2===0)
        for(const x of [-11.1,-3,5.2,12.5])panes(a,x,5.4,3.68,15.93,true)
        belt(a,w,23.5,.51,.47,ivory)
      }else if(i===2){
        for(const x of [-10,-4,4,10])panes(a,x,25.4,3.76,10.43,false)
      }else for(let j=0;j<11;j++){
        const x=(j-5)*w/11
        a.box(x-w/23,25.6,.2,.77,14.22,.55,grey)
        panes(a,x,27,5.36,9.38,j%3===0)
      }
    })
  vents(m,-198,39.9,-9.6,118,5)
  shell(m,[[-201.3,-51.35],[-76.2,-51.35],[-76.45,-26.4],[-201.3,-26.4]],
    22.87,0xbbb8a9,(a,w,i)=>{
      if(i===3)return
      const n=i===1?10:2
      for(let j=0;j<n;j++){
        const x=((j+.5)/n-.5)*w
        panes(a,x,8,5.17,11.5,j%3===0)
        if(j%4===1)portal(a,x)
      }
    })
  // В глубине разрыва между котельными стоит более низкий поперечный корпус.
  shell(m,[[-68.7,-21.6],[-2.9,-20.9],[-2.7,6.05],[-69,6.05]],24.6,grey,(a,w,i)=>{
    if(i===3)return
    const n=i===1?7:3
    for(let j=0;j<n;j++)panes(a,((j+.5)/n-.5)*w,9,4.9,11.8,j%2===1)
  })
  vents(m,-68,24.6,-7.2,64,3)
  // Южная очередь. Сохраняем небольшой скос восточной стены и торцевой вынос.
  shell(m,[[8.8,-40.9],[200.4,-43.9],[201.55,6.03],[9.1,6.03]],45.4,0xd1cdc0,(a,w,i)=>{
    if(i===1){boilerFace(a,w);return}
    if(i===3){
      for(let j=-8;j<=8;j++)panes(a,j*w/17,28.6,5.63,12.86,j%3!==1)
      belt(a,w,42.37,.68,.59,ivory)
      return
    }
    for(let j=-2;j<=2;j++){
      const x=j*w/5
      for(let k=0;k<4;k++)panes(a,x,13.43+7.61*k,5.71,5.65,(j+k)%2===0)
      if(j===0)portal(a,x)
    }
  })
  vents(m,12,45.4,-25,184,10)
  for(let j=0;j<10;j++){
    const x=18+18.55*j
    m.box(x,45.33,-7,7.3,1.33,6.4,grey,zinc)
    for(const s of [-1,1])m.lathe(x+s*1.97,-7,[[46.55,1.22],[47.51,1.22],
      [47.85,1.57],[48.08,1.57],[48.23,.59]],8,(i,k)=>k===1?steel:zinc)
  }
  return root.finish('ТЭЦ-20 · главный корпус')
}

// Строение 58, Г-образная пристройка со стороны открытого распредустройства.
export function workshop(){
  const m=new Model()
  shell(m,[[-45.9,-13.21],[-28,-13.21],[-28,-3.17],[45.87,-3.17],
    [45.87,13.21],[-45.9,13.21]],9.68,brick,(a,w,i)=>{
    const n=Math.floor(w/6.9)
    for(let j=0;j<n;j++){
      const x=((j+.5)/n-.5)*w
      if(i===5&&(j===2||j===9))portal(a,x)
      else for(const y of [1.73,5.6])panes(a,x,y,4.77,2.56,(i+j)%3===1)
      a.box(x-w/n*.46,0,.24,.44,9.3,.57,wall)
    }
    belt(a,w,4.86,.34,.21,wall)
  })
  vents(m,-22.3,9.68,5.12,66,4)
  return m.finish('ТЭЦ-20 · мастерские')
}

// Контур 45743177 совпадает с декабрём 2009-го. На северной площадке
// оставляем старый склад с продольной галереей, без современного блока.
export function warehouse(){
  const m=new Model()
  shell(m,[[-81.7,-12.5],[-65.5,-12.5],[-65.5,-25.8],[65.4,-25.7],
    [65.4,-11.7],[81.7,-11.7],[81.7,25.8],[-81.7,25.8]],15.6,0xa39280,(a,w,i)=>{
    const n=Math.max(1,Math.round(w/8.15))
    for(let k=0;k<n;k++){
      const x=w*((k+.5)/n-.5)
      a.box(x-w/n*.46,-5,.24,.63,20.49,.62,grey)
      panes(a,x,11.02,w/n*.72,2.77,(k+i)%8===0)
      if((i===0||i===6)&&k%2===1)portal(a,x)
      if((i===3||i===7)&&k%6===2)portal(a,x)
    }
    belt(a,w,9.96,.29,.43,grey)
  })
  m.taper(0,15.48,6.83,164.5,6.84,38.67,164.5,6.84,0x69716c,zinc,0xa99e8d)
  m.taper(0,15.5,-18.68,131.8,4.35,15.03,131.8,2.24,0x7d817c,zinc,grey)
  m.box(0,22.26,6.83,157,2.92,5.75,grey,steel)
  for(let i=0;i<2;i++){
    const a=m.at(0,22.47,6.83,i*Math.PI)
    for(let k=-9;k<=9;k++)a.panel(k*8.15,.42,2.92,7.13,1.77,dark)
    for(let k=-10;k<=10;k++)a.beam([k*8.15,-.11,3.44],[k*8.15,-6.85,19.37],.14,zinc)
  }
  m.box(0,25.09,6.83,158,.43,6.54,steel,zinc)
  return m.finish('ТЭЦ-20 · старый склад')
}

function plate(a:Model){
  a.box(0,0,0,8.74,1.79,.16,0x20485a)
  const letters=['0646 2620','0516364541301001 1343','06014146 415150',
    '1333','0516364544010040','103041453616050110']
  // Координаты буквы в сетке 4 × 6, ноль внизу слева.
  for(const [i,paths] of letters.entries()){
    const x=(i-2.5)*1.34-.42
    for(const run of paths.split(' '))for(let j=2;j<run.length;j+=2){
      a.beam([x+Number(run[j-2])*.21,.26+Number(run[j-1])*.21,.135],
        [x+Number(run[j])*.21,.26+Number(run[j+1])*.21,.135],.132,lit(0xfdeac6),.07)
    }
  }
}

// Вход обращён к Вавилова (локальная –Z). За линией двух павильонов
// остаётся глубокий карман с закрытыми воротами.
export function lodge(){
  const m=new Model()
  shell(m,[[-24.12,-6.47],[-4.79,-6.47],[-4.74,2.92],[7.57,2.96],
    [7.56,-5.62],[24.13,-5.62],[24.13,6.48],[-24.12,6.48]],8.54,0xc0ad8e,
  (a,w,i)=>{
    if(i===3){
      a.box(0,0,.24,w-.26,4.33,.33,steel)
      for(let j=0;j<20;j++){
        const x=(j-9.5)*(w-.51)/20
        a.panel(x,.31,.44,.55,2.95,doors)
        a.panel(x,3.31,.45,.51,.74,dark)
        a.panel(x,3.31,.48,.074,.74,zinc)
      }
      a.box(0,4.25,.84,w,.37,2.03,steel,zinc)
      plate(a.at(0,5.07,.26))
      for(const x of [-4.25,4.25])a.box(x,4.04,1.25,1.18,.16,.28,amber)
      return
    }
    const n=Math.max(2,Math.round(w/3.37))
    for(let j=0;j<n;j++){
      const x=((j+.5)/n-.5)*w
      a.box(x-w*.47/n,-.5,.15,.29,8.78,.41,wall)
      for(const y of [1.29,4.93]){
        if(y<2&&(i===1||i===5)&&j===Math.floor(n/2)){
          a.box(x,-.3,.24,2.49,3.88,.42,ivory)
          a.panel(x,.22,.49,2.11,3.09,doors)
          for(const s of [-1,1]){
            a.panel(x+s*.53,1.28,.53,.87,1.8,glazed(glass))
            a.box(x+s*.17,1.09,.57,.07,.58,.082,0xc7ab75)
          }
          a.box(x,3.62,.92,3.19,.25,2.16,steel,zinc)
          a.box(x,3.41,1.46,1.18,.17,.22,amber)
          for(let k=0;k<3;k++)a.box(x,-1,.59+k*.35,2.85,1.33-k*.16,.42,base,grey)
          continue
        }
        a.panel(x,y-.15,.098,2.13,2.57,ivory)
        a.panel(x,y,.155,1.84,2.27,(i+j)%3!==1?glazed(glass):dark)
        for(const dx of [-.35,.35])a.panel(x+dx,y,.199,.08,2.27,wall)
        a.panel(x,y+1.53,.219,1.84,.12,wall)
        a.box(x,y-.16,.25,2.23,.16,.55,ivory)
      }
    }
    belt(a,w,4.15,.32,.22,ivory)
    belt(a,w,7.77,.41,.37,wall)
  })
  for(const [x,z,w,d] of [[-14.43,0,19.36,13],[15.85,.43,16.58,12.12]])
    m.taper(x,8.49,z,w+.51,1.57,d+.55,w-6,.33,0x63736c,steel)
  return m.finish('ТЭЦ-20 · проходная')
}
