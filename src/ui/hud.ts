import type {Commute} from '../game/commute.ts'
import {elevation} from '../world/relief.ts'
import { clamp,formatDistance,TAU } from '../math.ts'
import type { Player } from '../game/player.ts'
import type { Traffic } from '../game/traffic.ts'
import type { Settings } from '../game/save.ts'
import { duration, Journey, money } from '../game/journey.ts'
import type { Stage } from '../render/stage.ts'
import { Atlas, Mini } from './cartography.ts'
import { $,button,icon,key,label,show,type Icon } from './icon.ts'

import {stations,hasRadio} from '../game/radio.ts'
export const cameras={chase:'От третьего лица',follow:'Сверху',wide:'С высоты',north:'Север сверху'}

function pedals(){
  const pedal=(code:string,img:Icon,title:string,cls='')=>
    '<button tabindex="-1" aria-label="'+title+'" class="'+cls+'" data-key="'+code+'">'+icon(img,28)+'</button>'
  return '<div id="wheel">'+pedal('KeyA','left','Налево')+pedal('KeyD','right','Направо')+'</div>'+
    '<div id="pedals">'+pedal('Space','hand','Ручник','brake')+pedal('ShiftLeft','bolt','Ускорение','nitro')+
    pedal('KeyS','down','Тормоз и задний ход','back')+pedal('KeyW','up','Газ','gas')+'</div>'+
    '<div id="touch-extra">'+pedal('KeyF','exit','Выйти или сесть')+pedal('KeyC','camera','Камера')+'</div>'
}

function gauge(){
  const tick=(a:number,r:number)=>(106+Math.cos(a)*r).toFixed(2)+','+(106+Math.sin(a)*r).toFixed(2)
  let marks=''
  const start=TAU*.383,end=TAU*1.117
  const path='M'+tick(start,96)+' A96,96 0 1,1 '+tick(end,96)
  for(let i=0;i<=40;i++) {
    const a=start+(end-start)*i/40
    const major=i%5===0
    const color=i>=32?'#fa6c4a':major?'#f5f2e7':'#828889'
    marks+='<path d="M'+tick(a,89)+' L'+tick(a,major?78:84)+'" stroke="'+color+'" stroke-width="'+(major?2.45:1.55)+'"/>'
    if(major) {
      const [x,y]=tick(a,68.5).split(',')
      marks+='<text x="'+x+'" y="'+(Number(y)+4)+'" fill="'+color+'" text-anchor="middle">'+(i/5)+'</text>'
    }
  }
  return '<svg class="tach" viewBox="0 0 212 212" fill="none">'+
    '<path d="'+path+'" stroke="#ffffff26" stroke-width="5"/>'+
    '<path id="rev" d="'+path+'" pathLength="100" stroke="var(--gold)" stroke-width="5" stroke-dasharray="100" stroke-dashoffset="90"/>'+marks+'</svg>'
}

