import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

// Для этой проверки нужен сервер разработки с данным клиентом и сервером комнат.
const url=address(process.argv[2])
const button=(page,id)=>page.locator('[data-do="'+id+'"]:visible').first()
const move=(page,id)=>page.evaluate(async key=>{
  const {move,j,world,p}=window.preview
  await move(j.places[key].target)
  return [p.x,p.z,world.readyAround(p)]
},id)
const nearby=async page=>{
  await page.keyboard.press('l')
  await button(page,'nearby').click()
  await page.waitForSelector('#hud:visible')
  await page.waitForFunction(()=>{
    const {net,p,world}=window.preview,f=[...net.friends.values()][0]
    return f&&Math.hypot(f.x-p.x,f.z-p.z)<30&&world.readyAround(p)
  })
}

await withBrowser(async open=>{
  const a=await open(url,{viewport:{width:1140,height:710}})
  if(!await a.evaluate(()=>!!window.preview))throw Error('Для этой проверки нужен сервер разработки')
  const b=await open(url,{viewport:{width:974,height:614}},page=>page.addInitScript(()=>{
    localStorage.setItem('moskva-09.v1',JSON.stringify({car:{kind:'classic',color:0xf3ddad},cash:5700,settings:{camera:'north'}}))
  }))
  assert.deepEqual(await b.evaluate(()=>[preview.hero.cash,preview.save.settings.camera]),[5700,'chase'])
  await a.keyboard.press('l')
  await button(a,'create').click()
  const code=await a.locator('#room-address').inputValue().then(v=>new URL(v).hash.slice(6))
  await button(a,'resume').click()
  await b.keyboard.press('l')
  await b.locator('#room-code').fill(code)
  await button(b,'join').click()
  await b.waitForSelector('#hud:visible')
  await a.waitForFunction(()=>preview.net.friends.size===1)
  const [x,z,ready]=await move(a,'zelenograd'),[u,v,loaded]=await move(b,'butovo')
  const apart=Math.hypot(x-u,z-v)
  assert.ok(ready&&loaded&&apart>40000)
  const check=page=>page.waitForFunction(()=>{
    const {p,net,traffic}=window.preview,f=[...net.friends.values()][0]
    return f&&Math.hypot(f.x-p.x,f.z-p.z)>40000&&traffic.cars.length>=2&&
      traffic.cars.every(c=>Math.hypot(c.x-p.x,c.z-p.z)<180)
  })
  await Promise.all([check(a),check(b)])
  console.log('Два района, местный трафик. Расстояние между игроками',Math.round(apart),'м')
  await move(a,'savel')
  await b.waitForFunction(()=>Math.abs([...preview.net.friends.values()][0].x+2000)<50)
  await nearby(b)
  const key=await a.evaluate(()=>{
    const {hero,p,stage,net,action}=preview
    const car=stage.city.parked.find(c=>Math.hypot(c.x+1999,c.z+4911)<32)
    if(!car)throw Error('Нет машин на площади')
    action('interact')
    if(!hero.walking)throw Error('Не удалось выйти из машины')
    p.x=car.x+.1
    p.z=car.z
    p.y=car.y
    hero.invalidateCars()
    net.transmit(true)
    action('interact')
    if(hero.walking||!hero.taken.has(car.key))throw Error('Не удалось сесть в выбранную машину')
    return car.key
  })
  assert.match(key,/^p-?\d+_-?\d+$/)
  await b.waitForFunction(key=>preview.hero.taken.has(key),key)
  const id=await b.evaluate(()=>{const n=preview.net;n.socket.close();return n.id})
  await b.waitForFunction(id=>preview.net.connected&&preview.net.id===id&&preview.net.resumed,id)
  assert.ok(await b.evaluate(key=>preview.hero.taken.has(key)&&preview.net.friends.size===1,key))
  console.log('Встреча на площади, пересадка в припаркованную машину и возврат после обрыва проверены')
  await a.keyboard.press('l')
  await button(a,'leave').click()
  await b.waitForFunction(()=>preview.net.owner&&preview.net.members.length===1)
  await b.keyboard.press('l')
  await button(b,'leave').click()
  assert.equal(await b.evaluate(key=>preview.hero.taken.has(key),key),false)
  console.log('Выход обоих игроков, возврат к одиночным стоянкам и старое сохранение проверены')
})
