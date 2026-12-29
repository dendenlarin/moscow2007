import { ShapeUtils, Vector2 } from 'three'
import { Model, TAU, type Point } from './geometry.ts'

const wall=0xcab99e, sand=0xb39a7c, cream=0xe6d6b8, white=0xf5e7c9
const recess=0x8c7661, granite=0x847970, bronze=0x655343, brass=0xcb9e5e
const glass=0x39464d, sky=0x52636c, slate=0x536060, seam=0x374645, zinc=0x778481
const red=0xb52323

// Контур -3330565 в осях минимального прямоугольника. Начало каждого
// участка, местная отметка земли относительно центра и число пролётов.
// Отсчёт от Никольской вдоль площади, затем Ильинка и Ветошный переулок.
type Style='row'|'corner'|'gate'|'middle'|'wing'|'back'
type Corner=[x:number,z:number,ground:number,bays?:number,style?:Style]
const plan:Corner[]=[
  [-129.4,42.4,-3.45,1],[-122.8,42.4,-3.54,1],[-122.8,48.35,-3.5,3,'corner'],
  [-106,48.35,-3.63],[-106,47.4,-3.63,5,'row'],[-79,47.4,-3.73],
  [-79,48.35,-3.73,3,'gate'],[-60.6,48.35,-3.56,1],[-60.6,42.9,-3.48,7,'row'],
  [-21.4,42.9,-2.61],[-21.4,43.7,-2.64,1,'wing'],[-16.4,43.7,-2.5],
  [-16.4,44.3,-2.52,5,'middle'],[10.9,44.3,-1.62],[10.9,43.7,-1.59,1,'wing'],
  [15.9,43.7,-1.46],[15.9,42.9,-1.42,7,'row'],[54.4,42.9,-.75,1],
  [54.4,49.45,-1.14,3,'gate'],[72.8,49.45,-1.13],[72.8,47.9,-1.04,5,'row'],
  [99.9,47.9,-1.29],[99.9,49.4,-1.38,3,'corner'],[117,49.4,-1.7,2],
  [119.2,35.6,-1.14,5],[124.45,5.4,-.14,3,'back'],[127.45,-11.2,.53,6],
  [133.8,-47.8,1.44],[132.8,-49.1,1.48,11],[72,-49.1,2.38,3,'back'],
  [53.1,-49.1,2.45],[53.1,-48.35,2.42,8],[7.35,-48.35,1.9],
  [7.35,-49,1.93,4,'back'],[-15.1,-49,1.22],[-15.1,-48.35,1.2,8],
  [-60.6,-48.35,-.73],[-60.6,-49,-.71,3,'back'],[-78.7,-49,-1.5],
  [-78.7,-48.35,-1.53,9],[-128.2,-48.35,-3.5,7],[-130.7,-11.4,-3.85,3,'back'],
  [-131.8,4.9,-3.86,6],[-133.65,36.5,-3.56,1]
]

// Прямоугольный рельеф без скрытой задней стороны.
function trim(m:Model,x:number,y:number,w:number,h:number,d:number,c:number){
  const l=x-w/2,r=x+w/2,t=y+h
  m.panel(x,y,d,w,h,c)
  m.face(c,[l,y,0],[l,y,d],[l,t,d],[l,t,0])
  m.face(c,[r,y,d],[r,y,0],[r,t,0],[r,t,d])
  m.face(c,[l,t,d],[r,t,d],[r,t,0],[l,t,0])
  m.face(recess,[l,y,0],[r,y,0],[r,y,d],[l,y,d])
}

function diamond(m:Model,x:number,y:number,z:number,r:number,c:number){
  m.face(c,[x-r,y,z],[x,y-r,z],[x+r,y,z],[x,y+r,z])
}

