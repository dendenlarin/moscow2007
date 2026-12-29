import {Model, TAU, lit, type Point} from './geometry.ts'

export const steel=0x5d6161, silver=0xadb3ae, granite=0x84736c
const brass=0xe3aa46

// Накладные буквы обоих корпусов. Пробел в кривой разделяет штрихи.
const paths: Record<string,string>={
  А:'002840 1333', В:'00083847453404 3443413000', Г:'000848', Д:'0118384101 0100 4140',
  Е:'48080040 0434', З:'071838474534 14344341301001', И:'08004840', Й:'08004840 192839',
  К:'0800 480440', Л:'00183840', М:'0008244840', Н:'0800 0444 4840',
  О:'103041473818070110', Р:'00083847453404', С:'4738180701103041',
  Т:'0848 2820', У:'0824 4800', Ч:'08051444 4840', Ы:'08002031332404 4840',
  Я:'40481807051444 2400',1:'062820 1030',8:'103041433414030110 143445473818070514',
  0:'103041473818070110',9:'41301001 4147381807051444',2:'0718384745010040','–':'0444'
}

export function title(m:Model,lines:string[],width:number,height:number){
  const step=width/Math.max(...lines.map(line=>line.length)),unit=step/6.1
  for(const [row,line] of lines.entries()){
    const z=.062,y=-row*height*1.48
    for(let i=0;i<line.length;i++){
      if(line[i]===' ')continue
      const x=(i+.5-line.length/2)*step-2*unit
      for(const path of paths[line[i]].split(' ')){
        const p=(j:number):Point=>[x+Number(path[j])*unit,y+Number(path[j+1])*height/8,z]
        for(let j=2;j<path.length;j+=2){
          const a=p(j-2),b=p(j)
          if(a[0]===b[0]&&a[1]===b[1])continue
          const k=unit*.51/Math.hypot(b[0]-a[0],b[1]-a[1])
          const dx=k*(b[0]-a[0]),dy=k*(b[1]-a[1])
          const x1=a[0]-.67*dx,y1=a[1]-.67*dy,x2=b[0]+.67*dx,y2=b[1]+.67*dy
          m.beam([x1,y1,z],[x2,y2,z],unit*1.02,0x93612c,.147)
          m.face(lit(0xd69c41),[x1+dy,y1-dx,.151],[x2+dy,y2-dx,.151],
            [x2-dy,y2+dx,.151],[x1-dy,y1+dx,.151])
        }
      }
    }
  }
}

// Лестница продолжает плоскость подиума. У края на подъёме Вавилова
// нижние ступени постепенно уходят под мощение.
export function flight(m:Model,w:number,landing:number,n:number,rails:number[]){
  m.box(0,-3,landing/2-.16,w,3,landing+.32,granite,0xb7a69a)
  for(let i=0;i<n;i++){
    const z=landing+i*.37
    m.box(0,-3,z+.185,w,3-.155*(i+1),.37,granite,0xb5a398)
    m.box(0,-.155*(i+1)-.047,z+.372,w,.046,.048,0xcdbca9)
  }
  for(const x of rails){
    for(const i of [0,Math.floor(n/2),n]){
      m.box(x,-.155*i-.09,landing+.37*i-.08,.067,.98,.068,steel)
    }
    for(const h of [.59,.88]){
      m.beam([x,h,landing-.08],[x,h-.155*n,landing+.37*n-.08],.064,silver)
      m.beam([x,h,landing-.43],[x,h,landing-.08],.064,silver)
    }
  }
}

export function globe(m:Model){
  m.lathe(0,0,[[-1,.17],[.24,.17],[.34,.101],[3.46,.073],[3.58,.22],[3.67,.22]],8,0x35373a)
  m.oval(0,3.98,0,.37,.37,.37,lit(0xffefd0),12)
}

// Литое солнце. Лучи слегка загнуты вокруг тёмной сердцевины.
export function sun(m:Model){
  const point=(a:number,r:number,z:number):Point=>[Math.cos(a)*r,Math.sin(a)*r,z]
  const dark=0x79471e
  m.arc(0,0,.11,1.04,0,dark,36,0,TAU)
  m.arc(0,0,.18,1,.75,lit(brass),36,0,TAU)
  for(let i=0;i<10;i++){
    const a=TAU*i/10,l=point(a-.27,.93,.16),r=point(a+.27,.93,.16)
    const radius=i===2?1.66:1.43
    const tip=point(a+.075,radius,.2),back=point(a+.075,radius,.057),ridge=point(a,1.05,.34)
    m.face(brass,l,tip,ridge)
    m.face(lit(0xe4aa37),ridge,tip,r)
    m.face(0xbd7c2d,l,ridge,r)
    m.face(dark,l,point(a-.27,.93,.04),back,tip)
    m.face(dark,tip,back,point(a+.27,.93,.04),r)
  }
  const spiral:[number,number,number,number][]=[]
  for(let i=0;i<=52;i++){
    const a=i/52
    spiral.push([...point(a*TAU*2.52,.053+a*.74,.239),.035+.028*a])
  }
  m.sweep(spiral,lit(brass),5)
}

// Сидящий натуралист с раскрытой книгой в освещённой нише вестибюля.
export function naturalist(m:Model){
  const plaster=0xdcc6a4,light=0xf5dfb9,shade=0xaa8e74,coat=0x987c63
  m.box(0,0,0,1.59,.18,1.61,0x726354)
  m.taper(0,.18,0,1.45,.32,1.49,1.36,1.41,shade,plaster)
  m.box(0,.5,-.21,.95,.6,.77,coat)
  m.box(0,.78,-.52,.93,.91,.2,shade)
  m.taper(0,.97,-.21,.79,.87,.63,.94,.46,coat,plaster)
  m.oval(0,1.73,-.125,.48,.26,.27,plaster)
  m.oval(0,2.067,-.022,.214,.257,.231,light,10)
  m.oval(0,2.02,-.102,.238,.188,.18,plaster)
  m.oval(0,2.061,.193,.05,.077,.064,plaster,6)
  m.sweep([[0,1.99,.066,.186],[0,1.86,.18,.174],[-.04,1.65,.253,.061]],light,9)
  for(const s of [-1,1]){
    const x=s*.24
    m.sweep([[x,1.076,-.26,.205],[x,1.14,.28,.189],[x,1.051,.36,.176],
      [x+s*.08,.64,.36+s*.12,.109]],plaster,8)
    m.oval(x+s*.08,.581,.467+s*.12,.136,.092,.221,coat)
    m.sweep([[s*.36,1.769,-.159,.148],[s*.52,1.385,.062,.133],
      [s*.312,1.327,.412,.092]],plaster,8)
    m.oval(s*.279,1.352,.467,.112,.063,.089,light)
    m.oval(s*.088,2.092,.175,.057,.024,.021,shade,6)
    m.beam([0,1.321,.437],[s*.288,1.416,.445],.051,light,.385)
    m.beam([s*.396,1.821,.015],[s*.172,1.536,.151],.09,shade,.084)
  }
}
