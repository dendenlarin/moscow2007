import assert from 'node:assert/strict'
import {preview} from 'vite'
import {withBrowser} from './browser.mjs'

const site=process.argv[2]
const server=site?undefined:await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const url=site??'http://127.0.0.1:'+server.httpServer.address().port+'/'
const snap=(page,name)=>page.screenshot({path:'.cache/screen-ride-'+name+'.jpg',quality:90})
const init=page=>page.addInitScript(()=>localStorage.setItem('moskva-09.v1',JSON.stringify({
  settings:{quality:'low',station:0,hints:false,traffic:1}
})))

try{
  await withBrowser(async open=>{
    for(const [kind,line] of [['tram','Трамвай № 26'],['bus','Автобус № 196'],['van','Маршрутка № 329м']]){
      const page=await open(url+'?transit='+kind,{viewport:{width:896,height:512}},init)
      try{
        const button=page.locator('#walking')
        console.log('У остановки',await button.textContent())
        await page.waitForFunction(()=>document.querySelector('#walking').textContent.includes('Сесть'))
        assert.ok((await button.innerText()).includes(line))
        await snap(page,kind+'-stop')
        await page.keyboard.press('KeyE')
        await page.waitForFunction(()=>document.body.classList.contains('passenger'))
        await page.keyboard.press('KeyM')
        await page.waitForSelector('#line-picker:visible')
        const number=line.split(' ').at(-1)
        assert.equal(await page.locator('#line-picker [aria-pressed=true]').innerText(),number)
        const rows=page.locator('#map-list button')
        assert.equal(await rows.filter({hasText:'до разворота'}).count(),kind==='bus'?2:1)
        assert.equal(await rows.filter({hasText:'после разворота'}).count(),kind==='bus'?2:1)
        const far=rows.last()
        const stop=await far.locator('span').innerText()
        await far.click()
        const plan=page.locator('#destination [data-do=route]')
        assert.match(await plan.innerText(),/Доехать/)
        await snap(page,kind+'-map')
        await plan.click()
        await page.waitForFunction(name=>document.querySelector('#ride-goal').textContent.includes(name),stop)
        await snap(page,kind+'-aboard')
        await button.click()
        await page.waitForFunction(()=>!document.body.classList.contains('passenger'))
        assert.ok(await page.locator('#ride-goal').isHidden())
        await snap(page,kind+'-exit')
        console.log(line,'посадка по E с улицы и выход на тротуар по нажатию подсказки')
      }catch(error){
        console.log(kind,await page.locator('#walking').textContent())
        await snap(page,kind+'-error')
        throw error
      }finally{await page.close()}
    }
  })
}finally{await server?.close()}