function content(){
  return `
    <div class="vignette"></div>
    <div id="player-labels"></div><div id="start-count" hidden></div>
    <div id="top-left">
      <div id="tuner" class="glass">
        <button data-do="station" id="radio" title="Включить или выключить радио · N" ${hasRadio?'':'hidden'}>
          <span id="dial">${icon('cassette',27)}</span>
          <span class="tuner-title"><b id="station">Радио выкл.</b><small id="freq">Клавиша N</small></span>
          <span id="eq"><i></i><i></i><i></i><i></i><i></i></span>
        </button>
        ${button('mute','audio','Звук · Q','sound-btn')}
      </div>
      <div class="shortcuts">
        <button class="job-btn glass" data-do="jobs" title="Заказы · J">${icon('bag',17)} Заказы <kbd>J</kbd></button>
        <button class="job-btn glass" data-do="online" title="Играть вместе · L">${icon('friends',18)}<span id="online-label">Вместе</span><kbd>L</kbd></button>
      </div>
    </div>
    <div id="top-right">
      <div class="right-controls">
        <div class="glass counters">
          <button data-do="time" title="Сменить время суток · T"><span id="weather">${icon('sun',21)}</span><b id="clock">17:32</b></button>
          <span class="cash"><span id="cash">1 200</span><strong>₽</strong></span>
        </div>
        ${button('pause','pause','Меню · Esc','glass pause-btn')}
      </div>
      <span id="wanted" hidden>${icon('badge',19)} Розыск <b id="wanted-time"></b></span>
      <span id="fps" hidden></span>
    </div>
    <button id="objective" data-do="jobs" hidden>
      <span id="obj-text"></span><span id="obj-time"></span>
    </button>
    <div id="bottom-left">
      <button data-do="map" id="location" title="Карта Москвы · M">
        <span class="street-info"><span id="road">Тверская улица</span><span id="ride-goal"></span><span class="map-link">${icon('map',16)} Карта <kbd>M</kbd><span id="altimeter" title="Высота дороги над уровнем моря">${icon('relief',15)} <span id="meters-high"></span></span></span></span>
        <span class="mini"><canvas id="mini" aria-label="Мини-карта"></canvas></span>
      </button>
      <button data-do="map" id="guidance" hidden>
        <span id="nav-sign"></span>
        <span class="nav-info"><b id="step-distance"></b><span id="street-to"></span></span>
      </button>
    </div>
    <div id="dash">
      <button id="gauge" title="Гараж · G" data-do="garage">
        ${gauge()}
        <span class="drive"><span id="gear">N</span></span>
        <span id="speed">0</span>
        <span class="units">КМ/Ч</span>
        <span id="meters"><span>${icon('bolt',15)}<span class="track"><i id="boost"></i></span></span>
        <span>${icon('tools',14)}<span class="track"><i id="health"></i></span></span></span>
      </button>
      <button class="garage-link" data-do="garage">${icon('garage',16)} Гараж <kbd>G</kbd></button>
    </div>
    <button id="through" class="glass" data-do="through" hidden></button>
    <button id="walking" data-do="interact" hidden></button>
    <div id="keys" class="glass">
      ${key('W A S D','Ехать')}${key('Пробел','Ручник')}${key('Shift','Ускорение')}${key('F','Выйти')}${key('C','Камера')}
    </div>
    <div id="toast" aria-live="polite"></div>
    <div id="flash"></div>
    <div id="touch">${pedals()}</div>
  `
}