// Витрина и портал имеют глубокие откосы, клинчатый архивольт и замок.
function arch(m:Model,x:number,y:number,spring:number,r:number,deep=false,c=glass){
  const gate=r>2.5,n=gate?16:deep?8:6
  const b=gate ? .62 : deep ? .29 : .16,d=gate ? .78 : deep ? .38 : .16
  const outer=r+b+(deep ? .14 : 0)
  m.archPanel(x,y,.045,2*r,spring-y+r,c,n)
  m.panel(x,y,.08,gate ? .21 : .105,spring-y+r-.04,bronze)
  m.panel(x,spring-.12,.099,2*r,.12,gate?brass:bronze)
  for(const s of [-1,1]){
    const u=x+s*r
    m.panel(x+s*(outer-b/2),y,d,b,spring-y,cream)
    if(!deep)continue
    const a=u+s*.14,e=x+s*outer
    const l:Point=[u,y,.045],h:Point=[a,y,d],p:Point=[a,spring,d],q:Point=[u,spring,.045]
    if(s>0)m.face(recess,l,h,p,q)
    else m.face(recess,h,l,q,p)
    const from=s>0?d:0,to=s>0?0:d
    m.face(sand,[e,y,from],[e,y,to],[e,spring,to],[e,spring,from])
    m.panel(x+s*r*.54,y,.09,.11,spring-y,bronze)
    m.panel(u+s*b*.5,spring-.24,d+.04,b+.31,.22,white)
  }
  if(!deep){
    m.arc(x,spring,d,r+b,r,cream,n)
    return
  }
  const p=(i:number,radius:number,z:number):Point=>
    [x+radius*Math.cos(i*Math.PI/n),spring+radius*Math.sin(i*Math.PI/n),z]
  for(let i=0;i<n;i++){
    m.face(recess,p(i,r,.045),p(i,r+.14,d),p(i+1,r+.14,d),p(i+1,r,.045))
    m.face(i%2?white:cream,p(i,r+.14,d),p(i,outer,d),p(i+1,outer,d),p(i+1,r+.14,d))
    m.face(sand,p(i,outer,d),p(i,outer,0),p(i+1,outer,0),p(i+1,outer,d))
  }
  m.face(white,[x-b*.52,spring+r,d+.03],[x+b*.52,spring+r,d+.03],
    [x+b*.85,spring+r+b+.36,d+.03],[x-b*.85,spring+r+b+.36,d+.03])
  m.panel(x,(spring+y)*.5,.11,2*r,.14,bronze)
  for(const s of [-1,1]){
    const u=x+s*r*.7
    m.face(brass,[x-.052,spring,.115],[x+.052,spring,.115],
      [u+.052,spring+r*.7,.115],[u-.052,spring+r*.7,.115])
  }
}

function pier(m:Model,x:number,g:number,w:number){
  trim(m,x,g+.52,w,14.95-g,.48,sand)
  for(const y of [5.93,11.38]){
    m.panel(x,y,.51,w*.68,3.52,cream)
    m.panel(x,y+.12,.54,w*.32,3.29,wall)
    m.panel(x,y+3.46,.56,w+.12,.24,white)
  }
  for(let j=1;j<=6;j++)m.panel(x,g+.6+j*(4.42-g)/7,.51,w,.085,recess)
  diamond(m,x,10.48,.55,.42,white)
  diamond(m,x,10.48,.58,.23,recess)
  trim(m,x,15.46,w+.21,.69,.76,cream)
}

