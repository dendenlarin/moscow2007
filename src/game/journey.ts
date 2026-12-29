import { bearing, distance, formatDistance, type Vec } from '../math.ts'
import { findPlaces, mkadRoute, type PlaceId } from '../world/places.ts'
import { followRoute, Router, type Guidance } from '../world/route.ts'
import type { RoadPoint } from '../world/roads.ts'
import type { Player } from './player.ts'

export const jobs: {
  title:string; category:string; text:string; stops:PlaceId[]
  pay:number; seconds?:number; stop?:boolean; ring?:boolean; careful?:boolean
}[]=[
  {title:'К началу спектакля',category:'Такси',text:'Забери пассажирку на Тверской и отвези к Новой сцене Большого театра. Остановись у отметки.',
    stops:['tverskaya','teatr'],pay:650,stop:true},
  {title:'Срочная печать',category:'Курьер',text:'Завези тираж афиш на Лубянку и к Васильевскому спуску. На разгрузке притормози.',
    stops:['teatr','lubyanka','kremlin'],pay:1200,seconds:360,stop:true},
  {title:'Вдоль реки',category:'Спринт',text:'Старт у стен Кремля. Пройди отметки у храма Христа Спасителя и на Крымском мосту.',
    stops:['quay','saviour','bridge'],pay:1650,seconds:290},
  {title:'Чёрный винил',category:'Хрупкий груз',text:'Вези пластинки из магазина на Арбате в студию на Пресне. За каждое серьёзное столкновение вычтут 250 ₽.',
    stops:['arbat','mid','ukraina','krasnya'],pay:2200,stop:true,careful:true},
  {title:'Последний поезд',category:'Ночное такси',text:'Пассажиры перепутали вокзалы. Помоги им доехать с Курского до площади трёх вокзалов.',
    stops:['kursk','kazan'],pay:1400,seconds:240,stop:true},
  {title:'Огни проспекта',category:'Спринт',text:'Выйди на Кутузовский проспект, пройди отметку у «Украины» и финишируй у Поклонной горы.',
    stops:['arbat','ukraina','victory'],pay:1900,seconds:300},
  {title:'От высотки до башни',category:'Марафон',text:'Соедини юго-запад и север Москвы через Воробьёвы горы, Тверскую и ВВЦ. Финиш у телецентра.',
    stops:['msu','hills','tverskaya','vdnh','ostankino'],pay:4800},
  {title:'Один круг',category:'МКАД',text:'Полный круг по МКАД по часовой стрелке со стартом на севере. Проходи створы каждые два километра. Время идёт с первого движения.',
    stops:['north','north'],pay:18000,ring:true},
  {title:'По Черёмушкам',category:'Прогулка',text:'От «Академической» мимо кинотеатра к ДАС. Спустись по Шверника, проедь мимо «Пирамиды» и возвращайся к метро через Вавилова. В пути около 6 км.',
    stops:['academy','ulan','das','pyramid','darwin','academy'],pay:2800},
  {title:'После сеанса',category:'Прогулка',text:'Выезжай из двора «Салюта» на Профсоюзную. Притормози у Дома книги и «Академкниги», а потом поезжай за покупками на Ферсмана. Около 2,4 км.',
    stops:['salut','knigi','akademkniga','fersmana'],pay:1450,stop:true},
  {title:'Дворы детства',category:'Прогулка',text:'От бассейна у Шверника поезжай вдоль четырёхэтажек. Притормози у старого фонаря и закончи прогулку у фонтана на Гримау. Дальше можно пешком.',
    stops:['basin','lantern','fountain'],pay:900,stop:true},
  {title:'После уроков',category:'Прогулка',text:'Забери ребят у «Севастопольца». От музея выезжай через двор к «Пирамиде». Купите мороженое в «Морозко» и возвращайтесь к колоннам «Новатора».',
    stops:['sevastopolets','heroes','pyramid','morozko','novator'],pay:1700,stop:true}
]

export const money=(n:number)=>Math.round(n).toLocaleString('ru-RU')+' ₽'
export const duration=(seconds:number)=>{
  const n=Math.max(0,Math.floor(seconds))
  return (n>=3600?Math.floor(n/3600)+':':'')+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}

