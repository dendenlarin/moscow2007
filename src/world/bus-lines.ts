import {along,clamp,distance,mix,type Vec} from '../math.ts'
import {shapes} from '../models/cars/spec.ts'
import {ground} from './relief.ts'
import {drivable,laneCount,ONE,roadClass,type Roads} from './roads.ts'
import {drivingOffset} from './route.ts'

export interface BusLine {
  kind:'bus'|'van'
  route:string
  stops:{s:number;name:string}[]
  length:number
  signals:{s:number;heading:number}[]
  limit:(s:number)=>number
  /** Путь центра кузова в метрах. Абсолютный Y основания, положительный pitch в гору. */
  at(s:number):{x:number;z:number;y:number;heading:number;pitch:number}
}

type Service={
  kind:BusLine['kind']
  route:string
  streets:string[]
  turns:[[number,number],[number,number]]
  platforms:[x:number,z:number,name:string,advance?:number][]
}

// Сокращённые игровые обороты. Координаты въездов в перемычки и площадок
// STOP из public/map. Парные остановки на разных сторонах улицы не объединяем.
const north='Метро «Академическая» (северный вход)',south='Метро «Академическая» (южный вход)'
const services:Service[]=[
  {
    kind:'bus',route:'196',streets:['проспект 60-летия Октября','Профсоюзная улица'],
    turns:[[-2653,5873.4],[-3563.8,7956]],
    platforms:[
      [-2712.9,6011.6,'Улица Ферсмана'],[-2793.5,6409.8,'Улица Шверника'],
      // У южного входа сдвиг вдоль навеса освобождает заднюю дверь у угла здания.
      [-2873.5,6772.9,north],[-3019.6,7034.9,south,2.4],
      [-3267.2,7448.3,'Улица Кржижановского'],[-3513.5,7845,'Метро «Профсоюзная»'],
      [-3475.3,7876.4,'Метро «Профсоюзная»'],[-3243.2,7484.9,'Улица Кржижановского'],
      [-2950.4,7010.9,south],[-2872.5,6887.5,north],
      [-2730.6,6304.3,'Улица Шверника'],[-2663.1,5965.9,'Улица Ферсмана']
    ]
  },{
    kind:'van',route:'329м',streets:['улица Дмитрия Ульянова'],
    turns:[[-3608.5,6484.2],[-1978.4,7518.8]],
    platforms:[
      [-3333,6721,'Улица Ивана Бабушкина'],[-2852.7,7010.5,south],
      [-2644.9,7142.2,'Техникум'],[-2304.3,7346.7,'Новочерёмушкинская улица'],
      [-2009.8,7445.1,'Улица Дмитрия Ульянова'],[-2609.8,7078.5,'Техникум'],
      [-2810.1,6955.1,north],[-3165.5,6742.7,'Улица Ивана Бабушкина']
    ]
  }
]

type Sample=Vec & {edge:number;s:number;dx:number;dz:number}
const ease=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t)}

// Перемычки у Ферсмана и Вавилова не имеют флага LINK. Идём по смежным
// односторонним рёбрам, после перемычки только по своей проезжей части.
function leg(g:Roads,line:Service,first:number,end:number,path:Sample[]){
  const turn:number[]=[],street:number[]=[]
  const visited=new Set<number>()
  let edge=first
  while(edge!==-1&&!visited.has(edge)){
    visited.add(edge)
    if(laneCount(g.attr[edge])===1)turn.push(edge)
    else street.push(edge)
    const node=g.b[edge]
    if(node===g.a[end])break
    edge=-1
    for(let k=g.offsets[node];k<g.offsets[node+1];k++){
      const i=g.edges[k],f=g.attr[i]
      if(!(f&ONE)||!g.canGo(i,node)||!drivable(i,f)||roadClass(f)>5)continue
      if(laneCount(f)>=3&&line.streets.includes(g.name(i))){edge=i;break}
      if(!street.length&&laneCount(f)===1)edge=i
    }
  }
  if(!street.length||g.b[street.at(-1)!]!==g.a[end])return false

  // Все четыре выезда ведут на три полосы. Сохраняем ось левого ряда
  // и при расширении до четырёх, пока задний свес не прошёл уступ кромки.
  const inner=drivingOffset(g,street[0],2,0)
  for(const edges of [turn,street]){
    const length=edges.reduce((s,i)=>s+g.len[i],0)
    let k=0,base=0
    // У самого стыка у двух осей разный курс. Оставляем по метру
    // для плавного сопряжения и измеряем длину заново уже на полосе.
    for(let s=1;s<=length-1;s+=.95){
      while(base+g.len[edges[k]]<s)base+=g.len[edges[k++]]
      const i=edges[k],t=(s-base)/g.len[i]
      let offset=0
      if(edges===street){
        const d=Math.min(s,length-s),bus=line.kind==='bus'
        // Через пятиполосную вставку на площади держим прежний ряд.
        const right=drivingOffset(g,i,laneCount(g.attr[i])===5?1:0,t)
        // Сначала перестроение влево, затем широкий заход длинного кузова
        // на ось однополосной дуги. После неё возвращаемся к бордюру.
        const left=inner*ease(d/(bus?28:20))
        offset=mix(left,right,bus?ease((d-26)/55):ease((d-7)/56))
      }
      const p=g.point(i,t,offset)
      // У близких навесов подводим автобус на 16 см ближе к кромке.
      // Тогда между средней дверью и стенкой помещается пешеход.
      if(edges===street&&line.kind==='bus')for(const [x,z] of line.platforms){
        const dx=x-p.x,dz=z-p.z,d2=dx*dx+dz*dz
        if(d2>=35**2)continue
        const nx=Math.cos(p.heading),nz=Math.sin(p.heading),side=dx*nx+dz*nz
        if(side<=0||side>5)continue
        const shift=.16*ease((35-Math.sqrt(d2))/19)
        p.x+=nx*shift;p.z+=nz*shift
        break
      }
      path.push({x:p.x,z:p.z,edge:i,s:0,dx:0,dz:0})
    }
  }
  return true
}