function bay(m:Model,w:number,g:number,rich:boolean){
  const r=Math.min(w*.323,1.92)
  const spring=Math.max(3.04,g+1.38)
  arch(m,0,g+.83,spring,Math.min(r,5.04-spring),rich)
  if(!rich){
    arch(m,0,6.04,8.48,r*.87,false,sky)
    arch(m,0,11.56,13.63,r*.68)
    m.panel(0,5.9,.18,2*r+.38,.16,cream)
    m.panel(0,11.37,.18,1.55*r+.4,.19,cream)
    return
  }
  // Парные окна второго света под общим полуциркульным обрамлением.
  const center=9.94-r
  m.archPanel(0,5.85,.024,r*2+.44,4.31,recess)
  m.arc(0,center,.205,r+.49,r+.25,cream,8)
  for(const s of [-1,1]){
    arch(m,s*r*.52,6.14,8.42,r*.405,false,sky)
    arch(m,s*r*.53,11.72,13.72,r*.39)
    diamond(m,s*r*.59,11.14,.36,.225,cream)
    trim(m,s*w*.285,15.34,.4,.47,.59,white)
  }
  m.arc(0,9.78,.09,.34,0,cream,8,0,TAU)
  m.arc(0,9.78,.12,.19,0,glass,8,0,TAU)
  trim(m,0,5.79,2*r+.52,.26,.45,cream)
  trim(m,0,11.47,2*r+.43,.2,.39,cream)
  m.panel(0,g+.86,.14,r*2,.24,bronze)
  m.panel(0,14.94,.17,2*r+.3,.17,cream)
}

// Красная эмаль на светлом камне. Перекладины букв лежат в плоскости вывески.
function sign(m:Model){
  trim(m,0,9.85,6.5,1.98,.49,cream)
  const stroke=(x:number,y:number,u:number,v:number)=>{
    const k=.127/Math.hypot(u-x,v-y),dx=(v-y)*k,dy=(x-u)*k
    m.face(red,[x+dx,y+dy,.53],[u+dx,v+dy,.53],[u-dx,v-dy,.53],[x-dx,y-dy,.53])
  }
  stroke(-2.41,10.1,-2.41,11.56)
  stroke(-2.53,11.5,-1.24,11.5)
  stroke(-.93,11.58,-.24,10.65)
  stroke(.42,11.58,-.57,10.09)
  for(const s of [-1,1]){
    stroke(1.74+s*.82,10.1,1.74+s*.82,11.57)
    stroke(1.74+s*.87,11.54,1.74,10.47)
  }
}

function entrance(m:Model,w:number,g:number,main:boolean){
  const r=main?4.26:2.72,y=main?4.43:3.85,a=main?10.77:7.08
  arch(m,0,g-.12,y,r,true,0x263336)
  m.arc(0,y,.82,r+1.01,r+.83,white,16)
  for(const s of [-1,1]){
    trim(m,s*(r+1.14),g+.18,.72,y-g-.18,.79,cream)
    trim(m,s*(r+1.14),y-.33,1.14,.43,.9,white)
    for(let i=1;i<6;i++)m.panel(s*(r+1.14),g+.42+(y-g-.68)*i/6,.815,.72,.098,sand)
  }
  const doors=main?4:3
  for(let i=0;i<doors;i++){
    const step=2*r/doors,x=(i+.5)*step-r
    m.panel(x,g-.17,.17,step-.07,3.86,bronze)
    m.panel(x,g+.39,.21,step-.34,3.02,sky)
    m.panel(x,g+.39,.24,.086,3.02,brass)
    m.panel(x,g+1.12,.27,step-.32,.095,brass)
  }
  const belt=main?11.99:8.02
  trim(m,0,belt,2*a-4.45,.36,.73,cream)
  for(let i=-1;i<=1;i++){
    const step=main?4.52:2.82
    arch(m,i*step,belt+.62,main?16.65:13.33,step*.345,true,sky)
    trim(m,i*step,belt+.35,step-.25,.25,.55,white)
  }
  for(const s of [-1,1]){
    const x=s*a,b=main?5.7:4.15
    bay(m.at(x,0,0),b,g,true)
    pier(m,x-s*(b/2-.23),g,.83)
    pier(m,s*(w/2-.47),g,.86)
    for(const level of [5.39,10.91])trim(m,x,level,b-.25,.32,.61,cream)
    if(main){
      trim(m,x,15.61,b-.25,.32,.61,cream)
      arch(m,s*6.86,g+.83,3.33,.81)
      arch(m,s*6.86,6.23,9.17,.81)
    }
  }
  if(main)sign(m)
}