export class Hud {
  private mini:Mini
  private hint=0
  private notice=0
  private updateIn=0
  private lastWeather=''
  private lastSign=''
  private lastAudio=''
  private hitStamp=0
  private wasWalking=false
  constructor(private atlas:Atlas){
    $('hud').innerHTML=content()
    this.mini=new Mini($<HTMLCanvasElement>('mini'),atlas)
  }
  resetHints(){this.hint=0}
  message(text:string,seconds=3) {
    label('toast',text)
    $('toast').classList.toggle('visible',seconds>0)
    this.notice=seconds
  }
  hit(n:number) {
    this.hitStamp=clamp(n*.025,0,.59)
  }
  sound(settings:Settings,playing:boolean) {
    const {station,muted,volume,radioVolume}=settings
    const off=muted||!volume&&(!station||!radioVolume)
    const audio=station+':'+off+':'+playing+':'+radioVolume
    if(audio===this.lastAudio)return
    this.lastAudio=audio
    label('station',stations[station])
    label('freq',station?(radioVolume?'Архив • 2007':'Громкость 0%'):'Клавиша N')
    $('radio').setAttribute('aria-pressed',String(!!station))
    $('eq').classList.toggle('playing',!!station && playing && !off)
    document.querySelector('.sound-btn')!.innerHTML=icon(off?'mute':'audio',18)
    $('dial').classList.toggle('off',!station)
  }
  draw(hero:Player,j:Journey,traffic:Traffic,stage:Stage,s:Settings,dt:number,yaw:number,snap=false,trip?:Commute){
    if(!hero.inMetro)this.mini.draw(hero,j,traffic,yaw,stage.clock,snap)
    if(this.hitStamp>0) {
      this.hitStamp=Math.max(0,this.hitStamp-dt*1.55)
      $('flash').style.opacity=String(this.hitStamp)
    }
    if(this.notice>0) {
      this.notice-=dt
      if(this.notice<=0)$('toast').classList.remove('visible')
    }
    const p=hero.motion
    if(this.wasWalking!==hero.walking){
      this.wasWalking=hero.walking
      document.body.classList.toggle('on-foot',hero.walking)
    }
    if(!hero.walking){
      const arc=$('rev')
      arc.setAttribute('stroke-dashoffset',(100-p.rpm/80).toFixed(2))
      arc.style.stroke=p.rpm>6350?'#ff6744':''
    }
    if(hero.speedKmh>6)this.hint+=dt
    this.updateIn-=dt
    if(!snap && this.updateIn>0)return
    this.updateIn=.045
    if(hero.inMetro&&trip)this.mini.metro(trip,yaw)
    document.body.classList.toggle('subway',hero.inMetro)
    document.body.classList.toggle('cab-view',!!trip?.cab)
    const speed=hero.speedKmh
    const job=j.contract
    const net=this.atlas.net,driver=net.friends.get(net.driver)
    document.body.classList.toggle('passenger',!!driver||hero.riding)
    $('keys').classList.toggle('gone',!!driver || !s.hints || this.hint>4.5 || !!j.target || hero.walking)
    label('cash',hero.cash.toLocaleString('ru-RU'))
    label('clock',duration(s.minutes))
    const weather=s.rain?'rain':stage.night>.5?'moon':'sun'
    if(weather!==this.lastWeather) {
      $('weather').innerHTML=icon(weather,21)
      this.lastWeather=weather
    }
    show('fps',s.fps)
    if(s.fps)label('fps',stage.fps+' FPS')
    show('wanted',hero.wanted>0)
    if(hero.wanted>0)label('wanted-time',duration(Math.ceil(hero.wanted)))
    show('objective',!!job&&!hero.inMetro)
    if(job){
      label('obj-text',job.title+'  ·  '+j.summary)
      label('obj-time',!j.moving?'СТАРТ':duration(job.seconds?Math.ceil(j.remaining):j.time))
      $('obj-time').classList.toggle('urgent',!!job.seconds && j.remaining<30)
    }
    const street=trip?.title??hero.street
    label('road',street)
    const goal=hero.inMetro?trip?.alight?.name:trip?.ride.stop?.label
    label('ride-goal',goal?'Выход · '+goal:'')
    label('meters-high',Math.round(elevation(p.x,p.z)+p.y)+' м')
    show('guidance',!!j.target&&!hero.inMetro)
    if(j.target&&!hero.inMetro){
      const g=j.route,near=g && !!g.direction && g.nextTurn<490
      const end=!near && j.meters<100
      const turn=near?g.direction:0
      const sign=end?'flag':turn?g?.turnaround?'uturn':'turn':'up'
      if(this.lastSign!==sign){
        $('nav-sign').innerHTML=icon(sign,30)
        this.lastSign=sign
      }
      $('nav-sign').style.transform='scaleX('+(turn<0?-1:1)+')'
      const now=near&&g.nextTurn<2.5
      label('step-distance',j.needStop?'Остановись':now?'Сейчас':formatDistance(near?g.nextTurn:j.meters))
      const next=near?(g.street||(turn<0?'Налево':'Направо')):!g?'До цели по прямой':j.label
      label('street-to',next)
    }
    const onward=trip?.nextAction
    show('through',!!onward)
    if(onward)label('through','E · '+onward)
    show('walking',hero.walking||!!driver)
    if(driver)label('walking',speed>9?'За рулём · '+driver.name:'E · Выйти  /  За рулём · '+driver.name)
    if(!hero.walking){
      label('speed',String(speed))
      label('gear',p.gear===-1?'R':speed===0?'N':String(p.gear))
      $('boost').style.transform='scaleX('+p.boost.toFixed(3)+')'
      $('health').style.transform='scaleX('+((100-hero.damage)/100).toFixed(3)+')'
      $('health').classList.toggle('danger',hero.damage>65)
      $('dash').classList.toggle('boosting',p.boosting)
    }else{
      const action=trip?.hint
      if(action){label('walking',action);return}
      const near=hero.nearestParked.some(c=>Math.hypot(p.x-c.x,p.z-c.z)<4.8)
      const offer=net.nearSeat()
      const hint=offer&&!offer.reason?'E · Пассажиром  /  '+offer.friend.name:
        near?'E · Сесть за руль':offer?offer.reason+' · '+offer.friend.name:'Пешком'
      label('walking',hint)
    }
  }
}
