import {gridKey} from '../math.ts'
import {CAR_SIZE} from '../models/cars/spec.ts'
import type {Driver,Focus} from './traffic.ts'

// Метры между центрами. Дальше этого рубежа за один шаг водитель
// не может проехать даже при смене смещения полосы на стыке дорог.
export const MAX_STEP=3
const cell=56
const vertical=2.5
export const signalRed=(heading:number,time:number)=>((Math.floor(time/11)+(Math.abs(Math.sin(heading))>.71?1:0))&1)===0

class Box {
  x=0;z=0;y=0
  u=0;v=0
  x0=0;z0=0;y0=0
  u0=0;v0=0;arc=0
  l=0;w=0
  speed=0

  read(p:Focus){
    const size=p.kind&&CAR_SIZE[p.kind]
    this.l=size?size.length*.5:2.52
    this.w=size?size.width*.5:1.06
    this.x=this.x0=p.x;this.z=this.z0=p.z;this.y=this.y0=p.y
    this.u=this.u0=Math.sin(p.heading);this.v=this.v0=-Math.cos(p.heading)
    this.arc=0
    this.speed=p.speed
    return this
  }
}

// Рабочие данные храним в переиспользуемом слоте индекса.
// Сначала все водители принимают решения по одному снимку. Затем проверяем
// реальное перемещение с учётом уже занятых за этот шаг мест.
class Body extends Box {
  car!:Driver
  link?:Body
  near:Box[]=[]
  limit=Infinity
  safe=Infinity
  remaining=0

  follow(gap:number,speed=0,space=2.4){
    // Интервал ~1,1 с плюс зазор стоящей очереди. Жёсткая граница
    // учитывает тормозной путь ведущего при замедлении обоих в 8 м/с².
    const target=speed+(gap-space-1.1*Math.min(speed,this.speed))*.85
    this.limit=Math.min(this.limit,target<.3?0:target)
    this.safe=Math.min(this.safe,speed*speed+16*Math.max(0,gap-1.35))
  }
}

function consider(a:Body,b:Box){
  const x=b.x-a.x,z=b.z-a.z,d=x*x+z*z
  if(d>cell*cell)return
  // Тесный список охватывает оба возможных шага. Даже при проезде
  // границы ячейки перестраивать индекс посреди шага не нужно.
  if(d<(a.l+a.w+b.l+b.w+2*MAX_STEP)**2)a.near.push(b)
  if(Math.abs(a.y-b.y)>=vertical)return
  const forward=x*a.u+z*a.v,side=z*a.u-x*a.v
  const cos=a.u*b.u+a.v*b.v,sin=a.u*b.v-a.v*b.u
  const ac=Math.abs(cos),as=Math.abs(sin)
  const reach=a.l+b.l*ac+b.w*as
  const across=a.w+b.w*ac+b.l*as
  if(!(b instanceof Body)){
    if(forward>=reach&&Math.abs(side)<across+.32)
      a.follow(forward-reach,Math.max(0,b.speed*cos),3.6)
    return
  }

  const c=a.car,o=b.car,exit=c.exit
  // На изгибе одной улицы продолжения касательных могут пересекаться,
  // хотя водители идут навстречу по разным полосам. На коротком шаге
  // реальный зазор между кузовами всё равно проверяется.
  if(cos<-.8&&c.edge!==o.edge&&(
    exit&&exit.edge===o.edge&&exit.node!==o.from||
    o.exit&&o.exit.edge===c.edge&&o.exit.node!==c.from||
    exit&&o.exit&&exit.edge>=0&&exit.edge===o.exit.edge&&exit.node!==o.exit.node
  ))return
  // В крутом повороте носы соседних машин могут смотреть друг на друга.
  // Въехавший на выходное звено завершает манёвр первым. Реальное
  // перемещение по-прежнему проверяется по обоим кузовам в move().
  if(o.exit?.edge===c.edge&&o.exit.node===c.from&&Math.abs(o.exit.turn)>1)return
  if(exit&&exit.edge>=0){
    // На выходе с дуги нос уже близок к хвосту очереди, даже если
    // нынешнее направление пока не смотрит на ведущую машину.
    // На резком изгибе две машины бок о бок срезают угол навстречу
    // друг другу. Пропускаем первую, пока её зад не покинет поворот.
    const tight=Math.abs(exit.turn)>1
    if(exit.edge===o.edge&&exit.node===o.from&&(exit.lane===o.lane||tight&&o.done<b.l+2)){
      a.follow(a.remaining+o.done-a.l-b.l,b.speed)
      return
    }
    if(o.exit&&exit.edge===o.exit.edge&&exit.node===o.exit.node&&
      (exit.lane===o.exit.lane||tight&&c.edge===o.edge)&&
      (c.edge!==o.edge||c.lane!==o.lane)){
      const lead=a.remaining-b.remaining
      if(lead>0||lead===0&&c.id>o.id){
        if(lead<a.l+b.l+2)a.follow(a.remaining-a.l-b.l)
        else a.follow(lead-a.l-b.l,b.speed)
      }
      return
    }
  }

  // Почти параллельные потоки. Встречный автомобиль на своей полосе
  // не ограничивает скорость. Длинный кузов учитываем и под углом.
  if(as<.27||cos>.72&&Math.abs(side)<across+.12){
    if(forward<=0||Math.abs(side)>=across+.12)return
    if(exit&&Math.abs(exit.turn)>.5&&forward-reach>a.remaining)return
    a.follow(forward-reach,Math.max(0,b.speed*cos))
    return
  }

  // Пересечение двух лучей в координатах вдоль каждой полосы.
  // Расширяем конфликтный участок на полуширины обеих машин
  // и учитываем время, пока длинный хвост ещё занимает перекрёсток.
  const db=-side/sin,da=forward+cos*db
  const ra=a.l+(b.w+ac*a.w)/as,rb=b.l+(a.w+ac*b.w)/as
  const enter=da-ra,their=db-rb
  if(da+ra<0||db+rb<0||enter>38||their>38)return
  if(exit&&Math.abs(exit.turn)>.5&&enter>a.remaining||o.exit&&Math.abs(o.exit.turn)>.5&&their>b.remaining)return
  // Уже въехавший завершает манёвр. При равном времени приоритет
  // определяется номером, а не порядком обхода корзин или массива.
  if(their>0&&(b.speed<.25||enter<=0))return
  if(their<=0&&enter>0){a.follow(enter);return}
  const eta=enter/Math.max(a.speed,2),theirs=their/Math.max(b.speed,2)
  if(enter>0&&eta>(db+rb)/Math.max(b.speed,2)+.7)return
  if(Math.abs(eta-theirs)<.15?c.id<o.id:eta<theirs)return
  a.follow(enter)
}

