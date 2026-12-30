import assert from 'node:assert/strict'
import {preview} from 'vite'
import {withBrowser} from './browser.mjs'

const site=process.argv[2]
const server=site?undefined:await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const url=site??'http://127.0.0.1:'+server.httpServer.address().port+'/'
const snap=(page,name)=>page.screenshot({path:'.cache/screen-metro-'+name+'.jpg',quality:90})
const init=page=>page.addInitScript(()=>localStorage.setItem('moskva-09.v1',JSON.stringify({
  settings:{quality:'low',station:0,hints:false,traffic:0}
})))
const options={viewport:{width:896,height:512}}
const wait=(page,predicate)=>page.waitForFunction(predicate,undefined,{timeout:165000})

try{
  await withBrowser(async open=>{
    const from=url+'?metro=akademicheskaya'
    const page=await open(from+'&to=profsoyuznaya',options,init)
    await wait(page,()=>document.querySelector('#walking').textContent.includes('Сесть до станции «Профсоюзная'))
    await snap(page,'platform')
    const pick=async (name,shot)=>{
      await page.keyboard.press('KeyM')
      await page.waitForSelector('#line-picker:visible')
      await page.locator('#search').fill(name)
      await page.locator('#map-list button').first().click()
      const choose=page.locator('#destination [data-do=route]')
      assert.match(await choose.innerText(),/Доехать/)
      await snap(page,shot)
      return choose
    }
    const choose=await pick('Калужская','choice')
    await choose.click()
    await wait(page,()=>document.querySelector('#walking').textContent.includes('Калужская'))
    const goal=page.locator('#ride-goal')
    assert.match(await goal.innerText(),/Калужская/)
    await snap(page,'doors')
    const before=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/map/')).length)
    await page.keyboard.press('KeyE')
    await wait(page,()=>document.body.classList.contains('passenger'))
    assert.match(await goal.innerText(),/Калужская/)
    await snap(page,'inside')
    const button=await pick('Шаболовская','opposite')
    assert.ok(await button.isDisabled())
    await page.locator('#search').fill('Профсоюзная')
    await page.locator('#map-list button').first().click()
    await button.click()
    await wait(page,()=>document.querySelector('#through').textContent.includes('Ехать дальше'))
    await page.keyboard.press('KeyE')
    await wait(page,()=>document.querySelector('#through').textContent.includes('Выйти на следующей'))
    await page.locator('#through').click()
    await wait(page,()=>document.querySelector('#through').textContent.includes('Ехать дальше'))
    await page.keyboard.press('KeyC')
    await wait(page,()=>document.body.classList.contains('cab-view')&&
      parseInt(document.querySelector('#walking').textContent.match(/(\d+) с/)?.[1])<=21)
    await snap(page,'tunnel')
    await page.locator('#walking').click()
    await wait(page,()=>!document.body.classList.contains('cab-view'))
    await wait(page,()=>!document.body.classList.contains('passenger')&&document.querySelector('#road').textContent==='Профсоюзная')
    assert.ok(await goal.isHidden())
    await snap(page,'arrival')
    const after=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/map/')).length)
    assert.equal(after,before,'В тоннеле не должны загружаться уличные кварталы')
    console.log('Клавиатура и нажатие подсказки, Академическая → Профсоюзная, запросы карты',before,after)
    await page.close()
    const phone=await open(from+'&to=novoyasenevskaya',{viewport:{width:390,height:844},hasTouch:true,isMobile:true},init)
    await wait(phone,()=>document.querySelector('#walking').textContent.includes('Новоясеневская'))
    await phone.locator('#walking').tap()
    await wait(phone,()=>document.body.classList.contains('passenger'))
    const phoneGoal=phone.locator('#ride-goal')
    assert.match(await phoneGoal.innerText(),/Новоясеневская/)
    assert.ok(await phoneGoal.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    await snap(phone,'phone')
    await wait(phone,()=>document.querySelector('#through').textContent.includes('Выйти на следующей'))
    await phone.locator('#through').tap()
    await phoneGoal.waitFor({state:'hidden'})
    assert.match(await phone.locator('#through').innerText(),/Ехать дальше/)
    await phone.close()
    const street=await open(from+'&entrance=18820',options,init)
    await wait(street,()=>document.querySelector('#walking').textContent.includes('В метро'))
    await snap(street,'entrance')
    await street.keyboard.down('KeyW')
    await wait(street,()=>document.body.classList.contains('subway')&&
      !document.querySelector('#walking').textContent.includes('Выход в город'))
    await street.keyboard.up('KeyW')
    await snap(street,'walk-down')
    await street.keyboard.down('KeyS')
    await wait(street,()=>!document.body.classList.contains('subway'))
    await street.keyboard.up('KeyS')
    await wait(street,()=>document.querySelector('#walking').textContent.includes('В метро'))
    await street.keyboard.press('KeyE')
    await wait(street,()=>document.querySelector('#walking').textContent.includes('Выход в город'))
    await snap(street,'stairs')
    await street.keyboard.press('KeyF')
    await wait(street,()=>document.querySelector('#loading').hidden&&!document.body.classList.contains('subway'))
    assert.match(await street.locator('#walking').innerText(),/В метро/)
    console.log('Вход 18820 с улицы и возврат на тротуар прошли')
    await street.close()
    for(const [id,to] of [['tretyakovskaya','kitaygorod'],['kitaygorod','tretyakovskaya'],
      ['savel','mendeleevskaya'],['mendeleevskaya','savel'],
      ['konkovo','teplystan'],['teplystan','yasenevo'],
      ['yasenevo','novoyasenevskaya'],['novoyasenevskaya','yasenevo']]){
      const platform=await open(url+'?metro='+id+'&to='+to,options,init)
      await wait(platform,()=>document.querySelector('#walking').textContent.includes('Сесть до станции'))
      await snap(platform,id)
      await platform.close()
    }
    for(const [id,seed] of [['kitaygorod',31090],['mendeleevskaya',1],['akademicheskaya',189],['petro',3],['profsoyuznaya',17147],
      ['teplystan',4243],['novoyasenevskaya',11380],['tretyakovskaya',317],['cheryomushki',20736],['konkovo',11969]]){
      const entry=await open(url+'?metro='+id+'&entrance='+seed,options,init)
      await wait(entry,()=>document.querySelector('#walking').textContent.includes('В метро'))
      await snap(entry,id+'-street')
      if(seed===11969||seed===20736){
        await entry.close()
        continue
      }
      await entry.keyboard.press('KeyE')
      await wait(entry,()=>document.querySelector('#walking').textContent.includes('Выход в город'))
      await snap(entry,id+'-entry')
      await entry.close()
    }
    console.log('Осмотрены платформы, входы на севере и юге, кромка тротуара у двух лестниц')
  })
}finally{
  await server?.close()
}
