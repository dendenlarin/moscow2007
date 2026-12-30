import type {StopPin,MapLine} from '../world/transit-map.ts'
import {elevation} from '../world/relief.ts'
import {probeHeight} from './topography.ts'
import {showProfile} from './profile.ts'
import type {Guidance} from '../world/route.ts'
import { clamp, dist2, distance, formatDistance, type Vec } from '../math.ts'
import type { Player } from '../game/player.ts'
import type { Journey } from '../game/journey.ts'
import { AddressBook, approach, cleanName, openAddresses, splitAddress, evidence, type AddressInfo } from '../world/addresses.ts'
import {inFeature,HAS_HEIGHT} from '../world/houses.ts'
import {HOUSE} from '../world/tiles.ts'
import { drivable, type RoadPoint } from '../world/roads.ts'
import type { Place } from '../world/places.ts'
import { Atlas,flag,font,gold,paintRoute,pointer } from './cartography.ts'
import { CityMap } from './city-map.ts'
import { $,button,escapeText,icon,label,show } from './icon.ts'

export function mapPanel(){
  return `
    <div class="city-map">
      <canvas id="big-map" aria-label="Схема дорог Москвы. Нажмите на улицу, чтобы выбрать цель"></canvas>
      <section id="map-panel" class="map-panel">
        <label class="search">${icon('find')}<input type="search" autocomplete="off" id="search" placeholder="Улица, дом или место" aria-label="Поиск по карте"></label>
        <div id="line-picker" hidden></div>
        <div id="map-roster" class="scroll" aria-label="Игроки на карте" hidden></div>
        <div id="map-list" class="scroll"></div>
      </section>
      <button id="transit" data-do="transit" title="Показать рейсы и станции" aria-pressed="false">${icon('transit',20)} Транспорт</button>
      <button id="relief" data-do="relief" title="Карта высот" aria-pressed="false" aria-label="Рельеф">${icon('relief',20)}<span>Рельеф</span></button>
      <div id="legend" hidden><div><span>Высота</span><strong id="height"></strong></div><i></i><div><span>110 м</span><span>180</span><span>255 м</span></div></div>
      <div class="map-tools">
        ${button('myself','locate','К машине')}${button('fit','full','Вся Москва')}
        ${button('zoomIn','plus','Приблизить')}${button('zoomOut','minus','Отдалить')}
        <button id="map-people" data-do="city-all" aria-controls="map-roster" aria-expanded="false" title="Показать всех игроков" aria-label="Показать всех игроков" hidden>${icon('friends')}<span id="map-player-count"></span></button>
      </div>
      <section id="destination" class="glass" hidden></section>
      <span class="scale" id="scale"></span>
      <div class="source">© Участники <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · 2009–2026 · <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noopener">CC BY-SA 2.0</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a> · © <a href="https://kontikimaps.ru/how-old/cities250/datasets/" target="_blank" rel="noopener">how-old-is-this.house</a>, 2024<span id="relief-source" hidden> · <a href="https://doi.org/10.5069/G9BV7DT1" rel="noopener" target="_blank">GEDTM30</a> · <a href="https://registry.opendata.aws/terrain-tiles/" rel="noopener" target="_blank">Skadi · USGS</a></span></div>
      <p class="map-tip">Выбери точку на карте</p>
    </div>
  `
}

