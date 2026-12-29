import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

const url=address(process.argv[2])
const button=(page,action)=>page.locator('[data-do="'+action+'"]:visible').first()
const options={viewport:{width:896,height:546}}
const firstVisit=page=>page.addInitScript(()=>{
  if(!localStorage.getItem('moskva-09.v1'))localStorage.setItem('moskva-09.v1',JSON.stringify({
    settings:{quality:'low',station:0,volume:0,hints:false}
  }))
})
const capture=(page,name)=>page.screenshot({path:'.cache/screen-'+name+'.jpg',quality:88})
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
  await a.goto(url+'?place=academy',{waitUntil:'domcontentloaded'})
  await ready(a)
  const warm=await files(a)
  console.log('Карта и текстуры, первый адрес и соседнее метро',cold,warm)
  assert.ok(!warm.address&&warm.count>12)
  await capture(a,'academy')
  await a.keyboard.down('w')
  await go(a)
  await a.keyboard.up('w')
  await a.keyboard.press('l')
  await a.locator('#room-name').fill('Лена')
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
  await button(b,'join').click()
  await a.waitForFunction(()=>document.querySelectorAll('.room-driver').length===2)
  await b.waitForSelector('.driver-tag:visible')
  await button(a,'resume').click()
  await a.keyboard.press('t')
  await b.waitForFunction(()=>document.querySelector('#clock')?.textContent?.startsWith('22:'))
  await capture(b,'friend')
  const gas=b.locator('[data-key=KeyW]')
  await gas.waitFor({state:'visible'})
  const {x,y,width,height}=await gas.boundingBox()
  const c=await b.context().newCDPSession(b)
  await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]})
  await go(b)
  await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  for(const p of [b,a]){
    await p.keyboard.press('l')
    await button(p,'leave').click()
    await p.waitForSelector('#room-address',{state:'detached'})
  }
  console.log('Ссылка на корпус, управление с клавиатуры и касанием, комната на двоих, смена времени и выход проверены')
})
