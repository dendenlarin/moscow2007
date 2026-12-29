import {Model,TAU} from './geometry.ts'
import {belt,bronze,earth,flag,glass,gilt,ivory,lead,light,ochre,perimeter,pine,roof,sand,shade,stone,type CoreId} from './courts.ts'
import {tent} from './bastions.ts'
import {head,cross} from './courts.ts'

const copper=0x508273,flax=0xf2d9a8,shadow=0x897458
function pane(f:Model,x:number,y:number,w:number,h:number,arch=false,ribs=true){
  if(arch){
    f.archPanel(x,y,.012,w+.39,h+.29,light)
    f.archPanel(x,y+.13,.036,w,h,shade)
    f.archPanel(x,y+.22,.058,w-.23,h-.21,glass,5)
  }else{
    f.panel(x,y,.016,w+.31,h+.26,ivory)
    f.panel(x,y+.14,.023,w,h,shade)
    f.panel(x,y+.23,.031,w-.22,h-.21,glass)
  }
  if(ribs){
    f.panel(x,y+.14,.078,.115,h,flax)
    f.panel(x,y+h*.68,.079,w,.15,flax)
    f.box(x,y-.07,.095,w+.59,.19,.3,stone)
  }
}

function turret(m:Model){
  m.box(0,29,0,26.86,6.45,22.69,ivory)
  m.box(0,34.41,0,27.56,.86,23.33,stone)
  m.taper(0,35.27,0,28.22,5.67,24.78,19.1,16.62,pine)
  m.walls(26.89,22.72,(f,w)=>{
    for(let i=-4;i<=4;i++)pane(f,i*w/10,30.23,1.37,3.83,true,false)
    f.face(ochre,[-7.18,34.41,.2],[7.18,34.41,.2],[0,38.94,.2])
    for(const s of [-1,1])f.beam([s*7.58,34.28,.31],[0,39.16,.31],.54,light)
    f.arc(0,36.05,.26,1.21,0,bronze,12,0,TAU)
    f.star(0,36.06,.29,.88,gilt)
  })
  for(let i=0;i<8;i++)m.box(0,40.86+.74*i,0,19.27-i*1.67,.75,16.73-i*1.51,i%2?pine:copper)
  m.lathe(0,0,[[46.68,3.76],[47.68,3.17],[48.46,2.13],[48.84,.85],[49,.19]],16,pine)
  flag(m.at(0,0,0,.33),48.94,15.46,6.96)
}

// Длинный южный фасад. Нижняя аркада, сдвоенные окна и центральный
// выступ с балконом вынесены за плоскость точно по грани корпуса.
function grandFront(f:Model,l:number){
  const n=25,step=l/n
  f.panel(0,-5,.08,l,32,flax)
  for(const [y,d,h,c] of [[-.35,.44,2.08,stone],[2,.45,.57,light],[9.78,.74,.85,stone],
    [10.63,.93,.52,light],[17.31,.53,.42,ivory],[23.74,.51,.68,stone],[25.14,.91,.61,light],[25.75,1.13,.37,bronze]]){
    belt(f,l,y,d,h,c)
  }
  for(let i=-12;i<=12;i++){
    const x=i*step
    const a=f.at(x,0,.16)
    a.archPanel(0,2.64,.01,4.14,6.89,light)
    a.archPanel(0,2.66,.08,3.47,6.43,shadow)
    pane(a.at(0,0,.11),0,3.13,2.01,5.47,true,true)
    for(const s of [-1,1]){
      const bay=a.at(s*1.14,0,.26)
      pane(bay,0,11.56,1.47,4.99,true,true)
      pane(bay,0,18.16,1.46,4.76,true,true)
      a.box(s*2.17,11.05,.13,.42,12.58,.44,light)
      a.box(s*2.17,22.89,.28,.8,.55,.72,stone)
      a.box(s*1.29,24.23,.25,.68,.94,.79,ivory)
    }
    a.beam([-1.9,17.42,.51],[0,18.38,.54],.27,ivory)
    a.beam([1.9,17.42,.51],[0,18.38,.54],.27,ivory)
    a.box(0,26.13,.36,2.82,.38,.43,ivory)
    a.box(step*.49,26.02,.16,.96,1.19,.95,ivory)
    for(const y of [11.03,18.05])a.box(0,y,.27,4.34,.24,.64,light)
  }
  for(const s of [-1,1])for(const x of [12.13,51.25]){
    f.box(s*x,2.4,.51,1.49,22.93,1.41,ivory)
    for(const y of [10.19,17.34,23.61])f.box(s*x,y,.79,1.76,.73,1.78,stone)
  }
  f.box(0,10.11,1.74,24.94,.86,3.71,stone)
  f.box(0,12.49,3.46,24.81,.22,.46,light)
  for(let i=-23;i<=23;i++)f.box(i*.52,10.97,3.46,.21,1.54,.34,ivory)
  f.box(0,23.75,.79,25.58,4.42,1.53,flax)
  for(let i=-4;i<=4;i++)f.arc(i*2.63,25.86,1.59,1.01,0,bronze,8,0,TAU)
  f.box(0,28.17,.73,26,.47,1.86,light)
  for(let i=0;i<19;i++)f.box(0,28.62+i*.115,1.24,26-1.19*i,.12,.64,ivory)
  f.taper(0,26,-9.6,l+.7,5.12,19.59,l-8.55,.14,pine)
  for(let j=-28;j<=28;j++){
    const x=j*2
    f.beam([x,26.08,.16],[x,31.12,-9.6],.081,copper)
  }
}

