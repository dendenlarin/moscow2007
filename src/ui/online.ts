import {ground} from '../world/relief.ts'
import './online.css'
import {Vector3} from 'three'
import {duration} from '../game/journey.ts'
import type {Player} from '../game/player.ts'
import {distance,formatDistance} from '../math.ts'
import type {Online} from '../net/client.ts'
import {bitAway,bitFoot,bitMetro,bitTransit,cleanCode,cleanName,courses,nameLimit,memberColor,roomSize} from '../net/protocol.ts'
import type {Stage} from '../render/stage.ts'
import {$,escapeText,icon,label,show} from './icon.ts'

function lap(ms:number){
  return duration(ms*.001)+','+Math.floor(ms%1000/100)
}
function local(address:string) {
  return ['localhost','127.0.0.1','[::1]'].includes(new URL(address).hostname)
}
function nameInput(net:Online,first=false){
  return `<input type="text" id="room-name" aria-label="Ник" placeholder="${first?'Введи ник':'Гостем'}"
    autocomplete="off" spellcheck="false" maxlength="${nameLimit}" value="${escapeText(net.nickname)}" ${first?'autofocus required':''}>`
}
function nameForm(net:Online){
  return `<form class="room-field" id="nickname">
    <label for="room-name">Ник в городе и комнатах</label>
    <div class="name-row">${nameInput(net)}<button type="submit" class="secondary" ${net.busy?'disabled':''}>Сохранить</button></div>
    <span role="status" id="name-status"></span>
  </form>`
}
function validName(input:HTMLInputElement){
  input.setCustomValidity(input.value&&!cleanName(input.value)?'Введи ник из букв или цифр':'')
  return input.reportValidity()
}