type Anchor=Pick<Place,'target'|'title'|'view'>&{house?:AddressInfo;stop?:StopPin}
const normal=cleanName
const compact=()=>innerWidth<740 || innerHeight<500
export class BigMap {
  private atlas:Atlas
  private people:CityMap
  private hero:Player
  private journey:Journey
  private canvas:HTMLCanvasElement
  private ctx:CanvasRenderingContext2D
  private center:Vec
  private k=.123
  private ratio=1
  private wide=0
  private tall=0
  private shift=0
  private markers:{p:Vec;place:Anchor;width:number}[]=[]
  private lines?:MapLine[]
  private stops:StopPin[]=[]
  private results:Anchor[]=[]
  private dragging=false
  private pressed:Vec={x:0,z:0}
  private touch=new Map<number,Vec>()
  private search:HTMLInputElement
  private demand=false
  private preview:Guidance|null=null
  private probe?:Vec
  private book?:AddressBook
  private searching?:Promise<void>
  private unavailable=false
  private district={x:Infinity,z:Infinity}
  private delay?:number
  selected?:Anchor
  constructor(atlas:Atlas,hero:Player,j:Journey) {
    this.atlas=atlas
    this.hero=hero
    this.journey=j
    this.people=new CityMap(atlas,hero)
    this.center={x:hero.motion.x,z:hero.motion.z}
    this.canvas=$<HTMLCanvasElement>('big-map')
    this.ctx=this.canvas.getContext('2d',{alpha:false})!
    this.search=$<HTMLInputElement>('search')
    this.toggleRelief(this.atlas.relief)
    this.search.addEventListener('focus',()=>{this.people.close();this.ensureBook();this.list()})
    this.search.addEventListener('input',()=>{this.ensureBook();this.list()})
    this.search.addEventListener('keydown',async e=>{
      if(e.key!=='Enter')return
      e.preventDefault()
      const current=this.search.value
      if(!this.lines&&splitAddress(current).no)await this.searching
      if(this.canvas.isConnected&&this.search.value===current&&this.results.length)this.choose(this.results[0],true)
    })
    this.canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      this.zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0027),this.cursor(e))
    },{passive:false})
    this.canvas.addEventListener('pointerdown',e=>{
      const p=this.cursor(e)
      this.search.blur()
      if(compact()){this.people.close();show('map-list',false)}
      this.canvas.setPointerCapture(e.pointerId)
      this.pressed=p
      this.dragging=!!this.touch.size
      this.touch.set(e.pointerId,p)
    })
    this.canvas.addEventListener('pointermove',e=>{
      const prev=this.touch.get(e.pointerId)
      if(!prev){
        if(this.atlas.relief)this.readHeight(this.worldPoint(this.cursor(e)))
        return
      }
      const p=this.cursor(e)
      if(dist2(p,this.pressed)>36)this.dragging=true
      const other=[...this.touch.values()].find(v=>v!==prev)
      if(other){
        const d=distance(prev,other)
        if(d>8)this.zoom(distance(p,other)/d,other)
      }else if(this.dragging) {
        this.center.x-=(p.x-prev.x)/this.k
        this.center.z-=(p.z-prev.z)/this.k
        this.bound()
        this.queue()
      }
      this.touch.set(e.pointerId,p)
    })
    this.canvas.addEventListener('pointerleave',()=>this.readHeight())
    this.canvas.addEventListener('pointerup',e=>{
      if(this.touch.delete(e.pointerId)&&!this.dragging)this.pick(this.cursor(e))
    })
    this.canvas.addEventListener('pointercancel',e=>this.touch.delete(e.pointerId))
    this.canvas.addEventListener('lostpointercapture',e=>this.touch.delete(e.pointerId))
    this.resize()
    this.list()
    if(compact())show('map-list',false)
    const metroLine=atlas.trip.ride.metroRide?.train.from.line??atlas.trip.station?.line
    const route=hero.inMetro?'М'+(metroLine??6):atlas.trip.ride.route
    if((hero.inMetro||route)&&!this.atlas.relief)
      this.setLines(true,atlas.lines.findIndex(l=>l.number===route))
    else if(j.target && j.job<0){
      const road=this.atlas.roads.stop(j.target,100,j.target.y)
      if(road)this.choose({target:road,title:j.label})
    }
  }
  private toggleRelief(v:boolean){
    this.atlas.relief=v
    $('relief').setAttribute('aria-pressed',String(v))
    show('legend',v)
    show('relief-source',v)
    if(this.selected){
      this.profile()
      if(v)this.frameProfile()
    }
  }
  private profile(){
    const root=$('road-profile')
    root.hidden=true
    this.preview=null
    this.probe=undefined
    if(!this.atlas.relief||!this.selected||this.atlas.net.racing)return
    const route=this.journey.preview(this.selected.target)
    if(!route||route.left<35)return
    this.preview=route
    showProfile(root,this.atlas.roads,route,p=>{this.probe=p;this.queue()})
  }
  /** Для длинного маршрута оставляем видимыми оба конца и точку графика. */
  private frameProfile(){
    if(!this.preview||this.selected?.house)return
    const side=compact()&&innerWidth>650,phone=innerWidth<=650
    const panel=$('map-panel')
    const l=phone?28:panel.offsetLeft+panel.offsetWidth+36
    const r=phone?this.wide-66:$('legend').offsetLeft-16
    const t=phone?143:40,b=(side?this.tall-25:$('destination').offsetTop)-26
    if(b-t<80||r-l<120)return
    const {points}=this.preview
    let x=Infinity,z=Infinity,x1=-Infinity,z1=-Infinity
    for(const p of points){
      x=Math.min(x,p.x);z=Math.min(z,p.z)
      x1=Math.max(x1,p.x);z1=Math.max(z1,p.z)
    }
    this.k=clamp(Math.min((r-l)/(x1-x||1),(b-t)/(z1-z||1)),.005,2.1)
    this.center={x:(x+x1)*.5+(this.wide+2*this.shift-l-r)*.5/this.k,
      z:(z+z1)*.5+(this.tall-t-b)*.5/this.k}
  }
  private readHeight(p:Vec=this.selected?.target??this.center){
    if(!this.atlas.relief)return
    const h=p===this.selected?.target?elevation(p.x,p.z)+this.selected.target.y:probeHeight(p.x,p.z)
    label('height','≈ '+Math.round(h)+' м')
  }
  private ensureBook(){
    if(this.lines||this.book||this.searching)return
    this.unavailable=false
    this.searching=openAddresses().then(book=>{this.book=book}).catch(()=>{this.unavailable=true})
      .finally(()=>{
        this.searching=undefined
        if(this.canvas.isConnected&&(!compact()||this.search===document.activeElement))this.list()
      })
  }

  private survey(){
    if(this.k<=.62 || dist2(this.district,this.center)<220**2)return
    if(this.delay)clearTimeout(this.delay)
    this.delay=window.setTimeout(()=>{
      if(!this.canvas.isConnected || this.k<=.62)return
      this.district={...this.center}
      void this.atlas.districts.load(this.district,Math.min(990,Math.max(500,this.wide*.53/this.k)))
        .then(()=>{if(this.canvas.isConnected)this.queue()}).catch(()=>{})
    },100)
  }

  private cursor(e:MouseEvent){
    const bounds=this.canvas.getBoundingClientRect()
    return {x:e.clientX-bounds.left-this.wide*.5-this.shift,z:e.clientY-bounds.top-this.tall*.5}
  }
  private worldPoint(p:Vec){
    return {x:this.center.x+p.x/this.k,z:this.center.z+p.z/this.k}
  }
  private from(p:Vec){return {x:(p.x-this.center.x)*this.k,z:(p.z-this.center.z)*this.k}}
  private bound(){
    const [x,z,r,b]=this.atlas.roads.meta.bounds
    this.center.x=clamp(this.center.x,x,r)
    this.center.z=clamp(this.center.z,z,b)
  }
  private pick(p:Vec){
    if(this.lines){
      // На разных сторонах одной улицы остановки могут стоять ближе двух значков.
      let best:Anchor|undefined,near=16**2
      for(const m of this.markers){
        const d=dist2(p,m.p)
        if(d<near){best=m.place;near=d}
      }
      if(best)return this.choose(best)
    }
    for(const {p:o,place,width} of this.markers){
      if(dist2(p,o)<17**2 || (width && p.x>=o.x && p.x<o.x+width && Math.abs(p.z-o.z)<14)){
        return this.choose(place)
      }
    }
    const g=this.atlas.roads
    const center=this.worldPoint(p)
    if(this.k>.62){
      for(const f of this.atlas.districts.at(center.x,center.z)){
        const home=f.house
        if(f.kind!==HOUSE||!home?.no||!inFeature(f,center.x,center.z))continue
        const a=approach(g,{...home,x:f.x,z:f.z,height:home.flags&HAS_HEIGHT?f.height:0})
        if(a)return this.choose(a)
      }
    }
    const target=g.stop(center,clamp(35/this.k,130,1400))
    if(!target){
      label('destination','Вблизи нет дорог. Выбери точку у улицы')
      show('destination',true)
      this.selected=undefined
      this.preview=null
      this.queue()
      return
    }
    this.choose({title:target.court!==undefined?'Дворовый проезд':g.name(target.id)||'Точка на карте',target})
  }
  private setLines(active:boolean,i=-1){
    const select=$('line-picker')
    show('line-picker',active)
    $('transit').setAttribute('aria-pressed',String(active))
    this.search.placeholder=active?'Остановка или номер':'Улица, дом или место'
    this.search.value=''
    const all=active?this.atlas.lines:[]
    this.lines=active?(all[i]?[all[i]]:all):undefined
    this.stops=this.lines?.flatMap(l=>l.stops)??[]
    select.innerHTML=active?['Все',...all.map(l=>l.number)].map((name,k)=>
      '<button data-do="line" data-i="'+(k-1)+'" style="--ink:'+(all[k-1]?.color??gold)+'" aria-pressed="'+(k-1===i)+'" title="'+(all[k-1]?.title??'Все линии')+'">'+name+'</button>').join(''):''
    this.selected=undefined
    this.preview=null
    this.probe=undefined
    show('destination',false)
    if(active){
      // Вне района маршрутов начинаем с ближайшего участка, в районе оставляем текущий масштаб.
      if(!this.stops.some(s=>dist2(s,this.center)<(Math.min(this.wide,this.tall)*.36/this.k)**2)){
        const p=this.hero.motion
        const closest=this.stops.reduce<StopPin|undefined>((a,b)=>a&&dist2(a,p)<dist2(b,p)?a:b,undefined)
        if(closest){this.center={x:closest.x,z:closest.z};this.k=.106}
      }
    }
    this.list()
    if(compact())show('map-list',false)
  }
  private list(){
    if(this.lines){
      const q=normal(this.search.value),p=this.hero.motion
      const rows=this.stops.filter(s=>!s.entrance&&normal(s.title).includes(q))
        .sort((a,b)=>dist2(a,p)-dist2(b,p))
      this.results=rows.map(stop=>({title:stop.title,target:stop.target,stop}))
      const list=$('map-list')
      list.innerHTML=rows.map((s,i)=>'<button data-do="select" data-i="'+i+'"><b class="service-number" style="--ink:'+s.color+'">'+s.number+'</b><span>'+escapeText(s.label)+'</span><small>'+formatDistance(distance(p,s))+'</small></button>').join('')||
        '<p class="no-matches">Нет остановок. Выбери все линии или сократи запрос.</p>'
      list.scrollTop=0
      show('map-list',true)
      return
    }
    const query=normal(this.search.value)
    const g=this.atlas.roads
    this.results=this.atlas.places.filter(p=>!query||normal(p.title).includes(query)||
      p.view&&normal(p.view.name+' '+p.view.aliases).includes(query))
    if(query){
      // Точное название приоритетнее совпадения в описании соседней достопримечательности.
      const rank=(name:string)=>name===query?0:name.startsWith(query)?1:name.includes(query)?2:3
      this.results.sort((a,b)=>rank(normal(a.title))-rank(normal(b.title)))
      const ids=g.meta.names.map((n,i)=>({n:normal(n),i}))
        .filter(row=>row.n.includes(query)).sort((a,b)=>a.n.indexOf(query)-b.n.indexOf(query)||a.n.length-b.n.length).slice(0,40)
      if(ids.length){
        const found=new Map<number,{distance:number;i:number}>()
        const entries=new Set(ids.map(row=>row.i))
        const hero=this.hero.motion
        for(let i=0;i<g.a.length;i++) {
          const key=g.title[i]
          if(!entries.has(key)||!drivable(i,g.attr[i]))continue
          const a=g.a[i],d=(g.x[a]-hero.x)**2+(g.z[a]-hero.z)**2
          if((found.get(key)?.distance??Infinity)>d)found.set(key,{distance:d,i})
        }
        for(const row of ids){
          const best=found.get(row.i)
          if(best)this.results.push({title:g.name(best.i),target:g.point(best.i,.5)})
        }
      }
    }
    const number=splitAddress(this.search.value).no
    if(query&&this.book){
      const homes:Anchor[]=[]
      for(const info of this.book.search(this.search.value,this.hero.motion,number?24:12)){
        const item=approach(g,info)
        if(item)homes.push(item)
      }
      this.results=number?[...homes,...this.results]:[...this.results,...homes]
    }
    const result=$('map-list')
    const rows=this.results.map((v,i)=>`<button data-do="select" data-i="${i}">${icon(v.house||'key' in v?'pin':'map',17)}
      <span>${escapeText(v.title)}</span><small>${formatDistance(distance(v.target,this.hero.motion))}</small></button>`)
    result.innerHTML='<div class="small-heading">'+(query?'Результаты':'Поездки по городу')+'</div>'+
      (rows.join('')||'<p class="no-matches">'+(this.searching?'Загружаем адреса…':this.unavailable?'Нет связи со справочником. Доступны улицы и места.':'Нет совпадений. Попробуй часть названия')+'</p>')
    result.scrollTop=0
    show('map-list',true)
  }
  private choose(place:Anchor,focus=false){
    this.search.blur()
    this.selected=place
    if(compact())show('map-list',false)
    const g=this.atlas.roads,where=this.journey
    const name=place.target.court!==undefined?'Дворовый проезд':g.name(place.target.id)
    const house=place.house
    const d=place.stop&&distance(place.target,place.stop)
    const {stop}=place,trip=this.atlas.trip
    const ride=stop?.station?trip.stationChoice(stop.station):
      stop?.berth&&trip.ride.route===stop.number?{
        ok:true,facts:'Выйти здесь',
        note:'За ней — '+stop.berth.after+'. Чтобы выйти раньше, нажми E.'
      }:undefined
    const about=ride??(house?evidence(house):place.stop?{
      facts:d&&d>=5?'От дороги до точки около '+formatDistance(d):'У обочины',
      note:place.stop.note
    }:place.view)
    $('destination').innerHTML=`
      <div class="destination-title">
        ${icon('pin',22)}
        <div><h3>${escapeText(place.title)}</h3><span>${name&&name!==place.title&&name!==house?.street?escapeText(name)+' · ':''}${formatDistance(distance(this.hero.motion,place.target))} по прямой · <span class="height-detail">≈ ${Math.round(elevation(place.target.x,place.target.z)+place.target.y)} м над уровнем моря</span></span></div>
        ${button('unselect','close','Убрать отметку')}
      </div>
      ${about?'<div class="history"><b>'+escapeText(about.facts)+'</b><small>'+escapeText(about.note)+'</small></div>':''}
      <div id="road-profile" hidden></div>
      ${!ride&&where.job>=0?'<p class="warning">При смене цели текущий заказ прервётся</p>':''}
      ${this.atlas.net.racing?'<p class="warning">Во время заезда следуй к золотым отметкам</p>':`
      <div class="map-actions"><button data-do="route" class="primary" ${ride&&!ride.ok?'disabled':''}>${icon('go',18)} ${ride?'Доехать':'Маршрут'}</button>
      <button data-do="teleport" class="secondary">${icon('bolt',16)} Перенестись</button></div>
      ${this.atlas.net.connected&&this.atlas.net.code?'<button data-do="pin" class="secondary">'+icon('friends',17)+' Точка встречи для комнаты</button>':''}
      ${where.target&&where.job<0?'<button data-do="cancel" class="plain">Убрать маршрут</button>':''}`}`
    show('destination',true)
    this.profile()
    if(focus){
      this.center=house?{x:(house.x+place.target.x)*.5,z:(house.z+place.target.z)*.5}:{x:place.target.x,z:place.target.z}
      if(place.stop)this.center={x:(place.stop.x+place.target.x)/2,z:(place.stop.z+place.target.z)/2}
      this.k=house?clamp(Math.min(this.tall*.38,this.wide*.52)/(80+distance(house,place.target)),.68,2.12):Math.max(this.k,.4)
      this.frameProfile()
    }
    this.queue()
  }
  action(type:string,i:number){
    switch(type){
      case 'city-all':{
        const view=this.people.toggle(this.wide-2*this.shift,this.tall)
        if(view){this.center=view.center;this.k=view.k}
        break
      }
      case 'city-player':{
        const p=this.people.select(i)
        if(p){this.center=p;this.k=Math.max(.4,this.k)}
        if(compact()){this.people.close();show('map-list',false)}
        break
      }
      case 'transit':{
        this.people.close()
        if(this.atlas.relief)this.toggleRelief(false)
        this.setLines(!this.lines)
        break
      }
      case 'line':this.people.close();this.setLines(true,i);break
      case 'relief':
        if(this.lines)this.setLines(false)
        this.toggleRelief(!this.atlas.relief)
        break
      case 'myself':this.center={x:this.hero.motion.x,z:this.hero.motion.z};this.k=.29;break
      case 'fit':{
        const [l,t,r,b]=this.atlas.roads.meta.bounds
        this.center={x:(l+r)*.5,z:(b+t)*.5}
        this.k=Math.min((this.wide-this.shift*2)/(r-l),this.tall/(b-t))*.94
        break
      }
      case 'zoomIn':this.zoom(1.56);break
      case 'zoomOut':this.zoom(1/1.56);break
      case 'select':if(this.results[i])this.choose(this.results[i],true);break
      case 'unselect':this.selected=undefined;this.preview=null;show('destination',false);break
    }
    this.queue()
  }
  zoom(factor:number,p:Vec={x:0,z:0}) {
    const world=this.worldPoint(p)
    this.k=clamp(this.k*factor,.005,3.8)
    this.center={x:world.x-p.x/this.k,z:world.z-p.z/this.k}
    this.bound()
    this.queue()
  }
  resize() {
    this.ratio=Math.min(1.7,devicePixelRatio||1)
    this.wide=this.canvas.clientWidth;this.tall=this.canvas.clientHeight
    this.canvas.width=Math.round(this.wide*this.ratio)
    this.canvas.height=Math.round(this.tall*this.ratio)
    this.shift=compact() && innerWidth<=650?0:$('map-panel').clientWidth*.5+14
    if(compact() && document.activeElement!==this.search)show('map-list',false)
    else show('map-list',true)
    this.queue()
  }
  queue(){
    if(this.demand)return
    this.demand=true
    requestAnimationFrame(()=>{
      this.demand=false
      if(this.canvas.isConnected)this.draw()
    })
  }
  private draw(){
    const ctx=this.ctx,r=this.ratio,w=this.wide,h=this.tall
    ctx.setTransform(r,0,0,r,(w*.5+this.shift)*r,h*.5*r)
    this.survey()
    this.readHeight()
    this.atlas.base(ctx,this.center,w+this.shift*2,h,this.k,false,this.selected?.house)
    paintRoute(ctx,this.center,this.k,this.preview??this.journey.route)
    const player=this.from(this.hero.motion)
    this.markers.length=0
    if(this.lines){
      ctx.save()
      ctx.scale(this.k,this.k)
      ctx.translate(-this.center.x,-this.center.z)
      ctx.lineWidth=4/this.k
      ctx.lineJoin='round'
      for(const line of this.lines){
        ctx.beginPath()
        for(const q of line.path)ctx.lineTo(q.x,q.z)
        ctx.strokeStyle=line.color
        ctx.stroke()
      }
      ctx.restore()
    }
    ctx.textAlign='left'
    ctx.font='800 13px '+font
    ctx.lineJoin='round'
    for(const place of this.lines?this.stops:this.atlas.places){
      const stop='entrance' in place?place:undefined
      if(stop?.entrance&&this.k<.48)continue
      const o=this.from(stop??place.target)
      if(Math.abs(o.x)>w*.5+this.shift||Math.abs(o.z)>h/2 || !stop&&dist2(o,player)<18**2)continue
      if(this.markers.some(q=>dist2(q.p,o)<(stop?9:18)**2))continue
      const title=stop?.label??place.title
      const width=ctx.measureText(title).width+18
      const visible=!stop?.entrance&&(!stop||this.k>.052||!!stop.station)&&
        !this.markers.some(q=>Math.abs(o.z-q.p.z)<26 && o.x-q.p.x<q.width+7 && q.p.x-o.x<width+7)
      ctx.beginPath();ctx.arc(o.x,o.z,stop?.entrance?4:5.3,0,Math.PI*2)
      ctx.fillStyle=stop?.color??'#ffcb6b';ctx.fill()
      ctx.strokeStyle='#131b21';ctx.lineWidth=2.6;ctx.stroke()
      if(visible) {
        ctx.lineWidth=4
        ctx.strokeText(title,o.x+10,o.z+5)
        ctx.fillStyle='#fff9eb';ctx.fillText(title,o.x+10,o.z+5)
      }
      this.markers.push({p:o,place:stop?{title:stop.title,target:stop.target,stop}:place,width:visible?width:0})
    }
    if(this.selected?.stop){
      const a=this.from(this.selected.stop),b=this.from(this.selected.target)
      ctx.save()
      ctx.strokeStyle='#fff5d8';ctx.lineWidth=2.4
      ctx.setLineDash([3,5])
      ctx.beginPath();ctx.moveTo(a.x,a.z);ctx.lineTo(b.x,b.z);ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath();ctx.arc(a.x,a.z,9,0,Math.PI*2);ctx.stroke()
      ctx.restore()
    }
    const dest=this.selected?.target ?? this.journey.target
    if(dest){
      const pt=this.from(dest)
      flag(ctx,pt.x,pt.z,1.3)
    }
    this.people.draw(ctx,p=>this.from(p),player,w-2*this.shift,h,this.markers,dest?this.from(dest):undefined)
    pointer(ctx,player.x,player.z,this.hero.motion.heading)
    if(this.preview&&this.probe){
      const q=this.from(this.probe)
      ctx.beginPath();ctx.arc(q.x,q.z,6,0,Math.PI*2)
      ctx.fillStyle='#fff';ctx.fill()
      ctx.strokeStyle='#352715';ctx.lineWidth=2;ctx.stroke()
    }
    const sc=[10,20,50,100,200,500,1000,2000,5000,10000,20000].find(n=>n*this.k>=52)??20000
    label('scale',sc>=1000?sc/1000+' км':sc+' м')
    $('scale').style.width=sc*this.k+'px'
    const tip=document.querySelector<HTMLElement>('.map-tip')!
    tip.textContent=this.lines?'Выбери остановку или вход в метро':'Выбери точку на карте'
    tip.hidden=this.atlas.relief||!!this.selected||!$('destination').hidden
  }
}
