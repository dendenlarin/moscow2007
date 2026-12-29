import assert from 'node:assert/strict'
import {withBrowser,address} from './browser.mjs'

await withBrowser(async open=>{
  const page=await open(address(process.argv[2]))
  await page.keyboard.down('w')
  await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>15)
  await page.keyboard.up('w')
  await page.keyboard.press('m')
  await page.waitForSelector('#big-map')
  await page.locator('#search').fill('Тверская')
  await page.locator('#search').press('Enter')
  await page.locator('[data-do=route]').click()
  assert.ok(await page.locator('#hud').isVisible())
  console.log('Город, разгон, поиск, маршрут и возврат в игру доступны')
})