/** До первого подключения. Гость тоже запоминается, а одиночная игра пропускает выбор. */
export function chooseName(net:Online){
  return new Promise<void>(resolve=>{
    const dialog=document.createElement('dialog')
    dialog.id='city-welcome'
    dialog.setAttribute('aria-labelledby','welcome-title')
    dialog.innerHTML=`<form>
      <p class="eyebrow">${icon('friends',19)} Общая Москва</p>
      <h1 id="welcome-title">Как тебя называть?</h1>
      <p>Другие игроки увидят твой ник на карте и в списке игроков.</p>
      ${nameInput(net,true)}
      <div class="name-row">
        <button type="submit" class="primary">В город ${icon('go',18)}</button>
        <button type="button" class="plain" id="name-guest">Гостем</button>
      </div>
      <small>Сменить ник можно в меню «Вместе» <kbd>L</kbd></small>
    </form>`
    document.body.append(dialog)
    const input=$<HTMLInputElement>('room-name')
    const enter=(name:string)=>{
      net.saveName(name)
      dialog.close()
      dialog.remove()
      resolve()
    }
    dialog.onkeydown=e=>e.stopPropagation()
    dialog.oncancel=e=>{e.preventDefault();enter('')}
    input.oninput=()=>input.setCustomValidity('')
    dialog.querySelector('form')!.onsubmit=e=>{e.preventDefault();if(validName(input))enter(input.value)}
    $('name-guest').onclick=()=>enter('')
    dialog.showModal()
    input.select()
  })
}
function codeInput(net:Online){
  if(location.protocol==='file:'||window.__cityFiles)return `
    <p class="eyebrow">Версия для одного игрока</p><h1>Игра с друзьями</h1>
    <p>Открой игру по адресу общего сервера. Для игры в одной сети запусти на компьютере команду <b>npm run lan</b> в папке собранного проекта и открой адрес, который появится в терминале.</p>
    <button class="primary" data-do="resume">Вернуться в город</button>`
  const wait=net.busy&&!net.common?'disabled':''
  const invited=!!net.entry&&!net.connected
  const city=`<button data-do="common" class="${invited?'plain':'primary'}" ${net.status==='connecting'?'disabled':''}>${icon('friends',18)} ${net.status==='reconnecting'?'Повторить сейчас':'В общую Москву'}</button>`
  return `
    <p class="eyebrow">${net.connected?'В городе · <span id="city-online">'+net.online+'</span> <span id="latency"></span>':net.busy?'Подключение':'Одиночная поездка'}</p>
    <h1>${invited?'По приглашению':'Общая Москва'}</h1>
    ${nameForm(net)}
    ${net.connected?`<button data-do="resume" class="primary">${icon('play',18)} В город</button>`:invited?'':city}
    ${net.active||net.busy?'<button data-do="leave" class="plain">Играть одному</button>':''}
    <span class="divider">Частная поездка · 2–4 игрока</span>
    <button data-do="create" class="secondary" ${wait}>${icon('plus',18)} Создать комнату</button>
    <div class="join-row"><input aria-label="Код комнаты" placeholder="КОД" id="room-code" type="text" spellcheck="false" autocapitalize="characters" autocomplete="off" value="${escapeText(net.entry)}">
    <button data-do="join" class="${invited?'primary':'secondary'}" ${wait}>Войти по коду ${icon('go',16)}</button></div>
    <p class="room-help">Для гонки или встречи по метке пригласи друзей в отдельную поездку.</p>
    ${invited?city:''}`
}
function driverList(net:Online,hero:Player) {
  const race=net.race
  const players=net.members.slice().sort((a,b)=>((race?.finish[a.id]||Infinity)-(race?.finish[b.id]||Infinity))||a.slot-b.slot)
  return `<div class="room-roster">${players.map((m,i)=>{
    const f=net.friends.get(m.id)
    const driver=m.driver&&net.members.find(d=>d.id===m.driver)
    const result=race?.finish[m.id]
    const score=result?(i+1)+' место · '+lap(result):race?.phase==='result'&&race.participants.includes(m.id)?'Не финишировал':''
    return `<div class="room-driver" style="--car:${memberColor(m.slot)}">
      <span class="driver-mark">${icon(f&&(f.pose.f&bitFoot)?'walk':'wheel',21)}</span>
      <span class="driver-name">${escapeText(m.name)}${m.id===net.id?' · ты':''}
        <small id="range-${m.id}">${!m.online?'Нет связи':driver?'Пассажир · '+escapeText(driver.name):score||(net.common?'В городе':m.id===net.host?'Создатель':'В комнате')+(f?' · '+formatDistance(distance(f,hero.motion)):'')}</small>
      </span>
      ${!net.common&&m.online&&m.id!==net.id&&!net.racing&&!m.driver&&!net.driver?`<button data-do="nearby" data-i="${m.id}" class="nearby">К игроку ${icon('go',15)}</button>`:''}
    </div>`
  }).join('')}</div>`
}
function room(net:Online){
  const canRace=net.connected&&!net.members.some(m=>m.driver)&&net.members.filter(m=>m.online).length>1
  const invited=net.roomLink
  return `
    <p class="eyebrow">${net.status==='reconnecting'?'Восстанавливаем связь…':'Код комнаты'}</p>
    <div class="passkey"><button data-do="copy-code" title="Скопировать код">${net.code}${icon('copy',24)}</button></div>
    ${nameForm(net)}
    <div class="room-address"><input id="room-address" value="${escapeText(invited)}" readonly aria-label="Ссылка на комнату"></div>
    <button class="primary" data-do="copy-link">${icon('link',18)} Скопировать приглашение</button>
    <p class="room-help" id="room-delivery" aria-live="polite">${local(invited)?
      'Этот адрес работает на твоём компьютере. Для игры с другого устройства запусти npm run lan и открой сетевой адрес.':
      'Передай другу ссылку или попроси открыть тот же сервер и ввести код комнаты.'}</p>
    ${net.racing?`<button data-do="resume" class="secondary">${icon('flag',17)} Вернуться в заезд</button>
       ${net.owner?'<button data-do="stop-race" class="plain">Завершить заезд для всех</button>':''}`:`
      ${net.owner?`<button class="secondary" data-do="race" ${canRace?'':'disabled'}>${icon('flag',17)} До Большого · 1,1 км</button>
        <button class="secondary" data-do="race-academy" ${canRace?'':'disabled'}>${icon('flag',17)} От «Академической» · 2,6 км</button>`:''}
      <p class="room-help">${net.owner?
        canRace?'Первый старт на Тверской, второй у метро «Академическая» с финишем за путепроводом. Начало заезда завершит текущие заказы.':'Когда войдёт друг, можно будет устроить гонку.':
        'Заезд, время суток и погоду выбирает создатель комнаты.'}</p>`}
    <button class="plain quit-room" data-do="common">${icon('friends',16)} В общую Москву</button>
    <button class="plain quit-room" data-do="leave">${icon('exit',16)} Играть одному</button>`
}

