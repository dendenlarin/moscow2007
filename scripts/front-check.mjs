import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

const args=process.argv.slice(3)
const names=args.filter(v=>v!=='night')
const night=args.includes('night')
await withBrowser(async open=>{
  const page=await open(address(process.argv[2]),{viewport:{width:1080,height:670}})
  if(night)await page.keyboard.press('t')
  for(const name of names.length?names:['12','14','17','10','6','8','4','7','13','15']){
    await page.keyboard.press('m')
    const input=page.locator('#search')
    await input.fill('Тверская '+name)
    await input.press('Enter')
    await page.locator('.history').waitFor()
    const label=await page.locator('#destination h3').innerText()
    const number=({10:'10 с1',12:'12 с1',6:'6 с1',8:'8 к1'})[name]??name
    assert.equal(label,'Тверская улица, '+number)
    await page.locator('[data-do="teleport"]:visible').first().click()
    await page.locator('#big-map').waitFor({state:'hidden'})
    await page.waitForTimeout(3250)
    assert.ok(await page.locator('#hud').isVisible())
    const triangles=await page.evaluate(()=>window.preview?.stage.renderer.info.render.triangles)
    console.log(label,triangles??'')
    await page.screenshot({path:'.cache/front-'+(night?'night-':'')+name+'.jpg',quality:92})
  }
})
