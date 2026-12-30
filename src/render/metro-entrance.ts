import {ground} from '../world/relief.ts'
import type {Elevation} from './architecture.ts'
import {GRAIN,LIT,PLAIN,SLABS,tint,type P3} from './batch.ts'
import type {Address} from './plates.ts'

const sides=[-1,1] as const
const steel=0x737b7b,blue=0x193e5d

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
  // Две видимые грани вместо пяти у каждой коробки. Первая и последняя
  // полосы врезаны в камень, без наложения граней на одной высоте.
  for(let i=0;i<n;i++){
    const y=-(i+.5)*rise,t=Math.max(lip,i*tread),end=(i+1)*tread
    const c=tint(stone,.98-.61*i/n)
    const top=(l:number,r:number,col:typeof c|number)=>
      b.quad(a.pt(-w,y,-l),a.pt(w,y,-l),a.pt(w,y,-r),a.pt(-w,y,-r),col)
    if(i===0||i===n-1){
      top(t,end-.048,c)
      top(end-.048,end,0xe9c26e)
    }else top(t,end,c)
    const next=i===n-1?-drop:y-rise
    b.quad(a.pt(-w,y,-end),a.pt(w,y,-end),a.pt(w,next,-end),a.pt(-w,next,-end),tint(c,.57))
  }
}

// Фасад борта разбит на плиты. Стыки и стрелка опираются на ту же
// наклонную кромку, что и камень. На противоположной стороне стрелка зеркальна.
export function stairSides(a:Elevation,x:number,run:number,plates?:Address[]){
  for(const s of sides){
    const f=a.at(s*x,-run/2,s*Math.PI/2),n=Math.ceil(run/1.35)
    const low=grade(f,-run/2,0),high=grade(f,run/2,0)
    const at=(u:number,h:number,d=.008)=>f.pt(u,h+(low+high)/2+(high-low)*u/run,d)
    for(let i=1;i<n;i++){
      const u=run*(i/n-.5)
      f.b.quad(at(u-.012,-.06),at(u+.012,-.06),at(u+.012,.81),at(u-.012,.81),0x736962)
    }
    const l=-run/2,r=run/2
    f.b.quad(at(l,-.09,.012),at(r,-.09,.012),at(r,.18,.012),at(l,.18,.012),0x625951,GRAIN,run/2,.2)
    if(!plates)continue
    const y=(low+high)/2+.32
    f.panel(0,y,.017,2.52,.38,blue)
    f.sign(plates,0,f.b.level!+y+.025,.031,2.43,.33,s>0?'ВХОД  ←':'→  ВХОД','#164364','#fffbe1')
  }
}

// Стойка штатного знака стоит на плоском башмаке над замыкающей
// стенкой. Плоскость названия вынесена перед стержнем радиусом 12 см.
export function lightbox(a:Elevation,d:number,h:number,name:string,plates?:Address[]){
  const f=a.at(0,d),level=a.b.level!
  f.box(0,h-.19,.16,.79,.19,.59,0x645d56,0x988e83)
  if(!plates)return
  f.ledge(0,h+1.12,0,3.8,.59,.274,blue)
  f.sign(plates,0,level+h+1.14,.15,3.735,.53,name.toUpperCase(),'#154269','#fffbe1')
  f.panel(0,h+1.66,.148,3.72,.035,0xf5dbc3,LIT)
}

// Верхняя кромка таблички связана с подшивкой, ножки буквы стоят
// на общей балке. На ротонде плоскость вынесена на край козырька.
export function canopySign(a:Elevation,h:number,name:string,plates?:Address[]){
  a.ledge(0,h-.48,0,4.36,.48,.18,blue)
  if(plates)a.sign(plates,0,a.b.level!+h-.45,.104,4.25,.42,name.toUpperCase(),'#193e5d','#fffbe7')
  a.box(0,h+.16,0,1.96,.14,.23,steel)
  for(const s of sides){
    a.box(.68*s,h+.28,0,.5,.125,.23,0xbd2020)
    a.beam(s*.74,h+.35,0,s*.47,h+1.39,0,.212,0xd22922)
    a.beam(s*.47,h+1.39,0,0,h+.49,0,.212,0xd22922)
  }
}

// Стойки с разными отметками опирания держат одну горизонтальную крышу.
// Открытый передний створ и боковые просветы видны с тротуара и снизу.
export function streetCanopy(a:Elevation,half:number,run:number,deep:boolean,name:string,plates?:Address[]){
  const x=half+.14,h=deep?2.77:2.93,frame=deep?0x5e6565:0x516065
  const width=2*x+.4
  a.ledge(0,h,-run/2,width,.21,run+.72,frame)
  for(const s of sides){
    const u=s*x
    for(let i=0;i<=4;i++){
      const d=-run*i/4,foot=deep?1:grade(a,u,d)+.8
      a.box(u,foot,d,.116,h-foot,.12,frame)
    }
    a.box(u,h-.4,-run/2,.12,.08,run+.08,frame)
    a.box(u,h-.08,-run/2,.14,.09,run+.24,0xb5b7ae)
    const l=s*.95-.086,r=s*.95+.086
    a.b.quad(a.pt(l,h-.012,-.38),a.pt(l,h-.012,-run+.38),
      a.pt(r,h-.012,-run+.38),a.pt(r,h-.012,-.38),0xfff1c8,LIT)
  }
  // Стенка глубокого марша уже отлита вместе с лестницей.
  const back=deep?-run-.208:-run
  const sill=deep?1:Math.min(grade(a,-x,back),grade(a,x,back))+.8
  a.at(0,back,Math.PI).glass(0,sill,0,2*x,h-sill,5,1,0x607a80)
  if(!deep)a.panel(0,sill,back+.012,2*x,h-sill,0x5a7075,PLAIN,1,1,0,0,0x96a8a6)
  a.box(0,h-.18,back,2*x,.165,.086,frame)
  canopySign(a.at(0,.15),h,name,plates)
}