export function drawLobby(net:Online,hero:Player){
  // При смене соседей сохраняем фокус и незаконченный ввод приглашения.
  if(net.common&&net.connected&&$('city-roster')){
    $('city-roster').innerHTML=driverList(net,hero)
    label('room-status',net.error)
    return
  }
  const scroll=$('lobby')?.scrollTop??0
  const prev=$<HTMLInputElement>('room-name')
  const editing=prev&&document.activeElement===prev
  $('panel').innerHTML=`<div class="paper scroll" id="lobby"><div class="room-layout${net.common&&net.connected?' city-layout':''}">
    <section class="room-main">
      ${net.code?room(net):codeInput(net)}
      <p class="room-error" role="status" id="room-status">${escapeText(net.error||(!net.active&&net.busy?'Подключаемся…':''))}</p>
    </section>
    <section class="room-info">
      ${net.common&&net.connected?`
        <h2>Игроки рядом</h2>
        <div id="city-roster" class="scroll">${driverList(net,hero)}</div>
        <p class="room-help">Для встречи выберите одно место на карте. Подойди пешком к машине друга и нажми E, пока он стоит.</p>`:net.code?`
        <p class="eyebrow">${net.race?.phase==='result'?'Итоги спринта':'В комнате'} &nbsp; / &nbsp; ${net.members.length} из ${roomSize} <span id="latency"></span></p>
        ${driverList(net,hero)}
        ${net.racing?'':'<p class="room-help">Чтобы ехать вместе, выйди из своей машины, подойди к машине друга и нажми E или коснись подсказки. Выйти можно на остановке.</p>'}
        ${net.pin?`<button data-do="follow-pin" class="secondary">${icon('pin',16)} ${escapeText(net.pin.name)}</button>
          <button data-do="clear-pin" class="plain">Снять общую метку</button>`:
          !net.racing?`<button data-do="map" class="secondary">${icon('map',17)} Назначить встречу на карте</button>`:''}
        <button data-do="resume" class="primary">${icon('play',18)} В город</button>
        <p class="room-help">Пока ты в меню, другие игроки продолжают движение. Можешь подождать друзей здесь.</p>`:`
        <div class="room-art">${icon('friends',36)}</div>
        <h2>Одна Москва на всех</h2>
        <p>Зайдите на один сервер и выберите одно место на карте. Ближайших игроков покажут цветные точки. Чтобы сесть к водителю, подойди к машине и нажми E.</p>
        <p class="room-help">Если связь пропадёт, поездка продолжится в одиночном режиме. Вернуться в общую Москву можно здесь.</p>
        <button data-do="resume" class="secondary">Продолжить поездку</button>`}
    </section>
  </div></div>`
  $('lobby').scrollTop=scroll
  const code=$<HTMLInputElement>('room-code'),name=$<HTMLInputElement>('room-name')
  if(name){
    if(editing){
      name.value=prev.value
      name.focus({preventScroll:true})
      name.setSelectionRange(prev.selectionStart,prev.selectionEnd)
    }
    name.oninput=()=>{name.setCustomValidity('');label('name-status','')}
    $<HTMLFormElement>('nickname').onsubmit=e=>{
      e.preventDefault()
      if(!validName(name))return
      if(!net.saveName(name.value)){label('name-status','Нет связи. Попробуй ещё раз');return}
      name.value=net.nickname
      name.blur()
      label('name-status',net.nickname?'Ник сохранён':'Ты играешь гостем')
    }
  }
  if(code){
    code.addEventListener('input',()=>{
      const v=code.value.split(/room=/i).at(-1)??''
      code.value=net.entry=cleanCode(v)
    })
    code.addEventListener('keydown',e=>{
      if(e.key==='Enter'){
        e.preventDefault()
        document.querySelector<HTMLButtonElement>('[data-do="join"]')?.click()
      }
    })
  }
  const link=$<HTMLInputElement>('room-address')
  link?.addEventListener('focus',()=>link.select())
}