export class Journey {
  readonly places: ReturnType<typeof findPlaces>
  private router:Router
  private hero:Player
  route:Guidance|null=null
  target:(Vec & {y?:number})|null=null
  label=''
  job=-1
  leg=0
  time=0
  moving=false
  fine=0
  records:Record<number,number>={}
  finishCount=0
  private refresh=0
  private away=0
  private lastCheck=0
  private gate=0
  private gatePoint=0
  private originLength=0
  private ringWarning=false
  private total=0
  get contract(){return jobs[this.job]}
  get remaining(){return (this.contract?.seconds??0)-this.time}
  get arrived(){
    const goal=this.target,m=this.hero.motion
    if(!goal)return false
    const radius=this.contract?.ring?26:'court' in goal?8:19
    if(distance(m,goal)>=radius)return false
    return goal.y===undefined||Math.abs(m.y-.09-goal.y)<2.8
  }
  get needStop(){return this.arrived && this.contract?.stop && this.hero.speedKmh>12}
  get meters(){return this.contract?.ring?this.total:this.route?.left??(this.target?distance(this.hero.motion,this.target):0)}
  get summary(){
    const job=this.contract
    if(!job)return this.label
    if(job.ring)return 'МКАД  ·  '+this.gate+' / '+Math.ceil(this.originLength/2000)
    return this.leg+' / '+(job.stops.length-1)+'  ·  '+this.label
  }
  constructor(hero:Player) {
    this.hero=hero
    this.router=new Router(hero.roads)
    this.places=findPlaces(hero.roads)
  }
  cancel(){
    this.route=this.target=null
    this.label=''
    this.job=-1
    this.leg=this.time=this.away=this.refresh=this.lastCheck=this.fine=0
    this.moving=false
  }
  mark(target:RoadPoint,label:string) {
    this.cancel()
    this.set(target,label)
  }
  private set(p:RoadPoint,label:string){
    this.target=p
    this.label=label
    this.away=this.refresh=this.lastCheck=0
    this.navigate()
  }
  private get departure(){
    const h=this.hero
    return !h.walking&&(this.leg>1||h.speedKmh>2)?h.motion.heading:undefined
  }
  preview(p:RoadPoint){return this.router.navigate(this.hero.motion,p,this.departure)}
  private navigate(){
    const p=this.hero.motion
    this.route=this.router.navigate(p,this.target!,this.departure)
    if(this.route)followRoute(p,this.route,this.hero.roads)
    this.refresh=this.route?1.35:5
    this.away=0
  }
  private nextGate(){
    const route=this.route!
    this.gate++
    const left=Math.max(0,this.originLength-2000*this.gate)
    while(route.points[this.gatePoint].left>left)this.gatePoint++
    this.target=route.points[this.gatePoint]
    this.label=left===0?'Финиш':'Створ '+this.gate
    this.ringWarning=false
  }
  start(index:number) {
    this.cancel()
    this.job=index
    const job=jobs[index]
    this.leg=1
    if(job.ring){
      this.route=mkadRoute(this.hero.roads,this.places[job.stops[0]].target)
      this.total=this.originLength=this.route.left
      this.gate=this.gatePoint=0
      this.nextGate()
    }else{
      const stop=this.places[job.stops[1]]
      this.set(stop.target,stop.title)
      // Направление линии во дворе произвольное. При старте заказа
      // ставим машину носом к выезду, не меняя курс на следующих остановках.
      if(this.hero.road.court!==undefined){
        const car=this.hero.motion
        const first=this.route?.points.find(p=>distance(car,p)>1)
        if(first)car.heading=bearing(car,first)
      }
    }
    this.hero.events.message(job.stop?'Остановись у отметки':job.ring?'Стартуй, когда будешь готов':'Проходи золотые отметки')
  }
  hit(strength:number){
    if(strength>=6 && this.contract?.careful && this.fine<this.contract.pay-200){
      this.fine+=250
      this.hero.events.message('Груз повреждён  −250 ₽')
    }
  }
  private finish(){
    const hero=this.hero
    const pay=this.contract.pay-this.fine
    const record=this.records[this.job]??Infinity
    hero.cash+=pay
    this.finishCount++
    this.records[this.job]=Math.min(record,this.time)
    const result=this.time<record && record<Infinity?'Рекорд':'Выполнено'
    hero.events.message(result+'  ·  '+duration(this.time)+'  +'+money(pay))
    this.cancel()
    hero.events.reward()
  }
  update(dt:number,onlineRace=false){
    const hero=this.hero,p=hero.motion,job=this.contract
    if(!this.target)return
    if(job && !this.moving && hero.speedKmh>2)this.moving=true
    if(this.moving)this.time+=dt
    if(job?.seconds && this.remaining<=0){
      this.cancel()
      hero.events.message('Время вышло. Повтори заезд в заказах')
      return
    }
    this.lastCheck-=dt
    this.refresh-=dt
    if(this.lastCheck>0)return
    this.lastCheck=.08
    if(!onlineRace && this.arrived && (!job||!hero.walking) && !this.needStop){
      if(!job){
        this.cancel()
        hero.events.message('Ты на месте')
        return
      }
      if(job.ring && this.gatePoint<this.route!.points.length-1){
        this.nextGate()
        hero.events.message('Створ пройден  ·  '+formatDistance(this.total)+' до финиша')
      }else if(!job.ring && this.leg<job.stops.length-1){
        const next=this.places[job.stops[++this.leg]]
        this.set(next.target,next.title)
        hero.events.message('Дальше  ·  '+next.title)
      }else {
        this.finish()
        return
      }
    }
    if(this.route){
      const offset=followRoute(p,this.route,hero.roads)
      if(job?.ring){
        this.total=this.route.left
        if(!this.ringWarning && (offset>80 || this.route.index>this.gatePoint+1)){
          this.ringWarning=true
          hero.events.message('Вернись к золотой отметке')
        }
        // К точке требуется подъехать. Не перескакиваем пропущенные створы.
        this.route.index=Math.min(this.gatePoint,this.route.index)
        return
      }
      this.away=offset>27?this.away+.08:0
    }
    if(this.refresh<=0 && (!this.route||this.away>.4))this.navigate()
  }
}
