import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

const url=address(process.argv[2])
const button=(page,action)=>page.locator('[data-do="'+action+'"]:visible').first()
const capture=async (page,base)=>page.screenshot({path:'.cache/'+base+'.jpg',quality:87})
const data=page=>page.evaluate(()=>window.preview?{
  street:preview.hero.street,code:preview.net.code,
  x:preview.p.x,z:preview.p.z,rain:preview.save.settings.rain,
  friends:[...preview.net.friends.values()].map(f=>[f.name,f.x,f.z,f.pose.f]),
  drivers:preview.traffic.cars.map(c=>c.id),gate:preview.net.race?.gate[preview.net.id]
}:null)
const drive=async p=>{
  if(!await p.locator('#hud').isVisible())await button(p,'resume').click()
  await p.keyboard.down('w')
  await p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>25)
  await p.waitForFunction(()=>document.querySelector('#obj-text').textContent.includes('1 /'),{},{timeout:13000})
  await p.keyboard.up('w')
}

await withBrowser(async open=>{
  const a=await open(url,{viewport:{width:1250,height:770}})
  let b
  try{
    await a.locator('#name-guest').click()
    await a.waitForFunction(()=>document.querySelector('#online-label')?.textContent==='Москва')
    await a.keyboard.press('l')
    await a.locator('#room-name').fill('Лена')
    await a.locator('#room-name').press('Enter')
    await a.waitForFunction(()=>document.querySelector('#city-roster')?.textContent.includes('Лена'))
    assert.equal(await a.evaluate(()=>localStorage.getItem('msk09.player')),'Лена')
    await capture(a,'lobby')
    await button(a,'create').click()
    await a.waitForSelector('#room-address',{timeout:10000})
    const invite=await a.locator('#room-address').inputValue()
    const code=new URL(invite).hash.slice(6)
    assert.match(code,/^[A-Z2-9]{6}$/)
    console.log('Код и приглашение',invite)
    await capture(a,'party')
    b=await open(invite,{viewport:{width:1080,height:680}},async page=>{
      await page.addInitScript(()=>localStorage.setItem('moskva-09.v1',JSON.stringify({car:{kind:'classic',color:0xf3ddad},cash:5700})))
    })
    assert.equal(await b.locator('#room-code').inputValue(),code)
    await b.locator('#room-name').fill('Саша')
    await b.locator('#room-code').fill('AAAAA1')
    let ready=0
    b.on('websocket',socket=>socket.on('framesent',({payload})=>{
      if(typeof payload==='string'&&JSON.parse(payload).type==='ready')ready++
    }))
    await button(b,'join').click()
    await b.waitForFunction(()=>document.querySelector('.room-error')?.textContent.includes('не найдена'))
    await b.locator('#room-code').fill(code.toLowerCase())
    await b.locator('#room-code').press('Enter')
    await b.waitForSelector('.driver-tag:visible')
    await a.waitForFunction(()=>document.querySelectorAll('.room-driver').length===2)
    await capture(a,'joined')
    await capture(b,'friend')
    const first=await data(a),second=await data(b)
    if(first){
      assert.ok(Math.hypot(first.x-second.x,first.z-second.z)>5)
      assert.ok(first.drivers.filter(d=>second.drivers.includes(d)).length>2)
    }
    await button(a,'resume').click()
    await a.keyboard.press('t')
    await b.waitForFunction(()=>document.querySelector('#clock')?.textContent?.startsWith('22:'))
    await a.waitForFunction(()=>document.querySelector('#clock')?.textContent?.startsWith('22:'))
    if(first) {
      const darkness=await Promise.all([a,b].map(page=>page.evaluate(()=>preview.stage.night)))
      assert.deepEqual(darkness,[1,1])
    }
    await a.keyboard.press('t')
    await b.waitForFunction(()=>document.querySelector('#clock')?.textContent?.startsWith('14:'))
    await a.keyboard.press('b')
    await b.waitForFunction(()=>document.querySelector('#weather')?.innerHTML.includes('M5 15'))
    await a.keyboard.press('f')
    if(second)await b.waitForFunction(()=>[...preview.net.friends.values()][0].pose.f&1)
    await capture(b,'walking-friend')
    await a.keyboard.press('f')
    await a.keyboard.press('m')
    await a.locator('#search').fill('Кинотеатр «Салют»')
    await a.locator('#search').press('Enter')
    await button(a,'pin').click()
    await b.waitForSelector('#guidance:visible')
    if(first)for(const peer of [a,b]){
      await peer.waitForFunction(()=>{
        const {net,j}=window.preview
        // В конечной вершине сходятся два проезда, поэтому сверяем место, а не номер.
        const t=j.places.salut.target,end=j.route?.points.at(-1)
        return net.pin&&Math.hypot(net.pin.x-t.x,net.pin.z-t.z)<.2&&end&&Math.hypot(end.x-t.x,end.z-t.z)<.2
      })
      const {court,expected,exit,exits}=await peer.evaluate(()=>{
        const {j,roads}=window.preview
        const target=j.places.salut.target,end=j.route.points.at(-1)
        const exits=roads.courts.routes(target,j.route.points[0]).exits.map(e=>e.gate.id)
        return {court:end.court&&roads.stop(end,3,end.y)?.court,expected:target.court,exit:end.edge,exits}
      })
      assert.equal(court,expected)
      assert.ok(exits.includes(exit))
    }
    await a.keyboard.press('m')
    await a.locator('#search').fill('Кремль')
    await a.locator('#search').press('Enter')
    await button(a,'pin').click()
    await b.waitForSelector('#guidance:visible')
    await a.keyboard.press('l')
    // Друг начинает спринт, пока гость восстанавливает графику в гараже.
    await b.keyboard.press('g')
    await b.waitForSelector('.garage-view:visible')
    const ext=await b.locator('#game').evaluateHandle(canvas=>{
      const ext=canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
      ext.loseContext()
      return ext
    })
    await b.waitForSelector('#reload:visible')
    await button(a,'race').click()
    await b.locator('.garage-view').waitFor({state:'hidden'})
    await ext.evaluate(e=>e.restoreContext())
    await ext.dispose()
    await b.locator('#loading').waitFor({state:'hidden'})
    await button(b,'resume').waitFor()
    assert.equal(ready,0,'Гость ещё на паузе')
    await button(b,'resume').click()
    await a.waitForSelector('#start-count:visible')
    assert.equal(ready,1,'Гость отправляет готовность один раз')
    await b.waitForSelector('#start-count:visible')
    await b.waitForFunction(()=>document.querySelector('#start-count').textContent==='3')
    await capture(b,'countdown')
    await b.waitForSelector('#start-count',{state:'hidden',timeout:6500})
    await Promise.all([drive(a),drive(b)])
    if(first)console.log('Первый створ пройден',await data(b))
    await capture(b,'sprint')
    await a.keyboard.press('l')
    await button(a,'stop-race').click()
    await a.waitForSelector('[data-do=race]')
    await button(a,'leave').click()
    await a.waitForSelector('#room-code')
    await b.keyboard.press('l')
    await b.waitForSelector('[data-do=race]')
    await button(b,'leave').click()
    await b.waitForSelector('#room-code')
    for(const page of [a,b])await button(page,'common').click()
    for(const page of [a,b]){
      await page.waitForFunction(()=>document.querySelectorAll('#city-roster .room-driver').length>=2)
      assert.equal(new URL(page.url()).hash,'')
    }
    await button(a,'resume').click()
    await a.keyboard.down('Tab')
    await a.waitForFunction(()=>document.querySelectorAll('#city-rows .city-row').length>=2)
    await a.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await a.keyboard.up('Tab')
    assert.ok(await a.locator('#hud').isVisible())
    assert.equal(await a.locator('#city-players').count(),0)
    await a.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await a.keyboard.press('m')
    await button(a,'city-all').click()
    await a.waitForFunction(()=>document.querySelectorAll('#map-roster .city-row').length>=2)
    console.log('Общий город, приглашение, неверный код, друзья, трафик, время, погода, маршрут, старт, передача комнаты и возврат в город проверены')
  }catch(e){
    for(const [p,id] of [[a,'a'],[b,'b']])if(p){
      await capture(p,'error-'+id)
      console.log('Окно',id,await data(p),(await p.locator('body').innerText()).slice(-400))
    }
    throw e
  }
},{multiplayer:true})
