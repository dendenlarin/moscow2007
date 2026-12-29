import {autodrive} from './autodrive.mjs'
import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'
const url=address(process.argv[2])
const lessons=process.argv[3]==='lessons'
const courts=process.argv[3]==='courts',traffic=process.argv[4]==='traffic'
const academy=process.argv[3]==='academy',yards=process.argv[3]==='yards'
await withBrowser(async open=>{
 const page=await open(url)
 page.on('console',m=>{if(m.text().startsWith('Этап '))console.log(m.text())})
 if(!traffic){
   await page.keyboard.press('Escape')
   for(let n=0;n<2;n++)await page.locator('[data-do=traffic]').click()
 }
 await page.keyboard.press('j')
 if(academy||yards||courts||lessons)await page.locator('[data-do=job]').filter({hasText:lessons?'После уроков':courts?'Дворы детства':yards?'После сеанса':'По Черёмушкам'}).click()
 await page.locator('[data-do=begin]').click()
 await page.waitForFunction(id=>window.preview.j.job===id,lessons?11:courts?10:yards?9:academy?8:0)
 const stats=await page.evaluate(autodrive)
 console.log(JSON.stringify({...stats,logs:undefined}))
 if(stats.done!==1)console.log(stats.logs)
 assert.equal(stats.done,1)
 assert.equal(stats.damage,0)
 if(traffic)assert.ok(stats.traffic>0)
 if(lessons){
   assert.deepEqual(stats.legs,[1,2,3,4])
   assert.ok(stats.dist>3550&&stats.dist<3900)
   assert.equal(stats.cash,2900)
 }else if(courts){
   assert.deepEqual(stats.legs,[1,2])
   assert.ok(stats.dist>655&&stats.dist<780)
   assert.equal(stats.cash,2100)
 }else if(yards){
   assert.deepEqual(stats.legs,[1,2,3])
   assert.ok(stats.dist>2260 && stats.dist<2530)
   assert.equal(stats.cash,2650)
 }else if(academy){
   assert.deepEqual(stats.legs,[1,2,3,4,5])
   assert.ok(stats.dist>5700 && stats.dist<6300)
   assert.equal(stats.cash,4000)
 }else{
   assert.ok(stats.dist>1070 && stats.dist<1130)
   assert.equal(stats.cash,1850)
 }
 await page.screenshot({path:lessons?'.cache/finish-lessons.jpg':courts?'.cache/finish-courts.jpg':yards?'.cache/finish-yards.jpg':academy?'.cache/finish-academy.jpg':'.cache/finish.jpg',quality:92})
})