export function lobbyTick(net:Online,hero:Player){
  if(!net.active||!$('latency'))return
  label('latency',net.connected?net.ping+' мс':'')
  if($('city-online'))label('city-online',String(net.online))
  if(net.race)return
  for(const f of net.friends.values()){
    const mark='range-'+f.id
    if($(mark))label(mark,(net.host===f.id?'Создатель':f.pose.f&bitAway?'В меню':'В городе')+' · '+formatDistance(distance(f,hero.motion)))
  }
}
export async function invite(net:Online,link:boolean) {
  const text=link?net.roomLink:net.code
  if(!text)return
  let success=false
  try{await navigator.clipboard.writeText(text);success=true}
  catch{
    const input=$<HTMLInputElement>('room-address')
    if(!input)return
    input.value=text
    input.focus();input.select()
    try{success=document.execCommand('copy')}catch{}
    input.onblur=()=>input.value=net.roomLink
  }
  if($('room-delivery'))label('room-delivery',success?
    (link?local(text)?'Ссылка скопирована для этого компьютера':'Приглашение скопировано':'Код скопирован'):
    'Скопируй выделенный текст и передай другу')
}

const projected=new Vector3()
export class FriendLabels {
  private labels=new Map<number,HTMLDivElement>()
  private racing=false
  draw(net:Online,hero:Player,stage:Stage,camera=stage.camera){
    for(const [id,tag] of this.labels)if(!net.friends.has(id)){
      tag.remove();this.labels.delete(id)
    }
    for(const f of net.friends.values()){
      let tag=this.labels.get(f.id)
      if(!tag){
        tag=document.createElement('div')
        tag.className='driver-tag'
        tag.style.setProperty('--car',f.color)
        this.labels.set(f.id,tag)
        $('player-labels').append(tag)
      }
      const d=distance(f,hero.motion)
      const p=f.pose,tall=p.k==='bus'||p.k==='van'
      const point=projected.set(f.x,ground(f.x,f.z)+p.y+(p.f&bitFoot?2.16:tall?3.5:2.27),f.z).project(camera)
      const omit=!!(p.f&bitMetro)!==hero.inMetro || !!(p.f&bitTransit) || f.id===net.driver || d>175 || point.z>=1 || point.z< -1 || Math.abs(point.x)>.98 || Math.abs(point.y)>.97
      tag.hidden=omit
      if(omit)continue
      const rider=net.passengerOf(f.id)
      const title=f.name+(rider?' + '+rider.name:'')+(p.f&bitAway?' · пауза':'')+'  '+Math.round(d)+' м'
      if(tag.textContent!==title)tag.textContent=title
      tag.style.transform='translate('+Math.round((1+point.x)*innerWidth/2)+'px,'+Math.round((1-point.y)*innerHeight/2)+'px) translate(-50%,-100%)'
    }
    const race=net.race
    if(net.racing&&race){
      this.racing=true
      const done=race.finish[net.id]
      const ready=race.phase==='countdown'
      const launch=race.phase==='racing'&&net.time-race.start<850
      const count=net.departure
      show('start-count',ready||launch)
      label('start-count',launch?'МАРШ':count>3?'НА СТАРТ':String(Math.max(1,count)))
      show('objective',true)
      $('objective').dataset.do='online'
      $('obj-time').classList.remove('urgent')
      const place=Object.values(race.finish).filter(t=>t<=done).length
      label('obj-text',done?'Финиш  ·  '+place+' место':courses[race.course].finish+'  ·  '+race.gate[net.id]+' / '+race.gates.length)
      label('obj-time',done?lap(done):ready?'СТАРТ':duration((net.time-race.start)*.001))
    }else if(this.racing){
      this.racing=false
      $('objective').dataset.do='jobs'
      show('start-count',false)
      show('objective',false)
    }
  }
}
