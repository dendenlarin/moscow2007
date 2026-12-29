import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

const args=process.argv.slice(3)
const names=args.filter(v=>!['night','mobile','landscape','off'].includes(v))
const night=args.includes('night'),mobile=args.includes('mobile'),wide=args.includes('landscape')
const tablet=mobile||wide
const viewport=mobile?{width:390,height:844}:wide?{width:844,height:390}:{width:1184,height:724}
const prefix='.cache/visit-'+(wide?'wide-':mobile?'mobile-':'')+(night?'night-':'')
await withBrowser(async open=>{
  const page=await open(address(process.argv[2]),{viewport,hasTouch:tablet,isMobile:tablet})
  const press=async btn=>{
    const button=page.locator('[data-do='+btn+']:visible').first()
    if(tablet)await button.tap()
    else await button.click()
  }
  if(night)await page.keyboard.press('t')
  for(const name of names.length?names:['Долгорукий']){
    const snap=kind=>page.screenshot({path:prefix+name+'-'+kind+'.jpg',quality:92})
    await press('map')
    const input=page.locator('#search')
    await input.fill(name)
    await input.press('Enter')
    await page.locator('#destination .history').waitFor({timeout:4500})
    const label=await page.locator('#destination h3').innerText()
    await page.waitForTimeout(375)
    await snap('map')
    await press('teleport')
    await page.locator('#big-map').waitFor({state:'hidden'})
    await page.locator('#hud').waitFor({state:'visible'})
    await page.waitForTimeout(1460)
    if(args.includes('off'))await page.keyboard.press('u')
    const info=await page.evaluate(()=>{
      if(!window.preview)return null
      const {stage,hero,p,roads}=window.preview
      return {id:hero.road.id,name:roads.name(hero.road.id),x:Math.round(p.x),z:Math.round(p.z),
        draw:stage.renderer.info.render.calls,tris:stage.renderer.info.render.triangles,
        camera:stage.camera.position.toArray().map(Math.round),length:stage.chase.length}
    })
    console.log(JSON.stringify({name,label,info}))
    await snap('view')
    if(args.includes('off'))await page.keyboard.press('u')
    assert.ok(await page.locator('#hud').isVisible())
  }
})