function build(g:Roads,line:Service):BusLine|undefined{
  const {kind,route}=line,path:Sample[]=[]
  const entries=line.turns.map(([x,z])=>g.nearest({x,z},.3,
    (i,f)=>!!(f&ONE)&&laneCount(f)===1&&roadClass(f)<=5&&drivable(i,f))?.id)
  for(let i=0;i<entries.length;i++){
    const a=entries[i],b=entries[(i+1)%entries.length]
    if(a===undefined||b===undefined||!leg(g,line,a,b,path))return
  }

  const n=path.length,point=(i:number)=>path[(i+n)%n]
  // Два скользящих средних по кольцу сглаживают стыки, включая ноль.
  for(const r of [5,4]){
    for(let i=0;i<n;i++){
      let x=0,z=0
      for(let j=i-r;j<=i+r;j++){x+=point(j).x;z+=point(j).z}
      path[i].dx=x/(2*r+1);path[i].dz=z/(2*r+1)
    }
    for(const p of path){p.x=p.dx;p.z=p.dz}
  }
  let length=0
  for(let i=0;i<n;i++){
    const a=point(i-1),p=path[i],b=point(i+1)
    const span=distance(a,b)
    p.dx=(b.x-a.x)/span;p.dz=(b.z-a.z)/span
    p.s=length
    length+=distance(p,b)
  }
  const [front,rear]=shapes[kind].axles
  function at(s:number){
    if(s<0||s>=length)s=(s%length+length)%length
    let lo=0,hi=n
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(path[mid].s<=s)lo=mid
      else hi=mid
    }
    const a=path[lo],b=point(hi),ds=(hi===n?length:b.s)-a.s,t=(s-a.s)/ds,u=1-t
    // Кубическая интерполяция Эрмита. Положение и курс по одной касательной.
    const h=t*t*(3-2*t),l=ds*t*u*u,r=-ds*u*t*t
    const x=mix(a.x,b.x,h)+l*a.dx+r*b.dx,z=mix(a.z,b.z,h)+l*a.dz+r*b.dz
    const v=6*t*u/ds,da=u*(1-3*t),db=t*(3*t-2)
    const heading=Math.atan2(v*(b.x-a.x)+da*a.dx+db*b.dx,v*(a.z-b.z)-da*a.dz-db*b.dz)
    const sn=Math.sin(heading),cs=Math.cos(heading)
    const level=(d:number)=>{
      const px=x-d*sn,pz=z+d*cs
      return ground(px,pz)+g.levelAt(a.edge,px,pz)
    }
    return {x,z,y:level(0)+.089,heading,pitch:Math.atan2(level(front)-level(rear),rear-front)}
  }

  // Навес проецируется на траекторию. Подводим к нему среднюю дверь
  // автобуса или единственную боковую дверь маршрутки (TransitRide).
  const door=kind==='bus'?.332:.133,stops:BusLine['stops']=[]
  for(const [x,z,name,advance=0] of line.platforms){
    let best=15**2,s=-1
    for(let i=0;i<n;i++){
      const a=path[i]
      if(Math.abs(x-a.x)>17||Math.abs(z-a.z)>17)continue
      const b=point(i+1),dx=b.x-a.x,dz=b.z-a.z
      if((z-a.z)*dx-(x-a.x)*dz<=0)continue
      const t=along(x,z,a.x,a.z,dx,dz)
      const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2
      if(d<best){best=d;s=a.s+t*distance(a,b)-door+advance}
    }
    if(s<0||s<=(stops.at(-1)?.s??-1))return
    stops.push({s,name})
  }
  // На поворотах ограничиваем боковое ускорение, закладываем путь торможения
  // перед входом в дугу. Скорость по центру кузова в м/с.
  const signals:BusLine['signals']=[]
  const cruise=kind==='bus'?12.4:14.8
  const limits=new Float32Array(Math.ceil(length)).fill(cruise)
  for(let i=0;i<n;i++){
    const p=path[i],a=point(i-3),b=point(i+3),next=point(i+1)
    const curvature=Math.hypot(b.dx-a.dx,b.dz-a.dz)/distance(a,b)
    const slot=Math.floor(p.s)
    limits[slot]=Math.min(limits[slot],Math.sqrt(2.5/Math.max(.001,curvature)))
    if(next.edge===p.edge)continue
    const paint=g.courts?.paint.get(p.edge),stop=paint?.forward
    if(!stop&&(paint||g.pointFlags[g.b[p.edge]]!==1))continue
    const line=stop?.line??g.len[p.edge]-2
    const pos=p.s+distance(p,next)*.5-(g.len[p.edge]-line)
    signals.push({s:(pos+length)%length,heading:stop?.heading??Math.atan2(p.dx,-p.dz)})
  }
  const slots=limits.length
  for(let i=slots+60;i>=0;i--){
    const j=i%slots,next=limits[(i+1)%slots]
    limits[j]=Math.min(limits[j],Math.sqrt(next*next+4.8))
  }
  const limit=(s:number)=>limits[Math.floor(s)]
  return {kind,route,stops,length,at,limit,signals}
}

/** Вызывать после установки рельефа. На неполном графе пропускаем разорванный круг. */
export function busLines(roads:Roads):BusLine[]{
  return services.map(line=>build(roads,line)).filter((line):line is BusLine=>!!line)
}
