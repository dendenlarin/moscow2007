import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

const url=address(process.argv[2])
const button=(page,action)=>page.locator('[data-do="'+action+'"]:visible').first()
const options={viewport:{width:800,height:480}}
const firstVisit=page=>page.addInitScript(()=>{
  // Фиксируем фактическое воспроизведение HTMLAudioElement, не меняя источник и звук.
  const play=HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play=function(){
    if(this instanceof HTMLAudioElement)window.testRadio=this
    return play.call(this)
  }
  const connect=AudioNode.prototype.connect
  window.mix=[]
  AudioNode.prototype.connect=function(to,...args){
    if(this instanceof GainNode&&to instanceof DynamicsCompressorNode)window.mix.push(this.gain)
    return connect.call(this,to,...args)
  }
  if(!localStorage.getItem('moskva-09.v1'))localStorage.setItem('moskva-09.v1',JSON.stringify({
    settings:{quality:'low',station:0,volume:.6,hints:false}
  }))
})
const capture=(page,name)=>page.screenshot({path:'.cache/screen-'+name+'.jpg',quality:88})
// Измеряем задержки отрисовки и поступления данных раздельно.
const monitor=async(page,who)=>{
  await page.evaluate(()=>{
    let last=performance.now()
    window.maxFrame=0
    window.seatClicks=0
    window.closeCodes=[]
    document.addEventListener('click',e=>{if(e.target.closest?.('#walking'))window.seatClicks++},true)
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        this.addEventListener('close',e=>window.closeCodes.push(e.code))
      }
    }
    function frame(t){
      window.maxFrame=Math.max(window.maxFrame,t-last)
      last=t
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  let opened=0,closed=0,last=0,delay=0
  const requests=[],responses=[]
  page.on('websocket',ws=>{
    opened++
    last=performance.now()
    ws.on('framesent',({payload})=>{
      if(typeof payload==='string'&&payload.startsWith('{"type":"seat"'))
        requests.push(JSON.parse(payload).driver?'посадка':'выход')
    })
    ws.on('framereceived',({payload})=>{
      if(typeof payload==='string'&&payload.startsWith('{"type":"roster"'))
        responses.push(JSON.parse(payload).members.some(m=>m.driver)?'вдвоём':'раздельно')
      if(typeof payload==='string'&&payload.startsWith('{"type":"error"'))responses.push('отказ')
      const now=performance.now()
      delay=Math.max(delay,now-last)
      last=now
    })
    ws.on('close',()=>{closed++})
  })
  return async()=>console.log(who,'сокетов',opened,'разрывов',closed,'пауза пакетов, мс',Math.round(delay),
    'запросы',requests,'места',responses,await page.evaluate(()=>({
      maxFrame:Math.round(window.maxFrame),codes:window.closeCodes,taps:window.seatClicks,
      walking:document.body.classList.contains('on-foot'),passenger:document.body.classList.contains('passenger'),
      stopped:document.querySelector('#speed')?.textContent==='0'
    })))
}
const ready=page=>page.waitForFunction(()=>document.querySelector('#loading')?.hidden===true)
const go=page=>page.waitForFunction(()=>Number(document.querySelector('#speed')?.textContent)>7)
await withBrowser(async open=>{
  const a=await open(url+'?address='+encodeURIComponent('Большая Черёмушкинская 2 к4'),options,firstVisit)
  await capture(a,'house')
  const files=async page=>page.evaluate(()=>{
    const list=performance.getEntriesByType('resource').filter(r=>r.name.includes('/map/')||r.name.includes('/materials/'))
    return {count:list.length,bytes:list.reduce((n,r)=>n+r.transferSize,0),
      versions:list.filter(r=>!/[?]v=[a-f0-9]{12}$/.test(r.name)).length,
      address:list.some(r=>r.name.includes('/addresses.bin'))}
  })
  const cold=await files(a)
  assert.ok(cold.address&&cold.count>12,'По ссылке не загружены карта и адреса')
  assert.equal(cold.versions,0)
  await a.goto(url+'?place=academy&solo=1',{waitUntil:'domcontentloaded'})
  await ready(a)
  const warm=await files(a)
  console.log('Карта и текстуры, первый адрес и соседнее метро',cold,warm)
  assert.ok(!warm.address&&warm.count>12)
  await capture(a,'academy')
  const radioRequests=()=>a.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('radio2007')).length)
  assert.equal(await radioRequests(),0,'Эфир не должен загружаться вместе с картой')
  await a.keyboard.press('n')
  await a.waitForFunction(()=>document.querySelector('#station')?.textContent==='Радио 2007')
  await a.waitForFunction(()=>window.testRadio?.currentTime>.15&&!window.testRadio.paused)
  const radio=await a.evaluate(()=>({duration:window.testRadio.duration,loop:window.testRadio.loop,
    path:new URL(window.testRadio.currentSrc).pathname}))
  assert.ok(radio.loop&&Math.abs(radio.duration-1357.1)<1)
  assert.match(radio.path,/radio2007/)
  console.log('Эфир играет, длительность и повтор проверены',radio)
  await capture(a,'radio')
  await a.keyboard.press('Escape')
  const game=a.locator('#volume'),music=a.locator('#radio-volume')
  assert.equal(await game.inputValue(),'45')
  assert.equal(await music.inputValue(),'75')
  await game.press('Home')
  await music.press('ArrowRight')
  assert.equal(await music.inputValue(),'76')
  await capture(a,'audio-settings')
  await a.keyboard.press('Escape')
  await a.waitForFunction(()=>window.mix[0].value<.0001&&Math.abs(window.mix[1].value-.76*.37)<.001&&!window.testRadio.paused)
  const levels=await a.evaluate(()=>JSON.parse(localStorage.getItem('moskva-09.v1')).settings)
  assert.equal(levels.volume,0)
  assert.equal(levels.radioVolume,.76)
  await a.keyboard.press('q')
  await a.waitForFunction(()=>window.testRadio.paused)
  await a.keyboard.press('q')
  await a.waitForFunction(()=>!window.testRadio.paused&&window.mix[0].value<.0001&&window.mix[1].value>.27)
  console.log('Музыка играет при нулевом звуке игры, раздельные настройки и Q проверены')
  await a.keyboard.press('n')
  await a.waitForFunction(()=>window.testRadio.paused&&!window.testRadio.hasAttribute('src'))
  await a.keyboard.down('w')
  await go(a)
  await a.keyboard.up('w')
  await a.keyboard.press('r')
  await a.waitForFunction(()=>document.querySelector('#speed')?.textContent==='0')
  await a.keyboard.press('l')
  await a.locator('#room-name').fill('Лена')
  const host=await monitor(a,'Водитель')
  await button(a,'create').click()
  const invitation=await a.locator('#room-address').inputValue()
  const code=new URL(invitation).hash.slice(6)
  assert.equal(new URL(invitation).origin,new URL(url).origin)
  assert.match(code,/^[A-Z2-9]{6}$/)
  const b=await open(url+'?address=' + encodeURIComponent('Тверская 13') + new URL(invitation).hash,
    {viewport:{width:390,height:844},hasTouch:true,isMobile:true},firstVisit)
  assert.equal(await b.locator('#room-code').inputValue(),code)
  assert.equal((await files(b)).address,false,'Приглашение должно иметь приоритет')
  await b.locator('#room-name').fill('Саша')
  const guest=await monitor(b,'Пассажир')
  try{
    await button(b,'join').click()
    await a.waitForFunction(()=>document.querySelectorAll('.room-driver').length===2)
    await b.waitForSelector('.driver-tag:visible')
    await button(a,'resume').click()
    await a.keyboard.press('t')
    await b.waitForFunction(()=>document.querySelector('#clock')?.textContent?.startsWith('22:'))
    // Пока друг подходит, водитель ждёт в меню комнаты. Два одновременных
    // рендера SwiftShader на одном раннере могут растягивать кадр на секунды.
    await a.keyboard.press('l')
    await a.waitForSelector('#room-address')
    await capture(b,'friend')
    const gas=b.locator('[data-key=KeyW]')
    await gas.waitFor({state:'visible'})
    const {x,y,width,height}=await gas.boundingBox()
    const c=await b.context().newCDPSession(b)
    await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]})
    await go(b)
    await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    // Заходим с телефона. Автомобиль хозяина стоит впереди в той же полосе.
    await b.keyboard.down('Space')
    try{
      await b.waitForFunction(()=>document.querySelector('#speed')?.textContent==='0')
    }finally{await b.keyboard.up('Space')}
    console.log('До выхода',await b.locator('.driver-tag').allTextContents())
    await b.keyboard.press('e')
    await b.waitForSelector('body.on-foot')
    await b.keyboard.down('w')
    try{
      await b.waitForFunction(()=>document.querySelector('#walking')?.textContent?.includes('Пассажиром'),undefined,{timeout:100000})
    }catch(error){
      await capture(b,'approach-error')
      console.log('Не дошли до двери',await b.locator('#walking').textContent(),await b.locator('.driver-tag').allTextContents())
      throw error
    }finally{await b.keyboard.up('w')}
    await capture(b,'door')
    await b.keyboard.press('e')
    try{
      await b.waitForSelector('body.passenger')
    }catch(error){
      await capture(b,'seat-error')
      console.log('После E',await b.locator('#walking').textContent(),await b.locator('#toast').textContent())
      throw error
    }
    console.log('Посадка по E',await b.locator('#walking').textContent())
    assert.equal(await gas.isVisible(),false)
    assert.equal(await b.locator('.driver-tag:visible').count(),0)
    await b.keyboard.down('w')
    await b.waitForFunction(()=>document.querySelector('#walking')?.textContent?.includes('Лена'))
    assert.equal(await b.locator('#speed').textContent(),'0')
    await b.keyboard.up('w')
    await button(a,'resume').click()
    await a.keyboard.down('w')
    try{
      await go(a)
      await go(b)
      console.log('Оба видят движение',await a.locator('#speed').innerText(),await b.locator('#speed').innerText())
      await capture(b,'ride')
    }finally{await a.keyboard.up('w')}
    // На медленном кадре снимок пассажира отстаёт от состояния водителя.
    // Дожидаемся торможения с обеих сторон. Водитель ждёт в меню комнаты.
    await a.keyboard.down('Space')
    try{
      await a.waitForFunction(()=>document.querySelector('#speed')?.textContent==='0')
      await a.keyboard.press('l')
      await a.waitForSelector('#room-address')
      await b.waitForFunction(()=>document.querySelector('#speed')?.textContent==='0'&&
        document.querySelector('#walking')?.textContent?.includes('Выйти'))
    }finally{await a.keyboard.up('Space')}
    await b.locator('#walking').tap()
    await b.waitForSelector('body.on-foot')
    await capture(b,'outside')
    // После выхода автомобиль может оказаться за спиной или сбоку от узкой камеры.
    // Доступность повторной посадки зависит от двери, а не от метки в кадре.
    await b.waitForFunction(()=>document.querySelector('#walking')?.textContent?.includes('Пассажиром'))
    await b.locator('#walking').tap()
    await b.waitForSelector('body.passenger')
    await b.keyboard.press('e')
    await b.waitForSelector('body.on-foot')
    console.log('Пеший игрок сел по E, ехал со скоростью водителя, вышел и повторил посадку с телефона')
  }catch(error){
    await capture(b,'passenger-error').catch(()=>{})
    throw error
  }finally{
    await Promise.all([host(),guest()])
  }
  for(const p of [b,a]){
    if(p===b)await p.keyboard.press('l')
    await button(p,'leave').click()
    await p.waitForSelector('#room-address',{state:'detached'})
  }
  console.log('Ссылка на корпус, управление с клавиатуры и касанием, комната на двоих, смена времени и выход проверены')
})