// Ищем ось, по которой кузова разделены в начале и конце перемещения
// с одной и той же стороны. Для поворота добавляем стрелу дуги угла
// кузова. Обычная проверка лишь конечной позы пропускает срезание углов.
function blocked(a:Body,b:Box,x:number,z:number,u:number,v:number,y:number,arc:number){
  if(Math.abs(y-b.y)>=vertical&&Math.abs(a.y-b.y0)>=vertical)return false
  const dx=b.x0-a.x,dz=b.z0-a.z,ex=b.x-x,ez=b.z-z
  arc+=b.arc
  let before=-Infinity,after=-Infinity
  for(let k=0;k<4;k++){
    const s=k===0?a.u:k===1?-a.v:k===2?b.u0:-b.v0
    const t=k===0?a.v:k===1?a.u:k===2?b.v0:b.u0
    const old=b.l*Math.abs(s*b.u0+t*b.v0)+b.w*Math.abs(s*b.v0-t*b.u0)
    const next=b.l*Math.abs(s*b.u+t*b.v)+b.w*Math.abs(s*b.v-t*b.u)
    const start=s*dx+t*dz,end=s*ex+t*ez
    const g0=Math.abs(start)-old-a.l*Math.abs(s*a.u+t*a.v)-a.w*Math.abs(s*a.v-t*a.u)
    const g1=Math.sign(start)*end-next-a.l*Math.abs(s*u+t*v)-a.w*Math.abs(s*v-t*u)
    if(g0>=arc&&g1>=.06+arc)return false
    before=Math.max(before,g0)
    after=Math.max(after,g1)
  }
  // После внешнего удара разрешён выход из уже существующего контакта.
  return !(before<.06+arc&&after>=before)
}

export class Flow {
  private cells=new Map<number,Body>()
  private slots:Body[]=[]
  private observers:Box[]=[]

  begin(heroes:Focus[],buses:Focus[]=[]){
    this.cells.clear()
    let count=0
    for(const h of heroes)if(!h.riding)(this.observers[count++]??=new Box()).read(h)
    for(const bus of buses)(this.observers[count++]??=new Box()).read(bus)
    this.observers.length=count
  }

  add(i:number,car:Driver,remaining:number){
    const body=(this.slots[i]??=new Body()).read(car)
    body.car=car
    if(car.stop>0)body.speed=0
    body.limit=body.safe=Infinity
    body.remaining=remaining
    body.near.length=0
    const key=gridKey(Math.floor(car.x/cell),Math.floor(car.z/cell))
    body.link=this.cells.get(key)
    this.cells.set(key,body)
  }

  ahead(i:number){
    const a=this.slots[i]
    const x=Math.floor(a.x/cell),z=Math.floor(a.z/cell)
    for(const hero of this.observers)consider(a,hero)
    for(let ix=x-1;ix<=x+1;ix++)for(let iz=z-1;iz<=z+1;iz++){
      for(let b=this.cells.get(gridKey(ix,iz));b;b=b.link)
        if(b!==a)consider(a,b)
    }
    return a
  }

  move(i:number,x:number,z:number,y:number,u:number,v:number,turn:number){
    const a=this.slots[i],arc=(a.l+a.w)*turn*turn/8
    for(const b of a.near)if(blocked(a,b,x,z,u,v,y,arc))return false
    a.x=x;a.z=z;a.y=y;a.u=u;a.v=v;a.arc=arc
    return true
  }
}
