import assert from 'node:assert/strict'
import {address,withBrowser} from './browser.mjs'

await withBrowser(async open=>{
  const page=await open(address(process.argv[2]),{viewport:{width:1144,height:690}})
  const snap=id=>page.screenshot({path:'.cache/sun-'+id+'.jpg',quality:92})
  const checks=await page.evaluate(()=>{
    const {stage}=window.preview
    const values=[]
    for(let i=0;i<1440;i+=5){
      stage.daytime(i)
      const dir=stage.materials.lights.sunward.value
      values.push([i,stage.night,dir.length(),dir.x,dir.y,dir.z])
    }
    return values
  })
  for(const [t,n,len,,y] of checks){
    assert.ok(n>=0 && n<=1 && Math.abs(len-1)<1e-5 && y>0,'Неверный вектор в '+t)
  }
  for(const [id,t,rain] of [['morning',450,false],['noon',810,false],['gold',1080,false],
        ['rain',1150,true],['dusk',1185,false],['night',1320,false]]){
    const direction=await page.evaluate(({t,rain})=>{
      const {save,stage,draw}=window.preview
      save.settings.automatic=false
      save.settings.minutes=t
      save.settings.rain=rain
      stage.rain=Number(rain)
      stage.daytime(t)
      stage.shadowDirty=true
      draw(0,true)
      return stage.sun.position.clone().sub(stage.sun.target.position).normalize().toArray()
    },{t,rain})
    if(id==='morning')assert.ok(direction[0]>.8)
    if(id==='gold')assert.ok(direction[0]<-.8)
    if(id==='noon')assert.ok(Math.abs(direction[0])<1e-5)
    await page.waitForTimeout(330)
    await snap(id)
  }
  await page.keyboard.press('t')
  await page.keyboard.press('m')
  await page.locator('#search').fill('долгорукий')
  await page.locator('#search').press('Enter')
  await page.locator('[data-do=teleport]').click()
  await page.locator('#big-map').waitFor({state:'hidden'})
  await page.waitForTimeout(853)
  const angle=()=>page.evaluate(()=>{
    const {stage,p,hero}=window.preview
    return [Math.abs(Math.atan2(Math.sin(p.heading-stage.yaw),Math.cos(p.heading-stage.yaw))),p.speed,hero.damage,stage.chase.view]
  })
  const before=await angle()
  assert.ok(before[0]>1&&before[3]>.9)
  await page.keyboard.down('w')
  await page.waitForTimeout(1270)
  await page.keyboard.up('w')
  const after=await angle()
  assert.ok(after[0]<.16 && after[3]===0 && after[1]>2)
  await snap('left')
  console.log('Рассвет, день, вечер, дождь и ночь. Угол и скорость до и после старта',before,after)
})
