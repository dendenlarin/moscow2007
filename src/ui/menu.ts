import { duration, jobs, money, type Journey } from '../game/journey.ts'
import { power } from '../game/physics.ts'
import type { Player } from '../game/player.ts'
import { kinds, colors, vehicles, type Save } from '../game/save.ts'
import type { CarKind } from '../models/cars.ts'
import type { Stage } from '../render/stage.ts'
import { Showroom } from '../render/showroom.ts'
import { formatDistance } from '../math.ts'
import type { Atlas } from './cartography.ts'
import { cameras } from './hud.ts'
import { hasRadio } from '../game/radio.ts'
import { mapPanel, BigMap } from './map.ts'
import { drawLobby,lobbyTick } from './online.ts'
import { $,button,escapeText,icon,show,type Icon } from './icon.ts'

export type Page='map'|'pause'|'jobs'|'garage'|'help'|'online'
const tabs:[Page,Icon,string,string][]=[
  ['map','map','Карта','M'],['jobs','bag','Заказы','J'],['garage','garage','Гараж','G'],
  ['online','friends','Вместе','L'],['pause','settings','Настройки','Esc'],['help','info','Помощь','I']
]
export const brand='<div class="brand"><i></i><b>САДОВОЕ</b><span>МОСКВА ’09</span></div>'
const values={
  quality:{auto:'Авто',high:'Высокая',low:'Лёгкая'},
  density:['Без машин','Спокойно','Обычно','Плотно'],
  time:['Утро','День','Вечер','Ночь']
}
export const densities=[0,.52,1,1.3]
export const times=[8*60,14*60,19*60+35,23*60]
const controlRows=[
  ['W A S D','Ехать или идти. Стрелки работают так же'],['S','Тормоз, затем задний ход'],
  ['Пробел','Ручник для резкого поворота'],['Shift','Ускориться или побежать'],
  ['E / F','Сесть или выйти, войти в метро, заказать остановку'],['H','Звуковой сигнал'],
  ['R','Вернуть машину на дорогу'],['C','Сменить ракурс, в метро — вид из кабины'],['V','Посмотреть назад'],
  ['+ / −','Масштаб камеры. Можно крутить колесо мыши'],['M','Карта и поиск. В транспорте выбери остановку и нажми «Доехать»'],
  ['J / G','Заказы и гараж'],['N / Q',hasRadio?'Вкл. или выкл. «Радио 2007» / весь звук':'Q отключает весь звук'],['T / B','Сменить время суток или дождь'],
  ['Tab','Удерживай в сетевой игре, чтобы увидеть всех игроков. На карте нажми кнопку с их числом.'],
  ['L','Вместе — игроки рядом, сеть и частные поездки'],['Esc','Пауза и настройки']
]