// Кровли складываются из поясов с общей кромкой, без нижних крышек.
function ring(y:number,w:number,d:number):Point[]{
  return [[-w/2,y,d/2],[w/2,y,d/2],[w/2,y,-d/2],[-w/2,y,-d/2]]
}

function roof(m:Model,levels:[number,number,number,number][]){
  let prev:Point[]=[]
  for(const [y,w,d,c] of levels){
    const next=ring(y,w,d)
    if(prev.length)m.join(prev,next,c)
    prev=next
  }
  m.face(slate,prev[0],prev[1],prev[2],prev[3])
}

function flag(m:Model,base:number,h:number){
  m.cyl(0,base,0,.074,h,bronze,6,.05)
  const y=base+h-.25
  const folds:Point[]=[[0,y,0],[.82,y+.1,.33],[1.68,y-.18,.12],[2.67,y-.09,.52]]
  for(let i=0;i<folds.length-1;i++){
    const a=folds[i],b=folds[i+1]
    const u:Point=[a[0],a[1]-1.37,a[2]],v:Point=[b[0],b[1]-1.37,b[2]]
    m.face(i===1?red:0xdc3431,u,v,b,a)
    m.face(red,v,u,a,b)
  }
}

// Две узкие башни по сторонам центрального щипца. Высота 38 м с флагштоком.
function tower(m:Model){
  roof(m,[[16,5.46,5.75,wall],[21.5,5.46,5.75,wall],[21.92,5.85,6.03,cream],
    [22.17,5.85,6.03,seam],[22.75,4.92,4.85,zinc],[29,1.68,1.61,slate],
    [29.26,1.86,1.84,brass],[31.83,1.66,1.63,sand],[32.18,1.93,1.88,cream],
    [32.48,1.25,1.21,seam],[35.96,.14,.14,slate]])
  m.walls(5.46,5.75,f=>{
    for(const s of [-1,1])arch(f,s*1.04,17.22,19.94,.69)
    trim(f,0,21,5.43,.25,.3,cream)
  })
  m.around(4,0,f=>{
    f.beam([-2.46,22.75,2.425],[-.84,29,.805],.101,zinc)
    f.archPanel(0,29.52,.953,.72,1.94,seam)
    f.arc(0,31.1,.974,.52,.36,cream,6)
  })
  m.lathe(0,0,[[35.53,.1],[35.84,.32],[36.16,.11]],8,brass,0,false)
  flag(m,35.86,2.14)
}

function gable(m:Model,r:number,y:number,h:number){
  m.taper(0,y,-.47,2*r,h,1.8,0,1.8,wall,wall,cream)
  m.face(sand,[-r+.57,y+.08,.45],[r-.57,y+.08,.45],[0,y+h-.62,.45])
  for(const s of [-1,1]){
    m.beam([s*r,y,.49],[0,y+h,.49],.32,white,.49)
    m.beam([s*(r-.83),y,.49],[0,y+h-.88,.49],.165,cream,.28)
    for(let i=1;i<=3;i++){
      const x=s*r*i/4
      m.taper(x,y+h*(1-i/4)-.33,.33,.64,1,.72,.44,.49,cream)
    }
  }
  const u=h*.27,t=y+u+.29
  m.arc(0,t,.48,u,0,recess,16,0,TAU)
  m.arc(0,t,.51,u,u*.83,white,16,0,TAU)
  for(let i=0;i<8;i++){
    const a=TAU*i/8
    diamond(m,u*.58*Math.cos(a),t+u*.58*Math.sin(a),.56,u*.22,cream)
  }
  diamond(m,0,t,.57,u*.29,brass)
  trim(m,0,y-.29,r*2+.44,.32,.72,cream)
}

