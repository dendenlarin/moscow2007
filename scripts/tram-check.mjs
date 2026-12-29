import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

// Сервер сам выбирает видимые поезда. Сравнение по времени отправки
// работает и в собранной игре, где отладочного окна нет.
const url=address(process.argv[2])
const opts={viewport:{width:985,height:610}}
const states=[new Map(),new Map()]
const observe=index=>page=>page.on('websocket',socket=>{
  if(!socket.url().endsWith('/play'))return
  socket.on('framereceived',({payload})=>{
    const f=JSON.parse(payload)
    if(f.type==='frame'&&f.cars)states[index].set(f.time,f.trams||[])
  })
})
const train=page=>page.evaluate(()=>{
  const {traffic,hero,p,net}=window.preview
  const head=traffic.trams.cars[0]
  return {x:head?.x,z:head?.z,speed:head?.speed,doors:head?.doors,n:traffic.trams.cars.length,
    pos:[p.x,p.z],damage:hero.damage,room:net.code}
})
await withBrowser(async open=>{
  const a=await open(url+'?place=tram',opts,observe(0))
  const dev=await a.evaluate(()=>!!window.preview)
  await a.keyboard.press('l')
  await a.locator('#room-name').fill('Лена')
  await a.locator('[data-do=create]').click()
  const invitation=await a.locator('#room-address').inputValue()
  const b=await open(url+new URL(invitation).hash,opts,observe(1))
  await b.locator('#room-name').fill('Андрей')
  await b.locator('[data-do=join]').click()
  await b.waitForSelector('.driver-tag:visible')
  if(dev){
    await b.waitForFunction(()=>preview.traffic.trams.cars.length>=2)
    const [c,d]=await Promise.all([a,b].map(train))
    const error=Math.hypot(c.x-d.x,c.z-d.z)
    assert.equal(c.room,d.room)
    assert.ok(error<1.6,'Поезд у игроков в разных местах '+error)
    console.log('Расхождение на ходу, м',error.toFixed(3))
    await b.waitForFunction(()=>preview.traffic.trams.cars[0]?.doors>.99)
    const [e,f]=await Promise.all([a,b].map(train))
    assert.ok(e.doors>.95&&f.doors>.95&&e.speed===0&&f.speed===0)
    assert.ok(Math.hypot(e.x-f.x,e.z-f.z)<.03)
    assert.equal(e.damage+f.damage,0)
    await b.evaluate(()=>preview.net.socket.close())
    await b.waitForFunction(()=>preview.net.connected&&preview.net.resumed)
    await b.waitForFunction(()=>preview.traffic.trams.cars[0]?.doors>.95)
    assert.equal((await train(b)).room,e.room)
    console.log('После возврата те же двери открыты у обоих')
    await b.waitForFunction(()=>preview.traffic.trams.cars[0]?.speed>.65)
  }else await b.waitForTimeout(18300)
  const common=[...states[0]].filter(([time,rows])=>rows.some(r=>r[0]===0)&&states[1].get(time)?.some(r=>r[0]===0))
  assert.ok(common.length>65,'Не хватает общих кадров '+common.length)
  let moving=false,stopped=false,opened=false,closed=false,restart=false
  for(const [time,rows] of common){
    const row=rows.find(r=>r[0]===0)
    assert.deepEqual(row,states[1].get(time).find(r=>r[0]===0))
    const [,,speed,doors]=row
    assert.ok(!speed||doors===0)
    if(speed>0)moving=true
    if(!speed&&moving)stopped=true
    if(stopped&&doors===100)opened=true
    if(opened&&doors===0)closed=true
    if(closed&&speed>0)restart=true
  }
  assert.ok(restart,JSON.stringify({moving,stopped,opened,closed,restart}))
  console.log('Общих снимков состава',common.length,'прибытие, открытие, закрытие, отправление совпали')
  if(dev){
    await a.locator('[data-do=race-academy]').click()
    for(const page of [a,b]){
      await page.waitForFunction(()=>preview.net.racing)
      assert.equal((await train(page)).n,0)
    }
    await b.evaluate(()=>preview.net.leave())
    await a.waitForFunction(()=>!preview.net.racing)
    await a.evaluate(()=>preview.net.leave())
    assert.ok(!(await train(a)).room)
    console.log('Гонка без вагонов, выход в одиночный режим')
  }
})
