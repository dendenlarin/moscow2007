import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'
import {autodrive} from './autodrive.mjs'
const url=address(process.argv[2])
const academic=process.argv[3]==='academy'
const opts={viewport:{width:1040,height:650}}
await withBrowser(async open=>{
  const a=await open(url,opts)
  await a.keyboard.press('l')
  await a.locator('#room-name').fill('Лена')
  await a.locator('[data-do=create]').click()
  const invitation=await a.locator('#room-address').inputValue()
  const b=await open(invitation,opts)
  await b.locator('#room-name').fill('Андрей')
  await b.locator('[data-do=join]').click()
  await b.waitForSelector('.driver-tag:visible')
  await b.evaluate(()=>preview.net.socket.close())
  await b.waitForFunction(()=>preview.net.connected&&preview.net.resumed)
  console.log('Связь восстановлена в той же комнате')
  await a.locator(academic?'[data-do=race-academy]':'[data-do=race]').click()
  await Promise.all([a,b].map(page=>page.waitForFunction(()=>preview.net.race?.phase==='racing')))
  const results=await Promise.all([a.evaluate(autodrive,23),b.evaluate(autodrive,21)])
  for(const s of results){
    console.log(JSON.stringify({...s,logs:undefined}))
    if(!s.online)console.log(s.logs)
    assert.ok(s.online>0&&s.online<(academic?208000:99000))
    assert.ok(academic?s.dist>2500&&s.dist<2680:s.dist>1060&&s.dist<1160)
    assert.ok(s.damage<10)
  }
  for(const p of [a,b])await p.waitForFunction(()=>preview.net.race?.phase==='result')
  const result=async page=>page.evaluate(()=>preview.net.race)
  const race=await result(a)
  assert.deepEqual(race,await result(b))
  assert.equal(race.course,academic?'academy':'centre')
  assert.equal(Object.keys(race.finish).length,2)
  assert.ok(race.finish[1]<race.finish[2])
  assert.equal(race.gate[1],race.gates.length)
  assert.equal(race.gate[2],race.gates.length)
  await a.keyboard.press('l')
  await a.screenshot({path:academic?'.cache/results-academy.jpg':'.cache/results.jpg',quality:90})
  console.log('Одинаковые результаты в обоих окнах',race.finish)
})
