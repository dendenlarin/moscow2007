import {Model,TAU,glazed,lit} from './geometry.ts'
import {belt,perimeter,roof} from './courts.ts'
import plans from './station-plans.json'

export type Station=keyof typeof plans
export const stone=0xe6d6c1,light=0xfcf1dc,smoke=0x938980,granite=0x8b7368,
  ink=0x343338,glass=0x385366,sky=0x6e8c99,steel=0x46525b,iron=0x283336,
  copper=0x567f7b,gold=0xf0bb4b,wood=0x58372a

// Отсчёт в метрах от измерительных осей вокзалов. Вокруг здания берём
// ту же ломаную, которая в итоге доступна карте и проверкам столкновений.
export const sites:Record<Station,[number,number,number]>={
  pavelRail:[1216.29,2258.68,-3.0097],savelRail:[-2000,-4944,.0716],
  rigaRail:[792.87,-4776.03,1.63429],kurskRail:[2568.44,-827.86,-1.3089],
  kazanRail:[2270,-2729,-2.814],leningradRail:[2222,-2897,.355],
  yaroslavRail:[2378,-2937,.2722],komMetro:[2266,-2948,.3565],
  kievRail:[-3385,775,-2.6977],belRail:[-2427,-2952,1.112]
}

export function shell(m:Model,id:Station,h:number,color:number,top:number,rows:number,
    simple?:(x:number,z:number,turn:number)=>boolean){
  const [x,z,r]=sites[id],c=Math.cos(r),s=Math.sin(r)
  const plan={p:plans[id].p.map(([u,v])=>[(u-x)*c-(v-z)*s,(v-z)*c+(u-x)*s])}
  perimeter(m,plan,(f,w,_,i)=>{
    f.panel(0,-8,0,w,h+8,color)
    if(w<.21)return
    f.panel(0,-8,.026,w,9.24,granite)
    if(w<1.6)return
    const a=plan.p[i],b=plan.p[(i+plan.p.length-1)%plan.p.length]
    if(simple?.((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],a[0]-b[0])))return
    belt(f,w,h-.71,.24,.64,light,top)
    if(w<3.27)return
    const n=Math.floor(w/3.6),floor=(h-2.45)/rows
    for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
      const x=w*((i+.5)/n-.5),y=1.86+floor*j
      f.panel(x,y-.15,.063,1.99,floor*.73+.2,stone)
      f.panel(x,y,.098,1.65,floor*.68,(i+j*3)%4?glazed(glass):0x5b6b72)
      f.panel(x,y+.17,.115,.098,floor*.68-.15,smoke)
    }
  })
  roof(m,plan,h,top)
}

/** Обрамление по периметру и импосты. Окно с нулевой аркой прямоугольное. */
export function sash(m:Model,x:number,y:number,w:number,h:number,arched=true,
    panes=2,c=light,depth=.03,tint=glass){
  const a=m.at(x,y,depth)
  const r=arched?w*.5:0,l=h-r,trim=Math.min(.31,w*.115)
  a.panel(0,-trim,0,w+trim*2,l+trim+(arched?0:trim),c)
  a.panel(0,0,.03,w,l,glazed(tint))
  if(arched){
    a.arc(0,l,.01,r+trim,0,c,10)
    a.arc(0,l,.04,r,0,glazed(sky),10)
    for(let i=1;i<panes;i++){
      const t=Math.PI*i/panes
      a.beam([0,l,.07],[r*Math.cos(t),l+r*Math.sin(t),.07],.082,steel,.033)
    }
  }
  for(let i=1;i<panes;i++)a.panel(w*(i/panes-.5),0,.085,trim*.58,l,0x897a64)
  a.panel(0,arched?l-.06:l*.68,.096,w,trim*.76,steel)
  if(h>4.5)a.panel(0,Math.min(l*.64,3.8),.1,w,.14,steel)
}

export function clock(m:Model,r:number,base=light,marks=ink,trim=gold){
  m.arc(0,0,0,r,0,trim,32,0,TAU)
  m.arc(0,0,.018,r*.925,0,lit(base),32,0,TAU)
  for(let i=0;i<12;i++){
    const c=Math.cos(TAU*i/12),s=Math.sin(TAU*i/12)
    m.beam([c*r*.738,s*r*.738,.036],[c*r*.872,s*r*.872,.036],r*(i%3?.046:.074),marks,.027)
  }
  m.beam([0,0,.078],[-.47*r,.246*r,.078],r*.072,marks,.06)
  m.beam([0,0,.092],[.47*r,.528*r,.092],r*.047,marks,.06)
  m.arc(0,0,.138,r*.09,0,trim,8,0,TAU)
}

export function pillar(m:Model,x:number,z:number,y:number,h:number,r:number,c=light){
  m.lathe(x,z,[[y,r*1.49],[y+h*.043,r*1.49],[y+h*.062,r],[y+h*.884,r*.86],
    [y+h*.898,r*1.06],[y+h*.917,r*.88],[y+h*.971,r*1.45]],8,c,Math.PI/8)
  m.box(x,y+h*.97,z,r*3.1,h*.033,r*3.1,c)
}

// Простые контурные буквы на металлической раме. У координат общая
// сетка шириной в четыре деления и высотой в шесть делений.
const letters:Record<string,string>={
  А:'002640 1434',Б:'460600404303',В:'00063645443303 3342413000',Г:'000646',
  Д:'011636413101 0100 4140',Е:'46060040 0333',Ё:'46060040 0333 1718 3738',Ж:'062300 2620 462340',З:'063645433332413000 1333',
  И:'06004640',Й:'06004640 172637',К:'0006 460340',Л:'00163640',М:'0006234640',
  Н:'0006 0343 4046',О:'103041453616050110',П:'00064640',Р:'00063645443303',
  С:'4536160501103041',Т:'0646 2620',У:'0623 461000',Ц:'06014146 4140',Ы:'06003342413303 4640',
  Ь:'06003041423303',Я:'40461605041343 2300'
}

export function legend(m:Model,label:string,width:number,height:number,color:number){
  const dx=width/label.length,unit=Math.min(dx/5.5,height*.15)
  const d=unit*.86
  m.box(0,-.076,-.155,width,.108,.13,steel)
  for(let k=0;k<label.length;k++){
    const path=letters[label[k]]
    if(!path)continue
    const x=(k+.5)*dx-width/2-unit*2
    if(k%2===0)m.box(x+2*unit,-.58,-.16,.061,height+.54,.062,steel)
    for(const run of path.split(' '))for(let i=2;i<run.length;i+=2){
      const x1=x+Number(run[i-2])*unit,y1=Number(run[i-1])*height/6
      const x2=x+Number(run[i])*unit,y2=Number(run[i+1])*height/6
      const len=Math.hypot(x2-x1,y2-y1)
      if(!len)continue
      const u=(x2-x1)/len*d*.5,v=(y2-y1)/len*d*.5
      m.face(lit(color),[x1-u+v,y1-v-u,0],[x2+u+v,y2+v-u,0],[x2+u-v,y2+v+u,0],[x1-u-v,y1-v+u,0])
    }
  }
}