function tricolor(m:Model){
  const c=m.at(-51.8,0,-359.9,2.411)
  c.cyl(0,15,0,13.41,10,ochre,32)
  for(const y of [18.68,23.33,24.76])c.cyl(0,y,0,13.77,.5,ivory,32)
  c.around(16,13.43,f=>{
    pane(f,0,19.75,2.47,3.21,true,false)
    f.cyl(-2.51,18.9,-.03,.39,4.75,ivory,7)
  })
  c.lathe(0,0,[[25,13.11],[28.51,12.73],[31.86,11.33],[35.21,8.48],[37.25,5.05],[38.11,1.82]],32,pine)
  c.around(24,0,f=>{
    const v=[[25.05,13.14],[28.56,12.77],[31.91,11.36],[35.26,8.5],[37.3,5.08],[38.16,1.84]]
    for(let i=1;i<v.length;i++)f.beam([0,v[i-1][0],v[i-1][1]],[0,v[i][0],v[i][1]],.092,copper)
  })
  c.cyl(0,38.09,0,2.35,.61,bronze,24)
  c.cyl(0,38.68,0,1.44,.95,pine,24)
  flag(c.at(0,0,0,.05),39.63,9.3,4.87)
}

function conference(m:Model){
  const f=m.at(-281.8,0,-158.5,-1.795)
  f.box(0,23.04,0,108.31,4.22,61.73,stone,0xb1a89b)
  f.box(0,27.27,0,56.31,1.85,43.7,0xbcbab1,lead)
  const front=f.at(0,0,36.53)
  front.box(0,8.34,0,15.14,12.89,1.08,light)
  front.arc(0,15.03,.61,5.51,0,0xb99649,20,0,TAU)
  front.arc(0,15.03,.64,4.76,0,0x927535,20,0,TAU)
  for(const s of [-1,1])for(let i=0;i<5;i++){
    front.beam([0,13+i*.36,.86],[s*(3.74-i*.27),14.11+i*.84,.86],.67,gilt)
  }
  front.oval(0,14.73,.91,1.12,2.36,.41,gilt)
}

function soviet(f:Model,l:number,court:boolean){
  if(l<6)return
  const n=Math.max(2,Math.round(l/4.55)),w=l/n
  f.panel(0,3.87,.03,l,17.85,0x4e6c77)
  for(let i=0;i<n;i++){
    const x=w*(i+.5-n/2)
    for(const j of [-1,0,1]){
      f.panel(x+w*.292*j,4.13,.15,w*.27,17.04,(i+j)%3===1?0x587884:0x68828b)
      f.panel(x+w*.292*j,4.31,.18,.086,16.7,0xb4bbb6)
    }
    f.box(x-w*.5,3.84,.31,.59,18.6,1.11,ivory)
    if(!court)f.panel(x,-.21,.06,w*.93,3.89,glass)
  }
  for(const y of [5.43,9.44,13.46,17.51,21.67])belt(f,l,y,.17,.22,lead)
  belt(f,l,22.1,.94,1.79,light)
}

