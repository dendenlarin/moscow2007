import './ui/style.css'
import './ui/menu.css'
import { readData,unpack } from './assets.ts'
import { approach,openAddresses } from './world/addresses.ts'
import { Relief,setRelief,type Shore } from './world/relief.ts'
import type {AccessData} from './world/access.ts'
import { Roads,type RoadPoint } from './world/roads.ts'
import { CityData,type Catalog } from './world/tiles.ts'
import { clamp,dist2,ease,mix,project } from './math.ts'
import { Materials } from './render/materials.ts'
import type {TowerData} from './render/towers.ts'
import { Fleet } from './render/fleet.ts'
import { Stage } from './render/stage.ts'
import { Actors } from './render/actors.ts'
import { Guide,Rain } from './render/guide.ts'
import { StreetTransit } from './game/street-transit.ts'
import { metroTrees } from './render/metro-trees.ts'
import { registerDeepMouths } from './world/metro-deep-doors.ts'
import {garageTurn} from './world/rio-deck.ts'
import { registerMouths } from './world/metro-south.ts'
import { Commute } from './game/commute.ts'
import { MetroActors } from './render/metro-actors.ts'
import { seesStreet } from './render/metro-camera.ts'
import { Player } from './game/player.ts'
import { Traffic } from './game/traffic.ts'
import { Input } from './game/inputs.ts'
import { Sound } from './game/sound.ts'
import { jobs,Journey } from './game/journey.ts'
import { Save,defaults } from './game/save.ts'
import { hasRadio } from './game/radio.ts'
import { Hud,cameras } from './ui/hud.ts'
import { Atlas } from './ui/cartography.ts'
import { Menu,densities,times,type Page } from './ui/menu.ts'
import { $,label,show } from './ui/icon.ts'
import { chooseName,FriendLabels } from './ui/online.ts'
import { CityRoster } from './ui/city-roster.ts'
import { Online } from './net/client.ts'
import { session } from './net/session.ts'

