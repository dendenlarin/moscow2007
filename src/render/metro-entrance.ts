import {ground} from '../world/relief.ts'
import type {Elevation} from './architecture.ts'
import {SLABS,tint,type P3} from './batch.ts'

const sides=[-1,1] as const

// Низ парапета повторяет склон улицы, потолок за ним горизонтален.
// Внутри толщины парапета продолжаем откос до отметки перекрытия.
export function stairLintel(a:Elevation,z:number,w:number,ceiling:number){
  const b=a.b,level=b.level
  const top=(x:number):P3=>{
    const [u,,v]=a.pt(x,0,z)
    return [u,Math.max(ceiling+.01,ground(u,v)-.3),v]
  }
  b.level=0
  b.quad(a.pt(-w,ceiling,z),a.pt(w,ceiling,z),top(w),top(-w),0x897f73)
  b.level=level
}

// Начало координат на верхней ступени. Улица со стороны +Z.
// Отметка площадки по краям учитывает поперечный уклон тротуара.
function grade(a:Elevation,x:number,d:number){
  const [u,,v]=a.pt(x,0,d)
  return ground(u,v)-a.b.level!
}

// У выреза ещё остаётся узкая полоса земли. Стыкуем её с первой
// проступью вертикальной гранью. Край не уходит под мощение на косогоре.
export function streetSteps(a:Elevation,w:number,run:number,drop:number,academic=false){
  const b=a.b,n=Math.max(1,Math.round(drop/.155)),rise=drop/n,tread=run/n
  const lip=academic?.03:.15,depth=academic?.45:.96
  const stone=academic?0xb9b0a1:0xd0c7b9
  for(const s of sides){
    const l=s<0?-w:0,r=s<0?0:w
    const edge=(x:number,d:number)=>a.pt(x,grade(a,x,d)+.09,d)
    const p=edge(l,-lip),q=edge(r,-lip)
    const u=edge(l,depth),v=edge(r,depth)
    b.quad(u,v,q,p,0xc0b6a7,SLABS,w/4,(lip+depth)/4)
    const foot=(x:number,d:number)=>a.pt(x,grade(a,x,d)-.02,d)
    b.quad(foot(l,depth),foot(r,depth),v,u,0x89796a)
    b.quad(foot(s*w,depth),edge(s*w,depth),edge(s*w,-lip),foot(s*w,-lip),0x89796a)
    b.quad(p,q,a.pt(r,-rise/2,-lip),a.pt(l,-rise/2,-lip),0x72685e)
  }
  for(let i=0;i<n;i++){
    const y=-(i+.5)*rise,t=Math.max(lip,i*tread),end=(i+1)*tread
    const c=tint(stone,.98-.61*i/n)
    b.quad(a.pt(-w,y,-t),a.pt(w,y,-t),a.pt(w,y,-end),a.pt(-w,y,-end),c)
    const next=i===n-1?-drop:y-rise
    b.quad(a.pt(-w,y,-end),a.pt(w,y,-end),a.pt(w,next,-end),a.pt(-w,next,-end),tint(c,.57))
  }
}