function helpPanel(){
  return `<div class="paper scroll">
    <article class="help-panel">
      <section><p class="eyebrow">За рулём</p><h1>Управление</h1>
      <dl>${controlRows.map(([name,value])=>'<div><dt><kbd>'+name+'</kbd></dt><dd>'+value+'</dd></div>').join('')}</dl></section>
      <section><p class="eyebrow">Как играть</p><h1>Город открыт</h1>
        <p>Езди в своё удовольствие или бери заказы. Открой карту, найди улицу или нажми на дорогу. Выбери «Маршрут», чтобы ехать по указателям, или «Перенестись», чтобы сразу оказаться там.</p>
        <p>На телефоне пользуйся кнопками на экране. Нажми на мини-карту для навигации и на спидометр для гаража. Сведи два пальца на карте, чтобы отдалить её.</p>
        <p>Ускорение расходует запас под значком молнии. Он пополняется при обычной езде. Индикатор с ключом показывает состояние машины. После сильных ударов понадобится ремонт.</p>
        <p>За угон и опасные столкновения объявляют розыск. Держись подальше от патруля, пока не закончится отсчёт.</p>
        <h2>Вдвоём или компанией</h2>
        <p>На сервере ты сразу в общей Москве. Ближайшие игроки видны на карте. Чтобы поехать вместе, подойди пешком к стоящей машине игрока и нажми E. Повторное нажатие после остановки высадит тебя.</p>
        <p>В разделе «Вместе» можно играть одному или вернуться в сеть. Для отдельной поездки создай частную комнату и передай другу ссылку или код. В ней можно назначить встречу и устроить спринт. Проезжай золотые отметки по порядку. Во время заезда столкновения между участниками отключены.</p>
        <h2>Москва в масштабе 1:1</h2>
        <p>Улицы, дома и дворы Академического собраны по карте декабря 2026 года. В районе сохранились отдельные детали Москвы 2000-х. Для остального города основа — план от 30 декабря 2009 года с уточнениями 2016, 2023 и 2026 годов. Часть высот, фасадов и обстановки восстановлена приблизительно.</p>
        <p>Попробуй найти «Тверская 13» или «Тверская 6 стр. 1». В карточке показаны известные параметры. Год контура обозначает дату карты. Часть дат постройки сверена по приложению 2 к постановлению Москвы № 832-ПП от 29.12.2014.</p>
        <p>Карта высот основана на <a href="https://doi.org/10.5069/G9BV7DT1" target="_blank" rel="noopener">GEDTM30 v1.2</a> © Y.-F. Ho и T. Hengl, 2025, OpenTopography, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Форма склонов уточнена по <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen Skadi</a> (SRTM и GMTED2010, USGS). Исходная сетка около 30 м. Отметки относительно геоида EGM2008 приближённые. На карте включи «Рельеф» и выбери цель, чтобы посмотреть профиль дороги. Вода и пролёты мостов смоделированы отдельно.</p>
        <p>Граф дорог, вода, парки и здания 2009 года © участники <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noopener">CC BY-SA 2.0</a>. Современные слои © участники OpenStreetMap, <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a>, выгрузка Geofabrik. Даты, этажность и дополнительные контуры © <a href="https://kontikimaps.ru/how-old/cities250/datasets/" target="_blank" rel="noopener">how-old-is-this.house</a>, 2024, ODbL 1.0. Отметка «ок.» означает оценку года. 3D-модели и текстуры сделаны для игры.</p>
      </section>
    </article>
  </div>`
}
function row(title:string,type:string,value:string){
  return '<button class="setting" data-do="'+type+'"><span>'+title+'</span><b>'+value+icon('right',15)+'</b></button>'
}
function toggle(title:string,type:string,on:boolean){
  return '<button role="switch" aria-checked="'+on+'" class="setting" data-do="'+type+'"><span>'+title+'</span><i class="switch"></i></button>'
}

function slider(title:string,id:string,value:number){
  const n=Math.round(value*100)
  return `<label class="setting" for="${id}"><span>${title}</span><input id="${id}" type="range" min="0" max="100" step="1" value="${n}"><output id="${id}-label" for="${id}">${n}%</output></label>`
}

