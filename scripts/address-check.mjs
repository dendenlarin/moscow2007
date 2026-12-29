import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

await withBrowser(async open=>{
  const url=address(process.argv[2])
  for(const [name,width,height,touch] of [['pc',1366,820,false],['mobile',390,844,true],['landscape',844,390,true]]) {
    const page=await open(url,{viewport:{width,height},hasTouch:touch,isMobile:touch})
    const button=kind=>page.locator('[data-do='+kind+']:visible').first()
    const press=async kind=>touch?button(kind).tap():button(kind).click()
    const snap=async label=>page.screenshot({path:'.cache/address-'+name+'-'+label+'.jpg',quality:92})
    const search=async term=>{
      if(!await page.locator('#big-map').isVisible()){
        if(touch)await press('map')
        else await page.keyboard.press('m')
      }
      const input=page.locator('#search')
      await input.fill(term)
      await input.press('Enter')
      await page.locator('.history').waitFor()
    }
    await search('ул. Тверская, д. 13')
    const info=await page.locator('#destination').innerText()
    assert.match(info,/Тверская улица, 13/)
    assert.match(info,/1782/)
    assert.match(info,/5 эт\./)
    await page.waitForTimeout(500)
    await snap('map')
    await press('teleport')
    await page.locator('#big-map').waitFor({state:'hidden'})
    await page.waitForTimeout(840)
    await snap('hall')
    await search('Тверская 6 стр. 1')
    assert.match(await page.locator('#destination').innerText(),/6 с1/)
    await press('route')
    assert.ok(await page.locator('#hud').isVisible())
    if(!touch) {
      await search('Тверская 15')
      await press('teleport')
      await page.locator('#big-map').waitFor({state:'hidden'})
      await page.waitForTimeout(800)
      await snap('arch')
      await search('Тверская 7')
      await press('teleport')
      await page.locator('#big-map').waitFor({state:'hidden'})
      await page.waitForTimeout(800)
      await snap('wire')
    }
    await page.close()
    console.log(width+'×'+height,'адрес, карточка дома, переезд и маршрут работают')
  }
})