function levels(id:CoreId){
  switch(id){
    case 'arsenal':return [20.41,2,0xecc767,lead]
    case 'senate':return [18.7,3,ochre,0x497269]
    case 'fourteen':return [21.21,4,sand,lead]
    case 'congress':return [23.84,0,ivory,lead]
    case 'grand':return [26.11,3,flax,pine]
    case 'museum':return [23.87,2,flax,pine]
    case 'chambers':return [20.57,3,flax,pine]
    case 'amusement':return [18.87,3,0xdc8b66,pine]
    case 'gallery':return [13.15,2,ivory,lead]
    case 'patriarch':return [15.32,2,light,lead]
    default:return [18.52,3,sand,lead]
  }
}

function assembly(m:Model){
  // Одиннадцать глав Верхоспасского собора и дворцовых церквей.
  for(const [x,z,r] of [[-240,-74.8,1.2],[-237.4,-71.6,1.74],[-238.6,-78.4,1.73],
    [-239.8,-85.2,1.83],[-241.3,-81.6,1.14],[-235.9,-75.1,1.17],[-236.8,-82.5,1.15],
    [-238.1,-89,1.18],[-242.6,-88.1,1.19],[-234.6,-68.6,1.13],[-238.7,-67.9,1.18]]){
    const c=m.at(x,0,z)
    const top=30.56+(r-1)*3.76
    c.cyl(0,17,0,r*.94,top-17,ivory,10)
    c.cyl(0,top-1.1,0,r,.63,pine,10)
    head(c,top,r,r*1.84)
    cross(c,top+r*1.84,1.91)
  }
}

export function palace(m:Model,id:CoreId){
  const [h,n,wall,cap]=levels(id)
  const arsenal=id==='arsenal',grand=id==='grand',rich=grand||id==='senate'
  perimeter(m,id,(f,l,inside)=>{
    f.panel(0,-11,0,l,h+11,inside?0xcfb59b:wall)
    f.panel(0,-11,.009,l,12.41,earth)
    if(id==='congress')return soviet(f,l,inside)
    if(l<2.1)return
    if(grand&&l>119&&l<124&&!inside)return grandFront(f,l)
    const lo=2.16,unit=(h-lo-1.76)/n
    const count=Math.max(1,Math.round(l/(arsenal?7:inside?5:3.88))),gap=l/count
    const width=Math.min(2.24,gap*.52)
    for(let row=0;row<n;row++){
      const y=lo+unit*row
      if(!inside&&l>4)belt(f,l,y-.38,.27,.25,stone)
      for(let j=0;j<count;j++){
        const x=(j+.5-count/2)*gap
        if(inside)f.panel(x,y+.03,.045,width,unit*.68,glass)
        else if(arsenal){
          f.arc(x,y+3.68,.041,gap*.433,0,ivory,7)
          f.arc(x,y+3.68,.055,gap*.364,0,glass,7)
          for(const d of [-1,1])f.panel(x+d*gap*.167,y+.34,.06,gap*.285,3.51,shade)
          f.panel(x,y+3.63,.067,.25,gap*.378,ivory)
        }else pane(f,x,y,width,unit*.72,rich&&row===n-1||n===2,false)
      }
    }
    belt(f,l+.14,h-.91,.54,.64,ivory)
    belt(f,l+.19,h-.27,.66,.29,cap)
    if(!inside&&l>9){
      f.face(cap,[-l/2,h,.44],[l/2,h,.44],[l/2-2.33,h+3.72,-6.47],[-l/2+2.33,h+3.72,-6.47])
      if(l>23&&rich){
        for(let i=0;i<count;i++)f.box((i+.5-count/2)*gap,h-1.17,.14,.53,.79,.55,stone)
      }
    }
  })
  roof(m,id,h,cap)
  if(id==='grand'){
    turret(m.at(-266.1,0,19.7,.243))
    assembly(m)
  }else if(id==='senate')tricolor(m)
  else if(id==='congress')conference(m)
  else if(id==='amusement'){
    const f=m.at(-351,0,-138,1.27)
    f.box(0,18.51,0,8.5,4.73,9.42,ivory)
    tent(f,23.24,28.13,5.97,4)
  }
}