export class Menu {
  page:Page|null=null
  selectedJob=0
  private save:Save
  private hero:Player
  private stage:Stage
  private j:Journey
  private atlas:Atlas
  private showroom?:Showroom
  private car:CarKind='sedan'
  private color=0
  map?:BigMap
  get garageScene(){return this.showroom?.scene}
  get visible(){return this.page!==null}
  constructor(stage:Stage,hero:Player,atlas:Atlas,j:Journey,save:Save){
    this.stage=stage;this.hero=hero;this.atlas=atlas;this.j=j;this.save=save
    window.addEventListener('resize',()=>this.resize())
  }
  open(page:Page|null){
    this.page=page
    this.map=undefined
    const overlay=$('overlay')
    overlay.className=page??''
    show('hud',!page)
    if(!page){overlay.replaceChildren();return}
    const links=tabs.map(([id,img,text,key])=>`
      <button data-do="${id}" title="${text} · ${key}" aria-label="${text}" class="${id===page?'active':''}">
      ${icon(img,18)}<span>${text}</span></button>`).join('')
    overlay.innerHTML=`
      <header class="menu-bar">${brand}<nav>${links}</nav>
        <button data-do="resume" class="resume" title="В игру · Esc" aria-label="В игру">${icon('play',18)}<span>В игру</span></button>
      </header>
      <div id="panel"></div>`
    switch(page){
      case 'map':
        $('panel').innerHTML=mapPanel()
        this.map=new BigMap(this.atlas,this.hero,this.j)
        break
      case 'online':this.lobby();break
      case 'pause':this.settings();break
      case 'jobs':
        if(this.j.job>=0)this.selectedJob=this.j.job
        this.jobs()
        break
      case 'help':$('panel').innerHTML=helpPanel();break
      case 'garage':
        this.car=this.hero.car.kind
        this.color=this.hero.car.color
        this.showroom??=new Showroom(this.stage)
        this.garage()
        break
    }
  }
  lobby(){
    this.map?.queue()
    if(this.page==='online')drawLobby(this.atlas.net,this.hero)
  }
  private refresh=0
  private lastPlayers?:Atlas['net']['cityPlayers']
  draw(now:number){
    if(this.page==='garage')this.showroom?.draw(now)
    const net=this.atlas.net
    // У неподвижной карты меняются только метки. Пассажир движется
    // даже с открытой картой, его стрелку обновляем между снимками.
    if(this.map&&net.cityPlayers!==this.lastPlayers){
      this.lastPlayers=net.cityPlayers
      this.map.queue()
    }
    if(net.active&&now>this.refresh){
      this.refresh=now+255
      if(this.hero.riding||net.driver)this.map?.queue()
      if(this.page==='online')lobbyTick(net,this.hero)
    }
  }
  resize(){
    this.map?.resize()
    if(this.page==='garage')this.showroom?.resize()
  }
  settings(){
    const s=this.save.settings,hero=this.hero
    const scroll=$('settings')?.scrollTop??0
    $('panel').innerHTML=`<div id="settings" class="paper scroll"><div class="preferences">
      <section class="summary">
        <p class="eyebrow">${this.atlas.net.code?'В комнате · '+this.atlas.net.code:this.atlas.net.active?'Общая Москва':'Игра на паузе'}</p>
        <h1>${escapeText(hero.street)}</h1>
        <div class="stats">
          <div><b>${formatDistance(hero.distance)}</b><span>Пройдено</span></div>
          <div><b>${hero.speedRecord} км/ч</b><span>Рекорд</span></div>
          <div><b>${this.j.finishCount}</b><span>Заказов</span></div>
          <div><b>${money(hero.cash)}</b><span>На руках</span></div>
        </div>
        <button class="primary" data-do="resume">${icon('play',18)} Продолжить</button>
        <button class="secondary" data-do="reset">${icon('undo',18)} На дорогу</button>
        ${this.j.target?'<button class="plain" data-do="cancel">'+(this.j.job>=0?'Прервать заказ':'Убрать маршрут')+'</button>':''}
        ${document.fullscreenEnabled?'<button class="plain" data-do="full">'+icon('full',15)+(document.fullscreenElement?'В окне':'На весь экран')+'</button>':''}
        <p class="save-hint">${this.save.available?'Деньги, гараж, рекорды, место и настройки сохраняются в этом браузере.':'Браузер запретил сохранение. Прогресс останется только до закрытия страницы.'}</p>
      </section>
      <section class="switches"><h2>Поездка</h2>
        ${row('Графика','quality',values.quality[s.quality])}
        ${row('Камера','camera',cameras[s.camera])}
        ${toggle('Инверсия мыши по вертикали','invert-y',s.invertMouseY)}
        ${this.atlas.net.active?row('Транспорт','online','Общий'):row('Транспорт','traffic',values.density[densities.indexOf(s.traffic)]??'Обычно')}
        ${this.atlas.net.code&&!this.atlas.net.owner?row('Время и погода','online','У создателя'):`
        ${row('Время суток','time',duration(s.minutes))}
        ${toggle('Ход времени','clock',s.automatic)}
        ${toggle('Дождь','rain',s.rain)}`}
        ${toggle('Подсказки на старте','hints',s.hints)}
        ${toggle('Счётчик кадров','fps',s.fps)}
        <h2>Звук</h2>
        ${toggle('Весь звук','mute',!s.muted)}
        ${hasRadio?toggle('Радио 2007','station',!!s.station)+slider('Музыка','radio-volume',s.radioVolume):''}
        ${slider('Звуки игры','volume',s.volume)}
      </section>
    </div></div>`
    $('settings').scrollTop=scroll
  }
  private jobs(){
    const rows=jobs.map((j,i)=>`<button data-do="job" data-i="${i}" class="job${i===this.selectedJob?' active':''}">
      <span class="job-icon">${icon(j.category.includes('акси')?'taxi':j.stop?'bag':'flag',21)}</span>
      <span>${j.title}<small>${this.j.job===i?'В пути':j.category}</small></span><b>${money(j.pay)}</b></button>`)
    const q=this.selectedJob, job=jobs[q]
    const locations=job.stops.map(k=>this.j.places[k])
    const price=money(job.pay)
    const scroll=$('job-list')?.scrollTop??0
    $('panel').innerHTML=`<div class="paper scroll"><div class="jobs-view">
      <section><p class="eyebrow">Диспетчерская</p><h1>Заказы</h1><div id="job-list" class="scroll">${rows.join('')}</div></section>
      <section class="brief">
        <p class="eyebrow">${job.category} &nbsp; / &nbsp; ${String(q+1).padStart(2,'0')}</p>
        <h1>${job.title}</h1>
        <p>${job.text}</p>
        <ol>${locations.map((v,i)=>'<li>'+(job.ring?(i?'Финиш · 108,6 км':'Старт · МКАД, север'):v.title)+'</li>').join('')}</ol>
        <div class="reward-row">
          <b>${price}</b>
          <span>${icon('time',17)}${job.seconds?duration(job.seconds):'Без лимита'}</span>
          ${this.j.records[q]?'<span>Лучшее '+duration(this.j.records[q])+'</span>':''}
        </div>
        ${this.j.job===q?`<button class="primary" data-do="resume">Продолжить</button><button class="plain" data-do="cancel">Прервать заказ</button>`:
        `<button class="primary" data-do="begin">${icon('flag',17)} На старт</button>
        <p class="save-hint">${this.j.job>=0?'Новый заезд заменит текущий заказ. ':''}Машина переместится на старт. Время пойдёт с первым движением.</p>`}
      </section>
    </div></div>`
    $('job-list').scrollTop=scroll
  }
  private garage() {
    const hero=this.hero,save=this.save,kind=this.car
    const [acc,v,h]=power[kind]
    const metric=(title:string,value:number)=>
      '<div>'+title+'<span><i style="width:'+Math.round(value*100)+'%"></i></span></div>'
    const price=save.price(hero,kind,this.color)
    const swatches=[...new Set([...colors,vehicles[kind].paint,this.color])]
    const priceText=save.owned.has(kind)?price?'Покрасить':'За руль':'Купить'
    const bill=Math.ceil(hero.damage*3.5)
    $('panel').innerHTML=`
      <div class="garage-view">
        <div class="studio" id="studio">
          <div class="studio-title"><b>${String(kinds.indexOf(kind)+1).padStart(2,'0')}</b> / ${kinds.length}</div>
          <p>Перетягивай, чтобы осмотреть</p>
          ${button('previous','left','Предыдущая машина','spin prev')}${button('next','right','Следующая машина','spin next')}
        </div>
        <div class="details scroll">
          <p class="eyebrow">Гараж <span>${money(hero.cash)}</span></p>
          <h1>${vehicles[kind].name}</h1>
          <div class="bars">${metric('Скорость',v/62)}${metric('Разгон',acc/11.7)}${metric('Управляемость',h/1.26)}</div>
          <p class="color-label">Цвет кузова</p>
          <div class="colors">${swatches.map(color=>`<button data-do="paint" data-i="${color}" style="background:#${color.toString(16).padStart(6,'0')}" class="${color===this.color?'current':''}" title="Цвет #${color.toString(16)}" aria-label="Цвет #${color.toString(16)}"></button>`).join('')}</div>
          <button data-do="buy" class="primary" ${price>hero.cash?'disabled':''}>${price>hero.cash?'Нужно':priceText} ${price?money(price):icon('go',18)}</button>
          ${bill&&hero.car.kind===kind?`<button data-do="repair" class="secondary" ${bill>hero.cash?'disabled':''}>${icon('tools',16)} Починить · ${money(bill)}</button>`:''}
          <div class="garage-notes">${save.owned.has(kind)?'В твоей коллекции':'Выполняй заказы, чтобы заработать на машину'}</div>
        </div>
      </div>`
    this.showroom!.setup($('studio'))
    this.showroom!.choose(kind,this.color,kind===hero.car.kind?hero.car.dents:0)
    this.showroom!.draw(performance.now())
  }
  action(type:string,i:number){
    if(this.map){this.map.action(type,i);return}
    if(type==='job'){
      this.selectedJob=i
      this.jobs()
      if(innerWidth<740)document.querySelector('.brief')?.scrollIntoView({block:'start'})
    }
    if(this.page!=='garage')return
    const hero=this.hero
    if(type==='previous'||type==='next'){
      this.car=kinds[(kinds.indexOf(this.car)+(type==='next'?1:-1)+kinds.length)%kinds.length]
      this.color=this.car===hero.car.kind?hero.car.color:(this.save.paints[this.car]??vehicles[this.car].paint)
    }else if(type==='paint')this.color=i
    else if(type==='repair'){
      const bill=Math.ceil(hero.damage*3.5)
      if(hero.cash>=bill){hero.cash-=bill;hero.repair()}
    }else return
    this.garage()
  }
  pick(){return this.save.pick(this.hero,this.car,this.color)}
}