function progress(text:string,n:number) {
  label('message',text)
  $('percent').style.width=n+'%'
  show('reload',false)
  show('progress',true)
  show('loading',true)
}
function failure(e:unknown){
  show('loading',true)
  show('progress',false)
  show('reload',true)
  $('reload').onclick=()=>location.reload()
  const msg=e instanceof Error?e.message:String(e)
  label('message',/WebGL|context/i.test(msg)?
    'Нужна поддержка WebGL 2. Включи аппаратное ускорение в браузере и открой игру снова.':
    'Не загрузился город. '+msg)
  console.error(e)
}
async function start(){
  const [roads,world,mat,terrain,banks,towers]=await Promise.all([
    Promise.all([unpack('map/roads.bin'),readData<AccessData>('map/access.bin')])
      .then(([bytes,access])=>{progress('Прокладываем улицы…',33);return new Roads(bytes,access)}),
    readData<Catalog>('map/catalog.json').then(c=>new CityData(c)),
    Materials.load(),
    unpack('map/relief.bin'),
    readData<Shore[]>('map/banks.bin'),
    readData<TowerData>('map/towers.bin')
  ])
  const model=new Relief(terrain,banks)
  roads.applyRelief(model)
  setRelief(model)
  progress('Готовим машины…',56)
  const save=new Save(),s=save.settings
  const center=roads.place(project(55.7621,37.6053),'Тверская улица')
  const hero=new Player(roads,world,save.spawn(roads,center))
  const p=hero.motion
  const j=new Journey(hero)
  save.restore(hero,j)
  const query=new URLSearchParams(location.search),invited=new URLSearchParams(location.hash.slice(1)).has('room')
  const startAt=query.get('place')
  const arrival=!invited&&startAt&&Object.hasOwn(j.places,startAt)?j.places[startAt as keyof typeof j.places]:undefined
  const address=!invited&&!arrival?query.get('address')?.trim():''
  let home:ReturnType<typeof approach>
  if(address&&address.length<=128){
    try{
      const info=(await openAddresses()).exact(address,center)
      if(info)home=approach(roads,info)
    }catch{ /* Сбой адресного указателя не мешает обычной поездке. */ }
  }
  // Создаём контекст после ожидания адреса. До следующего await успеем
  // подписаться на потерю и восстановление графики.
  const canvas=$<HTMLCanvasElement>('game')
  const stage=new Stage(canvas,world,roads,mat,towers)
  stage.mode=s.camera
  stage.chase.invertMouseY=s.invertMouseY
  stage.zoom=s.zoom
  stage.daytime(s.minutes)
  stage.rain=Number(s.rain)
  if(s.quality!=='auto')stage.setQuality(s.quality)
  const spawn=arrival??home
  if(spawn)hero.teleport(spawn.target)
  if(arrival?.key==='rioParking')p.heading=garageTurn-Math.PI
  const trip=new Commute(hero)
  const mouths=registerMouths(model,trip.metro.stations)
  registerDeepMouths(model,trip.metro.stations)
  const sharedEntries=new Set([...mouths.values()].map(p=>p.e))
  for(const s of trip.metro.stations)if(s.plan||s.id==='vladykino')for(const e of s.entrances)sharedEntries.add(e)
  stage.city.blocksMetroView=metroTrees(trip.metro.entrances,mouths)
  const metroStart=!invited&&!spawn&&trip.start(query.get('metro')??'',query.get('to'),Number(query.get('entrance')))
  let underground:MetroActors|undefined
  const traffic=new Traffic(roads)
  const kind=query.get('transit')
  const transitStart=!invited&&!spawn&&!metroStart&&(kind==='tram'||kind==='bus'||kind==='van')
  if(transitStart){
    if(kind==='tram')hero.teleport(j.places.tram.target)
    else{
      const vehicle=traffic.buses.first(kind)
      const stop=vehicle&&roads.stop(vehicle,80,0)
      if(stop)hero.teleport(stop)
    }
  }
  trip.street=new StreetTransit(hero,world,stage.city,traffic)
  traffic.density=s.traffic
  traffic.transitOnly=transitStart&&!s.traffic
  const fleet=new Fleet(stage)
  const actors=new Actors(stage),guide=new Guide(stage,roads),rain=new Rain(stage)
  const net=new Online(hero,traffic,s)
  const tags=new FriendLabels()
  const atlas=new Atlas(roads,world,j,net,trip,traffic.buses)
  const roster=new CityRoster(atlas,hero)
  const hud=new Hud(atlas)
  const menu=new Menu(stage,hero,atlas,j,save)
  const sound=new Sound(s)
  const input=new Input()
  let prev=performance.now(),acc=0,saveIn=10
  let paused=false,loading=true,lost=false,hiddenHud=false,buffering=false
  let background=document.hidden
  let pauseAfterRestore=false
  const persist=()=>{
    save.write(hero,j,net.localWeather)
    saveIn=10
  }
  hero.events.message=text=>hud.message(text)
  hero.events.hit=n=>{
    stage.shake=Math.min(n*.025,.62)
    hud.hit(n)
    sound.impact(n)
    j.hit(n)
  }
  hero.events.reward=persist
  world.onError=()=>hud.message('Повторяем загрузку квартала')
  void atlas.load().then(()=>menu.map?.resize()).catch(()=>hud.message('Обзорная карта загружена без парков и рек'))
  const draw=(dt=0,snap=false)=>{
    if(lost||pauseAfterRestore)return
    const rear=input.keys.has('KeyV')
    let camera=stage.camera
    // Пока едем по тоннелю или стоим на платформе, город не запрашиваем.
    const door=hero.walking&&!hero.riding&&trip.floor?.zone!=='platform'?trip.paths.closest(p):undefined
    const near=door&&Math.abs(door.y-trip.y)<7.5?door:undefined
    const open=near&&sharedEntries.has(near.entry)&&dist2(near,p)<(hero.inMetro?24:11)**2&&
      (!hero.inMetro||seesStreet(near,p,trip.y))
    const opening=open&&near&&stage.city.readyAt(near)?near:undefined
    if(hero.inMetro&&near&&!opening)stage.warmStreet(p)
    if(!hero.inMetro||opening){
      stage.carKind=hero.riding?trip.ride.kind==='van'?'van':'bus':hero.vehicle.kind
      // Ракурс с правой стороны: из точки строго за первым вагоном виден только второй.
      const focus=hero.riding?{x:p.x,z:p.z,y:p.y,heading:p.heading-.72,speed:p.speed}:
        hero.inMetro?{x:p.x,z:p.z,y:0,heading:p.heading,speed:p.speed}:p
      stage.chase.traffic=hero.riding?undefined:traffic
      stage.frame(focus,dt,hero.walking&&!hero.riding,snap,rear)
      actors.update(hero,traffic,dt,net,trip.ride.kind==='tram'?trip.ride.id:undefined)
      fleet.update(p,net.active?net.time*.001:stage.clock)
      guide.update(p,stage,j)
      rain.update(p,stage)
    }
    if(hero.inMetro||opening){
      underground??=new MetroActors()
      camera=underground.draw(stage,trip,net,dt,rear,opening)
    }else{
      if(!near&&underground){underground.leave();underground=undefined}
      stage.draw()
    }
    if(!hiddenHud){
      hud.draw(hero,j,traffic,stage,s,dt,stage.yaw+(rear?Math.PI:0),snap,trip)
      hud.sound(s,sound.active)
      tags.draw(net,hero,stage,camera)
    }
  }
  const screen=(page:Page|null,snap=false)=>{
    const leavingGarage=menu.page==='garage'&&page!=='garage'
    input.clear()
    menu.open(page)
    if(hiddenHud)show('hud',false)
    sound.pause(!!page||pauseAfterRestore||background)
    prev=performance.now()
    acc=0
    if(!loading&&(snap||!page||leavingGarage))draw(0,snap)
    if(!loading)persist()
  }
  // Квартал и графика могут стать готовы в любом порядке. До этого
  // сохраняем экран загрузки и не возобновляем звук и движение.
  const finishLoading=()=>{
    loading=false
    prev=performance.now()
    if(lost)return
    show('loading',false)
    if(pauseAfterRestore){
      pauseAfterRestore=false
      show('reload',false)
      screen('pause',true)
    }
  }
  const move=async(dest:RoadPoint,job=-1,h?:number)=>{
    if(loading)return
    loading=true
    input.clear()
    sound.pause(true)
    if(!lost)progress('Загружаем квартал…',33)
    const previous=hero.road
    try{
      await stage.city.prepare(dest)
      j.cancel()
      if(hero.inMetro)underground?.leave()
      trip.reset()
      hero.teleport(dest)
      if(h!==undefined)p.heading=h
      if(job===4&&!net.code)s.minutes=22*60+17
      if(job!==-1)j.start(job)
      hero.wanted=0
      stage.daytime(s.minutes)
      if(!net.active)traffic.reset(p)
      else net.transmit(true)
      if(!lost)progress('Выезжаем…',94)
      screen(null)
      draw(0,true)
      persist()
    }catch(error){
      console.warn('Переезд не удался',error)
      await stage.city.prepare(previous)
      screen(null)
      hud.message('Не удалось загрузить место. Попробуй ещё раз')
    }finally{
      finishLoading()
    }
  }
  const room=session(net,hero,traffic,j,hud,menu,move,()=>screen(null),()=>draw(0,true),failure)
  const exitMetro=async(e:NonNullable<typeof trip.exit>)=>{
    loading=true
    input.clear()
    sound.pause(true)
    progress('Выходим в город…',42)
    try{
      await stage.city.prepare(e.outside)
      trip.leave(e)
      underground?.leave()
      if(!net.active)traffic.reset(p)
      else net.transmit(true)
      stage.shadowDirty=true
      draw(0,true)
      persist()
    }catch(error){
      if(!hero.inMetro)throw error
      console.warn('Не загрузился выход',error)
      hud.message('Не получилось загрузить квартал. Попробуй ещё раз')
    }finally{
      acc=0
      finishLoading()
      sound.pause(lost||menu.visible||background)
    }
  }
  const reset=()=>{
    if(hero.inMetro){void move(hero.road).catch(failure);return}
    trip.reset()
    hero.reset()
    input.clear()
    stage.shake=0
    draw(0,true)
    hud.message('Машина на дороге')
  }
  const zoom=(delta:number)=>{
    if(menu.map)menu.map.zoom(delta<0?1.38:.72)
    else if(!menu.visible)stage.zoom=s.zoom=clamp(stage.zoom+delta,.62,1.8)
  }
  const action=(type:string,i=-1)=>{
    if(lost||loading)return
    if((hero.inMetro||hero.riding)&&['garage','buy'].includes(type)){
      if(menu.visible)screen(null)
      hud.message('Гараж доступен на улице · R к машине')
      return
    }
    if(net.driver&&['jobs','garage','begin','buy','teleport','nearby','reset','race','race-academy'].includes(type)){
      if(menu.visible)screen(null)
      hud.message('Сначала выйди из машины друга · E')
      return
    }
    if(net.racing&&['jobs','garage','begin','buy','cancel','teleport','route','pin','nearby','reset','interact'].includes(type)){
      if(menu.visible)screen('online')
      else hud.message('Сейчас идёт спринт · L')
      return
    }
    const changeWeather=['time','rain','clock'].includes(type)
    if(net.active&&(type==='traffic'||changeWeather&&!net.common&&!net.owner)){
      if(menu.visible)screen('online')
      else hud.message(type==='traffic'?'Трафик общий для всех':'Погоду и время выбирает создатель комнаты')
      return
    }
    switch(type){
      case 'pause':case 'map':case 'jobs':case 'garage':case 'help':case 'online':
        screen(type===menu.page?null:type);return
      case 'resume':screen(null);return
      case 'teleport':{
        const place=menu.map?.selected
        if(place)void move(place.target).then(()=>{
          const sight=place.house??place.view
          if(sight && stage.mode==='chase'){
            stage.chase.inspect(p,sight,place.view?.height,place.house?stage.city.viewTrees(sight):undefined)
            hud.message(place.title,place.view?.height&&place.view.height>22?.92:2.4)
          }
        }).catch(failure)
        return
      }
      case 'route':{
        const place=menu.map?.selected
        if(place){
          if(hero.inMetro&&place.stop?.station){
            if(trip.chooseStation(place.stop.station))screen(null)
            return
          }
          if(place.stop&&trip.ride.chooseStop(place.stop)){
            screen(null)
            hud.message('Выход · '+place.stop.label)
            return
          }
          j.mark(place.target,place.title)
          screen(null)
          if(!j.route)hud.message('Связного пути нет. Отметка осталась на карте')
        }
        return
      }
      case 'begin':{
        const q=menu.selectedJob
        void move(j.places[jobs[q].stops[0]].target,q).catch(failure)
        return
      }
      case 'buy':if(menu.pick()){screen(null);draw(0,true);hud.message('Можно ехать')}return
      case 'cancel':j.cancel();screen(null);hud.message('Свободная поездка');return
      case 'reset':if(menu.visible)screen(null);reset();return
      case 'through':
        if(trip.ride.metroRide){trip.toggleThrough();draw(0,true)}
        return
      case 'interact':{
        if(menu.visible||buffering)return
        const exit=trip.exit
        if(exit){void exitMetro(exit).catch(failure);return}
        if(trip.ride.metroRide){
          if(i===1)trip.camera()
          else trip.toggleThrough()
          draw(0,true)
          return
        }
        const wasRiding=hero.riding
        if(hero.walking&&trip.interact()){
          input.clear()
          acc=0
          if(net.active)net.transmit(true)
          draw(0,!wasRiding||!hero.riding)
        }else room.interact(stage.city)
        return
      }
      case 'station':
        if(!hasRadio)return
        s.station=s.station?0:1
        sound.configure()
        break
      case 'mute':
        s.muted=!s.muted
        if(!s.volume&&(!hasRadio||!s.radioVolume)){
          s.volume=defaults.volume
          s.radioVolume=defaults.radioVolume
          s.muted=false
        }
        sound.configure()
        break
      case 'full':
        void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
          .catch(()=>{}).finally(()=>{if(menu.page==='pause')menu.settings()})
        return
      case 'quality':
        s.quality=s.quality==='auto'?'high':s.quality==='high'?'low':'auto'
        stage.setQuality(s.quality)
        draw()
        break
      case 'traffic':
        if(hero.riding&&!hero.inMetro){hud.message('Сначала выйди на остановке');return}
        traffic.transitOnly=false
        s.traffic=densities[(densities.indexOf(s.traffic)+1)%densities.length]
        traffic.density=s.traffic
        traffic.reset(p);draw()
        break
      case 'invert-y':stage.chase.invertMouseY=s.invertMouseY=!s.invertMouseY;break
      case 'hints':s.hints=!s.hints;hud.resetHints();break
      case 'fps':s.fps=!s.fps;break
      case 'time':
        s.minutes=menu.page==='pause'?(times.find(n=>n>s.minutes+1)??times[0]):s.minutes>=1170||s.minutes<360?870:1365
        stage.daytime(s.minutes)
        stage.shadowDirty=true
        draw()
        break
      case 'clock':s.automatic=!s.automatic;break
      case 'rain':
        s.rain=!s.rain
        if(menu.page==='pause'){stage.rain=Number(s.rain);draw()}
        break
      case 'camera':
        if(hero.inMetro){trip.camera();draw(0,true);return}
        s.camera=stage.mode=stage.mode==='chase'?'follow':stage.mode==='follow'?'wide':stage.mode==='wide'?'north':'chase'
        if(!menu.visible)hud.message(cameras[s.camera],1.7)
        draw(0,true)
        break
      default:room.action(type,i);return
    }
    if(changeWeather&&net.owner)net.send({type:'weather',weather:net.weather})
    if(menu.page==='pause')menu.settings()
    persist()
  }
  document.addEventListener('click',e=>{
    if(!(e.target instanceof Element))return
    const btn=e.target.closest<HTMLButtonElement>('[data-do]')
    if(!btn||btn.disabled)return
    btn.blur()
    action(btn.dataset.do!,btn.id==='walking'?1:Number(btn.dataset.i))
  })
  document.addEventListener('input',e=>{
    if(!(e.target instanceof HTMLInputElement))return
    const {id,valueAsNumber:n}=e.target
    if(id==='volume')s.volume=n/100
    else if(id==='radio-volume')s.radioVolume=n/100
    else return
    sound.configure()
    label(id+'-label',n+'%')
  })
  input.onAction=key=>{
    if(loading || lost)return
    switch(key){
      case 'KeyP':case 'Escape':screen(menu.visible?null:'pause');return
      case 'KeyM':action('map');return
      case 'KeyG':action('garage');return
      case 'KeyJ':action('jobs');return
      case 'KeyI':action('help');return
      case 'KeyL':action('online');return
      case 'Minus':zoom(.15);return
      case 'Equal':zoom(-.15);return
      case 'Enter':
        if(menu.map?.selected)action('route')
        else if(menu.page==='jobs')action('begin')
        else if(menu.page==='garage')action('buy')
        else if(menu.visible)screen(null)
        return
    }
    if(menu.visible){
      if(menu.page==='garage' && (key==='ArrowLeft'||key==='ArrowRight'))menu.action(key==='ArrowLeft'?'previous':'next',0)
      return
    }
    switch(key){
      case 'KeyR':action('reset');break
      case 'KeyF':case 'KeyE':action('interact');break
      case 'KeyC':action('camera');break
      case 'KeyT':action('time');break
      case 'KeyB':action('rain');break
      case 'KeyQ':action('mute');break
      case 'KeyN':action('station');break
      case 'KeyU':hiddenHud=!hiddenHud;show('hud',!hiddenHud);break
    }
  }
  input.onGesture=()=>sound.gesture()
  input.onRoster=held=>{
    if(held&&(menu.visible||loading||lost||background||!net.connected))return false
    if(held)net.requestPlayers(performance.now())
    roster.set(held)
    return true
  }
  // Системный снимок экрана тоже забирает фокус. Сохраняем видимый кадр
  // без меню и не отыгрываем время без фокуса после возвращения.
  input.onFocus=focused=>{
    if(background===!focused)return
    background=!focused
    prev=performance.now()
    acc=0
    sound.pause(background||lost||menu.visible||loading||buffering)
    if(background){
      net.transmit(false,true)
      if(!loading&&!lost)persist()
    }
  }
  window.addEventListener('pagehide',persist)
  window.addEventListener('resize',()=>{if(!lost&&!loading&&menu.visible&&menu.page!=='garage')draw()})
  canvas.addEventListener('wheel',e=>zoom(e.deltaY*.001),{passive:true})
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    lost=true
    pauseAfterRestore=true
    input.clear()
    sound.pause(true)
    progress('Восстанавливаем графику…',30)
    show('reload',true)
    $('reload').onclick=()=>location.reload()
    stage.releaseGraphics(menu.garageScene,underground?.scene)
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    try{
      stage.restoreGraphics()
      lost=false
      if(loading){
        progress('Загружаем квартал…',72)
        return
      }
      finishLoading()
    }catch(e){
      lost=true
      failure(e)
    }
  })

  progress('Загружаем квартал…',72)
  if(!hero.inMetro){
    await stage.city.prepare(p)
    if(transitStart){
      if(!trip.street.start(kind))hud.message('Подойди к остановке',3)
      else if(kind==='tram')traffic.trams.start(true)
    }
    traffic.reset(p)
    if(transitStart)trip.update(0)
  }
  if(!lost)progress('Выезжаем на улицу…',95)
  draw(0,true)
  if(metroStart&&hero.inMetro)hud.message('Линия '+trip.station?.line+'  ·  '+trip.title,2.2)
  if(home){
    if(stage.mode==='chase')stage.chase.inspect(p,home.house,undefined,stage.city.viewTrees(home.house))
    hud.message(home.title,3)
  }else if(address)hud.message('Не удалось открыть этот адрес. Проверь улицу и корпус на карте.',4)
  if(arrival?.view&&(arrival.target.court!==undefined||arrival.key==='tram'||arrival.key==='inion'||arrival.key==='das')&&stage.mode==='chase'){
    const hidden=arrival.key==='tram'&&!traffic.density
    if(!hidden)stage.chase.inspect(p,arrival.view,arrival.view.height)
    hud.message(hidden?'Трамвай № 26 · Включите трафик в настройках':arrival.title,2.4)
  }
  finishLoading()
  if(net.entry)screen('online')
  // Прямые ссылки на посадку начинают с открытых дверей своего рейса.
  else if(!invited&&!transitStart&&query.get('solo')!=='1'&&!window.__cityFiles&&location.protocol!=='file:'){
    if(!net.hasNickname){
      input.clear()
      await chooseName(net)
      prev=performance.now()
    }
    net.start(!spawn&&!metroStart&&hero.road.id===center.id&&Math.abs(hero.road.t-center.t)<.001)
  }
  const step=1/120
  function loop(now:number){
    const elapsed=(now-prev)*.001
    prev=now
    const dt=clamp(elapsed,0,.084)
    net.update(now,dt,menu.visible||loading||lost||paused||buffering||background)
    if(!paused&&!loading&&!lost&&!background) {
      if(roster.visible&&!net.connected)roster.set(false)
      if(menu.map||roster.visible)net.requestPlayers(now)
      if(roster.visible)roster.refresh()
      if(menu.visible){
        // У друзей транспорт продолжает движение, пока мы выбираем остановку.
        if(net.connected&&(hero.riding||hero.inMetro))trip.update(dt,net.time*.001)
        menu.draw(now)
      }
      else {
        stage.measure(elapsed)
        if(s.automatic)s.minutes=(s.minutes+dt*.11)%1440
        stage.daytime(s.minutes)
        stage.rain=mix(stage.rain,Number(s.rain),ease(1.7,dt))
        if(!s.rain && stage.rain<.002)stage.rain=0
        if(!hero.inMetro&&!world.readyAround(p)){
          if(!buffering){
            buffering=true
            input.clear()
            sound.pause(true)
            hud.message('Ждём загрузку следующего квартала…',Infinity)
          }
          acc=0
          draw(dt)
          requestAnimationFrame(loop)
          return
        }
        if(buffering){
          buffering=false
          hud.message('Можно ехать',1.4)
          sound.pause(false)
        }
        acc+=dt
        const controls=input.read()
        const wasInside=hero.inMetro
        if(!net.active&&(!hero.inMetro||!hero.riding&&trip.floor?.zone!=='platform'&&trip.paths.closest(p,24)))
          traffic.update(p,dt,stage.clock,hero.wanted,hero.walking?undefined:hero.vehicle.kind,hero.riding)
        if(net.driver||hero.riding)acc=0
        else if(net.frozen){p.stop();acc=0}
        const obstacles=traffic.obstacles
        while(acc>=step){
          if(hero.inMetro)trip.walk(controls,stage.yaw,step)
          else hero.update(step,controls,stage.yaw,stage.rain,stage.city,traffic.cars,obstacles)
          acc-=step
        }
        if(wasInside!==hero.inMetro){
          if(hero.inMetro&&stage.mode!=='chase')trip.look=stage.yaw
          stage.shadowDirty=true
          if(net.active)net.transmit()
          if(!hero.inMetro)persist()
        }
        trip.update(dt,net.connected?net.time*.001:undefined)
        if(net.active){
          room.step()
          if(!net.common)hero.wanted=0
        }
        j.update(dt,net.racing||!!net.driver||hero.inMetro||hero.riding)
        sound.update(hero,traffic,!net.driver&&input.keys.has('KeyH'),stage.rain,stage.yaw+(input.keys.has('KeyV')?Math.PI:0),trip.ride,fleet.nearest)
        draw(dt)
        saveIn-=dt
        if(saveIn<=0)persist()
      }
    }
    requestAnimationFrame(loop)
  }
  if(import.meta.env.DEV) {
    const go=async(lat:number,lon:number,street:string,h?:number)=>{
      await move(roads.place(project(lat,lon),street),-1,h)
      return p
    }
    Object.assign(window,{preview:{trip,stage,roads,net,p,hero,j,save,atlas,hud,menu,sound,traffic,world,go,draw,move,action,pause:(v:boolean)=>paused=v}})
  }
  requestAnimationFrame(loop)
}
start().catch(failure)
