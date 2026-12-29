import {Model,glazed} from './geometry.ts'

// Узкие штрихи на плоскости. Внешний угол соседних отрезков перекрыт
// на половину толщины, поэтому на дальнем плане нет дыр в цифрах.
export function stroke(m:Model,x:number,y:number,z:number,u:number,v:number,d:number,c:number){
  const scale=d*.5/Math.hypot(u-x,v-y),a=(u-x)*scale,b=(v-y)*scale
  m.face(c,[x-a+b,y-a-b,z],[u+a+b,v-a+b,z],[u+a-b,v+a+b,z],[x-a-b,y+a-b,z])
}

const digits=['103041453616050110','042620 1030','0416364543030040',
  '06163645433313 3342413000','3630 360242','460603334241301001',
  '4516050110304142331302','064610','103041423313020110 3344453616050413','0110304145361605041343']

export function numberLine(m:Model,x:number,y:number,z:number,label:string,h:number,c:number){
  const r=h/6
  for(let i=0;i<label.length;i++){
    const ox=x+(i-(label.length-1)/2)*r*6-2*r
    for(const run of digits[+label[i]].split(' ')){
      for(let j=2;j<run.length;j+=2){
        stroke(m,ox+r*+run[j-2],y+r*+run[j-1],z,ox+r*+run[j],y+r*+run[j+1],r*.72,c)
      }
    }
  }
}

export const chalk=0xf5ebd6,frame=0xe6d9c0,shade=0x8e8070,
  glass=0x3f515e,iron=0x323535,zinc=0x71797a

// Наличник, тёмный откос, переплёт и подоконник в одной локальной раме.
export function windowPane(m:Model,x:number,y:number,w:number,h:number,n=2,trim=frame,tint=glass){
  const d=Math.min(.09,w*.064)
  m.panel(x,y-.11,.048,w+.28,h+.24,trim)
  m.panel(x,y-.03,.073,w+.12,h+.12,shade)
  m.panel(x,y,.104,w,h,glazed(tint))
  for(let i=1;i<n;i++)m.panel(x+w*(i/n-.5),y,.134,d,h,trim)
  m.panel(x,y+.73*h,.142,w,d,trim)
  m.panel(x,y-.14,.177,w+.37,.117,chalk)
  m.face(chalk,[x-w/2-.185,y-.023,.177],[x+w/2+.185,y-.023,.177],
    [x+w/2+.185,y-.023,0],[x-w/2-.185,y-.023,0])
}