function attic(m:Model,w:number,style:Style){
  const main=style==='middle',gate=style==='gate'
  const d=main?11:gate?13.55:style==='corner'?12:style==='wing'?10.38:9.55
  const b=m.at(0,0,-d/2)
  if(main){
    roof(b,[[16,w,d,wall],[21,w,d,wall],[27,16.5,3.8,slate],[28,16.5,3.8,zinc]])
    roof(m.at(0,0,-24.55),[[16,15.65,27.1,wall],[21,15.65,27.1,wall],[25,2.7,18,slate]])
    for(const s of [-1,1])tower(m.at(s*10.77,0,-2.61))
    for(let i=-6;i<=6;i++){
      const x=i*1.11
      m.archPanel(x,19.3,.085,.7,1.18,recess)
      m.panel(x,19.35,.116,.42,.73,sand)
    }
    trim(m,0,18.86,15.71,.32,.57,cream)
    gable(m,7.66,21,6.98)
    return
  }
  const top=style==='corner'?22:style==='wing'?20.5:gate?21:19
  const eave=style==='back'?18.56:19
  roof(b,[[16,w,d,wall],[eave,w,d,wall],[top,w*.46,d*.19,slate]])
  const n=gate?9:Math.round(w/2.39)
  for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*w/n
    arch(m,x,16.51,17.52,.53)
  }
  trim(m,0,eave-.4,w,.42,.59,cream)
  if(gate){
    roof(m.at(0,0,-6.78),[[18.88,10.48,13.61,wall],[21.95,10.48,13.61,wall],
      [22.36,9.85,11.38,zinc],[28,1.07,4.11,slate],[29,1.07,4.11,seam]])
    gable(m,5.18,19.16,4.83)
    for(const s of [-1,1]){
      trim(m,s*5.08,16.08,.7,5.84,.68,cream)
      m.taper(s*5.08,21.92,0,1.08,1.84,1.09,.12,.12,slate)
    }
    flag(m.at(0,0,-6.78),28.9,3.68)
  }else if(style==='corner'){
    gable(m,3.9,19.31,3.13)
    for(const s of [-1,1])flag(m.at(s*w*.39,0,-1.23),19.16,4.41)
  }
}

function facade(m:Model,w:number,g0:number,g1:number,n:number,style?:Style){
  const a=-w/2,b=w/2,g=(g0+g1)/2
  // Подошва повторяет уклон тротуара, междуэтажные тяги горизонтальны.
  m.face(granite,[a,g0-1.5,0],[b,g1-1.5,0],[b,g1+.72,0],[a,g0+.72,0])
  m.face(wall,[a,g0+.72,0],[b,g1+.72,0],[b,16,0],[a,16,0])
  if(!n)return
  const rich=!!style && style!=='back',entry=style==='middle'||style==='gate'
  if(entry)entrance(m,w,g,style==='middle')
  else{
    const step=w/n
    for(let i=0;i<n;i++){
      const x=a+(i+.5)*step,h=g0+(g1-g0)*(i+.5)/n
      bay(m.at(x,0,0),step,h,rich)
      if(rich){
        const u=x-step/2
        const px=u+(i?0:.39)
        pier(m,px,h,i?1.06:.71)
        if(style==='row'){
          m.box(x,15.98,-.07,step-.38,.63,.64,sand)
          for(let j=-2;j<=2;j++)diamond(m,x+j*.78,16.32,.29,.21,cream)
          if(i>0){
            // Каменные столбики над осями простенков прерывают парапет.
            const t=i%2 ? 17.08 : 16.8
            roof(m.at(px,0,.03),[[16.07,.91,.98,cream],[t,.91,.98,cream],[t+.51,.19,.24,zinc]])
            diamond(m,px,16.48,.55,.26,sand)
          }
        }
      }else if(i)trim(m,x-step/2,h+.72,.54,14.7-h,.28,sand)
    }
    if(rich)pier(m,b-.39,g1,.71)
    for(const y of [5.36,10.82]){
      m.panel(0,y-.15,.19,w,.16,recess)
      trim(m,0,y,w,.29,rich ? .62 : .35,cream)
    }
  }
  if(style!=='middle')trim(m,0,15.61,w,.42,rich ? .68 : .46,cream)
  if(style && style!=='row')attic(m,w,style)
}

// Сегмент окружности по пролёту и стреле подъёма 5 м. Стекло идёт
// длинными полосами, поперечные металлические фермы лежат чуть выше.
function gallery(m:Model,x0:number,x1:number,z:number,r:number){
  const radius=(r*r+25)/10,angle=Math.asin(r/radius),n=8
  const p=(x:number,i:number,lift=0):Point=>{
    const a=angle*(2*i/n-1)
    return [x,21-radius+(radius+lift)*Math.cos(a),z+(radius+lift)*Math.sin(a)]
  }
  const panes=[0x566e77,0x729198,0x8ea7ab,0xaabbbc,0x94adb2,0x78969f,0x65818b,0x546d74]
  const bays=Math.round((x1-x0)/5.6)
  for(let i=0;i<n;i++){
    m.face(panes[i],p(x0,i),p(x0,i+1),p(x1,i+1),p(x1,i))
    m.face(sky,[x1,16,z],p(x1,i),p(x1,i+1))
    m.face(sky,[x0,16,z],p(x0,i+1),p(x0,i))
    const a=i+.051
    m.face(seam,p(x0,i,.027),p(x0,a,.027),p(x1,a,.027),p(x1,i,.027))
    for(let k=0;k<=bays;k++){
      const x=x0+(x1-x0-.18)*k/bays
      m.face(seam,p(x,i,.077),p(x,i+1,.077),p(x+.18,i+1,.077),p(x+.18,i,.077))
    }
  }
}

function glazing(m:Model){
  gallery(m,-122.55,-10.51,19.89,7.92)
  gallery(m,5.12,110.8,19.93,8)
  gallery(m,-122.4,-9.6,-3.12,6.65)
  gallery(m,4.2,115.75,-3.41,6.76)
  gallery(m,-122.3,121.6,-26.4,7.72)
  // Купол над фонтаном в пересечении второй линии и поперечного прохода.
  const dome=m.at(-2.66,0,-3.06)
  const profile:[number,number][]=[[16,9.3],[17.31,9.3],[20.7,8.46],[23.16,6.41],[24.6,3.34],[25,0]]
  dome.lathe(0,0,profile,24,(i,j)=>j===0?zinc:
    [0x69828c,0x819ca4,0x97b1b8,0xabc0c3][j-1]-(i%2?0x080808:0),0,false)
  dome.around(12,0,f=>{
    for(let i=2;i<profile.length;i++){
      const [y,r]=profile[i-1],[t,u]=profile[i]
      f.face(seam,[-.078,y+.055,r+.058],[.078,y+.055,r+.058],
        [.078,t+.055,u+.058],[-.078,t+.055,u+.058])
    }
  })
  // Световые и лестничные надстройки в промежутках между сводами.
  for(const x of [-108.5,-81,-57.2,-24.1,18,51.4,74.3,102.4]){
    for(const z of [-15.84,9.52]){
      roof(m.at(x,0,z),[[16,5.85,4.58,wall],[19.46,5.85,4.58,sand],[20,3.7,1.49,zinc]])
    }
  }
}

export function gum(){
  const m=new Model()
  for(let i=0;i<plan.length;i++){
    const [x,z,g,n=0,style]=plan[i],[u,v,h]=plan[(i+1)%plan.length]
    const f=m.at((x+u)/2,0,(z+v)/2,Math.atan2(z-v,u-x))
    facade(f,Math.hypot(u-x,v-z),g,h,n,style)
  }
  // В проекции (x, -z) положительный обход даёт нормаль вверх.
  const outline=plan.map(([x,z])=>new Vector2(x,-z))
  const top:Point[]=plan.map(([x,z])=>[x,16,z])
  for(const [a,b,c] of ShapeUtils.triangulateShape(outline,[]))m.face(zinc,top[a],top[b],top[c])
  glazing(m)
  return m.finish('ГУМ — Верхние торговые ряды')
}
